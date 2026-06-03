from bs4 import BeautifulSoup
import markdownify
from typing import List, Dict, Any, Type
from pydantic import create_model, Field, BaseModel
from google import genai
from google.genai import types
from backend.config import GEMINI_API_KEY
import logging
import json

logger = logging.getLogger(__name__)

def clean_dom(html_content: str, log_func=None) -> str:
    """
    Cleans raw HTML by stripping boilerplate noise (scripts, styles, svgs, header/footers)
    and removes class/style attributes. Converts the clean DOM into high-density Markdown.
    """
    if log_func:
        log_func("Parsing HTML content with BeautifulSoup...")
    
    soup = BeautifulSoup(html_content, "html.parser")
    
    # Remove heavy non-content tags
    unwanted_tags = ["script", "style", "svg", "noscript", "iframe", "header", "footer", "nav", "form", "aside", "link", "meta"]
    removed_count = 0
    for tag in unwanted_tags:
        for element in soup.find_all(tag):
            element.decompose()
            removed_count += 1
            
    if log_func:
        log_func(f"Stipped {removed_count} boilerplate and script/style tags.")
        
    # Remove presentation and styling attributes to reduce class bloat
    attribs_to_remove = ["style", "class", "id", "onclick", "onload", "onmouseover", "onmouseout", "data-", "aria-"]
    attrib_count = 0
    for element in soup.find_all(True):
        # We preserve href on links and src/alt on images for context
        for attr in list(element.attrs):
            # Check if attribute starts with any of our remove prefixes
            if any(attr.startswith(prefix) for prefix in attribs_to_remove):
                del element.attrs[attr]
                attrib_count += 1
                
    if log_func:
        log_func(f"Cleaned {attrib_count} layout and styling attributes (classes, IDs, events).")
        
    cleaned_html = str(soup)
    
    # Convert HTML elements to a highly compact markdown representation
    if log_func:
        log_func("Converting clean DOM tree to compact Markdown...")
        
    markdown_content = markdownify.markdownify(
        cleaned_html,
        strip=["img"], # strip images, we only want semantic text extraction
        heading_style="ATX"
    )
    
    # Tighten spacing by removing empty lines and redundant whitespace
    lines = [line.strip() for line in markdown_content.splitlines()]
    compact_markdown = "\n".join([line for line in lines if line])
    
    # Enforce a safety threshold to prevent LLM context bloat and rate-limit / TPM quota errors
    MAX_CHARACTERS = 120000
    if len(compact_markdown) > MAX_CHARACTERS:
        if log_func:
            log_func(f"Cleaned Markdown length ({len(compact_markdown)} chars) exceeds safe threshold. Truncating to {MAX_CHARACTERS} chars to prevent API limit crashes...")
        compact_markdown = compact_markdown[:MAX_CHARACTERS] + "\n\n... [Content Truncated due to size constraints] ..."
        
    return compact_markdown

def build_dynamic_schema(fields: List[Dict[str, Any]]) -> Type[BaseModel]:
    """
    Dynamically generates a Pydantic model at runtime mapping visual schema items.
    Wraps the records inside a parent root list for consistent data formats.
    """
    field_definitions = {}
    type_map = {
        "string": str,
        "number": float,
        "boolean": bool,
        "array": List[str]
    }
    
    for f in fields:
        name = f.get("name")
        f_type = f.get("type", "string")
        desc = f.get("description", "")
        
        python_type = type_map.get(f_type, str)
        field_definitions[name] = (
            python_type,
            Field(..., description=desc)
        )
        
    # Create the dynamic inner record model
    DynamicRecord = create_model("DynamicRecord", **field_definitions)
    
    # Wrap it inside a root element container
    StructuredExtraction = create_model(
        "StructuredExtraction",
        results=(
            List[DynamicRecord],
            Field(..., description="List of extracted records matching the requested schema. If only a single item is found on the page, return it as a single-element list.")
        )
    )
    
    return StructuredExtraction

class GeminiExtractor:
    def __init__(self, api_key: str = None):
        self.api_key = api_key or GEMINI_API_KEY
        if not self.api_key:
            raise Exception("Gemini API key is missing. Please set GEMINI_API_KEY in the config.")
        self.client = genai.Client(api_key=self.api_key)
        
    async def extract(self, cleaned_dom: str, fields: List[Dict[str, Any]], log_func=None) -> Dict[str, Any]:
        """
        Sends the clean DOM + the dynamically built Pydantic model to Gemini 2.5 Flash
        to guarantee 100% structured JSON results matching the schema.
        """
        if log_func:
            log_func("Compiling dynamic structured schema validator Pydantic model...")
        
        dynamic_model = build_dynamic_schema(fields)
        
        prompt = (
            "You are an expert data extraction assistant. "
            "Your task is to analyze the following cleaned web page content (rendered as Markdown) "
            "and extract structured information according to the requested JSON schema.\n\n"
            "Here is the cleaned Markdown content of the web page:\n"
            "--- BEGIN CONTENT ---\n"
            f"{cleaned_dom}\n"
            "--- END CONTENT ---\n\n"
            "Extract every single matching record from the page content. "
            "Only extract factual data directly present in the text. "
            "If a field is missing, omit or set to null.\n\n"
            "CRITICAL: Ensure all double quotes and control characters (like newlines) within string fields "
            "are properly escaped as per the JSON specification to prevent parsing errors."
        )
        
        if log_func:
            log_func("Invoking Gemini 2.5 Flash model for structured extraction...")
            
        try:
            # We call the model with response_schema to enforce strict structured outputs
            response = self.client.models.generate_content(
                model="gemini-2.5-flash",
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=dynamic_model,
                    temperature=0.1,
                    max_output_tokens=8192,
                )
            )
            
            extracted_text = response.text
            if not extracted_text:
                raise Exception("Received empty response from Gemini model.")
                
            extracted_text = extracted_text.strip()
            # Strip markdown json code block fences if present
            if extracted_text.startswith("```"):
                lines = extracted_text.splitlines()
                if len(lines) > 1 and lines[0].startswith("```"):
                    extracted_text = "\n".join(lines[1:-1]) if lines[-1].startswith("```") else "\n".join(lines[1:])
            extracted_text = extracted_text.strip()
                
            # Parse response as standard JSON (strict=False permits raw control characters/newlines inside strings)
            parsed_json = json.loads(extracted_text, strict=False)
            
            if log_func:
                log_func("Data successfully extracted and validated by Gemini engine.")
                
            return parsed_json
            
        except Exception as e:
            logger.exception("Gemini structured extraction failed")
            raise Exception(f"Gemini API structured extraction failed: {str(e)}")

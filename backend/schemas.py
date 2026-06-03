from pydantic import BaseModel, Field, HttpUrl
from typing import List, Optional, Any, Dict
from datetime import datetime

class ExtractionField(BaseModel):
    name: str = Field(..., description="Unique alphanumeric field name, e.g. 'product_price'")
    type: str = Field(..., description="Field data type: 'string', 'number', 'boolean', 'array'")
    description: str = Field(..., description="Description guiding the AI on what to extract, e.g. 'Extract the product's price from the page'")

class JobCreate(BaseModel):
    url: str = Field(..., description="The target website URL to scrape")
    fields: List[ExtractionField] = Field(..., description="A list of target fields to extract structured JSON data for")
    use_playwright: bool = Field(True, description="Enable Playwright dynamic javascript browser rendering")

class JobResponse(BaseModel):
    id: str
    url: str
    status: str
    schema_json: str
    use_playwright: bool
    raw_html_size: int
    cleaned_markdown_size: int
    tokens_saved: int
    error_message: Optional[str] = None
    created_at: datetime
    completed_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class JobDetailResponse(JobResponse):
    logs: str
    cleaned_markdown: Optional[str] = None
    extracted_data_json: Optional[Dict[str, Any]] = Field(None, serialization_alias="extracted_data")

    class Config:
        from_attributes = True

class DashboardStats(BaseModel):
    total_jobs: int
    success_rate: float
    average_latency_ms: float
    total_tokens_saved: int

class JobUpdate(BaseModel):
    url: str = Field(..., description="The updated target website URL")


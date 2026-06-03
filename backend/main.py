import sys
import asyncio

if sys.platform == 'win32':
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

from fastapi import FastAPI, Depends, BackgroundTasks, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from datetime import datetime
import json
import logging
from typing import List, Dict, Any

from backend.database import engine, get_db, SessionLocal
from backend.models import Base
import backend.models as models
import backend.schemas as schemas
import backend.scraper as scraper
import backend.parser as parser
from backend.config import HOST, PORT

# Initialize database tables on application load
Base.metadata.create_all(bind=engine)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Auto-Parse Scraper API",
    description="Developer-centric AI structured scraper backend",
    version="1.0.0"
)

# Enable CORS for local environment communications
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def log_and_commit(db: Session, job: models.Job, message: str):
    job.add_log(message)
    db.commit()

async def background_scrape_and_extract(job_id: str):
    """
    Core async background extraction runner. Executes Playwright, 
    cleans dynamic HTML noise, tracks token counts, and invokes Gemini structured outputs.
    """
    db = SessionLocal()
    try:
        job = db.query(models.Job).filter(models.Job.id == job_id).first()
        if not job:
            logger.error(f"Background task failed: Job ID {job_id} not found.")
            return
            
        start_time = datetime.utcnow()
        job.status = "SCRAPING"
        log_and_commit(db, job, "Initializing scraping pipeline...")
        
        # 1. Fetch RAW HTML content
        html = ""
        try:
            if job.use_playwright:
                html = await scraper.scrape_dynamic(job.url, log_func=lambda msg: log_and_commit(db, job, msg))
            else:
                html = await scraper.scrape_static(job.url, log_func=lambda msg: log_and_commit(db, job, msg))
        except Exception as scrape_err:
            import traceback
            tb_str = traceback.format_exc()
            logger.error(f"Scraping failed:\n{tb_str}")
            job.status = "FAILED"
            job.error_message = f"Scraping failed: {str(scrape_err)}"
            log_and_commit(db, job, f"ERROR: Scraping failed. Details:\n{tb_str}")
            job.completed_at = datetime.utcnow()
            db.commit()
            return
            
        job.raw_html_size = len(html)
        job.status = "CLEANING"
        log_and_commit(db, job, f"Raw DOM loaded successfully ({len(html)} characters). Starting clean processes...")
        
        # 2. Perform DOM Cleaning & compression to Markdown
        cleaned_dom = ""
        try:
            cleaned_dom = parser.clean_dom(html, log_func=lambda msg: log_and_commit(db, job, msg))
            job.cleaned_markdown_size = len(cleaned_dom)
            job.cleaned_markdown = cleaned_dom
        except Exception as clean_err:
            job.status = "FAILED"
            job.error_message = f"DOM Cleaning failed: {str(clean_err)}"
            log_and_commit(db, job, f"ERROR: DOM Cleaning failed. Details: {str(clean_err)}")
            job.completed_at = datetime.utcnow()
            db.commit()
            return
            
        # Calculate tokens saved (estimation rule: 4 characters = 1 LLM token)
        original_tokens = len(html) // 4
        cleaned_tokens = len(cleaned_dom) // 4
        job.tokens_saved = max(0, original_tokens - cleaned_tokens)
        
        log_and_commit(db, job, f"DOM cleaned to compact Markdown format ({len(cleaned_dom)} characters).")
        log_and_commit(db, job, f"Token compression metric: reduced from ~{original_tokens} to ~{cleaned_tokens} tokens.")
        log_and_commit(db, job, f"Saved approximately {job.tokens_saved} context tokens ({(1.0 - cleaned_tokens/max(1, original_tokens))*100:.1f}% compression ratio).")
        
        # 3. Call Gemini AI with dynamically created structure Pydantic parser schema
        job.status = "PARSING"
        log_and_commit(db, job, "Initiating Gemini LLM parsed structured query...")
        
        try:
            fields = json.loads(job.schema_json)
            extractor = parser.GeminiExtractor()
            extracted_json = await extractor.extract(
                cleaned_dom, 
                fields, 
                log_func=lambda msg: log_and_commit(db, job, msg)
            )
        except Exception as extract_err:
            job.status = "FAILED"
            job.error_message = f"Structured parsing failed: {str(extract_err)}"
            log_and_commit(db, job, f"ERROR: Gemini extraction failed. Details: {str(extract_err)}")
            job.completed_at = datetime.utcnow()
            db.commit()
            return
            
        # 4. Save parsed results to ExtractedData table
        extracted_record = models.ExtractedData(
            job_id=job.id,
            data_json=json.dumps(extracted_json)
        )
        db.add(extracted_record)
        
        end_time = datetime.utcnow()
        duration = (end_time - start_time).total_seconds()
        
        job.status = "COMPLETED"
        job.completed_at = end_time
        log_and_commit(db, job, f"SUCCESS: Extraction finished in {duration:.2f} seconds. Schema validated.")
        db.commit()
        
    except Exception as general_err:
        logger.exception("General error inside scraping thread pipeline")
        try:
            job.status = "FAILED"
            job.error_message = f"Pipeline general exception: {str(general_err)}"
            log_and_commit(db, job, f"CRITICAL PIPELINE ERROR: {str(general_err)}")
            job.completed_at = datetime.utcnow()
            db.commit()
        except:
            pass
    finally:
        db.close()

@app.post("/api/jobs", response_model=schemas.JobResponse)
def create_job(payload: schemas.JobCreate, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    """Creates a new scraping job and schedules it to run in the background."""
    # Serialize schema fields list to JSON string
    schema_str = json.dumps([field.dict() for field in payload.fields])
    
    new_job = models.Job(
        url=str(payload.url),
        schema_json=schema_str,
        use_playwright=payload.use_playwright,
        status="PENDING",
        logs=""
    )
    
    new_job.add_log(f"Job created. Target: {payload.url}")
    new_job.add_log(f"Dynamic JavaScript rendering (Playwright): {payload.use_playwright}")
    
    db.add(new_job)
    db.commit()
    db.refresh(new_job)
    
    # Run the scraping background task asynchronously
    background_tasks.add_task(background_scrape_and_extract, new_job.id)
    
    return new_job

@app.get("/api/jobs", response_model=List[schemas.JobResponse])
def list_jobs(db: Session = Depends(get_db)):
    """Lists all historical and current scraping jobs, ordered by execution time."""
    return db.query(models.Job).order_by(models.Job.created_at.desc()).all()

@app.get("/api/jobs/{job_id}", response_model=schemas.JobDetailResponse)
def get_job(job_id: str, db: Session = Depends(get_db)):
    """Gets granular status metrics, execution console logs, and extracted structured JSON (if finished) for a specific job."""
    job = db.query(models.Job).filter(models.Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Scrape job not found")
        
    # Load extracted data if available
    extracted_dict = None
    if job.status == "COMPLETED":
        data_record = db.query(models.ExtractedData).filter(models.ExtractedData.job_id == job_id).first()
        if data_record:
            try:
                extracted_dict = json.loads(data_record.data_json)
            except Exception:
                extracted_dict = {"error": "Failed to parse stored JSON data"}
                
    response_data = schemas.JobDetailResponse.model_validate(job)
    response_data.extracted_data_json = extracted_dict
    return response_data

@app.get("/api/stats", response_model=schemas.DashboardStats)
def get_stats(db: Session = Depends(get_db)):
    """Calculates cumulative system overview performance metrics (TPS logs, success rates, token savings)."""
    jobs = db.query(models.Job).all()
    
    total = len(jobs)
    success = sum(1 for j in jobs if j.status == "COMPLETED")
    tokens_saved = sum(j.tokens_saved for j in jobs)
    
    success_rate = (success / total * 100.0) if total > 0 else 0.0
    
    # Calculate average latency in milliseconds for completed jobs
    latency_sum_ms = 0.0
    completed_count = 0
    for j in jobs:
        if j.status == "COMPLETED" and j.completed_at:
            delta = j.completed_at - j.created_at
            latency_sum_ms += delta.total_seconds() * 1000.0
            completed_count += 1
            
    average_latency = (latency_sum_ms / completed_count) if completed_count > 0 else 0.0
    
    return schemas.DashboardStats(
        total_jobs=total,
        success_rate=round(success_rate, 2),
        average_latency_ms=round(average_latency, 2),
        total_tokens_saved=tokens_saved
    )

@app.delete("/api/jobs/{job_id}")
def delete_job(job_id: str, db: Session = Depends(get_db)):
    """Deletes a specific job run and its associated extracted data."""
    db.query(models.ExtractedData).filter(models.ExtractedData.job_id == job_id).delete()
    job = db.query(models.Job).filter(models.Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    db.delete(job)
    db.commit()
    return {"message": "Job deleted successfully"}

@app.delete("/api/jobs")
def delete_all_jobs(db: Session = Depends(get_db)):
    """Deletes all job runs and their associated extracted data from the history database."""
    db.query(models.ExtractedData).delete()
    db.query(models.Job).delete()
    db.commit()
    return {"message": "All jobs deleted successfully"}

@app.patch("/api/jobs/{job_id}", response_model=schemas.JobResponse)
def update_job_url(job_id: str, payload: schemas.JobUpdate, db: Session = Depends(get_db)):
    """Updates a job's target URL in the database."""
    job = db.query(models.Job).filter(models.Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    job.url = payload.url
    db.commit()
    db.refresh(job)
    return job

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host=HOST, port=PORT)

from sqlalchemy import Column, String, Integer, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from datetime import datetime
import uuid
from backend.database import Base

class Job(Base):
    __tablename__ = "jobs"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    url = Column(Text, nullable=False)
    status = Column(String(20), default="PENDING")  # PENDING, SCRAPING, CLEANING, PARSING, COMPLETED, FAILED
    schema_json = Column(Text, nullable=False)  # User-defined schema representation
    use_playwright = Column(Boolean, default=True)
    raw_html_size = Column(Integer, default=0)
    cleaned_markdown_size = Column(Integer, default=0)
    tokens_saved = Column(Integer, default=0)
    error_message = Column(Text, nullable=True)
    logs = Column(Text, default="")
    cleaned_markdown = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)

    extracted_data = relationship("ExtractedData", back_populates="job", cascade="all, delete-orphan")

    def add_log(self, message: str):
        timestamp = datetime.now().strftime("%H:%M:%S.%f")[:-3]
        log_line = f"[{timestamp}] {message}\n"
        if self.logs is None:
            self.logs = log_line
        else:
            self.logs += log_line

class ExtractedData(Base):
    __tablename__ = "extracted_data"

    id = Column(Integer, primary_key=True, autoincrement=True)
    job_id = Column(String(36), ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False)
    data_json = Column(Text, nullable=False)  # Extracted structured JSON result

    job = relationship("Job", back_populates="extracted_data")

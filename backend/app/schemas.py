from datetime import date, datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator

from app.ai_engine import VALID_CATEGORIES


class ComplaintCreate(BaseModel):
    citizen_name: Optional[str] = Field(default="Anonymous Citizen", max_length=120)
    citizen_contact: Optional[str] = Field(
        default="",
        max_length=120,
        description="Optional phone/email/ID used only to generate an anonymized citizen hash for duplicate vs independent-user detection.",
    )
    language: Literal["en", "hi"] = "en"
    category: str = Field(..., description="One of: water, roads, electricity, sanitation, drainage, public safety, other")
    title: Optional[str] = Field(default="", max_length=220)
    description: str = Field(..., min_length=10, max_length=4000)
    locality: str = Field(..., min_length=2, max_length=120)
    landmark: Optional[str] = Field(default="", max_length=180)
    incident_date: Optional[date] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None

    @field_validator("category")
    @classmethod
    def validate_category(cls, raw_category: str) -> str:
        normalized_category = raw_category.strip().lower()
        if normalized_category not in VALID_CATEGORIES:
            raise ValueError(f"Category must be one of: {', '.join(VALID_CATEGORIES)}")
        return normalized_category


class ClassifyPreviewRequest(BaseModel):
    title: Optional[str] = ""
    description: str = Field(..., min_length=3, max_length=4000)
    user_category: Optional[str] = None


class StatusUpdateRequest(BaseModel):
    status: Literal["Pending", "Under Investigation", "Resolved"]
    admin_notes: Optional[str] = Field(default="", max_length=1000)
    updated_by: Optional[str] = Field(default="Municipal Admin", max_length=80)


class StatusLogOut(BaseModel):
    id: int
    status: str
    note: str
    updated_by: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ComplaintOut(BaseModel):
    id: int
    complaint_code: str
    citizen_name: str
    citizen_hash: str
    language: str
    category: str
    ai_predicted_category: str
    ai_confidence: float
    ai_explanation: str
    title: str
    description: str
    locality: str
    landmark: str
    zone: str
    latitude: float
    longitude: float
    incident_date: date
    status: str
    admin_notes: str
    is_demo: bool
    created_at: datetime
    updated_at: datetime
    cluster_id: Optional[str] = None
    priority_score: Optional[float] = None
    priority_tier: Optional[str] = None
    similar_count: int = 0
    repeat_same_user_count: int = 0
    independent_similar_count: int = 0

    model_config = {"from_attributes": True}


class ComplaintDetailOut(ComplaintOut):
    status_logs: List[StatusLogOut] = []
    ai_classification_detail: Dict[str, Any] = {}
    similar_complaints: List[Dict[str, Any]] = []
    cluster_summary: Optional[Dict[str, Any]] = None
    instructions: Dict[str, List[str]] = {}
    evidence: Dict[str, Any] = {}

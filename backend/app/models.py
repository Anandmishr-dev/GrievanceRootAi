from datetime import date, datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Complaint(Base):
    __tablename__ = "complaints"

    id = Column(Integer, primary_key=True, index=True)
    complaint_code = Column(String(32), unique=True, index=True, nullable=False)
    citizen_name = Column(String(120), nullable=False, default="Anonymous Citizen")
    citizen_hash = Column(String(64), index=True, nullable=False)
    language = Column(String(8), nullable=False, default="en")

    category = Column(String(40), index=True, nullable=False)
    ai_predicted_category = Column(String(40), nullable=False)
    ai_confidence = Column(Float, nullable=False, default=0.0)
    ai_explanation = Column(Text, nullable=False, default="")

    title = Column(String(220), nullable=False)
    description = Column(Text, nullable=False)

    locality = Column(String(120), index=True, nullable=False)
    landmark = Column(String(180), nullable=False, default="")
    zone = Column(String(80), nullable=False, default="Bhopal Municipal Area")
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)

    incident_date = Column(Date, nullable=False, default=date.today)
    status = Column(String(32), index=True, nullable=False, default="Pending")
    admin_notes = Column(Text, nullable=False, default="")
    is_demo = Column(Boolean, nullable=False, default=False)

    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    status_logs = relationship(
        "ComplaintStatusLog",
        back_populates="complaint",
        cascade="all, delete-orphan",
        order_by="ComplaintStatusLog.created_at.asc()",
    )


class ComplaintStatusLog(Base):
    __tablename__ = "complaint_status_logs"

    id = Column(Integer, primary_key=True, index=True)
    complaint_id = Column(
        Integer,
        ForeignKey("complaints.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    status = Column(String(32), nullable=False)
    note = Column(Text, nullable=False, default="")
    updated_by = Column(String(80), nullable=False, default="System")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    complaint = relationship("Complaint", back_populates="status_logs")

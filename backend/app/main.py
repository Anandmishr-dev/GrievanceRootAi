from collections import Counter, defaultdict
from contextlib import asynccontextmanager
from datetime import date, datetime, timezone
import random
from typing import Any, Dict, List, Optional

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.ai_engine import (
    CATEGORY_LABELS_HI,
    VALID_CATEGORIES,
    analyze_similar_and_duplicates,
    build_citizen_instructions,
    build_clusters,
    classify_complaint,
)
from app.config import get_settings
from app.database import Base, SessionLocal, check_db_connection, engine, get_db
from app.evidence import search_evidence
from app.locations import list_localities, resolve_bhopal_location
from app.models import Complaint, ComplaintStatusLog
from app.schemas import (
    ClassifyPreviewRequest,
    ComplaintCreate,
    ComplaintDetailOut,
    ComplaintOut,
    StatusUpdateRequest,
)
from app.seed import make_citizen_hash, seed_demo_complaints

settings = get_settings()


def _complaint_to_dict(c: Complaint) -> dict:
    return {
        "id": c.id,
        "complaint_code": c.complaint_code,
        "citizen_name": c.citizen_name,
        "citizen_hash": c.citizen_hash,
        "language": c.language,
        "category": c.category,
        "ai_predicted_category": c.ai_predicted_category,
        "ai_confidence": c.ai_confidence,
        "ai_explanation": c.ai_explanation,
        "title": c.title,
        "description": c.description,
        "locality": c.locality,
        "landmark": c.landmark,
        "zone": c.zone,
        "latitude": c.latitude,
        "longitude": c.longitude,
        "incident_date": c.incident_date,
        "status": c.status,
        "admin_notes": c.admin_notes,
        "is_demo": c.is_demo,
        "created_at": c.created_at,
        "updated_at": c.updated_at,
    }


def _generate_complaint_code(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    for _ in range(20):
        num = random.randint(2000, 9999)
        code = f"GRV-{year}-{num}"
        if not db.query(Complaint).filter(Complaint.complaint_code == code).first():
            return code
    count = db.query(Complaint).count() + 1
    return f"GRV-{year}-{10000 + count}"


def _enrich_complaints(db: Session) -> tuple[list[dict], list[dict], dict[int, list[dict]], list[dict]]:
    rows = db.query(Complaint).order_by(Complaint.incident_date.desc(), Complaint.id.desc()).all()
    raw_list = [_complaint_to_dict(r) for r in rows]
    clusters, complaint_to_cluster = build_clusters(raw_list)
    cluster_map = {cl["cluster_id"]: cl for cl in clusters}
    per_matches, pair_summaries = analyze_similar_and_duplicates(raw_list)

    for item in raw_list:
        cid = cluster_map.get(complaint_to_cluster.get(item["id"], ""))
        matches = per_matches.get(item["id"], [])
        item["cluster_id"] = cid["cluster_id"] if cid else None
        item["priority_score"] = cid["priority_score"] if cid else None
        item["priority_tier"] = cid["priority_tier"] if cid else None
        item["similar_count"] = len(matches)
        item["repeat_same_user_count"] = sum(
            1 for m in matches if m["match_type"] == "repeat_same_user"
        )
        item["independent_similar_count"] = sum(
            1 for m in matches if m["match_type"] == "independent_corroboration"
        )

    return raw_list, clusters, per_matches, pair_summaries


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    if settings.seed_demo_data:
        db = SessionLocal()
        try:
            seed_demo_complaints(db, force_reset=False)
        finally:
            db.close()
    yield


app = FastAPI(
    title="GrievanceRoot AI API",
    description="AI-powered civic grievance intelligence, clustering, duplicate detection, and root-cause hypothesis platform.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def global_exception_handler(_request: Request, exc: Exception):
    if isinstance(exc, HTTPException):
        raise exc
    return JSONResponse(
        status_code=500,
        content={
            "detail": "An unexpected server error occurred while processing your grievance request.",
            "error_type": type(exc).__name__,
        },
    )


@app.get("/")
def root():
    return {
        "service": "GrievanceRoot AI Backend",
        "status": "running",
        "health_endpoint": "/health",
        "docs": "/docs",
        "note": "Civic grievance intelligence for Bhopal — bilingual (Hindi + English), zero paid APIs.",
    }


@app.get("/ping")
def ping():
    """Lightweight liveness probe for automated evaluators."""
    return {"pong": True, "service": "GrievanceRoot AI"}


@app.get("/health")
def health(db: Session = Depends(get_db)):
    db_ok = check_db_connection()
    total = db.query(Complaint).count()
    pending = db.query(Complaint).filter(Complaint.status == "Pending").count()
    resolved = db.query(Complaint).filter(Complaint.status == "Resolved").count()
    return {
        "status": "ok" if db_ok else "degraded",
        "database": "connected" if db_ok else "error",
        "database_dialect": engine.dialect.name,
        "total_complaints": total,
        "pending_complaints": pending,
        "resolved_complaints": resolved,
        "demo_mode": "active — 42 synthetic Bhopal complaints pre-seeded",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/meta")
def get_metadata():
    return {
        "categories": [
            {"value": cat, "label_en": cat.title(), "label_hi": CATEGORY_LABELS_HI.get(cat, cat)}
            for cat in VALID_CATEGORIES
        ],
        "localities": list_localities(),
        "statuses": ["Pending", "Under Investigation", "Resolved"],
        "languages": [
            {"code": "en", "label": "English"},
            {"code": "hi", "label": "हिन्दी (Hindi)"},
        ],
        "demo_notice": "Evaluators can explore the full platform without login. Seeded records from Bhopal are clearly marked as Synthetic Demo Data.",
    }


@app.post("/api/complaints/classify-preview")
def preview_classification(payload: ClassifyPreviewRequest):
    return classify_complaint(
        description=payload.description,
        title=payload.title or "",
        user_category=payload.user_category,
    )


@app.get("/api/complaints", response_model=List[ComplaintOut])
def list_complaints(
    category: Optional[str] = Query(default=None),
    locality: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    language: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    include_demo: bool = Query(default=True),
    db: Session = Depends(get_db),
):
    raw_list, _clusters, _per_matches, _pairs = _enrich_complaints(db)

    filtered = raw_list
    if not include_demo:
        filtered = [c for c in filtered if not c["is_demo"]]
    if category and category != "all":
        filtered = [c for c in filtered if c["category"].lower() == category.lower()]
    if locality and locality != "all":
        filtered = [c for c in filtered if locality.lower() in c["locality"].lower()]
    if status and status != "all":
        filtered = [c for c in filtered if c["status"].lower() == status.lower()]
    if language and language != "all":
        filtered = [c for c in filtered if c["language"] == language]
    if search:
        q = search.strip().lower()
        filtered = [
            c
            for c in filtered
            if q in c["complaint_code"].lower()
            or q in c["title"].lower()
            or q in c["description"].lower()
            or q in c["locality"].lower()
            or q in c["landmark"].lower()
            or q in c["citizen_name"].lower()
        ]
    return filtered


@app.post("/api/complaints", response_model=ComplaintDetailOut, status_code=201)
def create_complaint(payload: ComplaintCreate, db: Session = Depends(get_db)):
    loc = resolve_bhopal_location(
        locality=payload.locality,
        landmark=payload.landmark or "",
        latitude=payload.latitude,
        longitude=payload.longitude,
    )

    auto_title = (payload.title or "").strip()
    if not auto_title:
        first_sentence = payload.description.strip().split(".")[0].strip()
        auto_title = (first_sentence[:95] + "...") if len(first_sentence) > 95 else first_sentence

    ai = classify_complaint(
        description=payload.description,
        title=auto_title,
        user_category=payload.category,
    )

    citizen_identifier = (
        payload.citizen_contact.strip()
        if payload.citizen_contact and payload.citizen_contact.strip()
        else (payload.citizen_name or "anonymous")
    )
    citizen_hash = make_citizen_hash(citizen_identifier)
    complaint_code = _generate_complaint_code(db)
    inc_date = payload.incident_date or date.today()
    now = datetime.now(timezone.utc)

    complaint = Complaint(
        complaint_code=complaint_code,
        citizen_name=(payload.citizen_name or "Anonymous Citizen").strip() or "Anonymous Citizen",
        citizen_hash=citizen_hash,
        language=payload.language,
        category=payload.category,
        ai_predicted_category=ai["predicted_category"],
        ai_confidence=ai["confidence"],
        ai_explanation=ai["explanation_hi"] if payload.language == "hi" else ai["explanation_en"],
        title=auto_title,
        description=payload.description.strip(),
        locality=loc["locality"],
        landmark=(payload.landmark or "").strip(),
        zone=loc["zone"],
        latitude=loc["latitude"],
        longitude=loc["longitude"],
        incident_date=inc_date,
        status="Pending",
        admin_notes="",
        is_demo=False,
        created_at=now,
        updated_at=now,
    )
    db.add(complaint)
    db.flush()

    db.add(
        ComplaintStatusLog(
            complaint_id=complaint.id,
            status="Pending",
            note=(
                "नागरिक पोर्टल के माध्यम से शिकायत दर्ज की गई और AI द्वारा विश्लेषण किया गया।"
                if payload.language == "hi"
                else "Grievance submitted via Citizen Portal and analyzed by GrievanceRoot AI."
            ),
            updated_by="Citizen Portal",
            created_at=now,
        )
    )
    db.commit()
    db.refresh(complaint)

    return get_complaint_detail(complaint.complaint_code, db=db)


def _get_complaint_or_404(db: Session, complaint_code: str) -> Complaint:
    """Fetch a complaint by its normalized public code or raise HTTP 404."""
    row = (
        db.query(Complaint)
        .filter(Complaint.complaint_code == complaint_code.strip().upper())
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail=f"Complaint '{complaint_code}' not found.")
    return row


@app.get("/api/complaints/{complaint_code}", response_model=ComplaintDetailOut)
def get_complaint_detail(complaint_code: str, db: Session = Depends(get_db)):
    row = _get_complaint_or_404(db, complaint_code)

    raw_list, clusters, per_matches, _pairs = _enrich_complaints(db)
    enriched = next((c for c in raw_list if c["id"] == row.id), None)
    if not enriched:
        raise HTTPException(status_code=404, detail="Complaint record could not be loaded.")

    cluster_obj = next(
        (cl for cl in clusters if cl["cluster_id"] == enriched.get("cluster_id")), None
    )
    ai_detail = classify_complaint(
        description=row.description,
        title=row.title,
        user_category=row.category,
    )
    instructions = build_citizen_instructions(
        category=row.category,
        status=row.status,
        complaint_code=row.complaint_code,
    )
    evidence = search_evidence(locality=row.locality, category=row.category)

    return {
        **enriched,
        "status_logs": row.status_logs,
        "ai_classification_detail": ai_detail,
        "similar_complaints": per_matches.get(row.id, []),
        "cluster_summary": cluster_obj,
        "instructions": instructions,
        "evidence": evidence,
    }


@app.patch("/api/complaints/{complaint_code}/status", response_model=ComplaintDetailOut)
def update_complaint_status(
    complaint_code: str,
    payload: StatusUpdateRequest,
    db: Session = Depends(get_db),
):
    row = _get_complaint_or_404(db, complaint_code)

    now = datetime.now(timezone.utc)
    row.status = payload.status
    if payload.admin_notes is not None:
        row.admin_notes = payload.admin_notes.strip()
    row.updated_at = now

    db.add(
        ComplaintStatusLog(
            complaint_id=row.id,
            status=payload.status,
            note=payload.admin_notes.strip()
            if payload.admin_notes and payload.admin_notes.strip()
            else f"Status updated to {payload.status}.",
            updated_by=payload.updated_by or "Municipal Admin",
            created_at=now,
        )
    )
    db.commit()
    return get_complaint_detail(row.complaint_code, db=db)


@app.get("/api/dashboard")
def get_dashboard(
    include_demo: bool = Query(default=True),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    raw_list, clusters, _per_matches, pair_summaries = _enrich_complaints(db)
    if not include_demo:
        raw_list = [c for c in raw_list if not c["is_demo"]]
        clusters, _ = build_clusters(raw_list)
        _pm, pair_summaries = analyze_similar_and_duplicates(raw_list)

    total = len(raw_list)
    pending = sum(1 for c in raw_list if c["status"] == "Pending")
    investigating = sum(1 for c in raw_list if c["status"] == "Under Investigation")
    resolved = sum(1 for c in raw_list if c["status"] == "Resolved")
    demo_count = sum(1 for c in raw_list if c["is_demo"])
    citizen_submitted_count = total - demo_count

    cat_counts = Counter(c["category"] for c in raw_list)
    category_breakdown = [
        {
            "category": cat,
            "label_en": cat.title(),
            "label_hi": CATEGORY_LABELS_HI.get(cat, cat),
            "count": cat_counts.get(cat, 0),
        }
        for cat in VALID_CATEGORIES
        if cat_counts.get(cat, 0) > 0
    ]
    category_breakdown.sort(key=lambda x: x["count"], reverse=True)

    loc_groups: Dict[str, List[dict]] = defaultdict(list)
    for c in raw_list:
        loc_groups[c["locality"]].append(c)

    top_localities = []
    for loc_name, items in loc_groups.items():
        avg_lat = round(sum(i["latitude"] for i in items) / len(items), 6)
        avg_lng = round(sum(i["longitude"] for i in items) / len(items), 6)
        loc_pending = sum(1 for i in items if i["status"] != "Resolved")
        top_cat = Counter(i["category"] for i in items).most_common(1)[0][0]
        max_prio = max((i["priority_score"] or 0.0) for i in items)
        top_localities.append(
            {
                "locality": loc_name,
                "zone": items[0]["zone"],
                "total": len(items),
                "unresolved": loc_pending,
                "resolved": len(items) - loc_pending,
                "top_category": top_cat,
                "max_priority_score": max_prio,
                "latitude": avg_lat,
                "longitude": avg_lng,
            }
        )
    top_localities.sort(key=lambda x: (x["total"], x["max_priority_score"]), reverse=True)

    # Daily trend from actual DB dates
    daily_counter = Counter(str(c["incident_date"]) for c in raw_list)
    daily_trend = [
        {"date": d, "complaints": count}
        for d, count in sorted(daily_counter.items())
    ]

    hotspots = [
        {
            "cluster_id": cl["cluster_id"],
            "locality": cl["locality"],
            "category": cl["category"],
            "latitude": cl["center_lat"],
            "longitude": cl["center_lng"],
            "complaint_count": cl["complaint_count"],
            "independent_user_count": cl["independent_user_count"],
            "priority_score": cl["priority_score"],
            "priority_tier": cl["priority_tier"],
            "pending_count": cl["pending_count"] + cl["investigating_count"],
        }
        for cl in clusters
    ]

    repeat_same_user_pairs = [
        p for p in pair_summaries if p["match_type"] == "repeat_same_user"
    ]
    independent_pairs = [
        p for p in pair_summaries if p["match_type"] == "independent_corroboration"
    ]

    evidence = search_evidence()

    return {
        "summary": {
            "total_complaints": total,
            "pending_complaints": pending,
            "under_investigation_complaints": investigating,
            "resolved_complaints": resolved,
            "active_clusters": len(clusters),
            "demo_records": demo_count,
            "citizen_submitted_records": citizen_submitted_count,
            "independent_corroboration_links": len(independent_pairs),
            "repeat_same_user_flags": len(repeat_same_user_pairs),
        },
        "category_breakdown": category_breakdown,
        "top_localities": top_localities,
        "daily_trend": daily_trend,
        "hotspots": hotspots,
        "priority_rankings": clusters,
        "duplicate_and_similar_pairs": pair_summaries[:25],
        "evidence": evidence,
        "recent_complaints": raw_list[:15],
    }


@app.get("/api/clusters/{cluster_id}")
def get_cluster_detail(cluster_id: str, db: Session = Depends(get_db)):
    raw_list, clusters, per_matches, pair_summaries = _enrich_complaints(db)
    cluster = next((cl for cl in clusters if cl["cluster_id"] == cluster_id), None)
    if not cluster:
        raise HTTPException(status_code=404, detail=f"Cluster '{cluster_id}' not found.")

    codes = set(cluster["complaint_codes"])
    members = [c for c in raw_list if c["complaint_code"] in codes]
    member_pairs = [
        p
        for p in pair_summaries
        if p["complaint_a"] in codes or p["complaint_b"] in codes
    ]

    return {
        "cluster": cluster,
        "complaints": members,
        "duplicate_and_similar_pairs": member_pairs,
        "evidence": search_evidence(
            locality=cluster["locality"], category=cluster["category"]
        ),
    }


@app.get("/api/evidence")
def get_evidence(
    locality: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
):
    return search_evidence(locality=locality, category=category)


@app.post("/api/demo/reset")
def reset_demo_data(db: Session = Depends(get_db)):
    count = seed_demo_complaints(db, force_reset=True)
    return {
        "status": "reset_complete",
        "seeded_complaints": count,
        "message": f"Restored {count} synthetic Bhopal demo complaints.",
    }

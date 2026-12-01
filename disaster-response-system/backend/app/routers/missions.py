import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from fastapi.responses import FileResponse

from app.auth import apply_privacy_mask_to_coord, get_current_user_optional
from app.config import settings
from app.database import db_store, now_iso
from app.schemas import DamageAssessmentOut, MissionCreate, MissionOut, MissionUpdate
from app.services.damage_assessor import compute_damage_assessment
from app.services.report_generator import detections_to_csv, detections_to_geojson, generate_mission_pdf_report

router = APIRouter(prefix="/api/missions", tags=["Missions"])


def _mission_out(m: dict, user: Optional[dict]) -> MissionOut:
    lat, lon = apply_privacy_mask_to_coord(m["center_lat"], m["center_lon"], user, m.get("privacy_masked", False))
    det_count = sum(1 for d in db_store.detections.values() if d["mission_id"] == m["id"])
    med_count = sum(1 for a in db_store.media_assets.values() if a["mission_id"] == m["id"])
    return MissionOut(
        **{**m, "center_lat": lat, "center_lon": lon},
        detection_count=det_count,
        media_count=med_count,
    )


@router.get("", response_model=List[MissionOut])
def list_missions(
    disaster_type: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    search: Optional[str] = Query(default=None),
    user: Optional[dict] = Depends(get_current_user_optional),
):
    items = list(db_store.missions.values())
    if disaster_type and disaster_type != "All":
        items = [m for m in items if m["disaster_type"] == disaster_type]
    if status_filter and status_filter != "All":
        items = [m for m in items if m["status"] == status_filter]
    if search:
        q = search.lower()
        items = [
            m for m in items
            if q in m["title"].lower() or q in m["location_name"].lower() or q in m["mission_code"].lower()
        ]
    items.sort(key=lambda x: str(x["created_at"]), reverse=True)
    return [_mission_out(m, user) for m in items]


@router.post("", response_model=MissionOut, status_code=201)
def create_mission(payload: MissionCreate, user: Optional[dict] = Depends(get_current_user_optional)):
    mid = str(uuid.uuid4())
    code = f"MSN-2026-{len(db_store.missions) + 1:03d}"
    ts = now_iso()
    mission = {
        "id": mid,
        "mission_code": code,
        "title": payload.title,
        "disaster_type": payload.disaster_type,
        "location_name": payload.location_name,
        "center_lat": payload.center_lat,
        "center_lon": payload.center_lon,
        "affected_area_sq_km": 0.0,
        "status": "created",
        "severity": payload.severity,
        "progress_pct": 10,
        "description": payload.description,
        "privacy_masked": payload.privacy_masked,
        "created_at": ts,
        "updated_at": ts,
    }
    db_store.missions[mid] = mission
    actor = user["username"] if user else "operator_session"
    db_store.add_audit(actor, "CREATE_MISSION", "mission", mid, {"code": code, "type": payload.disaster_type})
    return _mission_out(mission, user)


@router.get("/{mission_id}", response_model=MissionOut)
def get_mission(mission_id: str, user: Optional[dict] = Depends(get_current_user_optional)):
    m = db_store.missions.get(mission_id)
    if not m:
        raise HTTPException(status_code=404, detail="Mission not found")
    return _mission_out(m, user)


@router.patch("/{mission_id}", response_model=MissionOut)
def update_mission(mission_id: str, payload: MissionUpdate, user: Optional[dict] = Depends(get_current_user_optional)):
    m = db_store.missions.get(mission_id)
    if not m:
        raise HTTPException(status_code=404, detail="Mission not found")
    for field in ("status", "severity", "progress_pct", "privacy_masked", "description"):
        val = getattr(payload, field)
        if val is not None:
            m[field] = val
    m["updated_at"] = now_iso()
    return _mission_out(m, user)


@router.get("/{mission_id}/damage", response_model=DamageAssessmentOut)
def get_or_compute_damage(mission_id: str):
    m = db_store.missions.get(mission_id)
    if not m:
        raise HTTPException(status_code=404, detail="Mission not found")
    existing = db_store.damage_assessments.get(mission_id)
    if existing:
        return DamageAssessmentOut(**existing)
    m_dets = [d for d in db_store.detections.values() if d["mission_id"] == mission_id]
    dmg = compute_damage_assessment(m, m_dets)
    db_store.damage_assessments[mission_id] = dmg
    return DamageAssessmentOut(**dmg)


@router.get("/{mission_id}/export/geojson")
def export_mission_geojson(mission_id: str, user: Optional[dict] = Depends(get_current_user_optional)):
    m = db_store.missions.get(mission_id)
    if not m:
        raise HTTPException(status_code=404, detail="Mission not found")
    dets = []
    for d in db_store.detections.values():
        if d["mission_id"] == mission_id:
            lat, lon = apply_privacy_mask_to_coord(d.get("latitude"), d.get("longitude"), user, m.get("privacy_masked", False))
            dets.append({**d, "latitude": lat, "longitude": lon})
    return detections_to_geojson(dets, m)


@router.get("/{mission_id}/export/csv")
def export_mission_csv(mission_id: str, user: Optional[dict] = Depends(get_current_user_optional)):
    m = db_store.missions.get(mission_id)
    if not m:
        raise HTTPException(status_code=404, detail="Mission not found")
    dets = []
    for d in db_store.detections.values():
        if d["mission_id"] == mission_id:
            lat, lon = apply_privacy_mask_to_coord(d.get("latitude"), d.get("longitude"), user, m.get("privacy_masked", False))
            dets.append({**d, "latitude": lat, "longitude": lon})
    csv_body = detections_to_csv(dets)
    return Response(
        content=csv_body,
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={m['mission_code']}_detections.csv"},
    )


@router.get("/{mission_id}/report.pdf")
def download_mission_pdf(mission_id: str):
    m = db_store.missions.get(mission_id)
    if not m:
        raise HTTPException(status_code=404, detail="Mission not found")
    dets = [d for d in db_store.detections.values() if d["mission_id"] == mission_id]
    dmg = db_store.damage_assessments.get(mission_id) or compute_damage_assessment(m, dets)
    agent_run = db_store.agent_runs.get(mission_id)
    pdf_path = settings.REPORT_DIR / f"{m['mission_code']}_assessment_report.pdf"
    generate_mission_pdf_report(pdf_path, m, dets, dmg, agent_run)
    return FileResponse(path=str(pdf_path), media_type="application/pdf", filename=pdf_path.name)

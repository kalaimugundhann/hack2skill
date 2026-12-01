from typing import Dict, List
from fastapi import APIRouter

from app.config import settings
from app.database import db_store
from app.schemas import DashboardSummaryOut, MissionOut
from app.services.detector import detector_service

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/summary", response_model=DashboardSummaryOut)
def get_dashboard_summary():
    missions = list(db_store.missions.values())
    detections = list(db_store.detections.values())
    resources = list(db_store.emergency_resources.values())

    total_area = round(sum(float(m.get("affected_area_sq_km", 0.0)) for m in missions), 2)
    detected_people = sum(1 for d in detections if d["object_class"] == "person")
    detected_vehicles = sum(1 for d in detections if d["object_class"] == "vehicle")
    damaged_buildings = sum(
        int(dmg.get("flood_affected_buildings", 0)) for dmg in db_store.damage_assessments.values()
    ) or sum(1 for d in detections if d["object_class"] in ("building", "damaged_infrastructure"))
    high_risk_zones = sum(
        int(dmg.get("high_risk_zones_count", 0)) for dmg in db_store.damage_assessments.values()
    ) or sum(1 for d in detections if d["risk_level"] in ("High", "Critical"))
    available_resources = sum(1 for r in resources if r["status"] == "available")

    risk_counts: Dict[str, int] = {"Low": 0, "Medium": 0, "High": 0, "Critical": 0}
    for d in detections:
        risk = d.get("risk_level", "Medium")
        risk_counts[risk] = risk_counts.get(risk, 0) + 1

    class_counts: Dict[str, int] = {}
    for d in detections:
        cls = d["object_class"]
        class_counts[cls] = class_counts.get(cls, 0) + 1

    status_counts: Dict[str, int] = {}
    for m in missions:
        st = m["status"]
        status_counts[st] = status_counts.get(st, 0) + 1

    recent: List[MissionOut] = []
    for m in sorted(missions, key=lambda x: str(x["updated_at"]), reverse=True)[:6]:
        m_det_count = sum(1 for d in detections if d["mission_id"] == m["id"])
        m_med_count = sum(1 for a in db_store.media_assets.values() if a["mission_id"] == m["id"])
        recent.append(MissionOut(**m, detection_count=m_det_count, media_count=m_med_count))

    return DashboardSummaryOut(
        total_missions=len(missions),
        affected_area_sq_km=total_area,
        detected_people=detected_people,
        detected_vehicles=detected_vehicles,
        damaged_buildings=damaged_buildings,
        high_risk_zones=high_risk_zones,
        available_emergency_resources=available_resources,
        risk_distribution=[{"name": k, "value": v} for k, v in risk_counts.items()],
        detection_breakdown=[{"category": k.replace("_", " ").title(), "count": v} for k, v in class_counts.items()],
        mission_status_counts=[{"status": k.title(), "count": v} for k, v in status_counts.items()],
        recent_missions=recent,
        storage_mode=db_store.storage_mode,
        ai_mode="live_yolo_v8" if detector_service.live_yolo_available else "demo_simulated",
    )

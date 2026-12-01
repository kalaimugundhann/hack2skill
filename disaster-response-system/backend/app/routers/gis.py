from typing import List, Optional
from fastapi import APIRouter, Depends, Query, Response
from pydantic import BaseModel

from app.auth import apply_privacy_mask_to_coord, get_current_user_optional
from app.database import db_store
from app.schemas import DetectionOut, EmergencyResourceOut
from app.services.georeferencer import compute_gsd_cm_per_px, haversine_meters, pixel_bbox_to_latlon
from app.services.report_generator import detections_to_csv, detections_to_geojson

router = APIRouter(prefix="/api/gis", tags=["GIS & Georeferencing"])


class GeoreferencePreviewRequest(BaseModel):
    bbox: List[float]
    image_width_px: int = 1280
    image_height_px: int = 720
    sensor_lat: Optional[float] = 26.1850
    sensor_lon: Optional[float] = 91.7450
    sensor_alt_m: Optional[float] = 120.0
    yaw_deg: float = 0.0
    pitch_deg: float = -90.0
    roll_deg: float = 0.0
    focal_length_mm: float = 24.0
    sensor_width_mm: float = 36.0


@router.post("/georeference-preview")
def georeference_preview(payload: GeoreferencePreviewRequest):
    gsd = compute_gsd_cm_per_px(
        payload.sensor_alt_m or 120.0,
        payload.focal_length_mm,
        payload.sensor_width_mm,
        payload.image_width_px,
    )
    geo = pixel_bbox_to_latlon(
        bbox=payload.bbox,
        image_width_px=payload.image_width_px,
        image_height_px=payload.image_height_px,
        sensor_lat=payload.sensor_lat,
        sensor_lon=payload.sensor_lon,
        sensor_alt_m=payload.sensor_alt_m,
        yaw_deg=payload.yaw_deg,
        pitch_deg=payload.pitch_deg,
        roll_deg=payload.roll_deg,
        focal_length_mm=payload.focal_length_mm,
        sensor_width_mm=payload.sensor_width_mm,
    )
    return {**geo, "gsd_cm_per_px": gsd}


@router.get("/detections", response_model=List[DetectionOut])
def list_detections(
    mission_id: Optional[str] = Query(default=None),
    object_class: Optional[str] = Query(default=None),
    risk_level: Optional[str] = Query(default=None),
    user: Optional[dict] = Depends(get_current_user_optional),
):
    items = list(db_store.detections.values())
    if mission_id:
        items = [d for d in items if d["mission_id"] == mission_id]
    if object_class and object_class != "All":
        items = [d for d in items if d["object_class"] == object_class]
    if risk_level and risk_level != "All":
        items = [d for d in items if d["risk_level"] == risk_level]

    out: List[DetectionOut] = []
    for d in items:
        m = db_store.missions.get(d["mission_id"], {})
        lat, lon = apply_privacy_mask_to_coord(d.get("latitude"), d.get("longitude"), user, m.get("privacy_masked", False))
        out.append(DetectionOut(**{**d, "latitude": lat, "longitude": lon}))
    return out


@router.get("/resources", response_model=List[EmergencyResourceOut])
def list_emergency_resources(
    near_lat: Optional[float] = Query(default=None),
    near_lon: Optional[float] = Query(default=None),
):
    items = []
    for r in db_store.emergency_resources.values():
        dist = None
        if near_lat is not None and near_lon is not None:
            dist = round(haversine_meters(near_lat, near_lon, r["latitude"], r["longitude"]) / 1000.0, 2)
        items.append(EmergencyResourceOut(**r, distance_km=dist))
    if near_lat is not None and near_lon is not None:
        items.sort(key=lambda x: x.distance_km or 0.0)
    return items


@router.get("/geojson")
def get_gis_geojson(
    mission_id: Optional[str] = Query(default=None),
    user: Optional[dict] = Depends(get_current_user_optional),
):
    items = list(db_store.detections.values())
    mission = db_store.missions.get(mission_id) if mission_id else None
    if mission_id:
        items = [d for d in items if d["mission_id"] == mission_id]
    masked = []
    for d in items:
        m = db_store.missions.get(d["mission_id"], {})
        lat, lon = apply_privacy_mask_to_coord(d.get("latitude"), d.get("longitude"), user, m.get("privacy_masked", False))
        masked.append({**d, "latitude": lat, "longitude": lon})
    return detections_to_geojson(masked, mission)


@router.get("/export/csv")
def export_all_csv(
    mission_id: Optional[str] = Query(default=None),
    user: Optional[dict] = Depends(get_current_user_optional),
):
    items = list(db_store.detections.values())
    if mission_id:
        items = [d for d in items if d["mission_id"] == mission_id]
    masked = []
    for d in items:
        m = db_store.missions.get(d["mission_id"], {})
        lat, lon = apply_privacy_mask_to_coord(d.get("latitude"), d.get("longitude"), user, m.get("privacy_masked", False))
        masked.append({**d, "latitude": lat, "longitude": lon})
    return Response(
        content=detections_to_csv(masked),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=georeferenced_detections.csv"},
    )

import shutil
import uuid
from pathlib import Path
from typing import Dict, List, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

from app.auth import get_current_user_optional
from app.config import settings
from app.database import db_store, now_iso
from app.schemas import DetectionOut, MediaAnalysisResponse, MediaAssetOut
from app.services.agents import run_agentic_response_pipeline
from app.services.damage_assessor import compute_damage_assessment
from app.services.detector import detector_service
from app.services.georeferencer import compute_gsd_cm_per_px, pixel_bbox_to_latlon
from app.services.media_processor import (
    extract_image_exif_gps,
    inspect_media,
    render_annotated_image,
    render_annotated_video,
)

router = APIRouter(prefix="/api/media", tags=["Media Analysis"])

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".mp4"}


@router.get("", response_model=List[MediaAssetOut])
def list_media(mission_id: Optional[str] = None):
    items = list(db_store.media_assets.values())
    if mission_id:
        items = [a for a in items if a["mission_id"] == mission_id]
    items.sort(key=lambda x: str(x["created_at"]), reverse=True)
    return [MediaAssetOut(**a) for a in items]


@router.post("/upload", response_model=MediaAnalysisResponse)
async def upload_and_analyze_media(
    mission_id: str = Form(...),
    media_type: str = Form("uav_image"),
    sensor_lat: Optional[float] = Form(None),
    sensor_lon: Optional[float] = Form(None),
    sensor_alt_m: Optional[float] = Form(120.0),
    yaw_deg: float = Form(0.0),
    pitch_deg: float = Form(-90.0),
    roll_deg: float = Form(0.0),
    focal_length_mm: float = Form(24.0),
    sensor_width_mm: float = Form(36.0),
    pii_redacted: bool = Form(True),
    file: UploadFile = File(...),
    user: Optional[dict] = Depends(get_current_user_optional),
):
    mission = db_store.missions.get(mission_id)
    if not mission:
        raise HTTPException(status_code=404, detail="Target mission not found")

    ext = Path(file.filename or "upload.jpg").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Unsupported format. Allowed: JPG, PNG, MP4.")

    is_video = ext == ".mp4"
    asset_id = str(uuid.uuid4())
    safe_name = f"{asset_id}{ext}"
    raw_path = settings.UPLOAD_DIR / safe_name

    with raw_path.open("wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    if raw_path.stat().st_size > settings.MAX_UPLOAD_MB * 1024 * 1024:
        raw_path.unlink(missing_ok=True)
        raise HTTPException(status_code=413, detail=f"File exceeds {settings.MAX_UPLOAD_MB} MB limit.")

    mission["status"] = "processing"
    mission["progress_pct"] = 35
    mission["updated_at"] = now_iso()

    try:
        meta = inspect_media(raw_path, is_video=is_video)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Media decode error: {exc}") from exc

    exif_gps = extract_image_exif_gps(raw_path) if not is_video else {"lat": None, "lon": None, "alt_m": None, "focal_length_mm": None}
    eff_lat = sensor_lat if sensor_lat is not None else exif_gps["lat"]
    eff_lon = sensor_lon if sensor_lon is not None else exif_gps["lon"]
    eff_alt = sensor_alt_m if sensor_alt_m is not None else (exif_gps["alt_m"] or 120.0)
    eff_focal = exif_gps["focal_length_mm"] or focal_length_mm
    has_verified_exif = exif_gps["lat"] is not None and exif_gps["lon"] is not None

    raw_dets, is_demo_mode, inference_mode, proc_ms = detector_service.detect_frame(
        meta["sample_frame"],
        disaster_type=mission["disaster_type"],
        confidence_threshold=settings.CONFIDENCE_THRESHOLD,
    )

    ts = now_iso()
    created_detections: List[Dict] = []
    base_idx = len(db_store.detections) + 1
    for i, raw in enumerate(raw_dets):
        geo = pixel_bbox_to_latlon(
            bbox=raw["bbox"],
            image_width_px=meta["width"],
            image_height_px=meta["height"],
            sensor_lat=eff_lat,
            sensor_lon=eff_lon,
            sensor_alt_m=eff_alt,
            yaw_deg=yaw_deg,
            pitch_deg=pitch_deg,
            roll_deg=roll_deg,
            focal_length_mm=eff_focal,
            sensor_width_mm=sensor_width_mm,
            fallback_lat=mission["center_lat"],
            fallback_lon=mission["center_lon"],
            has_verified_exif_gnss=has_verified_exif,
        )
        det_id = str(uuid.uuid4())
        det_record = {
            "id": det_id,
            "object_code": f"OBJ-{base_idx + i:03d}",
            "mission_id": mission_id,
            "media_id": asset_id,
            "object_class": raw["object_class"],
            "confidence": raw["confidence"],
            "bbox": raw["bbox"],
            "frame_index": 0,
            "latitude": geo["latitude"],
            "longitude": geo["longitude"],
            "location_source": geo["location_source"],
            "positional_uncertainty_m": geo["positional_uncertainty_m"],
            "risk_level": raw["risk_level"],
            "is_demo_prediction": raw["is_demo_prediction"],
            "detected_at": ts,
        }
        db_store.detections[det_id] = det_record
        created_detections.append(det_record)

    if is_video:
        annotated_name = f"ann_{asset_id}.mp4"
        annotated_path = settings.ANNOTATED_DIR / annotated_name
        render_annotated_video(raw_path, created_detections, annotated_path, is_demo_mode=is_demo_mode, pii_redacted=pii_redacted)
    else:
        annotated_name = f"ann_{asset_id}.jpg"
        annotated_path = settings.ANNOTATED_DIR / annotated_name
        render_annotated_image(meta["sample_frame"], created_detections, annotated_path, is_demo_mode=is_demo_mode, pii_redacted=pii_redacted)

    gsd = compute_gsd_cm_per_px(eff_alt, eff_focal, sensor_width_mm, meta["width"])
    asset_record = {
        "id": asset_id,
        "mission_id": mission_id,
        "filename": file.filename or safe_name,
        "media_type": "uav_video" if is_video else media_type,
        "mime_type": file.content_type or ("video/mp4" if is_video else "image/jpeg"),
        "file_url": f"/storage/uploads/{safe_name}",
        "annotated_url": f"/storage/annotated/{annotated_name}",
        "width_px": meta["width"],
        "height_px": meta["height"],
        "frame_count": meta["frame_count"],
        "sensor_lat": eff_lat,
        "sensor_lon": eff_lon,
        "sensor_alt_m": eff_alt,
        "yaw_deg": yaw_deg,
        "pitch_deg": pitch_deg,
        "roll_deg": roll_deg,
        "focal_length_mm": eff_focal,
        "sensor_width_mm": sensor_width_mm,
        "gsd_cm_per_px": gsd,
        "processing_status": "completed",
        "inference_mode": inference_mode,
        "processing_time_ms": proc_ms,
        "pii_redacted": pii_redacted,
        "created_at": ts,
    }
    db_store.media_assets[asset_id] = asset_record

    # Update mission damage assessment and agentic plan
    all_mission_dets = [d for d in db_store.detections.values() if d["mission_id"] == mission_id]
    all_mission_media = [a for a in db_store.media_assets.values() if a["mission_id"] == mission_id]
    dmg = compute_damage_assessment(mission, all_mission_dets)
    db_store.damage_assessments[mission_id] = dmg
    mission["affected_area_sq_km"] = dmg["flooded_area_sq_km"]
    mission["severity"] = dmg["overall_severity"]
    mission["status"] = "analyzed"
    mission["progress_pct"] = 90
    mission["updated_at"] = now_iso()

    agent_run = run_agentic_response_pipeline(
        mission=mission,
        media_assets=all_mission_media,
        detections=all_mission_dets,
        damage_assessment=dmg,
        emergency_resources=list(db_store.emergency_resources.values()),
    )
    db_store.agent_runs[mission_id] = agent_run
    mission["status"] = "completed"
    mission["progress_pct"] = 100

    class_counts: Dict[str, int] = {}
    for d in created_detections:
        class_counts[d["object_class"]] = class_counts.get(d["object_class"], 0) + 1

    actor = user["username"] if user else "operator_session"
    db_store.add_audit(actor, "UPLOAD_ANALYZE_MEDIA", "media_asset", asset_id, {"mission_id": mission_id, "mode": inference_mode})

    return MediaAnalysisResponse(
        media=MediaAssetOut(**asset_record),
        detections=[DetectionOut(**d) for d in created_detections],
        class_counts=class_counts,
        is_demo_mode=is_demo_mode,
        inference_notice=(
            "DEMO MODE ACTIVE: Detections generated using OpenCV heuristic/demo pipeline because live YOLO weights are not configured."
            if is_demo_mode
            else "LIVE AI DETECTION: Detections generated by YOLOv8 model weights."
        ),
    )

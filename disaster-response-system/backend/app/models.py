import uuid
from datetime import datetime, timezone
from geoalchemy2 import Geometry
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import DeclarativeBase


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class UserModel(Base):
    __tablename__ = "users"
    id = Column(UUID(as_uuid=False), primary_key=True, default=lambda: str(uuid.uuid4()))
    username = Column(String(64), unique=True, nullable=False)
    full_name = Column(String(128), nullable=False)
    email = Column(String(160), unique=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(32), nullable=False, default="analyst")
    organization = Column(String(128), default="NDMA Operations")
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)


class MissionModel(Base):
    __tablename__ = "missions"
    id = Column(UUID(as_uuid=False), primary_key=True, default=lambda: str(uuid.uuid4()))
    mission_code = Column(String(32), unique=True, nullable=False)
    title = Column(String(200), nullable=False)
    disaster_type = Column(String(32), nullable=False)
    location_name = Column(String(200), nullable=False)
    center_lat = Column(Float, nullable=False)
    center_lon = Column(Float, nullable=False)
    center_geom = Column(Geometry("POINT", srid=4326), nullable=True)
    affected_area_geom = Column(Geometry("POLYGON", srid=4326), nullable=True)
    affected_area_sq_km = Column(Float, default=0.0)
    status = Column(String(32), nullable=False, default="created")
    severity = Column(String(16), nullable=False, default="Medium")
    progress_pct = Column(Integer, nullable=False, default=0)
    description = Column(Text, nullable=True)
    privacy_masked = Column(Boolean, nullable=False, default=False)
    created_by = Column(UUID(as_uuid=False), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)


class MediaAssetModel(Base):
    __tablename__ = "media_assets"
    id = Column(UUID(as_uuid=False), primary_key=True, default=lambda: str(uuid.uuid4()))
    mission_id = Column(UUID(as_uuid=False), ForeignKey("missions.id", ondelete="CASCADE"), nullable=False)
    filename = Column(String(255), nullable=False)
    media_type = Column(String(24), nullable=False)
    mime_type = Column(String(64), nullable=False)
    file_path = Column(Text, nullable=False)
    annotated_path = Column(Text, nullable=True)
    width_px = Column(Integer, nullable=True)
    height_px = Column(Integer, nullable=True)
    frame_count = Column(Integer, default=1)
    sensor_lat = Column(Float, nullable=True)
    sensor_lon = Column(Float, nullable=True)
    sensor_alt_m = Column(Float, nullable=True)
    yaw_deg = Column(Float, default=0.0)
    pitch_deg = Column(Float, default=-90.0)
    roll_deg = Column(Float, default=0.0)
    focal_length_mm = Column(Float, default=24.0)
    sensor_width_mm = Column(Float, default=36.0)
    gsd_cm_per_px = Column(Float, nullable=True)
    processing_status = Column(String(24), nullable=False, default="queued")
    inference_mode = Column(String(32), nullable=False, default="demo_simulated")
    processing_time_ms = Column(Float, nullable=True)
    pii_redacted = Column(Boolean, nullable=False, default=False)
    captured_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)


class DetectionModel(Base):
    __tablename__ = "detections"
    id = Column(UUID(as_uuid=False), primary_key=True, default=lambda: str(uuid.uuid4()))
    object_code = Column(String(40), nullable=False)
    mission_id = Column(UUID(as_uuid=False), ForeignKey("missions.id", ondelete="CASCADE"), nullable=False)
    media_id = Column(UUID(as_uuid=False), ForeignKey("media_assets.id", ondelete="CASCADE"), nullable=True)
    object_class = Column(String(64), nullable=False)
    confidence = Column(Float, nullable=False)
    bbox_x1 = Column(Float, nullable=False)
    bbox_y1 = Column(Float, nullable=False)
    bbox_x2 = Column(Float, nullable=False)
    bbox_y2 = Column(Float, nullable=False)
    frame_index = Column(Integer, default=0)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    geom = Column(Geometry("POINT", srid=4326), nullable=True)
    location_source = Column(String(32), nullable=False, default="estimated_from_uav_pose")
    positional_uncertainty_m = Column(Float, nullable=True)
    risk_level = Column(String(16), nullable=False, default="Medium")
    is_demo_prediction = Column(Boolean, nullable=False, default=True)
    detected_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)


class DamageAssessmentModel(Base):
    __tablename__ = "damage_assessments"
    id = Column(UUID(as_uuid=False), primary_key=True, default=lambda: str(uuid.uuid4()))
    mission_id = Column(UUID(as_uuid=False), ForeignKey("missions.id", ondelete="CASCADE"), nullable=False)
    overall_severity = Column(String(16), nullable=False)
    flooded_area_sq_km = Column(Float, nullable=False, default=0.0)
    flood_affected_buildings = Column(Integer, nullable=False, default=0)
    damaged_infrastructure_count = Column(Integer, nullable=False, default=0)
    blocked_roads_count = Column(Integer, nullable=False, default=0)
    people_in_affected_zones = Column(Integer, nullable=False, default=0)
    flood_affected_vehicles = Column(Integer, nullable=False, default=0)
    high_risk_zones_count = Column(Integer, nullable=False, default=0)
    impact_summary = Column(Text, nullable=False)
    zone_breakdown = Column(JSONB, nullable=False, default=list)
    road_network_status = Column(JSONB, nullable=False, default=list)
    is_demo_assessment = Column(Boolean, nullable=False, default=True)
    assessed_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)


class EmergencyResourceModel(Base):
    __tablename__ = "emergency_resources"
    id = Column(UUID(as_uuid=False), primary_key=True, default=lambda: str(uuid.uuid4()))
    resource_code = Column(String(32), unique=True, nullable=False)
    name = Column(String(160), nullable=False)
    resource_type = Column(String(32), nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    geom = Column(Geometry("POINT", srid=4326), nullable=True)
    capacity = Column(Integer, default=0)
    available_units = Column(Integer, default=0)
    status = Column(String(24), nullable=False, default="available")
    contact_info = Column(String(120), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)


class AgentRunModel(Base):
    __tablename__ = "agent_runs"
    id = Column(UUID(as_uuid=False), primary_key=True, default=lambda: str(uuid.uuid4()))
    mission_id = Column(UUID(as_uuid=False), ForeignKey("missions.id", ondelete="CASCADE"), nullable=False)
    pipeline_status = Column(String(24), nullable=False, default="completed")
    agent_steps = Column(JSONB, nullable=False, default=list)
    recommendations = Column(JSONB, nullable=False, default=list)
    uncertainties = Column(JSONB, nullable=False, default=list)
    execution_time_ms = Column(Float, default=0.0)
    is_demo_run = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)


class EvaluationRunModel(Base):
    __tablename__ = "evaluation_runs"
    id = Column(UUID(as_uuid=False), primary_key=True, default=lambda: str(uuid.uuid4()))
    mission_id = Column(UUID(as_uuid=False), ForeignKey("missions.id", ondelete="SET NULL"), nullable=True)
    dataset_name = Column(String(160), nullable=False)
    ground_truth_verified = Column(Boolean, nullable=False, default=False)
    precision_score = Column(Float, nullable=True)
    recall_score = Column(Float, nullable=True)
    f1_score = Column(Float, nullable=True)
    georeferencing_accuracy_pct = Column(Float, nullable=True)
    mean_positional_error_m = Column(Float, nullable=True)
    target_error_m = Column(Float, nullable=False, default=10.0)
    meets_target = Column(Boolean, nullable=True)
    avg_processing_time_ms = Column(Float, nullable=True)
    avg_model_confidence = Column(Float, nullable=True)
    sample_count = Column(Integer, nullable=False, default=0)
    notes = Column(Text, nullable=True)
    evaluated_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)

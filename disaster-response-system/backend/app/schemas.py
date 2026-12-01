from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field

DisasterType = Literal["Flood", "Earthquake", "Landslide", "Cyclone", "Forest Fire"]
SeverityLevel = Literal["Low", "Medium", "High", "Critical"]
MissionStatus = Literal["created", "uploading", "processing", "analyzed", "completed", "failed"]
UserRole = Literal["admin", "coordinator", "analyst", "responder", "viewer"]
MediaType = Literal["satellite_image", "uav_image", "uav_video"]
LocationSource = Literal[
    "verified_gnss",
    "estimated_from_uav_pose",
    "estimated_from_mission_center",
    "unavailable",
]


# --- Auth ---
class LoginRequest(BaseModel):
    username: str
    password: str


class UserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=64)
    full_name: str = Field(..., min_length=2, max_length=128)
    email: str
    password: str = Field(..., min_length=6)
    role: UserRole = "analyst"
    organization: str = "NDMA Operations"


class UserOut(BaseModel):
    id: str
    username: str
    full_name: str
    email: str
    role: UserRole
    organization: str
    is_active: bool
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# --- Missions ---
class MissionCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    disaster_type: DisasterType
    location_name: str = Field(..., min_length=2, max_length=200)
    center_lat: float = Field(..., ge=-90.0, le=90.0)
    center_lon: float = Field(..., ge=-180.0, le=180.0)
    description: Optional[str] = None
    severity: SeverityLevel = "Medium"
    privacy_masked: bool = False


class MissionUpdate(BaseModel):
    status: Optional[MissionStatus] = None
    severity: Optional[SeverityLevel] = None
    progress_pct: Optional[int] = Field(default=None, ge=0, le=100)
    privacy_masked: Optional[bool] = None
    description: Optional[str] = None


class MissionOut(BaseModel):
    id: str
    mission_code: str
    title: str
    disaster_type: DisasterType
    location_name: str
    center_lat: float
    center_lon: float
    affected_area_sq_km: float
    status: MissionStatus
    severity: SeverityLevel
    progress_pct: int
    description: Optional[str] = None
    privacy_masked: bool
    created_at: datetime
    updated_at: datetime
    detection_count: int = 0
    media_count: int = 0


# --- Media & Georeferencing Metadata ---
class CameraIntrinsics(BaseModel):
    sensor_lat: Optional[float] = Field(default=None, ge=-90.0, le=90.0)
    sensor_lon: Optional[float] = Field(default=None, ge=-180.0, le=180.0)
    sensor_alt_m: Optional[float] = Field(default=120.0, ge=5.0, le=800000.0)
    yaw_deg: float = Field(default=0.0, ge=-360.0, le=360.0)
    pitch_deg: float = Field(default=-90.0, ge=-90.0, le=0.0)
    roll_deg: float = Field(default=0.0, ge=-45.0, le=45.0)
    focal_length_mm: float = Field(default=24.0, gt=1.0, le=1000.0)
    sensor_width_mm: float = Field(default=36.0, gt=1.0, le=100.0)


class MediaAssetOut(BaseModel):
    id: str
    mission_id: str
    filename: str
    media_type: MediaType
    mime_type: str
    file_url: str
    annotated_url: Optional[str] = None
    width_px: Optional[int] = None
    height_px: Optional[int] = None
    frame_count: int = 1
    sensor_lat: Optional[float] = None
    sensor_lon: Optional[float] = None
    sensor_alt_m: Optional[float] = None
    yaw_deg: float = 0.0
    pitch_deg: float = -90.0
    roll_deg: float = 0.0
    focal_length_mm: float = 24.0
    sensor_width_mm: float = 36.0
    gsd_cm_per_px: Optional[float] = None
    processing_status: str
    inference_mode: str
    processing_time_ms: Optional[float] = None
    pii_redacted: bool = False
    created_at: datetime


# --- Detections ---
class DetectionOut(BaseModel):
    id: str
    object_code: str
    mission_id: str
    media_id: Optional[str] = None
    object_class: str
    confidence: float
    bbox: List[float]  # [x1, y1, x2, y2] in pixel coordinates
    frame_index: int = 0
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    location_source: LocationSource
    positional_uncertainty_m: Optional[float] = None
    risk_level: SeverityLevel
    is_demo_prediction: bool
    detected_at: datetime


class MediaAnalysisResponse(BaseModel):
    media: MediaAssetOut
    detections: List[DetectionOut]
    class_counts: Dict[str, int]
    is_demo_mode: bool
    inference_notice: str


# --- Damage Assessment ---
class ZoneDamageItem(BaseModel):
    zone_id: str
    zone_name: str
    severity: SeverityLevel
    flood_depth_est_m: Optional[float] = None
    affected_buildings: int
    affected_people: int
    affected_vehicles: int
    blocked_roads: int
    area_sq_km: float


class RoadStatusItem(BaseModel):
    road_id: str
    road_name: str
    status: Literal["accessible", "partially_blocked", "blocked_by_flood", "structurally_damaged"]
    coordinates: List[List[float]]  # [[lat, lon], ...]
    notes: str


class DamageAssessmentOut(BaseModel):
    id: str
    mission_id: str
    overall_severity: SeverityLevel
    flooded_area_sq_km: float
    flood_affected_buildings: int
    damaged_infrastructure_count: int
    blocked_roads_count: int
    people_in_affected_zones: int
    flood_affected_vehicles: int
    high_risk_zones_count: int
    impact_summary: str
    zone_breakdown: List[ZoneDamageItem]
    road_network_status: List[RoadStatusItem]
    is_demo_assessment: bool
    assessed_at: datetime


# --- Emergency Resources ---
class EmergencyResourceOut(BaseModel):
    id: str
    resource_code: str
    name: str
    resource_type: Literal["hospital", "shelter", "rescue_team", "supply_depot", "helipad"]
    latitude: float
    longitude: float
    capacity: int
    available_units: int
    status: Literal["available", "deployed", "full", "offline"]
    contact_info: Optional[str] = None
    distance_km: Optional[float] = None


# --- Agentic AI Planning ---
class AgentStepOut(BaseModel):
    agent_number: int
    agent_name: str
    role: str
    status: Literal["completed", "completed_with_uncertainties", "skipped"]
    summary: str
    evidence: List[str]
    uncertainties: List[str]
    metrics: Dict[str, Any] = {}


class AgentRecommendationOut(BaseModel):
    id: str
    priority: SeverityLevel
    title: str
    action: str
    target_zone: str
    supporting_evidence: List[str]
    uncertainties: List[str]
    recommended_resources: List[str]


class AgentPlanResponse(BaseModel):
    run_id: str
    mission_id: str
    pipeline_status: str
    execution_time_ms: float
    is_demo_run: bool
    notice: str
    agent_steps: List[AgentStepOut]
    recommendations: List[AgentRecommendationOut]
    global_uncertainties: List[str]
    created_at: datetime


# --- Evaluation ---
class EvaluationRunOut(BaseModel):
    id: str
    mission_id: Optional[str] = None
    dataset_name: str
    ground_truth_verified: bool
    precision_score: Optional[float] = None
    recall_score: Optional[float] = None
    f1_score: Optional[float] = None
    georeferencing_accuracy_pct: Optional[float] = None
    mean_positional_error_m: Optional[float] = None
    target_error_m: float = 10.0
    meets_target: Optional[bool] = None
    avg_processing_time_ms: Optional[float] = None
    avg_model_confidence: Optional[float] = None
    sample_count: int
    notes: str
    evaluated_at: datetime


# --- Dashboard ---
class DashboardSummaryOut(BaseModel):
    total_missions: int
    affected_area_sq_km: float
    detected_people: int
    detected_vehicles: int
    damaged_buildings: int
    high_risk_zones: int
    available_emergency_resources: int
    risk_distribution: List[Dict[str, Any]]
    detection_breakdown: List[Dict[str, Any]]
    mission_status_counts: List[Dict[str, Any]]
    recent_missions: List[MissionOut]
    storage_mode: str
    ai_mode: str

export type DisasterType = 'Flood' | 'Earthquake' | 'Landslide' | 'Cyclone' | 'Forest Fire';
export type SeverityLevel = 'Low' | 'Medium' | 'High' | 'Critical';
export type MissionStatus = 'created' | 'uploading' | 'processing' | 'analyzed' | 'completed' | 'failed';
export type UserRole = 'admin' | 'coordinator' | 'analyst' | 'responder' | 'viewer';
export type MediaType = 'satellite_image' | 'uav_image' | 'uav_video';
export type LocationSource =
  | 'verified_gnss'
  | 'estimated_from_uav_pose'
  | 'estimated_from_mission_center'
  | 'unavailable';

export type NavTab =
  | 'dashboard'
  | 'media'
  | 'georeferencing'
  | 'damage'
  | 'gis'
  | 'agents'
  | 'missions'
  | 'reports'
  | 'evaluation'
  | 'admin';

export interface User {
  id: string;
  username: string;
  full_name: string;
  email: string;
  role: UserRole;
  organization: string;
  is_active: boolean;
  created_at: string;
}

export interface Mission {
  id: string;
  mission_code: string;
  title: string;
  disaster_type: DisasterType;
  location_name: string;
  center_lat: number;
  center_lon: number;
  affected_area_sq_km: number;
  status: MissionStatus;
  severity: SeverityLevel;
  progress_pct: number;
  description?: string | null;
  privacy_masked: boolean;
  created_at: string;
  updated_at: string;
  detection_count: number;
  media_count: number;
}

export interface MediaAsset {
  id: string;
  mission_id: string;
  filename: string;
  media_type: MediaType;
  mime_type: string;
  file_url: string;
  annotated_url?: string | null;
  width_px?: number | null;
  height_px?: number | null;
  frame_count: number;
  sensor_lat?: number | null;
  sensor_lon?: number | null;
  sensor_alt_m?: number | null;
  yaw_deg: number;
  pitch_deg: number;
  roll_deg: number;
  focal_length_mm: number;
  sensor_width_mm: number;
  gsd_cm_per_px?: number | null;
  processing_status: string;
  inference_mode: string;
  processing_time_ms?: number | null;
  pii_redacted: boolean;
  created_at: string;
}

export interface DetectionRecord {
  id: string;
  object_code: string;
  mission_id: string;
  media_id?: string | null;
  object_class: string;
  confidence: number;
  bbox: [number, number, number, number];
  frame_index: number;
  latitude?: number | null;
  longitude?: number | null;
  location_source: LocationSource;
  positional_uncertainty_m?: number | null;
  risk_level: SeverityLevel;
  is_demo_prediction: boolean;
  detected_at: string;
}

export interface MediaAnalysisResponse {
  media: MediaAsset;
  detections: DetectionRecord[];
  class_counts: Record<string, number>;
  is_demo_mode: boolean;
  inference_notice: string;
}

export interface ZoneDamageItem {
  zone_id: string;
  zone_name: string;
  severity: SeverityLevel;
  flood_depth_est_m?: number | null;
  affected_buildings: number;
  affected_people: number;
  affected_vehicles: number;
  blocked_roads: number;
  area_sq_km: number;
}

export interface RoadStatusItem {
  road_id: string;
  road_name: string;
  status: 'accessible' | 'partially_blocked' | 'blocked_by_flood' | 'structurally_damaged';
  coordinates: [number, number][];
  notes: string;
}

export interface DamageAssessment {
  id: string;
  mission_id: string;
  overall_severity: SeverityLevel;
  flooded_area_sq_km: number;
  flood_affected_buildings: number;
  damaged_infrastructure_count: number;
  blocked_roads_count: number;
  people_in_affected_zones: number;
  flood_affected_vehicles: number;
  high_risk_zones_count: number;
  impact_summary: string;
  zone_breakdown: ZoneDamageItem[];
  road_network_status: RoadStatusItem[];
  is_demo_assessment: boolean;
  assessed_at: string;
}

export interface EmergencyResource {
  id: string;
  resource_code: string;
  name: string;
  resource_type: 'hospital' | 'shelter' | 'rescue_team' | 'supply_depot' | 'helipad';
  latitude: number;
  longitude: number;
  capacity: number;
  available_units: number;
  status: 'available' | 'deployed' | 'full' | 'offline';
  contact_info?: string | null;
  distance_km?: number | null;
}

export interface AgentStep {
  agent_number: number;
  agent_name: string;
  role: string;
  status: 'completed' | 'completed_with_uncertainties' | 'skipped';
  summary: string;
  evidence: string[];
  uncertainties: string[];
  metrics: Record<string, unknown>;
}

export interface AgentRecommendation {
  id: string;
  priority: SeverityLevel;
  title: string;
  action: string;
  target_zone: string;
  supporting_evidence: string[];
  uncertainties: string[];
  recommended_resources: string[];
}

export interface AgentPlanResponse {
  run_id: string;
  mission_id: string;
  pipeline_status: string;
  execution_time_ms: number;
  is_demo_run: boolean;
  notice: string;
  agent_steps: AgentStep[];
  recommendations: AgentRecommendation[];
  global_uncertainties: string[];
  created_at: string;
}

export interface EvaluationRun {
  id: string;
  mission_id?: string | null;
  dataset_name: string;
  ground_truth_verified: boolean;
  precision_score?: number | null;
  recall_score?: number | null;
  f1_score?: number | null;
  georeferencing_accuracy_pct?: number | null;
  mean_positional_error_m?: number | null;
  target_error_m: number;
  meets_target?: boolean | null;
  avg_processing_time_ms?: number | null;
  avg_model_confidence?: number | null;
  sample_count: number;
  notes: string;
  evaluated_at: string;
}

export interface DashboardSummary {
  total_missions: number;
  affected_area_sq_km: number;
  detected_people: number;
  detected_vehicles: number;
  damaged_buildings: number;
  high_risk_zones: number;
  available_emergency_resources: number;
  risk_distribution: { name: string; value: number }[];
  detection_breakdown: { category: string; count: number }[];
  mission_status_counts: { status: string; count: number }[];
  recent_missions: Mission[];
  storage_mode: string;
  ai_mode: string;
}

export interface PrivacySettings {
  enable_pii_redaction: boolean;
  public_coordinate_decimals: number;
  mask_viewer_coordinates: boolean;
}

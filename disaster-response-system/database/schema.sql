-- PostgreSQL + PostGIS Schema for Agentic AI Disaster Assessment & Response System
-- Enable PostGIS extension
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Users & Role-Based Access Control
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(64) UNIQUE NOT NULL,
    full_name VARCHAR(128) NOT NULL,
    email VARCHAR(160) UNIQUE NOT NULL,
    hashed_password VARCHAR(255) NOT NULL,
    role VARCHAR(32) NOT NULL CHECK (role IN ('admin', 'coordinator', 'analyst', 'responder', 'viewer')),
    organization VARCHAR(128) DEFAULT 'NDMA Operations',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Disaster Missions
CREATE TABLE IF NOT EXISTS missions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mission_code VARCHAR(32) UNIQUE NOT NULL,
    title VARCHAR(200) NOT NULL,
    disaster_type VARCHAR(32) NOT NULL CHECK (disaster_type IN ('Flood', 'Earthquake', 'Landslide', 'Cyclone', 'Forest Fire')),
    location_name VARCHAR(200) NOT NULL,
    center_lat DOUBLE PRECISION NOT NULL,
    center_lon DOUBLE PRECISION NOT NULL,
    center_geom GEOMETRY(Point, 4326),
    affected_area_geom GEOMETRY(Polygon, 4326),
    affected_area_sq_km DOUBLE PRECISION DEFAULT 0.0,
    status VARCHAR(32) NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'uploading', 'processing', 'analyzed', 'completed', 'failed')),
    severity VARCHAR(16) NOT NULL DEFAULT 'Medium' CHECK (severity IN ('Low', 'Medium', 'High', 'Critical')),
    progress_pct INTEGER NOT NULL DEFAULT 0 CHECK (progress_pct >= 0 AND progress_pct <= 100),
    description TEXT,
    privacy_masked BOOLEAN NOT NULL DEFAULT FALSE,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_missions_center_geom ON missions USING GIST (center_geom);
CREATE INDEX IF NOT EXISTS idx_missions_area_geom ON missions USING GIST (affected_area_geom);

-- 3. Uploaded Satellite / UAV Media Assets
CREATE TABLE IF NOT EXISTS media_assets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mission_id UUID NOT NULL REFERENCES missions(id) ON DELETE CASCADE,
    filename VARCHAR(255) NOT NULL,
    media_type VARCHAR(24) NOT NULL CHECK (media_type IN ('satellite_image', 'uav_image', 'uav_video')),
    mime_type VARCHAR(64) NOT NULL,
    file_path TEXT NOT NULL,
    annotated_path TEXT,
    width_px INTEGER,
    height_px INTEGER,
    frame_count INTEGER DEFAULT 1,
    -- UAV GNSS & Camera Metadata for Georeferencing
    sensor_lat DOUBLE PRECISION,
    sensor_lon DOUBLE PRECISION,
    sensor_alt_m DOUBLE PRECISION,
    yaw_deg DOUBLE PRECISION DEFAULT 0.0,
    pitch_deg DOUBLE PRECISION DEFAULT -90.0,
    roll_deg DOUBLE PRECISION DEFAULT 0.0,
    focal_length_mm DOUBLE PRECISION DEFAULT 24.0,
    sensor_width_mm DOUBLE PRECISION DEFAULT 36.0,
    gsd_cm_per_px DOUBLE PRECISION,
    -- Processing Status
    processing_status VARCHAR(24) NOT NULL DEFAULT 'queued' CHECK (processing_status IN ('queued', 'processing', 'completed', 'failed')),
    inference_mode VARCHAR(32) NOT NULL DEFAULT 'demo_simulated',
    processing_time_ms DOUBLE PRECISION,
    pii_redacted BOOLEAN NOT NULL DEFAULT FALSE,
    captured_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Georeferenced AI Object Detections
CREATE TABLE IF NOT EXISTS detections (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    object_code VARCHAR(40) NOT NULL,
    mission_id UUID NOT NULL REFERENCES missions(id) ON DELETE CASCADE,
    media_id UUID REFERENCES media_assets(id) ON DELETE CASCADE,
    object_class VARCHAR(64) NOT NULL,
    confidence DOUBLE PRECISION NOT NULL CHECK (confidence >= 0.0 AND confidence <= 1.0),
    bbox_x1 DOUBLE PRECISION NOT NULL,
    bbox_y1 DOUBLE PRECISION NOT NULL,
    bbox_x2 DOUBLE PRECISION NOT NULL,
    bbox_y2 DOUBLE PRECISION NOT NULL,
    frame_index INTEGER DEFAULT 0,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    geom GEOMETRY(Point, 4326),
    location_source VARCHAR(32) NOT NULL DEFAULT 'estimated_from_uav_pose'
        CHECK (location_source IN ('verified_gnss', 'estimated_from_uav_pose', 'estimated_from_mission_center', 'unavailable')),
    positional_uncertainty_m DOUBLE PRECISION,
    risk_level VARCHAR(16) NOT NULL DEFAULT 'Medium' CHECK (risk_level IN ('Low', 'Medium', 'High', 'Critical')),
    is_demo_prediction BOOLEAN NOT NULL DEFAULT TRUE,
    detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_detections_geom ON detections USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_detections_mission ON detections (mission_id);

-- 5. Disaster Damage Assessments
CREATE TABLE IF NOT EXISTS damage_assessments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mission_id UUID NOT NULL REFERENCES missions(id) ON DELETE CASCADE,
    overall_severity VARCHAR(16) NOT NULL CHECK (overall_severity IN ('Low', 'Medium', 'High', 'Critical')),
    flooded_area_sq_km DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    flood_affected_buildings INTEGER NOT NULL DEFAULT 0,
    damaged_infrastructure_count INTEGER NOT NULL DEFAULT 0,
    blocked_roads_count INTEGER NOT NULL DEFAULT 0,
    people_in_affected_zones INTEGER NOT NULL DEFAULT 0,
    flood_affected_vehicles INTEGER NOT NULL DEFAULT 0,
    high_risk_zones_count INTEGER NOT NULL DEFAULT 0,
    impact_summary TEXT NOT NULL,
    zone_breakdown JSONB NOT NULL DEFAULT '[]'::jsonb,
    road_network_status JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_demo_assessment BOOLEAN NOT NULL DEFAULT TRUE,
    assessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Emergency Resources & Infrastructure (Hospitals, Shelters, NDRF Teams)
CREATE TABLE IF NOT EXISTS emergency_resources (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    resource_code VARCHAR(32) UNIQUE NOT NULL,
    name VARCHAR(160) NOT NULL,
    resource_type VARCHAR(32) NOT NULL CHECK (resource_type IN ('hospital', 'shelter', 'rescue_team', 'supply_depot', 'helipad')),
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    geom GEOMETRY(Point, 4326),
    capacity INTEGER DEFAULT 0,
    available_units INTEGER DEFAULT 0,
    status VARCHAR(24) NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'deployed', 'full', 'offline')),
    contact_info VARCHAR(120),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_resources_geom ON emergency_resources USING GIST (geom);

-- 7. Agentic AI Workflow Runs & Recommendations
CREATE TABLE IF NOT EXISTS agent_runs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mission_id UUID NOT NULL REFERENCES missions(id) ON DELETE CASCADE,
    pipeline_status VARCHAR(24) NOT NULL DEFAULT 'completed',
    agent_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
    recommendations JSONB NOT NULL DEFAULT '[]'::jsonb,
    uncertainties JSONB NOT NULL DEFAULT '[]'::jsonb,
    execution_time_ms DOUBLE PRECISION DEFAULT 0.0,
    is_demo_run BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Ground-Truth Accuracy & Evaluation Records
CREATE TABLE IF NOT EXISTS evaluation_runs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mission_id UUID REFERENCES missions(id) ON DELETE SET NULL,
    dataset_name VARCHAR(160) NOT NULL,
    ground_truth_verified BOOLEAN NOT NULL DEFAULT FALSE,
    precision_score DOUBLE PRECISION,
    recall_score DOUBLE PRECISION,
    f1_score DOUBLE PRECISION,
    georeferencing_accuracy_pct DOUBLE PRECISION,
    mean_positional_error_m DOUBLE PRECISION,
    target_error_m DOUBLE PRECISION NOT NULL DEFAULT 10.0,
    meets_target BOOLEAN,
    avg_processing_time_ms DOUBLE PRECISION,
    avg_model_confidence DOUBLE PRECISION,
    sample_count INTEGER NOT NULL DEFAULT 0,
    notes TEXT,
    evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Audit & Privacy Access Log
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    actor_username VARCHAR(64) NOT NULL,
    action VARCHAR(120) NOT NULL,
    resource_type VARCHAR(64) NOT NULL,
    resource_id VARCHAR(64),
    details JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

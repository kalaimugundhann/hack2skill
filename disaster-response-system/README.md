# NDMA-ISRO DRISHTI — Agentic AI-Powered Disaster Assessment & Response System

A full-stack geospatial and computer-vision disaster intelligence web application combining **satellite/UAV imagery & video analysis**, **pinhole camera georeferencing**, **AI damage assessment**, **interactive Leaflet/OpenStreetMap GIS**, and a **5-agent explainable response planning workflow**.

---

## Architecture Overview

1. **Frontend (`frontend/`)**: React 18 + TypeScript + Tailwind CSS + Lucide Icons + Recharts + Leaflet (OpenStreetMap & Satellite layers + GeoJSON).
2. **Backend (`backend/`)**: Python FastAPI + REST API + OpenCV + YOLOv8 (optional live weights with clearly labeled Demo CV fallback) + ReportLab PDF/CSV/GeoJSON exports.
3. **Database (`database/`)**: PostgreSQL 16 + PostGIS 3.4 schema (`schema.sql` + `seed.sql`), with an automatic `in_memory_fallback` mode in `DataStore` when running locally without PostgreSQL.
4. **Sample Datasets (`sample_data/`)**: Sample flood GeoJSON polygons, UAV telemetry/intrinsics JSON, synthetic benchmark ground-truth evaluation fixture (`ground_truth_eval.json`), and `generate_sample_media.py` to generate JPG/PNG/MP4 test media.

---

## 5-Agent Workflow

1. **Agent 1 — Image Analysis Agent**: Runs OpenCV + YOLO (or clearly tagged Demo CV heuristic mode) on uploaded JPG/PNG/MP4 media.
2. **Agent 2 — Geospatial Agent**: Projects bounding boxes into WGS84 coordinates using UAV GNSS, altitude, yaw/pitch/roll, and camera intrinsics, reporting `location_source` (`verified_gnss`, `estimated_from_uav_pose`, `estimated_from_mission_center`, or `unavailable`).
3. **Agent 3 — Damage Assessment Agent**: Quantifies affected buildings, blocked roads, damaged infrastructure, and people/vehicles in impact zones (`Low`, `Medium`, `High`, `Critical`).
4. **Agent 4 — Risk Assessment Agent**: Ranks operational zones by population exposure, damage severity, and road accessibility.
5. **Agent 5 — Emergency Response Planning Agent**: Matches nearby hospitals, relief shelters, and rescue units using Haversine distance, outputting recommendations with supporting evidence and explicit uncertainty flags.

---

## Quick Start

### Option A: Docker Compose (Recommended — Includes PostgreSQL + PostGIS)

```bash
cp .env.example .env
docker compose up --build
```

- Frontend: `http://localhost:5173`
- Backend Swagger Docs: `http://localhost:8000/docs`
- PostgreSQL + PostGIS: `localhost:5432` (database `disaster_gis`)

---

### Option B: Local Manual Setup (Without Docker)

#### 1. Database (Optional — Backend falls back to in-memory demo store if PostgreSQL is absent)
```bash
createdb disaster_gis
psql -d disaster_gis -f database/schema.sql
psql -d disaster_gis -f database/seed.sql
```

#### 2. Backend (FastAPI)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

To enable real YOLOv8 weights instead of Demo Mode:
1. Install `ultralytics` (`pip install ultralytics`)
2. Place weights (e.g., `yolov8n.pt` or custom disaster weights) and set in `backend/.env`:
   ```env
   FORCE_DEMO_AI_MODE=false
   YOLO_MODEL_PATH=./yolov8n.pt
   ```

#### 3. Generate Sample Test Images & Video (Optional)
```bash
python3 sample_data/generate_sample_media.py
```
Outputs `sample_uav_flood.jpg`, `sample_satellite_flood.png`, and `sample_uav_flyover.mp4` into `sample_data/generated/`.

#### 4. Frontend (React + Vite + TypeScript)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

---

## Demo RBAC Accounts

All seeded accounts use password **`Drishti@2026`**:
- `admin` (`admin` role) — Full system, user, and privacy policy access
- `coordinator` (`coordinator` role) — Mission and dispatch oversight
- `analyst` (`analyst` role) — Satellite/UAV upload and georeferencing
- `responder` (`responder` role) — Field GIS and routing
- `viewer` (`viewer` role) — Public liaison view (coordinates coarsened when privacy masking is enabled)

---

## Transparency, Ground Truth & Privacy Notes

- **Demo Mode Labeling**: When live YOLO weights are absent, detections are tagged `is_demo_prediction: true` and `inference_mode: "demo_simulated"`. If the backend is offline, the frontend operates in an explicit `Offline Browser Demo Mode`.
- **Georeferencing Honesty**: Every detection displays whether its coordinates came from `verified_gnss`, `estimated_from_uav_pose`, `estimated_from_mission_center`, or are `unavailable`.
- **Evaluation Accuracy**: Target mean positional error is `<= 10.0 m`. Metrics on the Evaluation page are only populated when measured against `sample_data/ground_truth_eval.json` (which is explicitly marked as a controlled synthetic benchmark fixture until replaced with RTK field survey checkpoints).
- **Privacy Protection**: Supports optional face/plate Gaussian redaction on uploaded imagery/videos and role-based coordinate precision coarsening.

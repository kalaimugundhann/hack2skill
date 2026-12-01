import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from passlib.context import CryptContext
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

from app.config import settings

logger = logging.getLogger(__name__)
pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")


def now_iso() -> datetime:
    return datetime.now(timezone.utc)


class DataStore:
    """Unified repository supporting PostgreSQL+PostGIS with clean in-memory fallback."""

    def __init__(self) -> None:
        self.storage_mode: str = "in_memory_fallback"
        self.engine = None
        self.SessionLocal = None
        self.privacy_settings: Dict[str, Any] = {
            "enable_pii_redaction": settings.ENABLE_PII_REDACTION_DEFAULT,
            "public_coordinate_decimals": settings.PRIVACY_COORDINATE_PRECISION_PUBLIC,
            "mask_viewer_coordinates": True,
        }
        # In-memory collections (also used as cache / fallback when Postgres is absent)
        self.users: Dict[str, Dict[str, Any]] = {}
        self.missions: Dict[str, Dict[str, Any]] = {}
        self.media_assets: Dict[str, Dict[str, Any]] = {}
        self.detections: Dict[str, Dict[str, Any]] = {}
        self.damage_assessments: Dict[str, Dict[str, Any]] = {}
        self.emergency_resources: Dict[str, Dict[str, Any]] = {}
        self.agent_runs: Dict[str, Dict[str, Any]] = {}
        self.evaluation_runs: List[Dict[str, Any]] = []
        self.audit_logs: List[Dict[str, Any]] = []

        self._connect_postgres_if_available()
        self._seed_demo_data()

    def _connect_postgres_if_available(self) -> None:
        try:
            engine = create_engine(settings.DATABASE_URL, pool_pre_ping=True, connect_args={"connect_timeout": 2})
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            self.engine = engine
            self.SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
            self.storage_mode = "postgresql_postgis"
            logger.info("Connected to PostgreSQL + PostGIS database.")
        except Exception as exc:
            if not settings.ALLOW_IN_MEMORY_DB_FALLBACK:
                raise RuntimeError(f"PostgreSQL connection failed and fallback disabled: {exc}") from exc
            logger.warning("PostgreSQL unavailable (%s). Using in-memory fallback store.", exc)
            self.storage_mode = "in_memory_fallback"

    def _seed_demo_data(self) -> None:
        demo_pw = pwd_context.hash("Drishti@2026")
        ts = now_iso()

        default_users = [
            {
                "id": "u-admin-01",
                "username": "admin",
                "full_name": "Dr. Arjun Nair",
                "email": "admin@drishti.ndma.gov.in",
                "hashed_password": demo_pw,
                "role": "admin",
                "organization": "ISRO-NDMA Command Center",
                "is_active": True,
                "created_at": ts,
            },
            {
                "id": "u-coord-01",
                "username": "coordinator",
                "full_name": "Priya Deshmukh",
                "email": "coordinator@drishti.ndma.gov.in",
                "hashed_password": demo_pw,
                "role": "coordinator",
                "organization": "State Emergency Operations",
                "is_active": True,
                "created_at": ts,
            },
            {
                "id": "u-analyst-01",
                "username": "analyst",
                "full_name": "Rohan Kulkarni",
                "email": "analyst@drishti.ndma.gov.in",
                "hashed_password": demo_pw,
                "role": "analyst",
                "organization": "NRSC Geospatial Division",
                "is_active": True,
                "created_at": ts,
            },
            {
                "id": "u-resp-01",
                "username": "responder",
                "full_name": "Cmdr. Vikram Singh",
                "email": "responder@drishti.ndma.gov.in",
                "hashed_password": demo_pw,
                "role": "responder",
                "organization": "NDRF 4th Battalion",
                "is_active": True,
                "created_at": ts,
            },
            {
                "id": "u-view-01",
                "username": "viewer",
                "full_name": "Public Liaison Desk",
                "email": "viewer@drishti.ndma.gov.in",
                "hashed_password": demo_pw,
                "role": "viewer",
                "organization": "District Information Office",
                "is_active": True,
                "created_at": ts,
            },
        ]
        for u in default_users:
            self.users[u["username"]] = u

        resources = [
            {
                "id": "res-01",
                "resource_code": "RES-HOSP-01",
                "name": "Gauhati Medical College & Trauma Center",
                "resource_type": "hospital",
                "latitude": 26.1544,
                "longitude": 91.7705,
                "capacity": 450,
                "available_units": 112,
                "status": "available",
                "contact_info": "+91-361-2529457",
            },
            {
                "id": "res-02",
                "resource_code": "RES-SHEL-01",
                "name": "Kamrup Relief Shelter Complex A",
                "resource_type": "shelter",
                "latitude": 26.1880,
                "longitude": 91.7410,
                "capacity": 1200,
                "available_units": 480,
                "status": "available",
                "contact_info": "Control Room #1077",
            },
            {
                "id": "res-03",
                "resource_code": "RES-NDRF-01",
                "name": "NDRF Swift Boat Rescue Unit Alpha",
                "resource_type": "rescue_team",
                "latitude": 26.1965,
                "longitude": 91.7562,
                "capacity": 45,
                "available_units": 18,
                "status": "available",
                "contact_info": "VHF Ch-16",
            },
            {
                "id": "res-04",
                "resource_code": "RES-HELI-01",
                "name": "Borjhar Emergency Helipad & Airlift Hub",
                "resource_type": "helipad",
                "latitude": 26.1061,
                "longitude": 91.5859,
                "capacity": 6,
                "available_units": 4,
                "status": "available",
                "contact_info": "ATC-ER-02",
            },
            {
                "id": "res-05",
                "resource_code": "RES-SUP-01",
                "name": "Central Medical & Ration Depot",
                "resource_type": "supply_depot",
                "latitude": 26.1422,
                "longitude": 91.7920,
                "capacity": 5000,
                "available_units": 3200,
                "status": "available",
                "contact_info": "Logistics-NE-04",
            },
            {
                "id": "res-06",
                "resource_code": "RES-HOSP-02",
                "name": "Wayanad District Field Hospital",
                "resource_type": "hospital",
                "latitude": 11.6085,
                "longitude": 76.0827,
                "capacity": 220,
                "available_units": 64,
                "status": "available",
                "contact_info": "+91-4936-202234",
            },
            {
                "id": "res-07",
                "resource_code": "RES-SHEL-02",
                "name": "Kalpetta High-Ground Relief Camp",
                "resource_type": "shelter",
                "latitude": 11.6152,
                "longitude": 76.0910,
                "capacity": 800,
                "available_units": 310,
                "status": "available",
                "contact_info": "Control Room #1070",
            },
        ]
        for r in resources:
            self.emergency_resources[r["id"]] = r

        missions = [
            {
                "id": "msn-001",
                "mission_code": "MSN-2026-001",
                "title": "Brahmaputra Basin Sector-4 Flood Assessment (Sample)",
                "disaster_type": "Flood",
                "location_name": "Guwahati Riverfront & North Kamrup, Assam",
                "center_lat": 26.1850,
                "center_lon": 91.7450,
                "affected_area_sq_km": 14.8,
                "status": "completed",
                "severity": "Critical",
                "progress_pct": 100,
                "description": "Sample flood monitoring mission combining UAV corridor imagery and geospatial flood zone estimation.",
                "privacy_masked": False,
                "created_at": ts,
                "updated_at": ts,
            },
            {
                "id": "msn-002",
                "mission_code": "MSN-2026-002",
                "title": "Wayanad Ridge Slope Instability Survey (Sample)",
                "disaster_type": "Landslide",
                "location_name": "Meppadi-Chooralmala Corridor, Kerala",
                "center_lat": 11.5520,
                "center_lon": 76.1360,
                "affected_area_sq_km": 4.2,
                "status": "analyzed",
                "severity": "High",
                "progress_pct": 85,
                "description": "Sample landslide corridor assessment identifying blocked arterial roads and affected structures.",
                "privacy_masked": False,
                "created_at": ts,
                "updated_at": ts,
            },
            {
                "id": "msn-003",
                "mission_code": "MSN-2026-003",
                "title": "Puri Coastal Surge Assessment (Sample)",
                "disaster_type": "Cyclone",
                "location_name": "Puri-Konark Coastal Belt, Odisha",
                "center_lat": 19.8135,
                "center_lon": 85.8312,
                "affected_area_sq_km": 9.6,
                "status": "processing",
                "severity": "High",
                "progress_pct": 60,
                "description": "Sample coastal surge UAV survey tracking stranded vehicles and coastal shelter access.",
                "privacy_masked": False,
                "created_at": ts,
                "updated_at": ts,
            },
        ]
        for m in missions:
            self.missions[m["id"]] = m

        # Sample detections for msn-001 and msn-002 (explicitly tagged is_demo_prediction=True)
        sample_detections = [
            ("det-001", "OBJ-001", "msn-001", "person", 0.91, [140, 210, 178, 285], 26.1862, 91.7441, "estimated_from_uav_pose", 4.6, "Critical"),
            ("det-002", "OBJ-002", "msn-001", "person", 0.87, [195, 224, 226, 292], 26.1864, 91.7445, "estimated_from_uav_pose", 4.8, "Critical"),
            ("det-003", "OBJ-003", "msn-001", "vehicle", 0.89, [310, 340, 420, 410], 26.1839, 91.7468, "estimated_from_uav_pose", 5.2, "High"),
            ("det-004", "OBJ-004", "msn-001", "building", 0.94, [480, 130, 690, 320], 26.1871, 91.7482, "estimated_from_uav_pose", 3.9, "High"),
            ("det-005", "OBJ-005", "msn-001", "flooded_region", 0.92, [40, 260, 560, 580], 26.1848, 91.7453, "estimated_from_uav_pose", 7.4, "Critical"),
            ("det-006", "OBJ-006", "msn-001", "damaged_infrastructure", 0.84, [590, 360, 790, 505], 26.1825, 91.7495, "estimated_from_uav_pose", 6.1, "High"),
            ("det-007", "OBJ-007", "msn-002", "building", 0.90, [210, 180, 390, 330], 11.5528, 76.1355, "estimated_from_uav_pose", 5.5, "High"),
            ("det-008", "OBJ-008", "msn-002", "damaged_infrastructure", 0.86, [410, 250, 620, 410], 11.5514, 76.1372, "estimated_from_uav_pose", 6.8, "Critical"),
            ("det-009", "OBJ-009", "msn-002", "vehicle", 0.81, [120, 400, 210, 465], 11.5509, 76.1348, "estimated_from_uav_pose", 5.9, "Medium"),
        ]
        for did, code, mid, cls, conf, bbox, lat, lon, src, unc, risk in sample_detections:
            self.detections[did] = {
                "id": did,
                "object_code": code,
                "mission_id": mid,
                "media_id": None,
                "object_class": cls,
                "confidence": conf,
                "bbox": bbox,
                "frame_index": 0,
                "latitude": lat,
                "longitude": lon,
                "location_source": src,
                "positional_uncertainty_m": unc,
                "risk_level": risk,
                "is_demo_prediction": True,
                "detected_at": ts,
            }

        # Pre-seed damage assessments for sample missions
        self.damage_assessments["msn-001"] = {
            "id": "dmg-001",
            "mission_id": "msn-001",
            "overall_severity": "Critical",
            "flooded_area_sq_km": 14.8,
            "flood_affected_buildings": 42,
            "damaged_infrastructure_count": 7,
            "blocked_roads_count": 3,
            "people_in_affected_zones": 18,
            "flood_affected_vehicles": 11,
            "high_risk_zones_count": 3,
            "impact_summary": "DEMO ASSESSMENT: Severe inundation detected along North Kamrup riverbank corridor. Three road segments appear obstructed by floodwater; immediate boat-accessible triage advised.",
            "zone_breakdown": [
                {"zone_id": "Z-1", "zone_name": "North Riverfront Ward 4", "severity": "Critical", "flood_depth_est_m": 1.8, "affected_buildings": 21, "affected_people": 11, "affected_vehicles": 6, "blocked_roads": 2, "area_sq_km": 6.4},
                {"zone_id": "Z-2", "zone_name": "Bharalu Market Lowland", "severity": "High", "flood_depth_est_m": 1.1, "affected_buildings": 14, "affected_people": 5, "affected_vehicles": 4, "blocked_roads": 1, "area_sq_km": 5.1},
                {"zone_id": "Z-3", "zone_name": "East Embankment Buffer", "severity": "Medium", "flood_depth_est_m": 0.4, "affected_buildings": 7, "affected_people": 2, "affected_vehicles": 1, "blocked_roads": 0, "area_sq_km": 3.3},
            ],
            "road_network_status": [
                {"road_id": "RD-101", "road_name": "Riverfront Arterial Rd", "status": "blocked_by_flood", "coordinates": [[26.1835, 91.7410], [26.1852, 91.7458], [26.1865, 91.7510]], "notes": "Surface water inundation observed across 650m span (Demo)"},
                {"road_id": "RD-102", "road_name": "Kamrup Shelter Approach Rd", "status": "accessible", "coordinates": [[26.1880, 91.7410], [26.1912, 91.7460], [26.1965, 91.7562]], "notes": "Elevated corridor open for emergency ambulances"},
                {"road_id": "RD-103", "road_name": "East Culvert Link", "status": "partially_blocked", "coordinates": [[26.1805, 91.7475], [26.1825, 91.7495], [26.1842, 91.7530]], "notes": "Debris and shallow standing water"},
            ],
            "is_demo_assessment": True,
            "assessed_at": ts,
        }

        self.damage_assessments["msn-002"] = {
            "id": "dmg-002",
            "mission_id": "msn-002",
            "overall_severity": "High",
            "flooded_area_sq_km": 4.2,
            "flood_affected_buildings": 16,
            "damaged_infrastructure_count": 5,
            "blocked_roads_count": 2,
            "people_in_affected_zones": 6,
            "flood_affected_vehicles": 3,
            "high_risk_zones_count": 2,
            "impact_summary": "DEMO ASSESSMENT: Slope debris obstruction along Meppadi corridor; two road links blocked, Field Hospital access intact via western bypass.",
            "zone_breakdown": [
                {"zone_id": "Z-1", "zone_name": "Chooralmala Upper Slope", "severity": "Critical", "flood_depth_est_m": None, "affected_buildings": 11, "affected_people": 4, "affected_vehicles": 2, "blocked_roads": 2, "area_sq_km": 2.3},
                {"zone_id": "Z-2", "zone_name": "Meppadi Valley Junction", "severity": "High", "flood_depth_est_m": 0.3, "affected_buildings": 5, "affected_people": 2, "affected_vehicles": 1, "blocked_roads": 0, "area_sq_km": 1.9},
            ],
            "road_network_status": [
                {"road_id": "RD-201", "road_name": "Meppadi-Chooralmala Ghat Rd", "status": "structurally_damaged", "coordinates": [[11.5505, 76.1335], [11.5522, 76.1364], [11.5540, 76.1388]], "notes": "Debris flow across carriageway (Demo)"},
                {"road_id": "RD-202", "road_name": "Kalpetta Relief Bypass", "status": "accessible", "coordinates": [[11.5545, 76.1300], [11.5820, 76.1100], [11.6085, 76.0827]], "notes": "Clear route to District Field Hospital"},
            ],
            "is_demo_assessment": True,
            "assessed_at": ts,
        }

    def add_audit(self, actor: str, action: str, resource_type: str, resource_id: Optional[str] = None, details: Optional[Dict[str, Any]] = None) -> None:
        self.audit_logs.insert(0, {
            "id": str(uuid.uuid4()),
            "actor_username": actor,
            "action": action,
            "resource_type": resource_type,
            "resource_id": resource_id,
            "details": details or {},
            "created_at": now_iso().isoformat(),
        })
        self.audit_logs = self.audit_logs[:200]


db_store = DataStore()

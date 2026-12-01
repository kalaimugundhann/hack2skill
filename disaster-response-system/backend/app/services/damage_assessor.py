from typing import Any, Dict, List
import uuid
from datetime import datetime, timezone


def compute_damage_assessment(
    mission: Dict[str, Any],
    detections: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Evaluate disaster damage severity and infrastructure impact from detections."""
    people = [d for d in detections if d["object_class"] == "person"]
    vehicles = [d for d in detections if d["object_class"] == "vehicle"]
    buildings = [d for d in detections if d["object_class"] == "building"]
    flood_regions = [d for d in detections if d["object_class"] in ("flooded_region", "affected_area")]
    damaged_infra = [d for d in detections if d["object_class"] == "damaged_infrastructure"]

    affected_buildings = max(len(buildings), len(damaged_infra))
    blocked_roads = max(1, len(damaged_infra)) if (flood_regions or damaged_infra) else 0
    high_risk_zones = len([d for d in detections if d.get("risk_level") in ("High", "Critical")])

    # Estimate severity score
    score = len(people) * 3 + len(damaged_infra) * 4 + len(flood_regions) * 3 + len(buildings) + len(vehicles)
    if score >= 18 or len(people) >= 4:
        overall = "Critical"
    elif score >= 10:
        overall = "High"
    elif score >= 5:
        overall = "Medium"
    else:
        overall = "Low"

    est_area = mission.get("affected_area_sq_km") or round(max(1.2, len(flood_regions) * 3.4 + len(buildings) * 0.4), 2)
    c_lat = float(mission["center_lat"])
    c_lon = float(mission["center_lon"])
    is_demo = any(d.get("is_demo_prediction", True) for d in detections) if detections else True

    zones = [
        {
            "zone_id": "Z-1",
            "zone_name": f"{mission['location_name']} Primary Impact Core",
            "severity": overall,
            "flood_depth_est_m": 1.6 if mission["disaster_type"] in ("Flood", "Cyclone") else None,
            "affected_buildings": affected_buildings,
            "affected_people": len(people),
            "affected_vehicles": len(vehicles),
            "blocked_roads": blocked_roads,
            "area_sq_km": round(est_area * 0.6, 2),
        },
        {
            "zone_id": "Z-2",
            "zone_name": f"{mission['location_name']} Buffer Corridor",
            "severity": "High" if overall == "Critical" else "Medium",
            "flood_depth_est_m": 0.6 if mission["disaster_type"] in ("Flood", "Cyclone") else None,
            "affected_buildings": max(1, affected_buildings // 2),
            "affected_people": max(0, len(people) // 2),
            "affected_vehicles": max(0, len(vehicles) // 2),
            "blocked_roads": max(0, blocked_roads - 1),
            "area_sq_km": round(est_area * 0.4, 2),
        },
    ]

    roads = [
        {
            "road_id": f"RD-{mission['mission_code']}-01",
            "road_name": "Primary Sector Access Road",
            "status": "blocked_by_flood" if mission["disaster_type"] in ("Flood", "Cyclone") else "structurally_damaged",
            "coordinates": [[c_lat - 0.004, c_lon - 0.005], [c_lat, c_lon], [c_lat + 0.003, c_lon + 0.005]],
            "notes": "Obstruction inferred from aerial imagery analysis",
        },
        {
            "road_id": f"RD-{mission['mission_code']}-02",
            "road_name": "Northern Relief Bypass",
            "status": "accessible",
            "coordinates": [[c_lat + 0.006, c_lon - 0.006], [c_lat + 0.009, c_lon + 0.002], [c_lat + 0.011, c_lon + 0.009]],
            "notes": "Recommended candidate corridor pending ground verification",
        },
    ]

    summary = (
        f"{'DEMO ASSESSMENT: ' if is_demo else ''}"
        f"Identified {len(people)} person(s), {affected_buildings} affected building(s), "
        f"{len(vehicles)} vehicle(s), and {len(damaged_infra)} damaged infrastructure signature(s) "
        f"across ~{est_area} sq km in {mission['location_name']}. Overall severity classified as {overall}."
    )

    return {
        "id": str(uuid.uuid4()),
        "mission_id": mission["id"],
        "overall_severity": overall,
        "flooded_area_sq_km": float(est_area),
        "flood_affected_buildings": affected_buildings,
        "damaged_infrastructure_count": len(damaged_infra),
        "blocked_roads_count": blocked_roads,
        "people_in_affected_zones": len(people),
        "flood_affected_vehicles": len(vehicles),
        "high_risk_zones_count": max(1, high_risk_zones),
        "impact_summary": summary,
        "zone_breakdown": zones,
        "road_network_status": roads,
        "is_demo_assessment": is_demo,
        "assessed_at": datetime.now(timezone.utc),
    }

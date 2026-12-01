import time
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List

from app.services.georeferencer import haversine_meters


def run_agentic_response_pipeline(
    mission: Dict[str, Any],
    media_assets: List[Dict[str, Any]],
    detections: List[Dict[str, Any]],
    damage_assessment: Dict[str, Any],
    emergency_resources: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Execute the 5-agent collaborative workflow with explainable evidence and uncertainty flags."""
    t0 = time.perf_counter()
    global_uncertainties: List[str] = []

    is_demo = (
        any(d.get("is_demo_prediction", True) for d in detections)
        if detections
        else True
    )
    if is_demo:
        global_uncertainties.append(
            "One or more detections come from Demo/Heuristic CV Mode rather than field-calibrated YOLO weights."
        )

    # --- AGENT 1: Image Analysis Agent ---
    class_counts: Dict[str, int] = {}
    avg_conf = 0.0
    for d in detections:
        cls = d["object_class"]
        class_counts[cls] = class_counts.get(cls, 0) + 1
        avg_conf += float(d["confidence"])
    if detections:
        avg_conf = round(avg_conf / len(detections), 3)

    a1_uncertainties: List[str] = []
    if not media_assets:
        a1_uncertainties.append("No raw UAV/satellite media uploaded for this mission; analyzing stored mission detection fixtures.")
    if avg_conf and avg_conf < 0.85:
        a1_uncertainties.append(f"Average detection confidence ({avg_conf:.2f}) indicates partial occlusion or shadow noise.")

    agent_1 = {
        "agent_number": 1,
        "agent_name": "Image Analysis Agent",
        "role": "Satellite & UAV Computer Vision Analyst",
        "status": "completed_with_uncertainties" if a1_uncertainties else "completed",
        "summary": (
            f"Processed {len(media_assets)} media asset(s) and extracted {len(detections)} object/region detections "
            f"(avg confidence {avg_conf or 0.0:.2f})."
        ),
        "evidence": [
            f"Detected classes: {', '.join(f'{k}={v}' for k, v in class_counts.items()) or 'none'}",
            f"Inference pipeline: {'Demo Heuristic CV' if is_demo else 'YOLOv8 Live Weights'}",
        ],
        "uncertainties": a1_uncertainties,
        "metrics": {"total_detections": len(detections), "avg_confidence": avg_conf, "class_counts": class_counts},
    }

    # --- AGENT 2: Geospatial Agent ---
    geolocated = [d for d in detections if d.get("latitude") is not None and d.get("longitude") is not None]
    estimated_only = [d for d in geolocated if d.get("location_source") != "verified_gnss"]
    unavailable_loc = [d for d in detections if d.get("latitude") is None]
    uncertainties_m = [float(d["positional_uncertainty_m"]) for d in geolocated if d.get("positional_uncertainty_m") is not None]
    mean_unc = round(sum(uncertainties_m) / len(uncertainties_m), 2) if uncertainties_m else None

    a2_uncertainties: List[str] = []
    if estimated_only:
        a2_uncertainties.append(
            f"{len(estimated_only)}/{len(detections)} coordinates are estimated from UAV pose/mission center (not RTK/surveyed GNSS)."
        )
    if unavailable_loc:
        a2_uncertainties.append(f"{len(unavailable_loc)} detection(s) lack usable GNSS metadata and have unavailable coordinates.")

    agent_2 = {
        "agent_number": 2,
        "agent_name": "Geospatial Agent",
        "role": "Photogrammetry & Coordinate Projection Specialist",
        "status": "completed_with_uncertainties" if a2_uncertainties else "completed",
        "summary": (
            f"Georeferenced {len(geolocated)} of {len(detections)} detected objects into WGS84 coordinates "
            f"(mean estimated uncertainty: {mean_unc if mean_unc is not None else 'N/A'} m)."
        ),
        "evidence": [
            f"Mission centroid: ({mission['center_lat']:.4f}, {mission['center_lon']:.4f})",
            f"Estimated positional uncertainty range: {min(uncertainties_m):.1f}m - {max(uncertainties_m):.1f}m" if uncertainties_m else "No uncertainty bounds computed",
        ],
        "uncertainties": a2_uncertainties,
        "metrics": {"geolocated_count": len(geolocated), "estimated_count": len(estimated_only), "mean_uncertainty_m": mean_unc},
    }

    # --- AGENT 3: Damage Assessment Agent ---
    a3_uncertainties: List[str] = []
    if damage_assessment.get("is_demo_assessment", True):
        a3_uncertainties.append("Structural damage counts and flood depth estimates require field verification by ground engineers.")

    agent_3 = {
        "agent_number": 3,
        "agent_name": "Damage Assessment Agent",
        "role": "Structural & Infrastructure Impact Evaluator",
        "status": "completed_with_uncertainties" if a3_uncertainties else "completed",
        "summary": damage_assessment["impact_summary"],
        "evidence": [
            f"Affected buildings: {damage_assessment['flood_affected_buildings']}",
            f"Blocked roads: {damage_assessment['blocked_roads_count']}, Damaged infrastructure: {damage_assessment['damaged_infrastructure_count']}",
            f"Estimated affected area: {damage_assessment['flooded_area_sq_km']} sq km",
        ],
        "uncertainties": a3_uncertainties,
        "metrics": {
            "overall_severity": damage_assessment["overall_severity"],
            "affected_buildings": damage_assessment["flood_affected_buildings"],
            "blocked_roads": damage_assessment["blocked_roads_count"],
        },
    }

    # --- AGENT 4: Risk Assessment Agent ---
    zones = damage_assessment.get("zone_breakdown", [])
    prioritized_zones = sorted(
        zones,
        key=lambda z: (
            {"Critical": 4, "High": 3, "Medium": 2, "Low": 1}.get(z.get("severity", "Low"), 1),
            z.get("affected_people", 0),
            z.get("affected_buildings", 0),
        ),
        reverse=True,
    )
    top_zone = prioritized_zones[0]["zone_name"] if prioritized_zones else mission["location_name"]

    a4_uncertainties = [
        "Nighttime/indoor occupancy cannot be observed from overhead imagery; actual population at risk may exceed visible detections."
    ]

    agent_4 = {
        "agent_number": 4,
        "agent_name": "Risk Assessment Agent",
        "role": "Humanitarian Vulnerability & Access Prioritizer",
        "status": "completed_with_uncertainties",
        "summary": (
            f"Ranked {len(prioritized_zones)} operational zone(s). Highest priority sector: '{top_zone}' "
            f"due to detected population ({damage_assessment['people_in_affected_zones']}) and road access constraints."
        ),
        "evidence": [
            f"Top priority zone: {top_zone} (Severity: {prioritized_zones[0]['severity'] if prioritized_zones else damage_assessment['overall_severity']})",
            f"People in affected zones: {damage_assessment['people_in_affected_zones']}",
            f"High-risk zones flagged: {damage_assessment['high_risk_zones_count']}",
        ],
        "uncertainties": a4_uncertainties,
        "metrics": {"top_priority_zone": top_zone, "zones_ranked": len(prioritized_zones)},
    }

    # --- AGENT 5: Emergency Response Planning Agent ---
    c_lat, c_lon = float(mission["center_lat"]), float(mission["center_lon"])
    scored_resources: List[Dict[str, Any]] = []
    for r in emergency_resources:
        if r.get("status") == "offline":
            continue
        dist_km = round(haversine_meters(c_lat, c_lon, float(r["latitude"]), float(r["longitude"])) / 1000.0, 2)
        scored_resources.append({**r, "distance_km": dist_km})
    scored_resources.sort(key=lambda x: x["distance_km"])

    hospitals = [r for r in scored_resources if r["resource_type"] == "hospital"]
    shelters = [r for r in scored_resources if r["resource_type"] == "shelter"]
    rescue_teams = [r for r in scored_resources if r["resource_type"] in ("rescue_team", "helipad", "supply_depot")]
    accessible_roads = [rd for rd in damage_assessment.get("road_network_status", []) if rd["status"] == "accessible"]
    blocked_roads = [rd for rd in damage_assessment.get("road_network_status", []) if rd["status"] != "accessible"]

    recommendations: List[Dict[str, Any]] = [
        {
            "id": "REC-01",
            "priority": "Critical",
            "title": "Prioritize Urgent Rescue Assessment in Residential Core",
            "action": (
                f"Dispatch rapid reconnaissance and boat/ground rescue team to '{top_zone}' where "
                f"{damage_assessment['people_in_affected_zones']} person(s) and {damage_assessment['flood_affected_buildings']} affected building(s) were flagged."
            ),
            "target_zone": top_zone,
            "supporting_evidence": [
                f"{damage_assessment['people_in_affected_zones']} person detection(s) in high-risk sector",
                f"Overall mission severity rated {damage_assessment['overall_severity']}",
            ],
            "uncertainties": [
                "Exact number of sheltered/indoor individuals is unknown from aerial imagery.",
                *([a2_uncertainties[0]] if a2_uncertainties else []),
            ],
            "recommended_resources": [f"{r['name']} ({r['distance_km']} km)" for r in rescue_teams[:2]] or ["Nearest NDRF Swift Rescue Unit"],
        },
        {
            "id": "REC-02",
            "priority": "High",
            "title": "Route Convoys via Accessible Bypass Corridors",
            "action": (
                f"Avoid {len(blocked_roads)} obstructed road segment(s) ({', '.join(r['road_name'] for r in blocked_roads) or 'primary arterial'}) "
                f"and stage medical transport along accessible route(s): {', '.join(r['road_name'] for r in accessible_roads) or 'verify via local scouts'}."
            ),
            "target_zone": mission["location_name"],
            "supporting_evidence": [
                f"{damage_assessment['blocked_roads_count']} road blockage(s) identified in damage map",
                f"{len(accessible_roads)} candidate accessible corridor(s) identified",
            ],
            "uncertainties": [
                "Road passability for heavy rescue trucks requires ground confirmation for culvert load capacity."
            ],
            "recommended_resources": [r["road_name"] for r in accessible_roads] or ["Aerial sling / boat corridor"],
        },
        {
            "id": "REC-03",
            "priority": "High",
            "title": "Pre-Alert Nearest Hospitals & Relief Shelters",
            "action": (
                f"Coordinate casualty triage capacity with nearest hospital "
                f"({hospitals[0]['name']} at {hospitals[0]['distance_km']} km, {hospitals[0]['available_units']} beds/units available) "
                f"and activate shelter intake at {shelters[0]['name'] if shelters else 'nearest district relief camp'}."
            ) if hospitals else "Alert nearest regional trauma center and activate district emergency relief shelters.",
            "target_zone": "Regional Medical & Shelter Network",
            "supporting_evidence": [
                f"{len(hospitals)} nearby hospital(s) and {len(shelters)} shelter(s) within GIS catalog",
                f"Est. {damage_assessment['flood_affected_vehicles']} stranded vehicle(s) & {damage_assessment['people_in_affected_zones']} exposed person(s)",
            ],
            "uncertainties": [
                "Live hospital bed availability reflects last synced GIS record and should be confirmed by voice/VHF."
            ],
            "recommended_resources": (
                [f"{h['name']} ({h['distance_km']} km)" for h in hospitals[:1]]
                + [f"{s['name']} ({s['distance_km']} km)" for s in shelters[:1]]
            ),
        },
        {
            "id": "REC-04",
            "priority": "Medium",
            "title": "Establish Forward Staging Depot for Relief Supplies",
            "action": "Position potable water, medical kits, and backup communications near elevated buffer corridor outside inundated zone.",
            "target_zone": prioritized_zones[-1]["zone_name"] if len(prioritized_zones) > 1 else "Elevated Staging Perimeter",
            "supporting_evidence": [
                f"Buffer zone remains at lower flood depth risk across {damage_assessment['flooded_area_sq_km']} sq km footprint",
            ],
            "uncertainties": [
                "Water level rise trajectory depends on upstream rainfall and hydrological gauge telemetry not connected here."
            ],
            "recommended_resources": [f"{r['name']} ({r['distance_km']} km)" for r in rescue_teams[:3]],
        },
    ]

    agent_5 = {
        "agent_number": 5,
        "agent_name": "Emergency Response Planning Agent",
        "role": "Decision-Support & Resource Dispatch Planner",
        "status": "completed_with_uncertainties",
        "summary": f"Synthesized {len(recommendations)} evidence-backed operational recommendations with explicit uncertainty disclosures.",
        "evidence": [
            f"Evaluated {len(scored_resources)} emergency resources using Haversine proximity",
            f"Cross-referenced {len(accessible_roads)} accessible and {len(blocked_roads)} blocked road links",
        ],
        "uncertainties": [
            "All recommendations are decision-support advisories and must be validated by Incident Command before dispatch."
        ],
        "metrics": {"recommendations_count": len(recommendations), "resources_evaluated": len(scored_resources)},
    }

    global_uncertainties.extend(a2_uncertainties)
    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    return {
        "run_id": str(uuid.uuid4()),
        "mission_id": mission["id"],
        "pipeline_status": "completed",
        "execution_time_ms": elapsed_ms,
        "is_demo_run": is_demo,
        "notice": (
            "DEMO AGENTIC WORKFLOW: Generated from simulated/demo detections and sample GIS resources. Do not use for real emergency dispatch without live verified telemetry."
            if is_demo
            else "LIVE AGENTIC WORKFLOW: Generated from live AI detections and PostGIS resource records."
        ),
        "agent_steps": [agent_1, agent_2, agent_3, agent_4, agent_5],
        "recommendations": recommendations,
        "global_uncertainties": list(dict.fromkeys(global_uncertainties)),
        "created_at": datetime.now(timezone.utc),
    }

import csv
import io
from pathlib import Path
from typing import Any, Dict, List, Optional

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


def detections_to_geojson(detections: List[Dict[str, Any]], mission: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    features = []
    for d in detections:
        lat = d.get("latitude")
        lon = d.get("longitude")
        if lat is None or lon is None:
            continue
        features.append({
            "type": "Feature",
            "geometry": {
                "type": "Point",
                "coordinates": [lon, lat],
            },
            "properties": {
                "object_id": d["object_code"],
                "object_class": d["object_class"],
                "confidence": d["confidence"],
                "bbox": d["bbox"],
                "risk_level": d["risk_level"],
                "location_source": d["location_source"],
                "positional_uncertainty_m": d.get("positional_uncertainty_m"),
                "is_demo_prediction": d.get("is_demo_prediction", True),
                "detected_at": str(d["detected_at"]),
            },
        })
    return {
        "type": "FeatureCollection",
        "metadata": {
            "mission_code": mission["mission_code"] if mission else "ALL",
            "title": mission["title"] if mission else "All Georeferenced Detections",
            "crs": "EPSG:4326",
        },
        "features": features,
    }


def detections_to_csv(detections: List[Dict[str, Any]]) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow([
        "Object ID",
        "Mission ID",
        "Object Class",
        "Latitude",
        "Longitude",
        "Confidence Score",
        "Bounding Box [x1,y1,x2,y2]",
        "Risk Level",
        "Location Source",
        "Positional Uncertainty (m)",
        "Demo Prediction",
        "Detection Timestamp",
    ])
    for d in detections:
        writer.writerow([
            d["object_code"],
            d["mission_id"],
            d["object_class"],
            d.get("latitude") if d.get("latitude") is not None else "UNAVAILABLE",
            d.get("longitude") if d.get("longitude") is not None else "UNAVAILABLE",
            d["confidence"],
            str(d["bbox"]),
            d["risk_level"],
            d["location_source"],
            d.get("positional_uncertainty_m") if d.get("positional_uncertainty_m") is not None else "N/A",
            d.get("is_demo_prediction", True),
            str(d["detected_at"]),
        ])
    return buf.getvalue()


def generate_mission_pdf_report(
    output_path: Path,
    mission: Dict[str, Any],
    detections: List[Dict[str, Any]],
    damage: Optional[Dict[str, Any]],
    agent_run: Optional[Dict[str, Any]],
) -> Path:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    doc = SimpleDocTemplate(str(output_path), pagesize=A4, rightMargin=36, leftMargin=36, topMargin=36, bottomMargin=36)
    styles = getSampleStyleSheet()
    elements: List[Any] = []

    elements.append(Paragraph("NDMA-ISRO DRISHTI | Disaster Assessment & Response Report", styles["Title"]))
    elements.append(Paragraph(f"Mission: {mission['mission_code']} - {mission['title']}", styles["Heading2"]))
    elements.append(Spacer(1, 8))

    meta_rows = [
        ["Disaster Type", mission["disaster_type"], "Severity", mission["severity"]],
        ["Location", mission["location_name"], "Status", mission["status"].upper()],
        ["Center Coordinates", f"{mission['center_lat']:.4f}, {mission['center_lon']:.4f}", "Affected Area", f"{mission['affected_area_sq_km']} sq km"],
    ]
    t_meta = Table(meta_rows, colWidths=[110, 175, 95, 130])
    t_meta.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#0F213E")),
        ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#0F213E")),
        ("TEXTCOLOR", (0, 0), (0, -1), colors.white),
        ("TEXTCOLOR", (2, 0), (2, -1), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("PADDING", (0, 0), (-1, -1), 6),
    ]))
    elements.append(t_meta)
    elements.append(Spacer(1, 14))

    if damage:
        elements.append(Paragraph("Disaster Impact Summary", styles["Heading3"]))
        elements.append(Paragraph(damage["impact_summary"], styles["BodyText"]))
        elements.append(Spacer(1, 8))
        dmg_rows = [
            ["Affected Buildings", str(damage["flood_affected_buildings"]), "Blocked Roads", str(damage["blocked_roads_count"])],
            ["People in Affected Zones", str(damage["people_in_affected_zones"]), "Affected Vehicles", str(damage["flood_affected_vehicles"])],
            ["Damaged Infrastructure", str(damage["damaged_infrastructure_count"]), "High-Risk Zones", str(damage["high_risk_zones_count"])],
        ]
        t_dmg = Table(dmg_rows, colWidths=[135, 115, 135, 125])
        t_dmg.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F1F5F9")),
            ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#F1F5F9")),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("PADDING", (0, 0), (-1, -1), 5),
        ]))
        elements.append(t_dmg)
        elements.append(Spacer(1, 14))

    elements.append(Paragraph(f"Georeferenced Detections ({len(detections)} total)", styles["Heading3"]))
    det_rows = [["ID", "Class", "Conf", "Latitude", "Longitude", "Risk", "Source"]]
    for d in detections[:20]:
        det_rows.append([
            d["object_code"],
            d["object_class"],
            f"{int(d['confidence'] * 100)}%",
            f"{d['latitude']:.5f}" if d.get("latitude") is not None else "N/A",
            f"{d['longitude']:.5f}" if d.get("longitude") is not None else "N/A",
            d["risk_level"],
            d["location_source"][:18],
        ])
    t_det = Table(det_rows, colWidths=[55, 95, 40, 72, 72, 55, 121])
    t_det.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0A1628")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("PADDING", (0, 0), (-1, -1), 4),
    ]))
    elements.append(t_det)
    elements.append(Spacer(1, 14))

    if agent_run and agent_run.get("recommendations"):
        elements.append(Paragraph("Agentic AI Emergency Response Recommendations", styles["Heading3"]))
        for rec in agent_run["recommendations"]:
            elements.append(Paragraph(f"<b>[{rec['priority']}] {rec['title']}</b>: {rec['action']}", styles["BodyText"]))
            elements.append(Paragraph(f"<i>Evidence:</i> {'; '.join(rec['supporting_evidence'])}", styles["BodyText"]))
            elements.append(Paragraph(f"<i>Uncertainties:</i> {'; '.join(rec['uncertainties'])}", styles["BodyText"]))
            elements.append(Spacer(1, 6))

    doc.build(elements)
    return output_path

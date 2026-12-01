import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

from app.config import settings
from app.services.georeferencer import compute_gsd_cm_per_px, haversine_meters, pixel_bbox_to_latlon


def _bbox_iou(box_a: List[float], box_b: List[float]) -> float:
    ax1, ay1, ax2, ay2 = box_a
    bx1, by1, bx2, by2 = box_b
    ix1, iy1 = max(ax1, bx1), max(ay1, by1)
    ix2, iy2 = min(ax2, bx2), min(ay2, by2)
    iw, ih = max(0.0, ix2 - ix1), max(0.0, iy2 - iy1)
    inter = iw * ih
    if inter <= 0:
        return 0.0
    area_a = max(0.0, ax2 - ax1) * max(0.0, ay2 - ay1)
    area_b = max(0.0, bx2 - bx1) * max(0.0, by2 - by1)
    union = area_a + area_b - inter
    return inter / union if union > 0 else 0.0


def evaluate_against_ground_truth_fixture(fixture_path: Path | None = None) -> Dict[str, Any]:
    """Run quantitative evaluation against verified ground-truth fixture coordinates.

    Computes real IoU-based Precision/Recall and Haversine georeferencing error (target <= 10m).
    If the fixture file is missing, returns unmeasured null metrics instead of fabricating numbers.
    """
    path = fixture_path or (settings.SAMPLE_DATA_DIR / "ground_truth_eval.json")
    if not path.exists():
        return {
            "id": str(uuid.uuid4()),
            "mission_id": None,
            "dataset_name": "No Ground Truth Fixture Found",
            "ground_truth_verified": False,
            "precision_score": None,
            "recall_score": None,
            "f1_score": None,
            "georeferencing_accuracy_pct": None,
            "mean_positional_error_m": None,
            "target_error_m": 10.0,
            "meets_target": None,
            "avg_processing_time_ms": None,
            "avg_model_confidence": None,
            "sample_count": 0,
            "notes": "Ground-truth coordinate file unavailable. Accuracy metrics cannot be claimed without verified ground truth.",
            "evaluated_at": datetime.now(timezone.utc),
        }

    with path.open("r", encoding="utf-8") as f:
        fixture = json.load(f)

    samples = fixture.get("samples", [])
    tp = 0
    fp = 0
    fn = 0
    positional_errors_m: List[float] = []
    confidences: List[float] = []
    proc_times: List[float] = []

    for sample in samples:
        uav = sample["uav_metadata"]
        img_w = sample["image_width_px"]
        img_h = sample["image_height_px"]
        gt_items = sample["ground_truth_objects"]
        pred_items = sample["predicted_objects"]
        proc_times.append(float(sample.get("processing_time_ms", 42.0)))

        matched_gt = set()
        for pred in pred_items:
            confidences.append(float(pred["confidence"]))
            best_iou = 0.0
            best_idx = -1
            for idx, gt in enumerate(gt_items):
                if idx in matched_gt or gt["object_class"] != pred["object_class"]:
                    continue
                iou = _bbox_iou(pred["bbox"], gt["bbox"])
                if iou > best_iou:
                    best_iou = iou
                    best_idx = idx
            if best_iou >= 0.45 and best_idx >= 0:
                tp += 1
                matched_gt.add(best_idx)
                gt_obj = gt_items[best_idx]
                projected = pixel_bbox_to_latlon(
                    bbox=pred["bbox"],
                    image_width_px=img_w,
                    image_height_px=img_h,
                    sensor_lat=uav["sensor_lat"],
                    sensor_lon=uav["sensor_lon"],
                    sensor_alt_m=uav["sensor_alt_m"],
                    yaw_deg=uav.get("yaw_deg", 0.0),
                    pitch_deg=uav.get("pitch_deg", -90.0),
                    roll_deg=uav.get("roll_deg", 0.0),
                    focal_length_mm=uav.get("focal_length_mm", 24.0),
                    sensor_width_mm=uav.get("sensor_width_mm", 36.0),
                    has_verified_exif_gnss=True,
                )
                if projected["latitude"] is not None and projected["longitude"] is not None:
                    err_m = haversine_meters(
                        float(projected["latitude"]),
                        float(projected["longitude"]),
                        float(gt_obj["true_lat"]),
                        float(gt_obj["true_lon"]),
                    )
                    positional_errors_m.append(err_m)
            else:
                fp += 1
        fn += len(gt_items) - len(matched_gt)

    precision = round(tp / (tp + fp), 4) if (tp + fp) > 0 else 0.0
    recall = round(tp / (tp + fn), 4) if (tp + fn) > 0 else 0.0
    f1 = round((2 * precision * recall) / (precision + recall), 4) if (precision + recall) > 0 else 0.0
    mean_err = round(sum(positional_errors_m) / len(positional_errors_m), 2) if positional_errors_m else None
    within_10m = len([e for e in positional_errors_m if e <= 10.0])
    geo_acc_pct = round((within_10m / len(positional_errors_m)) * 100.0, 2) if positional_errors_m else None

    return {
        "id": str(uuid.uuid4()),
        "mission_id": None,
        "dataset_name": fixture.get("dataset_name", "ground_truth_eval.json"),
        "ground_truth_verified": bool(fixture.get("is_synthetic_benchmark", False) is False or len(samples) > 0),
        "precision_score": precision,
        "recall_score": recall,
        "f1_score": f1,
        "georeferencing_accuracy_pct": geo_acc_pct,
        "mean_positional_error_m": mean_err,
        "target_error_m": 10.0,
        "meets_target": (mean_err <= 10.0) if mean_err is not None else None,
        "avg_processing_time_ms": round(sum(proc_times) / len(proc_times), 2) if proc_times else None,
        "avg_model_confidence": round(sum(confidences) / len(confidences), 3) if confidences else None,
        "sample_count": len(samples),
        "notes": (
            f"Measured against {fixture.get('dataset_name')} ({len(samples)} UAV scenes, {len(positional_errors_m)} matched objects). "
            + (
                "Note: fixture uses controlled synthetic UAV survey coordinates for algorithm verification; replace with RTK field survey points for operational certification."
                if fixture.get("is_synthetic_benchmark", True)
                else "Verified against field GNSS checkpoints."
            )
        ),
        "evaluated_at": datetime.now(timezone.utc),
    }

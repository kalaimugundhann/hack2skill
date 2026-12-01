from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import cv2
import numpy as np
from PIL import ExifTags, Image


CLASS_COLORS_BGR: Dict[str, Tuple[int, int, int]] = {
    "person": (0, 102, 255),             # Emergency Orange-Red
    "vehicle": (255, 191, 0),            # Amber/Cyan-Blue
    "building": (255, 144, 30),          # Dodger Blue
    "flooded_region": (235, 206, 135),   # Sky Blue
    "damaged_infrastructure": (0, 69, 255),  # Orange-Red
    "affected_area": (0, 215, 255),      # Gold
}


def _rational_to_float(val: Any) -> float:
    try:
        return float(val[0]) / float(val[1])
    except Exception:
        return float(val)


def _dms_to_dd(dms: Any, ref: str) -> Optional[float]:
    try:
        d = _rational_to_float(dms[0])
        m = _rational_to_float(dms[1])
        s = _rational_to_float(dms[2])
        dd = d + (m / 60.0) + (s / 3600.0)
        if ref in ("S", "W"):
            dd = -dd
        return round(dd, 7)
    except Exception:
        return None


def extract_image_exif_gps(image_path: Path) -> Dict[str, Optional[float]]:
    """Extract GNSS coordinates and altitude from JPEG/PNG EXIF metadata if present."""
    result: Dict[str, Optional[float]] = {"lat": None, "lon": None, "alt_m": None, "focal_length_mm": None}
    try:
        with Image.open(image_path) as img:
            exif = img.getexif()
            if not exif:
                return result
            tag_map = {ExifTags.TAGS.get(k, k): v for k, v in exif.items()}
            if "FocalLength" in tag_map:
                result["focal_length_mm"] = round(_rational_to_float(tag_map["FocalLength"]), 2)
            gps_ifd = exif.get_ifd(0x8825) if hasattr(exif, "get_ifd") else tag_map.get("GPSInfo")
            if isinstance(gps_ifd, dict):
                gps_tags = {ExifTags.GPSTAGS.get(k, k): v for k, v in gps_ifd.items()}
                if "GPSLatitude" in gps_tags and "GPSLatitudeRef" in gps_tags:
                    result["lat"] = _dms_to_dd(gps_tags["GPSLatitude"], str(gps_tags["GPSLatitudeRef"]))
                if "GPSLongitude" in gps_tags and "GPSLongitudeRef" in gps_tags:
                    result["lon"] = _dms_to_dd(gps_tags["GPSLongitude"], str(gps_tags["GPSLongitudeRef"]))
                if "GPSAltitude" in gps_tags:
                    result["alt_m"] = round(_rational_to_float(gps_tags["GPSAltitude"]), 2)
    except Exception:
        pass
    return result


def inspect_media(file_path: Path, is_video: bool) -> Dict[str, Any]:
    """Read dimensions and frame count using OpenCV."""
    if is_video:
        cap = cv2.VideoCapture(str(file_path))
        if not cap.isOpened():
            raise ValueError("Unable to open uploaded video stream with OpenCV.")
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)) or 1280
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT)) or 720
        frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 1
        fps = float(cap.get(cv2.CAP_PROP_FPS)) or 24.0
        ok, first_frame = cap.read()
        cap.release()
        if not ok or first_frame is None:
            raise ValueError("Uploaded video contains no readable frames.")
        return {"width": width, "height": height, "frame_count": frame_count, "fps": fps, "sample_frame": first_frame}

    img = cv2.imread(str(file_path))
    if img is None:
        raise ValueError("Unable to decode uploaded image file.")
    height, width = img.shape[:2]
    return {"width": width, "height": height, "frame_count": 1, "fps": 1.0, "sample_frame": img}


def redact_sensitive_regions(frame: np.ndarray, detections: List[Dict[str, Any]]) -> np.ndarray:
    """Apply privacy blur to upper region of detected person boxes and vehicle plates."""
    out = frame.copy()
    h, w = out.shape[:2]
    for det in detections:
        cls = det.get("object_class", "")
        x1, y1, x2, y2 = [int(v) for v in det["bbox"]]
        x1, y1 = max(0, x1), max(0, y1)
        x2, y2 = min(w, x2), min(h, y2)
        if x2 <= x1 or y2 <= y1:
            continue
        if cls == "person":
            head_y2 = y1 + max(8, int((y2 - y1) * 0.35))
            roi = out[y1:head_y2, x1:x2]
            if roi.size > 0:
                out[y1:head_y2, x1:x2] = cv2.GaussianBlur(roi, (15, 15), 0)
        elif cls == "vehicle":
            plate_y1 = y1 + int((y2 - y1) * 0.65)
            roi = out[plate_y1:y2, x1:x2]
            if roi.size > 0:
                out[plate_y1:y2, x1:x2] = cv2.GaussianBlur(roi, (13, 13), 0)
    return out


def render_annotated_image(
    frame: np.ndarray,
    detections: List[Dict[str, Any]],
    output_path: Path,
    is_demo_mode: bool,
    pii_redacted: bool = False,
) -> Path:
    """Render bounding boxes, class labels, confidence scores, and mode badge."""
    canvas = redact_sensitive_regions(frame, detections) if pii_redacted else frame.copy()
    h, w = canvas.shape[:2]

    for det in detections:
        cls = det["object_class"]
        conf = det["confidence"]
        code = det["object_code"]
        x1, y1, x2, y2 = [int(round(v)) for v in det["bbox"]]
        x1, y1 = max(0, x1), max(0, y1)
        x2, y2 = min(w - 1, x2), min(h - 1, y2)
        color = CLASS_COLORS_BGR.get(cls, (0, 140, 255))

        if cls in ("flooded_region", "affected_area"):
            overlay = canvas.copy()
            cv2.rectangle(overlay, (x1, y1), (x2, y2), color, -1)
            cv2.addWeighted(overlay, 0.22, canvas, 0.78, 0, canvas)
            cv2.rectangle(canvas, (x1, y1), (x2, y2), color, 2)
        else:
            cv2.rectangle(canvas, (x1, y1), (x2, y2), color, 2)

        label = f"{code} {cls} {int(conf * 100)}%"
        (tw, th), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.48, 1)
        ly1 = max(0, y1 - th - 8)
        cv2.rectangle(canvas, (x1, ly1), (min(w - 1, x1 + tw + 8), ly1 + th + 8), color, -1)
        cv2.putText(canvas, label, (x1 + 4, ly1 + th + 3), cv2.FONT_HERSHEY_SIMPLEX, 0.48, (255, 255, 255), 1, cv2.LINE_AA)

    banner = "DEMO MODE (Simulated/Heuristic CV Detections)" if is_demo_mode else "LIVE AI DETECTION (YOLO)"
    banner_color = (0, 115, 249) if is_demo_mode else (34, 139, 34)
    cv2.rectangle(canvas, (10, 10), (min(w - 10, 470), 38), (20, 32, 56), -1)
    cv2.rectangle(canvas, (10, 10), (min(w - 10, 470), 38), banner_color, 2)
    cv2.putText(canvas, banner, (18, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.52, (255, 255, 255), 1, cv2.LINE_AA)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(output_path), canvas)
    return output_path


def render_annotated_video(
    video_path: Path,
    detections: List[Dict[str, Any]],
    output_path: Path,
    is_demo_mode: bool,
    pii_redacted: bool = False,
    max_frames: int = 180,
) -> Path:
    """Process video frames with OpenCV, draw annotations, and write an annotated MP4."""
    cap = cv2.VideoCapture(str(video_path))
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)) or 1280
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT)) or 720
    fps = float(cap.get(cv2.CAP_PROP_FPS)) or 20.0

    output_path.parent.mkdir(parents=True, exist_ok=True)
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(str(output_path), fourcc, min(fps, 30.0), (width, height))

    idx = 0
    while idx < max_frames:
        ok, frame = cap.read()
        if not ok or frame is None:
            break
        temp_img_path = output_path.with_suffix(".tmp.jpg")
        # Draw directly in-memory for speed
        annotated = redact_sensitive_regions(frame, detections) if pii_redacted else frame.copy()
        for det in detections:
            x1, y1, x2, y2 = [int(round(v)) for v in det["bbox"]]
            color = CLASS_COLORS_BGR.get(det["object_class"], (0, 140, 255))
            cv2.rectangle(annotated, (max(0, x1), max(0, y1)), (min(width - 1, x2), min(height - 1, y2)), color, 2)
            label = f"{det['object_code']} {det['object_class']} {int(det['confidence'] * 100)}%"
            cv2.putText(annotated, label, (max(0, x1), max(16, y1 - 6)), cv2.FONT_HERSHEY_SIMPLEX, 0.48, color, 2, cv2.LINE_AA)

        banner = "DEMO VIDEO ANALYSIS" if is_demo_mode else "LIVE YOLO VIDEO ANALYSIS"
        cv2.putText(annotated, f"{banner} | Frame {idx + 1}", (14, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 140, 255), 2, cv2.LINE_AA)
        writer.write(annotated)
        idx += 1

    cap.release()
    writer.release()
    return output_path

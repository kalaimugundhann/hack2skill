import time
from pathlib import Path
from typing import Any, Dict, List, Tuple
import cv2
import numpy as np

from app.config import settings


YOLO_CLASS_MAP: Dict[str, str] = {
    "person": "person",
    "car": "vehicle",
    "truck": "vehicle",
    "bus": "vehicle",
    "motorcycle": "vehicle",
    "boat": "vehicle",
}


class DisasterDetector:
    """Object detection service supporting real YOLOv8 weights or a clearly labeled Demo CV fallback."""

    def __init__(self) -> None:
        self.model = None
        self.live_yolo_available = False
        self._try_load_yolo()

    def _try_load_yolo(self) -> None:
        if settings.FORCE_DEMO_AI_MODE or not settings.YOLO_MODEL_PATH:
            self.live_yolo_available = False
            return
        weights = Path(settings.YOLO_MODEL_PATH)
        if not weights.exists():
            self.live_yolo_available = False
            return
        try:
            from ultralytics import YOLO  # type: ignore
            self.model = YOLO(str(weights))
            self.live_yolo_available = True
        except Exception:
            self.model = None
            self.live_yolo_available = False

    def detect_frame(
        self,
        frame: np.ndarray,
        disaster_type: str = "Flood",
        confidence_threshold: float = 0.35,
    ) -> Tuple[List[Dict[str, Any]], bool, str, float]:
        """Run detection on an image frame.

        Returns:
            (detections, is_demo_mode, inference_mode, processing_time_ms)
        """
        t0 = time.perf_counter()
        if self.live_yolo_available and self.model is not None:
            results = self.model.predict(frame, conf=confidence_threshold, verbose=False)
            detections: List[Dict[str, Any]] = []
            for r in results:
                names = r.names
                for box in r.boxes:
                    cls_id = int(box.cls[0])
                    raw_name = str(names.get(cls_id, "object"))
                    mapped = YOLO_CLASS_MAP.get(raw_name, raw_name)
                    conf = float(box.conf[0])
                    x1, y1, x2, y2 = [round(float(v), 2) for v in box.xyxy[0].tolist()]
                    detections.append({
                        "object_class": mapped,
                        "confidence": round(conf, 3),
                        "bbox": [x1, y1, x2, y2],
                        "risk_level": "Critical" if mapped == "person" else "High",
                        "is_demo_prediction": False,
                    })
            elapsed = round((time.perf_counter() - t0) * 1000.0, 2)
            return detections, False, "live_yolo_v8", elapsed

        # Clearly labeled DEMO MODE: OpenCV color/contour extraction + structured disaster scene heuristics
        detections = self._run_demo_cv_pipeline(frame, disaster_type)
        elapsed = round((time.perf_counter() - t0) * 1000.0, 2)
        return detections, True, "demo_simulated", elapsed

    def _run_demo_cv_pipeline(self, frame: np.ndarray, disaster_type: str) -> List[Dict[str, Any]]:
        """Deterministic OpenCV heuristic + demo sample detector. Explicitly tagged is_demo_prediction=True."""
        h, w = frame.shape[:2]
        hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
        detections: List[Dict[str, Any]] = []

        # 1. Detect muddy/blue floodwater-like HSV regions using OpenCV thresholding
        lower_water = np.array([15, 25, 40])
        upper_water = np.array([115, 210, 220])
        mask = cv2.inRange(hsv, lower_water, upper_water)
        kernel = np.ones((7, 7), np.uint8)
        mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel)
        contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        large_regions = sorted([c for c in contours if cv2.contourArea(c) > (w * h * 0.03)], key=cv2.contourArea, reverse=True)

        if large_regions:
            for c in large_regions[:2]:
                x, y, bw, bh = cv2.boundingRect(c)
                region_cls = "flooded_region" if disaster_type in ("Flood", "Cyclone") else "affected_area"
                detections.append({
                    "object_class": region_cls,
                    "confidence": 0.84,
                    "bbox": [float(x), float(y), float(x + bw), float(y + bh)],
                    "risk_level": "Critical",
                    "is_demo_prediction": True,
                })
        else:
            detections.append({
                "object_class": "flooded_region" if disaster_type in ("Flood", "Cyclone") else "affected_area",
                "confidence": 0.78,
                "bbox": [round(w * 0.08, 1), round(h * 0.42, 1), round(w * 0.76, 1), round(h * 0.92, 1)],
                "risk_level": "Critical",
                "is_demo_prediction": True,
            })

        # 2. Edge-based structural contours for candidate buildings / damaged infrastructure
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        edges = cv2.Canny(gray, 70, 170)
        edge_contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        struct_boxes = []
        for c in sorted(edge_contours, key=cv2.contourArea, reverse=True):
            x, y, bw, bh = cv2.boundingRect(c)
            if bw * bh > (w * h * 0.015) and bw > 35 and bh > 35:
                struct_boxes.append((x, y, x + bw, y + bh))
            if len(struct_boxes) >= 2:
                break

        if struct_boxes:
            for idx, (x1, y1, x2, y2) in enumerate(struct_boxes):
                cls = "building" if idx == 0 else "damaged_infrastructure"
                detections.append({
                    "object_class": cls,
                    "confidence": round(0.86 - idx * 0.05, 2),
                    "bbox": [float(x1), float(y1), float(x2), float(y2)],
                    "risk_level": "High" if idx == 0 else "Critical",
                    "is_demo_prediction": True,
                })
        else:
            detections.append({
                "object_class": "building",
                "confidence": 0.85,
                "bbox": [round(w * 0.52, 1), round(h * 0.14, 1), round(w * 0.79, 1), round(h * 0.44, 1)],
                "risk_level": "High",
                "is_demo_prediction": True,
            })
            detections.append({
                "object_class": "damaged_infrastructure",
                "confidence": 0.79,
                "bbox": [round(w * 0.62, 1), round(h * 0.54, 1), round(w * 0.88, 1), round(h * 0.76, 1)],
                "risk_level": "Critical",
                "is_demo_prediction": True,
            })

        # 3. Sample demo person & vehicle targets (explicitly tagged demo)
        demo_targets = [
            ("person", 0.88, [w * 0.22, h * 0.32, w * 0.27, h * 0.43], "Critical"),
            ("person", 0.82, [w * 0.29, h * 0.35, w * 0.34, h * 0.45], "Critical"),
            ("vehicle", 0.84, [w * 0.40, h * 0.56, w * 0.53, h * 0.66], "High"),
        ]
        for cls, conf, (x1, y1, x2, y2), risk in demo_targets:
            detections.append({
                "object_class": cls,
                "confidence": conf,
                "bbox": [round(x1, 1), round(y1, 1), round(x2, 1), round(y2, 1)],
                "risk_level": risk,
                "is_demo_prediction": True,
            })

        return detections


detector_service = DisasterDetector()

import math
from typing import Dict, Optional, Tuple


EARTH_RADIUS_M = 6378137.0


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate great-circle distance in meters between two WGS84 coordinates."""
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlmb = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlmb / 2.0) ** 2
    return 2.0 * EARTH_RADIUS_M * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))


def compute_gsd_cm_per_px(
    altitude_m: float,
    focal_length_mm: float,
    sensor_width_mm: float,
    image_width_px: int,
) -> float:
    """Compute Ground Sample Distance in cm/pixel using pinhole camera geometry."""
    if image_width_px <= 0 or focal_length_mm <= 0:
        return 0.0
    gsd_m = (altitude_m * sensor_width_mm) / (focal_length_mm * image_width_px)
    return round(gsd_m * 100.0, 3)


def pixel_bbox_to_latlon(
    bbox: list[float],
    image_width_px: int,
    image_height_px: int,
    sensor_lat: Optional[float],
    sensor_lon: Optional[float],
    sensor_alt_m: Optional[float],
    yaw_deg: float = 0.0,
    pitch_deg: float = -90.0,
    roll_deg: float = 0.0,
    focal_length_mm: float = 24.0,
    sensor_width_mm: float = 36.0,
    fallback_lat: Optional[float] = None,
    fallback_lon: Optional[float] = None,
    has_verified_exif_gnss: bool = False,
) -> Dict[str, Optional[float] | str]:
    """Project a bounding box center to WGS84 coordinates using UAV pose + camera intrinsics.

    Clearly reports location_source and positional_uncertainty_m so estimated/missing GPS
    is never disguised as ground-truth surveyed coordinates.
    """
    if sensor_lat is None or sensor_lon is None:
        if fallback_lat is None or fallback_lon is None:
            return {
                "latitude": None,
                "longitude": None,
                "location_source": "unavailable",
                "positional_uncertainty_m": None,
            }
        # Estimate relative to mission center when sensor GPS is absent
        cx = (bbox[0] + bbox[2]) / 2.0
        cy = (bbox[1] + bbox[3]) / 2.0
        dx_norm = (cx - image_width_px / 2.0) / max(1, image_width_px)
        dy_norm = (image_height_px / 2.0 - cy) / max(1, image_height_px)
        est_lat = round(fallback_lat + (dy_norm * 300.0) / 111320.0, 7)
        est_lon = round(fallback_lon + (dx_norm * 300.0) / (111320.0 * max(0.1, math.cos(math.radians(fallback_lat)))), 7)
        return {
            "latitude": est_lat,
            "longitude": est_lon,
            "location_source": "estimated_from_mission_center",
            "positional_uncertainty_m": 45.0,
        }

    alt = sensor_alt_m if (sensor_alt_m and sensor_alt_m > 0) else 120.0
    cx = (bbox[0] + bbox[2]) / 2.0
    cy = (bbox[1] + bbox[3]) / 2.0

    # Pixel offset from principal point (image center)
    dx_px = cx - (image_width_px / 2.0)
    dy_px = (image_height_px / 2.0) - cy  # Up in image = forward/north when yaw=0

    # Pinhole focal length in pixels
    fx_px = (focal_length_mm / sensor_width_mm) * max(1, image_width_px)

    # Oblique viewing compensation from nadir (-90 deg)
    nadir_tilt_rad = math.radians(max(0.0, min(70.0, abs(-90.0 - pitch_deg))))
    slant_range_m = alt / max(0.25, math.cos(nadir_tilt_rad))

    ground_x_cam = (dx_px / fx_px) * slant_range_m
    ground_y_cam = (dy_px / fx_px) * slant_range_m + alt * math.tan(nadir_tilt_rad)

    # Rotate camera-frame ground offsets by UAV heading (yaw_deg clockwise from North) + roll adjustment
    yaw_rad = math.radians(yaw_deg)
    roll_offset_m = alt * math.tan(math.radians(roll_deg))
    ground_x_cam += roll_offset_m

    east_m = ground_x_cam * math.cos(yaw_rad) + ground_y_cam * math.sin(yaw_rad)
    north_m = -ground_x_cam * math.sin(yaw_rad) + ground_y_cam * math.cos(yaw_rad)

    dlat = north_m / 111320.0
    dlon = east_m / (111320.0 * max(0.1, math.cos(math.radians(sensor_lat))))

    lat = round(sensor_lat + dlat, 7)
    lon = round(sensor_lon + dlon, 7)

    # Uncertainty grows with altitude and oblique pitch angle
    uncertainty_m = round(2.5 + (alt * 0.018) + (math.degrees(nadir_tilt_rad) * 0.12), 2)
    source = "verified_gnss" if has_verified_exif_gnss and abs(pitch_deg + 90.0) <= 5.0 else "estimated_from_uav_pose"

    return {
        "latitude": lat,
        "longitude": lon,
        "location_source": source,
        "positional_uncertainty_m": uncertainty_m,
    }

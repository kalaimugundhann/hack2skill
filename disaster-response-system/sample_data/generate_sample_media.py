"""Generate synthetic UAV/satellite disaster test media (JPG, PNG, MP4) for local upload testing."""
from pathlib import Path
import cv2
import numpy as np

OUT_DIR = Path(__file__).resolve().parent / "generated"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def make_synthetic_flood_scene(width: int = 1280, height: int = 720, shift: int = 0) -> np.ndarray:
    img = np.zeros((height, width, 3), dtype=np.uint8)
    # Land background (olive/earth tone)
    img[:, :] = (65, 95, 75)
    # Flooded river corridor (muddy teal-blue)
    cv2.rectangle(img, (40, int(height * 0.42)), (int(width * 0.78), height - 20), (165, 130, 75), -1)
    # Road strip
    cv2.rectangle(img, (0, int(height * 0.56)), (width, int(height * 0.65)), (90, 90, 95), -1)
    # Buildings (rooftops)
    cv2.rectangle(img, (650 + shift, 90), (880 + shift, 240), (190, 195, 205), -1)
    cv2.rectangle(img, (910 + shift, 130), (1120 + shift, 290), (170, 175, 185), -1)
    # Stranded vehicle
    cv2.rectangle(img, (510 + shift, 410), (610 + shift, 460), (40, 110, 230), -1)
    # People on higher ground
    cv2.circle(img, (295 + shift, 260), 14, (0, 130, 255), -1)
    cv2.circle(img, (345 + shift, 275), 14, (0, 130, 255), -1)
    cv2.putText(img, "SYNTHETIC TEST UAV FLOOD SCENE", (20, 40), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2)
    return img


if __name__ == "__main__":
    uav_img = make_synthetic_flood_scene()
    cv2.imwrite(str(OUT_DIR / "sample_uav_flood.jpg"), uav_img)

    sat_img = cv2.resize(make_synthetic_flood_scene(shift=25), (1024, 1024))
    cv2.imwrite(str(OUT_DIR / "sample_satellite_flood.png"), sat_img)

    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(str(OUT_DIR / "sample_uav_flyover.mp4"), fourcc, 15.0, (1280, 720))
    for i in range(45):
        writer.write(make_synthetic_flood_scene(shift=i * 2))
    writer.release()
    print(f"Generated sample media in {OUT_DIR}")

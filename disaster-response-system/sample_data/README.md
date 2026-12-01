# Sample Disaster Datasets (Testing & Demo Fixtures)

This directory contains controlled demonstration datasets for testing the **NDMA-ISRO DRISHTI** pipeline without requiring live satellite feeds or classified disaster telemetry:

- `sample_flood_geojson.json`: Sample flood polygon and obstructed road GeoJSON layers for the Brahmaputra Sector-4 demonstration mission.
- `uav_metadata_sample.json`: Sample UAV GNSS, altitude, gimbal orientation, and camera intrinsic parameters.
- `ground_truth_eval.json`: Controlled synthetic benchmark fixture with ground-truth bounding boxes and reference coordinates for verifying precision, recall, and georeferencing positional error (<= 10 m target).
- `generate_sample_media.py`: Generates synthetic test `.jpg`, `.png`, and `.mp4` UAV/satellite flood scenes in `sample_data/generated/` so you can test the Upload & AI Detection module locally.

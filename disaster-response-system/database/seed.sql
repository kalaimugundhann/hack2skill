-- Seed data for NDMA-ISRO DRISHTI Disaster Assessment & Response System
-- Note: Sample missions and resources are clearly labeled as demonstration fixtures.

-- Demo users (password for all demo accounts: 'Drishti@2026' hashed with sha256/bcrypt by backend bootstrap, or seeded via API)
INSERT INTO users (username, full_name, email, hashed_password, role, organization)
VALUES
  ('admin', 'Dr. Arjun Nair', 'admin@drishti.ndma.gov.in', '$pbkdf2-sha256$29000$sample$placeholder', 'admin', 'ISRO-NDMA Command Center'),
  ('coordinator', 'Priya Deshmukh', 'coordinator@drishti.ndma.gov.in', '$pbkdf2-sha256$29000$sample$placeholder', 'coordinator', 'State Emergency Operations'),
  ('analyst', 'Rohan Kulkarni', 'analyst@drishti.ndma.gov.in', '$pbkdf2-sha256$29000$sample$placeholder', 'analyst', 'NRSC Geospatial Division'),
  ('responder', 'Cmdr. Vikram Singh', 'responder@drishti.ndma.gov.in', '$pbkdf2-sha256$29000$sample$placeholder', 'responder', 'NDRF 4th Battalion')
ON CONFLICT (username) DO NOTHING;

-- Sample Emergency Resources around Assam / Brahmaputra Flood Corridor & Wayanad / Coastal Odisha
INSERT INTO emergency_resources (resource_code, name, resource_type, latitude, longitude, geom, capacity, available_units, status, contact_info)
VALUES
  ('RES-HOSP-01', 'Gauhati Medical College & Trauma Center', 'hospital', 26.1544, 91.7705, ST_SetSRID(ST_MakePoint(91.7705, 26.1544), 4326), 450, 112, 'available', '+91-361-2529457'),
  ('RES-SHEL-01', 'Kamrup Relief Shelter Complex A', 'shelter', 26.1880, 91.7410, ST_SetSRID(ST_MakePoint(91.7410, 26.1880), 4326), 1200, 480, 'available', 'Control Room #1077'),
  ('RES-NDRF-01', 'NDRF Swift Boat Rescue Unit Alpha', 'rescue_team', 26.1965, 91.7562, ST_SetSRID(ST_MakePoint(91.7562, 26.1965), 4326), 45, 18, 'available', 'VHF Ch-16'),
  ('RES-HELI-01', 'Borjhar Emergency Helipad & Airlift Hub', 'helipad', 26.1061, 91.5859, ST_SetSRID(ST_MakePoint(91.5859, 26.1061), 4326), 6, 4, 'available', 'ATC-ER-02'),
  ('RES-SUP-01', 'Central Medical & Ration Depot', 'supply_depot', 26.1422, 91.7920, ST_SetSRID(ST_MakePoint(91.7920, 26.1422), 4326), 5000, 3200, 'available', 'Logistics-NE-04'),
  ('RES-HOSP-02', 'Wayanad District Field Hospital', 'hospital', 11.6085, 76.0827, ST_SetSRID(ST_MakePoint(76.0827, 11.6085), 4326), 220, 64, 'available', '+91-4936-202234'),
  ('RES-SHEL-02', 'Kalpetta High-Ground Relief Camp', 'shelter', 11.6152, 76.0910, ST_SetSRID(ST_MakePoint(76.0910, 11.6152), 4326), 800, 310, 'available', 'Control Room #1070')
ON CONFLICT (resource_code) DO NOTHING;

-- Sample Disaster Missions
INSERT INTO missions (mission_code, title, disaster_type, location_name, center_lat, center_lon, center_geom, affected_area_sq_km, status, severity, progress_pct, description)
VALUES
  ('MSN-2026-001', 'Brahmaputra Basin Sector-4 Flood Assessment (Sample)', 'Flood', 'Guwahati Riverfront & North Kamrup, Assam', 26.1850, 91.7450, ST_SetSRID(ST_MakePoint(91.7450, 26.1850), 4326), 14.8, 'completed', 'Critical', 100, 'Sample flood monitoring mission combining sentinel flood mask and UAV corridor imagery.'),
  ('MSN-2026-002', 'Wayanad Ridge Slope Instability Survey (Sample)', 'Landslide', 'Meppadi-Chooralmala Corridor, Kerala', 11.5520, 76.1360, ST_SetSRID(ST_MakePoint(76.1360, 11.5520), 4326), 4.2, 'analyzed', 'High', 85, 'Sample UAV corridor assessment for road blockage and damaged structures.'),
  ('MSN-2026-003', 'Puri Coastal Surge Pre-Response Recon (Sample)', 'Cyclone', 'Puri-Konark Coastal Belt, Odisha', 19.8135, 85.8312, ST_SetSRID(ST_MakePoint(85.8312, 19.8135), 4326), 9.6, 'processing', 'High', 60, 'Sample post-cyclone wind & surge assessment mission.')
ON CONFLICT (mission_code) DO NOTHING;

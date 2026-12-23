-- EcoVanguard Command Center — Seed Data (NH-275 Mysuru / SH-17 Ghat / NH-766)

INSERT INTO users (id, full_name, email, role, assigned_unit, phone) VALUES
  ('USR-MGR-01', 'A. Rao', 'ops.manager@ecovanguard.in', 'manager', 'Mysuru Command HQ', '+91-98450-10001'),
  ('USR-OWN-01', 'K. Deshmukh', 'director@ecovanguard.in', 'owner', 'Executive Oversight', '+91-98450-10000'),
  ('USR-CRW-01', 'Suresh Kadam', 'suresh.kadam@ecovanguard.in', 'crew', 'Suresh Kadam – Mysuru Unit', '+91-98450-20011'),
  ('USR-CRW-02', 'Kavitha Nair', 'kavitha.nair@ecovanguard.in', 'crew', 'Kavitha Nair – Ramanagara Unit', '+91-98450-20012'),
  ('USR-CRW-03', 'Rakesh Gowda', 'rakesh.gowda@ecovanguard.in', 'crew', 'Rakesh Gowda – Madikeri Ghat Unit', '+91-98450-20013'),
  ('USR-CRW-04', 'Pradeep Shetty', 'pradeep.shetty@ecovanguard.in', 'crew', 'Pradeep Shetty – Nanjangud Unit', '+91-98450-20014');

INSERT INTO signboards (id, name, corridor, km_marker, gps_lat, gps_lng, sign_type, sign_label, operating_mode, health_status, config_revision) VALUES
  ('EV-NH275-01', 'Bidadi Express Curve', 'NH-275 Mysuru', 32.4, 12.7962, 77.3861, 'curve-right', 'RIGHT CURVE', 'auto', 'healthy', 4),
  ('EV-NH275-02', 'Ramanagara Bypass', 'NH-275 Mysuru', 48.2, 12.7219, 77.2812, 'curve-left', 'LEFT CURVE', 'auto', 'healthy', 3),
  ('EV-NH275-03', 'Channapatna Bridge', 'NH-275 Mysuru', 61.8, 12.6518, 77.2067, 'bridge', 'NARROW BRIDGE', 'auto', 'healthy', 5),
  ('EV-NH275-04', 'Maddur Blind Turn', 'NH-275 Mysuru', 82.5, 12.5844, 77.0439, 'curve-right', 'SHARP CURVE', 'auto', 'low-battery', 2),
  ('EV-NH275-05', 'Mandya Flyover Approach', 'NH-275 Mysuru', 99.1, 12.5223, 76.8975, 'junction', 'MERGE AHEAD', 'auto', 'healthy', 3),
  ('EV-NH275-06', 'Srirangapatna River Curve', 'NH-275 Mysuru', 124.6, 12.4212, 76.6934, 'curve-left', 'RIVER CURVE', 'strobe', 'damaged', 4),
  ('EV-NH766-07', 'Nanjangud Industrial Bend', 'NH-766', 18.3, 12.1191, 76.6808, 'curve-right', 'CURVE AHEAD', 'auto', 'healthy', 2),
  ('EV-NH766-08', 'Begur Forest Crossing', 'NH-766', 34.7, 11.9584, 76.6782, 'wildlife', 'WILDLIFE ZONE', 'auto', 'healthy', 5),
  ('EV-NH766-09', 'Gundlupet Junction Curve', 'NH-766', 56.2, 11.8075, 76.6911, 'junction', 'Y-JUNCTION', 'auto', 'healthy', 3),
  ('EV-SH17-10', 'Hunsur Ghat Entry', 'SH-17 Ghat', 11.4, 12.3071, 76.2904, 'curve-right', 'GHAT ENTRY', 'auto', 'healthy', 6),
  ('EV-SH17-11', 'Kushalnagar Hairpin #4', 'SH-17 Ghat', 42.9, 12.4562, 75.9588, 'hairpin', 'HAIRPIN #4', 'auto', 'damaged', 4),
  ('EV-SH17-12', 'Madikeri Fog Pass', 'SH-17 Ghat', 68.5, 12.4244, 75.7382, 'fog-chevron', 'DENSE FOG', 'auto', 'healthy', 7);

INSERT INTO maintenance_schedules (id, sign_id, title, assigned_tech, due_at, cadence, status, created_by) VALUES
  ('MNT-01', 'EV-NH275-04', 'Tree canopy pruning & solar panel wipe', 'Kavitha Nair – Ramanagara Unit', '2026-12-25 08:30:00', 'once', 'scheduled', 'A. Rao'),
  ('MNT-02', 'EV-SH17-12', 'Pre-monsoon Micro-VAWT bearing lubrication', 'Rakesh Gowda – Madikeri Ghat Unit', '2026-12-28 09:00:00', 'pre-monsoon', 'scheduled', 'A. Rao');

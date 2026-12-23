-- EcoVanguard Command Center — Production SQL Schema (PostgreSQL / SQLite compatible)
-- Run this against PostgreSQL 15+ (or adapt SERIAL/JSONB for SQLite) to persist highway IoT fleet state.

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(40) PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) UNIQUE NOT NULL,
  role VARCHAR(24) NOT NULL CHECK (role IN ('manager', 'crew', 'owner')),
  assigned_unit VARCHAR(120),
  phone VARCHAR(32),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS signboards (
  id VARCHAR(32) PRIMARY KEY,
  name VARCHAR(140) NOT NULL,
  corridor VARCHAR(40) NOT NULL,
  km_marker NUMERIC(6,2) NOT NULL,
  gps_lat NUMERIC(9,6) NOT NULL,
  gps_lng NUMERIC(9,6) NOT NULL,
  sign_type VARCHAR(32) NOT NULL,
  sign_label VARCHAR(40) NOT NULL,
  operating_mode VARCHAR(24) NOT NULL DEFAULT 'auto',
  health_status VARCHAR(24) NOT NULL DEFAULT 'healthy',
  firmware_version VARCHAR(32) NOT NULL DEFAULT 'v3.4.2-EV',
  eco_standby_pct INT NOT NULL DEFAULT 20,
  boost_brightness_pct INT NOT NULL DEFAULT 100,
  radar_hold_sec INT NOT NULL DEFAULT 20,
  low_battery_threshold_pct INT NOT NULL DEFAULT 15,
  rain_fog_sensitivity VARCHAR(16) NOT NULL DEFAULT 'Medium',
  config_revision INT NOT NULL DEFAULT 1,
  last_heartbeat_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS telemetry_logs (
  id BIGSERIAL PRIMARY KEY,
  sign_id VARCHAR(32) NOT NULL REFERENCES signboards(id) ON DELETE CASCADE,
  recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  battery_voltage_v NUMERIC(4,2) NOT NULL,
  battery_soc_pct NUMERIC(5,2) NOT NULL,
  solar_input_w NUMERIC(5,2) NOT NULL,
  wind_input_w NUMERIC(5,2) NOT NULL,
  load_draw_w NUMERIC(5,2) NOT NULL,
  monsoon_autonomy_days NUMERIC(4,1) NOT NULL,
  ambient_lux INT NOT NULL,
  radar_vehicle_count INT NOT NULL,
  rain_moisture_pct INT NOT NULL,
  pole_tilt_deg NUMERIC(5,2) NOT NULL,
  vibration_g NUMERIC(4,2) NOT NULL,
  led_current_ma INT NOT NULL,
  current_brightness_pct INT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_telemetry_sign_time ON telemetry_logs(sign_id, recorded_at DESC);

CREATE TABLE IF NOT EXISTS incidents (
  id VARCHAR(32) PRIMARY KEY,
  sign_id VARCHAR(32) NOT NULL REFERENCES signboards(id) ON DELETE CASCADE,
  fault_type VARCHAR(60) NOT NULL,
  severity VARCHAR(16) NOT NULL CHECK (severity IN ('critical', 'warning')),
  root_cause VARCHAR(240) NOT NULL,
  trigger_reading VARCHAR(120) NOT NULL,
  stage INT NOT NULL CHECK (stage BETWEEN 1 AND 5),
  assigned_tech VARCHAR(120),
  spare_parts_json TEXT,
  notes TEXT,
  detected_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS maintenance_schedules (
  id VARCHAR(32) PRIMARY KEY,
  sign_id VARCHAR(32) NOT NULL REFERENCES signboards(id) ON DELETE CASCADE,
  title VARCHAR(140) NOT NULL,
  assigned_tech VARCHAR(120) NOT NULL,
  due_at TIMESTAMP NOT NULL,
  cadence VARCHAR(32) NOT NULL CHECK (cadence IN ('once', 'weekly', 'monthly', 'pre-monsoon')),
  status VARCHAR(24) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'in-progress', 'completed')),
  created_by VARCHAR(120) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ai_verifications (
  id VARCHAR(32) PRIMARY KEY,
  incident_id VARCHAR(32) NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  sign_id VARCHAR(32) NOT NULL REFERENCES signboards(id) ON DELETE CASCADE,
  verified_by_model VARCHAR(80) NOT NULL,
  verdict VARCHAR(16) NOT NULL CHECK (verdict IN ('PASS', 'REVIEW')),
  confidence_pct NUMERIC(5,2) NOT NULL,
  summary TEXT NOT NULL,
  photo_mime VARCHAR(48),
  submitted_by VARCHAR(120) NOT NULL,
  verified_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS webhook_endpoints (
  id VARCHAR(32) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  platform VARCHAR(32) NOT NULL CHECK (platform IN ('slack', 'discord', 'teams', 'telegram', 'generic')),
  endpoint_url TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  rules_json TEXT NOT NULL,
  tilt_threshold_deg NUMERIC(4,1) NOT NULL DEFAULT 15.0,
  battery_threshold_pct INT NOT NULL DEFAULT 15,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS alert_notifications (
  id VARCHAR(32) PRIMARY KEY,
  sign_id VARCHAR(32),
  recipient_role VARCHAR(24) NOT NULL,
  cause_only_summary VARCHAR(240) NOT NULL,
  severity VARCHAR(16) NOT NULL,
  webhook_status VARCHAR(40),
  acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

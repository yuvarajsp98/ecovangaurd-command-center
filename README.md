# EcoVanguard Command Center

IoT Highway Fleet Monitoring, Remote Control & Predictive Maintenance platform for off-grid, hybrid-powered (**Solar PV + Micro-VAWT**) smart road signboards along **NH-275 Bengaluru-Mysuru Expressway**, **SH-17 Ghat**, and **NH-766 Forest Corridor**.

## Live Website
https://yuvarajsp98.github.io/ecovangaurd-command-center/

## Repository Structure
- \index.html\, \enterprise-suite.js\, \enterprise-suite.css\ — Live zero-build GitHub Pages web application
- \eact-app/\ — Full **React + TypeScript + Tailwind CSS + Lucide + Recharts + Three.js** source project (\
pm install && npm run dev\)
- \irmware/esp32_mpu6050_idf/\ — Pure native **ESP-IDF (C / FreeRTOS)** MPU6050 firmware for ESP32 Dev Boards (no Arduino)
- \database/schema.sql\ & \database/seed.sql\ — Production PostgreSQL / SQLite schema and seeded fleet data

## Key Features
- **Dual Structural Alert Classification (MPU6050)**:
  - **CRITICAL: HIT / ACCIDENT** (\>2.5g\, angular jerk \>120°/s\, or knockdown \>35°\) — flashing crimson top banner, radar shockwave map pin, \250 ms\ Emergency Orange Hazard Strobe, Patrol + Crane priority
  - **WARNING: POLE TILT** (\12°–35°\ static lean, low shock \<2.5g\) — amber warning badge & scheduled anchor-bolt leveling crew
- **Interactive Highway Corridor Map & Digital Twin Inspector** (zoom/pan, pulsing fault pins, backlit safety-orange sign preview, tilt angle, rain/fog overlay, ESP32 config push)
- **Live Telemetry (2s updates) & Remote Controls** (Force 100%, Emergency Strobe, Auto Adaptive, Soft-Reboot, Maintenance, bulk storm overrides)
- **Damage & Fault Triage (5-Stage Retrieval Pipeline)** with Kanban & Timeline views, technician dispatch, spare parts logging, and restore workflow
- **Dual Role-Based Access**: Manager Console & Field Crew / Maintenance Portal with scheduled preventive maintenance and emergency backup requests
- **Live Camera Capture + Strict AI Photo Verification** (rejects unrelated photos; auto-closes ticket, reconnects signboard online, pushes root-cause-only alert to Manager & Owner; optional Gemini 2.0 Flash Vision)
- **Automated Alerts & Webhooks** (Slack, Discord, Teams, Telegram, REST JSON) + **CSV / Printable PDF Export**
- **Interactive 3D Digital Twin & Image-to-Video (.webm) Exporter**
- **Google Maps Embed & Crew Directions**, **SQL Database Explorer**, and **Gemini AI Copilot + Voice Commands**
# AeroGuard — Air Quality Monitoring, Analytics & Pollution Alert System

AeroGuard is a full-stack environmental monitoring platform built to track multi-station urban air quality, calculate Indian CPCB Air Quality Index (AQI) scores, identify pollution hotspots, generate automatic threshold alerts, provide actionable health advisories, simulate live sensor telemetry, and export structured CSV/text reports.

Aligned with United Nations Sustainable Development Goals:
- **SDG 3:** Good Health and Well-being
- **SDG 11:** Sustainable Cities and Communities
- **SDG 13:** Climate Action

> **Note for College Submission:** The original Java / JavaFX / Maven OOP desktop implementation is preserved intact inside the `/aeroguard` directory.

---

## Features & Modules

1. **Live Air Quality Dashboard** — Citywide & station-scoped AQI with CPCB health description, station health, active sensors, total recorded readings, active & critical alerts, average pollutant & weather strip (PM2.5, PM10, NO2, SO2, CO, O3, Temperature, Humidity), AQI trend chart, station comparison chart, category & dominant pollutant distribution, and recent readings.
2. **Monitoring Stations Management (CRUD)** — Create, edit, inspect, filter, search, and delete stations with station code, name, area, zone, GPS coordinates, operational status, installation date, and associated sensors/readings.
3. **Sensor Hardware & Health Management (CRUD)** — Register and edit particulate/gas/multi-pollutant sensors, assign to stations, monitor battery health (`0–100%`), serial numbers, statuses (`ONLINE`, `CALIBRATING`, `OFFLINE`, `FAULTY`), and trigger calibration.
4. **Pollution Readings & CPCB AQI Engine (CRUD)** — Record, validate, edit, filter, and delete multi-pollutant readings with real-time CPCB sub-index calculation, overall AQI, category, and dominant pollutant detection.
5. **Pollution Alerts & Incident Workflow** — Automatic alert generation when readings exceed the configured AQI threshold (`alert_type`, dominant pollutant, observed concentration, threshold value, severity). Supports filtering, acknowledging, resolving with mitigation notes, and deleting.
6. **Historical Data & Hotspot Analytics** — Daily, weekly, and monthly trend aggregation; filterable by station, dominant pollutant, and custom date range; station comparisons and weighted hotspot risk ranking.
7. **Dynamic Health & Environmental Recommendations** — Automatically matched to live AQI tier, active alert count, and dominant pollutant, plus the complete 6-tier CPCB advisory matrix.
8. **Backend Sensor Simulation Engine** — Generates realistic telemetry on the Node.js server across 3 scenarios (`NORMAL`, `RUSH_HOUR`, `POLLUTION_EVENT`), explicitly tagged `data_source = SIMULATED`, feeding into the full AQI & alerting pipeline.
9. **Reports, Multi-Dataset CSV Exports & Audit Trail** — Export 5 CSV datasets (**Readings, Stations, Sensors, Alerts, Historical Analytics**) plus a formatted `.txt` executive summary, configure alert/hotspot thresholds, and inspect server-side audit logs.
10. **Role-Based Authentication** — Server-side `scrypt` password hashing, HMAC-signed Bearer tokens kept strictly in memory, first-run administrator account claim, and write protection on all mutating endpoints.

---

## Architecture & Data Modes

AeroGuard strictly separates **Real Local MySQL 8 Mode** from **Preview Demo Mode**:

- **Real MySQL 8 Mode (`DB_MODE=mysql` or when `DB_HOST` is set in `.env`):**
  - Connects directly to your local or hosted MySQL 8 server using `mysql2/promise` connection pooling and parameterized SQL queries.
  - Never silently falls back to fake or in-memory data if MySQL is offline — displays a clear diagnostic & retry screen instead.
  - Auto-initializes schema and seeds initial Bengaluru monitoring data only when the database is empty (never overwrites existing user data).
- **Preview Demo Mode (`DB_MODE=demo` or when `.env` is absent in cloud previews):**
  - Uses an isolated server-side in-memory repository (`server/db/demoRepository.ts`) so the full interactive app can be previewed immediately without credentials.
  - Clearly labeled **Preview Demo Mode** in the top bar and never mixes with MySQL records.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide Icons, Vite
- **Backend:** Node.js, Express, TypeScript (`tsx`)
- **Database:** MySQL 8 (`mysql2/promise`), raw parameterized SQL + idempotent schema/seed scripts
- **Testing:** Node.js native test runner (`node:test`) with `tsx`

---

## Local Setup on Windows (MySQL 8 + PowerShell + Antigravity / VS Code)

Follow these exact steps after downloading and extracting the project ZIP on Windows:

### 1. Prerequisites
Install:
- **Node.js 20 LTS or newer** (`node -v`)
- **MySQL 8.0 Server** (via MySQL Installer for Windows)

### 2. Verify MySQL 8 Service is Running
Open **PowerShell** and check your MySQL service:
```powershell
Get-Service -Name "MySQL*"
```
If it is stopped, start it (run PowerShell as Administrator if prompted):
```powershell
Start-Service MySQL80
```

### 3. Open the Project in Antigravity (or VS Code)
1. Extract the downloaded ZIP archive (e.g., to `C:\Projects\aeroguard`).
2. Open the extracted folder in **Antigravity** (or VS Code).
3. Open an integrated **PowerShell** terminal in the project root directory.

### 4. Create Your Local `.env` File
Copy `.env.example` to `.env`:
```powershell
Copy-Item .env.example .env
```
Open `.env` and enter your local MySQL 8 credentials:
```env
DB_MODE=mysql
DB_HOST=localhost
DB_PORT=3306
DB_NAME=aeroguard_db
DB_USER=root
DB_PASSWORD=your_local_mysql_password
DB_SSL=false
PORT=3000
ADMIN_PASSWORD=
```
*(Optional: Set `ADMIN_PASSWORD` if you want a pre-configured `admin` login, or leave it blank to claim your administrator account on first launch in the UI.)*

### 5. Install Dependencies
```powershell
npm install
```

### 6. Initialize the MySQL 8 Schema & Seed Bengaluru Data
Run the built-in CLI initializer:
```powershell
npm run db:init
```
This automatically:
- Creates `aeroguard_db` (if your MySQL user has `CREATE DATABASE` privileges; otherwise run `CREATE DATABASE aeroguard_db;` once in MySQL Workbench / CLI)
- Creates all 8 relational tables (`users`, `monitoring_stations`, `sensors`, `pollution_readings`, `alerts`, `recommendations`, `app_settings`, `audit_logs`)
- Seeds 6 Bengaluru monitoring stations, 10 sensors, 27 historical readings, alerts, and 6 CPCB health advisories **only if the database is empty**

*(You can also run `database/mysql/schema.sql` and `database/mysql/seed.sql` manually in MySQL Workbench if preferred.)*

### 7. Start the Application
```powershell
npm run dev
```
You should see:
```text
[AeroGuard MySQL] MySQL 8 schema ready & verified ...
[AeroGuard Server] Listening on http://0.0.0.0:3000
```

### 8. Open AeroGuard in Your Browser
Visit:
```text
http://localhost:3000
```
The header will display **MySQL 8 Connected (`aeroguard_db`)**.

### 9. Claim Your Admin Account & Verify Persistence
1. Click **Claim Admin** in the top right and set a password (minimum 8 characters).
2. Add a monitoring station or record a high-pollution reading (e.g., use **Fill High-Pollution Test Sample** in the Readings tab).
3. Confirm an alert is automatically generated in the **Alerts** tab.
4. Refresh the browser (`F5`) or verify directly in MySQL:
```sql
USE aeroguard_db;
SELECT id, station_code, name, status FROM monitoring_stations;
SELECT id, station_id, aqi_value, aqi_category, dominant_pollutant FROM pollution_readings ORDER BY id DESC LIMIT 10;
SELECT id, alert_type, severity, status, observed_value, threshold_value FROM alerts ORDER BY id DESC LIMIT 10;
```

---

## Running Tests & Production Build

```powershell
# TypeScript type-check
npm run lint

# Run unit & end-to-end API integration tests
npm test

# Build frontend production bundle
npm run build
```

---

## REST API Overview

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Backend, MySQL/Demo mode & simulation health |
| `POST` | `/api/db/init` | Re-run schema initialization & idempotent seeding |
| `GET` | `/api/auth/status` | Auth & first-run admin bootstrap status |
| `POST` | `/api/auth/setup` | Claim initial administrator account |
| `POST` | `/api/auth/login` | Sign in and obtain Bearer session token |
| `GET` | `/api/dashboard` | Live KPIs, AQI trends, snapshots, alerts & pollutant distribution |
| `GET/POST/PUT/DELETE` | `/api/stations` | Full monitoring station CRUD + `/api/stations/:id` detail |
| `GET/POST/PUT/DELETE` | `/api/sensors` | Full sensor CRUD + `POST /api/sensors/:id/calibrate` |
| `GET/POST/PUT/DELETE` | `/api/readings` | Readings CRUD with CPCB AQI calculation & auto-alerting |
| `GET/PATCH/DELETE` | `/api/alerts` | List alerts, `/acknowledge`, `/resolve`, and delete |
| `GET` | `/api/analytics` | Daily/weekly/monthly trends, pollutant/date filters & hotspots |
| `GET` | `/api/recommendations` | Active CPCB health advisory + dominant pollutant guidance |
| `GET/POST` | `/api/simulation/*` | Simulation status, `generate`, `start`, and `stop` |
| `GET` | `/api/reports/summary` | Aggregated station-wise report summary |
| `GET` | `/api/reports/csv?type=...` | CSV exports for `readings`, `stations`, `sensors`, `alerts`, `analytics` |
| `GET/PUT` | `/api/settings` | Read/update AQI & hotspot thresholds (Admin only) |
| `GET` | `/api/audit-logs` | Recent user and system action audit trail |

---

## Security Practices

- All SQL statements use parameterized placeholders (`?`) via `mysql2/promise`.
- Database credentials stay strictly in server-side `.env` variables (never exposed to browser code or committed to Git — `.env` is listed in `.gitignore`).
- Passwords are stored using salted `scrypt` hashes and verified with constant-time comparisons; session tokens are HMAC-SHA256 signed and stored only in JavaScript memory.
- CSV exports neutralize formula prefixes (`=`, `+`, `-`, `@`) to prevent spreadsheet formula injection.

---

## Folder Structure

```text
├── database/mysql/       # Standalone schema.sql & seed.sql for MySQL 8
├── server/               # Express backend (config, db repositories, routes, services)
├── src/                  # React + TypeScript frontend dashboard & components
├── tests/                # Unit & end-to-end REST API integration tests
├── aeroguard/            # Preserved Java / JavaFX / Maven OOP college project
├── server.ts             # Express + Vite server entry point
├── .env.example          # Local MySQL 8 environment template
└── package.json          # Scripts & dependencies
```

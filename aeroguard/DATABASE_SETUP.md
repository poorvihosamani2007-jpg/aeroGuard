# AeroGuard — MySQL Database Setup Guide

AeroGuard runs immediately in **Persistent Local File Demo Mode** without MySQL. When you are ready to connect MySQL (`aeroguard_db`), follow these steps.

---

## 1. Prerequisites
- **MySQL Server 8.0+** (or MySQL Community Installer on Windows)
- **MySQL CLI** (`mysql`) or **MySQL Workbench**

---

## 2. Create the Database Schema and Seed Sample Data

Open a terminal in the `aeroguard` project root folder and run:

### Option A — Automated Windows PowerShell Script (Recommended)
```powershell
.\database\setup_mysql.ps1
```
This script prompts securely for your local MySQL password, applies `database\schema.sql` and `database\seed.sql` to `aeroguard_db`, and generates `.env` with `AEROGUARD_STORAGE_MODE=MYSQL` (never hardcoding credentials).

### Option B — Manual MySQL CLI (Windows PowerShell / CMD)
```powershell
mysql -u root -p < database\init.sql
```
*(Or execute `database/schema.sql` first, then `database/seed.sql`.)*

### Option C — Using MySQL Workbench
1. Open **MySQL Workbench** and connect to your local MySQL server.
2. Open and execute **`database/schema.sql`** — this creates `aeroguard_db` and all 6 tables (`users`, `monitoring_stations`, `sensors`, `pollution_readings`, `pollution_alerts`, `app_settings`) with primary keys, foreign keys, check constraints, and indexes.
3. Open and execute **`database/seed.sql`** — this inserts default accounts (`admin`, `operator`, `public`), 5 campus monitoring stations, 8 sensors, historical readings, and sample alerts.

---

## 3. Configure Database Credentials (Never Hardcoded)

Copy `.env.example` to `.env` in the `aeroguard` folder:

```powershell
Copy-Item .env.example .env
```

Edit `.env` with your local MySQL credentials:

```env
AEROGUARD_STORAGE_MODE=MYSQL
AEROGUARD_DB_URL=jdbc:mysql://localhost:3306/aeroguard_db?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC
AEROGUARD_DB_USER=root
AEROGUARD_DB_PASSWORD=your_actual_local_password
```

Alternatively, set them directly as Windows PowerShell environment variables (takes precedence over `.env`):

```powershell
$env:AEROGUARD_STORAGE_MODE="MYSQL"
$env:AEROGUARD_DB_URL="jdbc:mysql://localhost:3306/aeroguard_db?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC"
$env:AEROGUARD_DB_USER="root"
$env:AEROGUARD_DB_PASSWORD="your_actual_local_password"
mvn javafx:run
```

> **Security Note:** `.env` is listed in `.gitignore` so credentials are never committed to version control.

---

## 4. Verify Connection
1. Launch AeroGuard with `mvn javafx:run`.
2. On the login screen and top header bar, verify the badge shows **`MYSQL CONNECTED`**.
3. Log in as `admin` / `admin123`, open **Settings & Database**, and click **Test MySQL Connection**.
4. If MySQL is unreachable at startup, AeroGuard safely falls back to Demo Mode without crashing.

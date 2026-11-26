# AeroGuard — Air Quality Monitoring, Analytics and Pollution Alert System

A JavaFX + Maven + JDBC/MySQL desktop application built for Object-Oriented Java Programming, addressing **UN SDG 11 (Sustainable Cities & Communities)**, **UN SDG 3 (Good Health & Well-being)**, and **UN SDG 13 (Climate Action)**.

---

## Key Features
- **Role-Based Access Control:** Administrator, Monitoring Operator, and Public Viewer roles with salted SHA-256 authentication.
- **Monitoring Station & Sensor Management:** Full CRUD, search, station-sensor association, and sensor calibration.
- **Multi-Pollutant Readings & Validation:** Captures PM2.5, PM10, NO2, SO2, CO, O3, Temperature (°C), and Humidity (%) with domain bounds checking and custom exceptions.
- **CPCB AQI Calculation Engine:** Piecewise linear interpolation computing sub-indices, overall AQI (0–500), dominant pollutant, and 6 categories (**Good, Satisfactory, Moderate, Poor, Very Poor, Severe**).
- **Automated Pollution Alerts & Advisories:** Auto-generates alerts above configurable thresholds; supports Acknowledge/Resolve workflow and tailored health/campus recommendations.
- **Visual Analytics & Hotspot Detection:** JavaFX `LineChart`, `BarChart`, and `PieChart` analytics plus `PriorityQueue`-ranked pollution hotspots.
- **Multithreaded Sensor Simulator:** Background `ScheduledExecutorService` supporting **Normal**, **Rush Hour**, and **Pollution Event** scenarios without blocking the JavaFX UI thread.
- **CSV & Text Report Export:** Polymorphic file exporters (`CsvReportGenerator` and `TextSummaryReportGenerator`) with JavaFX `FileChooser`.
- **Cleanly Separated Storage Layers:** Instant **Demo Mode** (persistent local files in `./aeroguard-data/`) and production-ready **MySQL JDBC** layer (`aeroguard_db`).

---

## Prerequisites (Windows)
1. **JDK 17 or 21 LTS** (e.g., Eclipse Temurin / Oracle JDK) — verify with `java -version`.
2. **Apache Maven 3.8+** — verify with `mvn -version`.
3. *(Optional for MySQL Mode)* **MySQL 8.x** — not required for Demo Mode.

---

## Quick Start on Windows (Demo Mode — No MySQL Required)

Open **PowerShell** or **Command Prompt** inside the `aeroguard` folder:

```powershell
cd aeroguard
mvn clean test
mvn javafx:run
```

On first launch in Demo Mode, AeroGuard automatically seeds realistic sample data into `./aeroguard-data/` (stations, sensors, multi-day historical readings, alerts, and settings). All changes persist across restarts.

### Default Login Credentials
| Role | Username | Password |
| :--- | :--- | :--- |
| **Administrator** | `admin` | `admin123` |
| **Monitoring Operator** | `operator` | `operator123` |
| **Public Viewer** | `public` | `public123` *(or click "Continue as Public Dashboard Viewer")* |

---

## Switching to MySQL on Windows
See **[DATABASE_SETUP.md](DATABASE_SETUP.md)** for complete instructions:
1. Run `.\database\setup_mysql.ps1` (creates `aeroguard_db`, seeds data, and writes `.env` securely) — or run `mysql -u root -p < database\init.sql` and copy `.env.example` to `.env`.
2. Run `mvn javafx:run` (or launch `com.aeroguard.Main` / `com.aeroguard.Launcher` from IntelliJ IDEA / Eclipse).

---

## Layered Architecture
```text
com.aeroguard
├── Main.java / Launcher.java / AeroGuardApp.java  Entry points
├── config/          AppConfig, DatabaseManager, RepositoryFactory
├── exception/       Custom exception hierarchy (AeroGuardException & 5 subclasses)
├── model/           BaseEntity, User hierarchy, Sensor hierarchy, Readings, Alerts, Enums
├── dao/             CrudRepository & entity DAO interfaces
│   ├── jdbc/        MySQL JDBC DAO implementations (PreparedStatement + try-with-resources)
│   └── demo/        Separated persistent local-file Demo DAOs + DemoDataSeeder
├── service/         Business logic services, AQI engine, Alerts, Analytics, Hotspots, Reports
│   ├── impl/        StandardAQICalculator, ThresholdAlertEvaluator, HealthRecommendationEngine, Report Generators
│   └── simulation/  SensorSimulationService (ScheduledExecutorService)
├── ui/              NavigationManager, AlertDialogUtil
│   ├── view/        Dedicated JavaFX View classes + aeroguard.css
│   └── controller/  JavaFX Controllers (no SQL or business math in UI)
└── util/            DateTimeUtil, PasswordUtil, ValidationUtil, SessionManager
```

---

## Running Automated JUnit 5 Tests
```powershell
mvn test
```
Covers AQI interpolation across all 6 categories, alert threshold evaluation, health recommendations, hotspot priority ranking, input validation, password hashing, and end-to-end Demo Mode persistence across simulated restarts.

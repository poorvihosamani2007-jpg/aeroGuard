-- =============================================================================
-- AeroGuard Air Quality Monitoring, Analytics and Pollution Alert System
-- MySQL 8.x Schema Definition
-- Database: aeroguard_db
-- =============================================================================

CREATE DATABASE IF NOT EXISTS aeroguard_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE aeroguard_db;

-- 1. Users Table (Single-table inheritance via `role` discriminator)
CREATE TABLE IF NOT EXISTS users (
    user_id        INT AUTO_INCREMENT PRIMARY KEY,
    username       VARCHAR(50)  NOT NULL UNIQUE,
    password_hash  VARCHAR(128) NOT NULL,
    full_name      VARCHAR(100) NOT NULL,
    role           ENUM('ADMIN', 'OPERATOR', 'PUBLIC') NOT NULL,
    is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_users_role (role)
) ENGINE=InnoDB;

-- 2. Monitoring Stations Table
CREATE TABLE IF NOT EXISTS monitoring_stations (
    station_id     INT AUTO_INCREMENT PRIMARY KEY,
    station_code   VARCHAR(25)   NOT NULL UNIQUE,
    name           VARCHAR(100)  NOT NULL,
    zone           VARCHAR(80)   NOT NULL,
    latitude       DECIMAL(9, 6) NOT NULL,
    longitude      DECIMAL(9, 6) NOT NULL,
    status         ENUM('ACTIVE', 'MAINTENANCE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
    created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_stations_zone (zone),
    INDEX idx_stations_status (status)
) ENGINE=InnoDB;

-- 3. Sensors Table (Single-table inheritance via `sensor_type` discriminator)
CREATE TABLE IF NOT EXISTS sensors (
    sensor_id          INT AUTO_INCREMENT PRIMARY KEY,
    station_id         INT          NOT NULL,
    sensor_code        VARCHAR(30)  NOT NULL UNIQUE,
    model_name         VARCHAR(80)  NOT NULL,
    sensor_type        ENUM('PARTICULATE', 'GAS') NOT NULL,
    measured_pollutant ENUM('PM2_5', 'PM10', 'NO2', 'SO2', 'CO', 'O3') NOT NULL,
    unit               VARCHAR(20)  NOT NULL,
    status             ENUM('ONLINE', 'OFFLINE', 'CALIBRATING', 'FAULTY') NOT NULL DEFAULT 'ONLINE',
    last_calibrated_at DATETIME     NULL,
    created_at         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_sensors_station
        FOREIGN KEY (station_id) REFERENCES monitoring_stations(station_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    INDEX idx_sensors_station (station_id),
    INDEX idx_sensors_status (status)
) ENGINE=InnoDB;

-- 4. Pollution Readings Table (6 pollutants + temperature + humidity + computed AQI)
CREATE TABLE IF NOT EXISTS pollution_readings (
    reading_id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    station_id         INT          NOT NULL,
    sensor_id          INT          NULL,
    pm25               DOUBLE       NOT NULL CHECK (pm25 >= 0),
    pm10               DOUBLE       NOT NULL CHECK (pm10 >= 0),
    no2                DOUBLE       NOT NULL CHECK (no2 >= 0),
    so2                DOUBLE       NOT NULL CHECK (so2 >= 0),
    co                 DOUBLE       NOT NULL CHECK (co >= 0),
    o3                 DOUBLE       NOT NULL CHECK (o3 >= 0),
    temperature        DOUBLE       NOT NULL CHECK (temperature >= -50 AND temperature <= 70),
    humidity           DOUBLE       NOT NULL CHECK (humidity >= 0 AND humidity <= 100),
    aqi_value          INT          NOT NULL CHECK (aqi_value >= 0 AND aqi_value <= 500),
    aqi_category       ENUM('GOOD', 'SATISFACTORY', 'MODERATE', 'POOR', 'VERY_POOR', 'SEVERE') NOT NULL,
    dominant_pollutant ENUM('PM2_5', 'PM10', 'NO2', 'SO2', 'CO', 'O3') NOT NULL,
    is_simulated       BOOLEAN      NOT NULL DEFAULT FALSE,
    recorded_by        INT          NULL,
    recorded_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_readings_station
        FOREIGN KEY (station_id) REFERENCES monitoring_stations(station_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_readings_sensor
        FOREIGN KEY (sensor_id) REFERENCES sensors(sensor_id)
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_readings_user
        FOREIGN KEY (recorded_by) REFERENCES users(user_id)
        ON DELETE SET NULL ON UPDATE CASCADE,
    INDEX idx_readings_station_time (station_id, recorded_at DESC),
    INDEX idx_readings_recorded_at (recorded_at DESC),
    INDEX idx_readings_aqi_category (aqi_category)
) ENGINE=InnoDB;

-- 5. Pollution Alerts Table
CREATE TABLE IF NOT EXISTS pollution_alerts (
    alert_id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    station_id       INT          NOT NULL,
    reading_id       BIGINT       NOT NULL,
    aqi_value        INT          NOT NULL,
    severity         ENUM('MODERATE', 'HIGH', 'SEVERE', 'CRITICAL') NOT NULL,
    status           ENUM('OPEN', 'ACKNOWLEDGED', 'RESOLVED') NOT NULL DEFAULT 'OPEN',
    message          VARCHAR(300) NOT NULL,
    triggered_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_by      INT          NULL,
    resolved_at      DATETIME     NULL,
    resolution_notes VARCHAR(300) NULL,
    CONSTRAINT fk_alerts_station
        FOREIGN KEY (station_id) REFERENCES monitoring_stations(station_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_alerts_reading
        FOREIGN KEY (reading_id) REFERENCES pollution_readings(reading_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_alerts_resolved_by
        FOREIGN KEY (resolved_by) REFERENCES users(user_id)
        ON DELETE SET NULL ON UPDATE CASCADE,
    INDEX idx_alerts_status_time (status, triggered_at DESC),
    INDEX idx_alerts_station (station_id)
) ENGINE=InnoDB;

-- 6. Application Settings Table
CREATE TABLE IF NOT EXISTS app_settings (
    setting_key    VARCHAR(60)  PRIMARY KEY,
    setting_value  VARCHAR(255) NOT NULL,
    description    VARCHAR(255) NULL,
    updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

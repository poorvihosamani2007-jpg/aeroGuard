import fs from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { getAppDataMode, getMySqlConfig } from '../config/env';
import { getPool, resetPool, sanitizeDbError, withTransaction } from './pool';
import {
  calculateAqi,
  formatCategoryLabel,
  POLLUTANT_LIMITS,
} from '../services/aqiService';
import {
  DEFAULT_SETTINGS,
  observedValueForPollutant,
  SEED_READING_SAMPLES,
  SEED_RECOMMENDATIONS,
  SEED_SENSORS,
  SEED_STATIONS,
} from './seedData';

export interface InitResult {
  success: boolean;
  schemaCreated: boolean;
  seeded: boolean;
  message: string;
}

function splitSqlStatements(sql: string): string[] {
  return sql
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) =>
      s
        .split(/\r?\n/)
        .filter((line) => !line.trim().startsWith('--'))
        .join('\n')
        .trim()
    )
    .filter((s) => s.length > 0);
}

function formatMySqlDateTime(date: Date): string {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 3600 * 1000);
}

async function ensureDatabaseExistsIfPermitted(): Promise<void> {
  const cfg = getMySqlConfig();
  if (!cfg) return;
  let adminConn: mysql.Connection | null = null;
  try {
    adminConn = await mysql.createConnection({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      connectTimeout: 8000,
      ...(cfg.ssl ? { ssl: { rejectUnauthorized: false } } : {}),
    });
    const safeDbName = cfg.database.replace(/`/g, '');
    await adminConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${safeDbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } catch {
    // Some MySQL user accounts do not have CREATE DATABASE privileges;
    // continue and connect directly to the pre-created database.
  } finally {
    if (adminConn) {
      try {
        await adminConn.end();
      } catch {
        // ignore
      }
    }
  }
}

async function ensureColumnExists(
  pool: mysql.Pool,
  database: string,
  table: string,
  column: string,
  alterSql: string
): Promise<void> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [database, table, column]
  );
  if (rows.length === 0) {
    await pool.query(alterSql);
  }
}

export async function initializeDatabase(): Promise<InitResult> {
  if (getAppDataMode() === 'demo') {
    return {
      success: true,
      schemaCreated: true,
      seeded: true,
      message: 'Running in isolated Preview Demo Mode (in-memory Bengaluru dataset ready).',
    };
  }

  const cfg = getMySqlConfig();
  if (!cfg) {
    return {
      success: false,
      schemaCreated: false,
      seeded: false,
      message:
        'MySQL environment variables are not configured. Copy .env.example to .env and enter your local MySQL credentials.',
    };
  }

  try {
    await resetPool();
    await ensureDatabaseExistsIfPermitted();
    const pool = getPool();

    // Execute schema.sql statements safely (CREATE TABLE IF NOT EXISTS)
    const schemaPath = path.resolve(process.cwd(), 'database', 'mysql', 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    const statements = splitSqlStatements(schemaSql);
    for (const stmt of statements) {
      await pool.query(stmt);
    }

    // Safe additive column migrations for pre-existing local MySQL databases
    await ensureColumnExists(
      pool,
      cfg.database,
      'sensors',
      'battery_level',
      'ALTER TABLE sensors ADD COLUMN battery_level TINYINT UNSIGNED NOT NULL DEFAULT 100 AFTER status'
    );
    await ensureColumnExists(
      pool,
      cfg.database,
      'alerts',
      'alert_type',
      "ALTER TABLE alerts ADD COLUMN alert_type VARCHAR(48) NOT NULL DEFAULT 'AQI_THRESHOLD_EXCEEDANCE' AFTER reading_id"
    );
    await ensureColumnExists(
      pool,
      cfg.database,
      'alerts',
      'observed_value',
      'ALTER TABLE alerts ADD COLUMN observed_value DECIMAL(8, 2) NULL AFTER pollutant'
    );
    await ensureColumnExists(
      pool,
      cfg.database,
      'alerts',
      'threshold_value',
      'ALTER TABLE alerts ADD COLUMN threshold_value INT NOT NULL DEFAULT 150 AFTER observed_value'
    );

    // Seed recommendations & default settings idempotently
    await seedSettingsAndRecommendations(pool);

    // Seed Bengaluru stations, sensors, readings & alerts ONLY when monitoring_stations is empty
    const [stationCountRows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT COUNT(*) AS cnt FROM monitoring_stations'
    );
    const stationCount = Number(stationCountRows[0]?.cnt ?? 0);

    let seeded = false;
    if (stationCount === 0) {
      await seedBengaluruData();
      seeded = true;
    }

    return {
      success: true,
      schemaCreated: true,
      seeded,
      message: seeded
        ? `MySQL schema verified on "${cfg.database}" and seeded with Bengaluru demonstration dataset.`
        : `MySQL schema verified on "${cfg.database}". Existing user records preserved.`,
    };
  } catch (err) {
    return {
      success: false,
      schemaCreated: false,
      seeded: false,
      message: `Database initialization failed: ${sanitizeDbError(err)}`,
    };
  }
}

async function seedSettingsAndRecommendations(pool: mysql.Pool): Promise<void> {
  const settings: [string, string][] = [
    ['city_name', DEFAULT_SETTINGS.city_name],
    ['alert_aqi_threshold', String(DEFAULT_SETTINGS.alert_aqi_threshold)],
    ['hotspot_aqi_threshold', String(DEFAULT_SETTINGS.hotspot_aqi_threshold)],
    ['simulation_interval_sec', String(DEFAULT_SETTINGS.simulation_interval_sec)],
  ];
  for (const [key, value] of settings) {
    await pool.execute(
      'INSERT IGNORE INTO app_settings (setting_key, setting_value) VALUES (?, ?)',
      [key, value]
    );
  }

  for (const r of SEED_RECOMMENDATIONS) {
    await pool.execute(
      `INSERT IGNORE INTO recommendations
        (aqi_category, min_aqi, max_aqi, headline, outdoor_activity, mask_guidance, ventilation_advice, sensitive_groups_advice, environmental_action, disclaimer)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        r.aqi_category,
        r.min_aqi,
        r.max_aqi,
        r.headline,
        r.outdoor_activity,
        r.mask_guidance,
        r.ventilation_advice,
        r.sensitive_groups_advice,
        r.environmental_action,
        r.disclaimer,
      ]
    );
  }
}

async function seedBengaluruData(): Promise<void> {
  await withTransaction(async (conn) => {
    const stationIdByCode = new Map<string, number>();
    for (const st of SEED_STATIONS) {
      const [res] = await conn.execute<mysql.ResultSetHeader>(
        `INSERT INTO monitoring_stations
          (station_code, name, area, zone, city, latitude, longitude, status, installation_date, description)
         VALUES (?, ?, ?, ?, 'Bengaluru', ?, ?, ?, ?, ?)`,
        [st.code, st.name, st.area, st.zone, st.lat, st.lng, st.status, st.installed, st.desc]
      );
      stationIdByCode.set(st.code, res.insertId);
    }

    const primarySensorByCode = new Map<string, number>();
    for (const s of SEED_SENSORS) {
      const stationId = stationIdByCode.get(s.stationCode)!;
      const [res] = await conn.execute<mysql.ResultSetHeader>(
        `INSERT INTO sensors
          (station_id, sensor_code, serial_number, model_name, sensor_type, measured_pollutant, unit, status, battery_level, installation_date, last_calibrated_at, last_reading_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          stationId,
          s.sensorCode,
          s.serialNumber,
          s.modelName,
          s.sensorType,
          s.measuredPollutant,
          s.unit,
          s.status,
          s.batteryLevel,
          s.installed,
          formatMySqlDateTime(hoursAgo(144)),
          formatMySqlDateTime(hoursAgo(1)),
        ]
      );
      if (!primarySensorByCode.has(s.stationCode)) {
        primarySensorByCode.set(s.stationCode, res.insertId);
      }
    }

    const stationNameByCode = new Map(SEED_STATIONS.map((s) => [s.code, s.name]));
    let seededAlertCount = 0;

    for (const row of SEED_READING_SAMPLES) {
      const stationId = stationIdByCode.get(row.stationCode)!;
      const sensorId = primarySensorByCode.get(row.stationCode) ?? null;
      const aqi = calculateAqi(row, DEFAULT_SETTINGS.alert_aqi_threshold);
      const recordedAt = formatMySqlDateTime(hoursAgo(row.hoursBack));

      const [rRes] = await conn.execute<mysql.ResultSetHeader>(
        `INSERT INTO pollution_readings
          (station_id, sensor_id, pm25, pm10, no2, so2, co, o3, temperature, humidity, aqi_value, aqi_category, dominant_pollutant, data_source, recorded_by, recorded_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SEEDED', 'Bengaluru Seed Importer', ?)`,
        [
          stationId,
          sensorId,
          row.pm25,
          row.pm10,
          row.no2,
          row.so2,
          row.co,
          row.o3,
          row.temperature,
          row.humidity,
          aqi.overallAqi,
          aqi.category,
          aqi.dominantPollutant,
          recordedAt,
        ]
      );

      if (aqi.severity && row.hoursBack <= 72) {
        seededAlertCount += 1;
        const stationName = stationNameByCode.get(row.stationCode) ?? row.stationCode;
        const status =
          row.hoursBack >= 44 ? 'RESOLVED' : row.hoursBack >= 20 ? 'ACKNOWLEDGED' : 'OPEN';
        const observed = observedValueForPollutant(row, aqi.dominantPollutant);
        const alertType =
          aqi.severity === 'SEVERE' || aqi.severity === 'VERY_POOR'
            ? 'CRITICAL_POLLUTION_SPIKE'
            : 'AQI_THRESHOLD_EXCEEDANCE';

        await conn.execute(
          `INSERT INTO alerts
            (station_id, reading_id, alert_type, pollutant, observed_value, threshold_value, aqi_value, severity, status, title, description, triggered_at, acknowledged_by, acknowledged_at, resolved_by, resolved_at, resolution_notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            stationId,
            rRes.insertId,
            alertType,
            aqi.dominantPollutant,
            observed,
            DEFAULT_SETTINGS.alert_aqi_threshold,
            aqi.overallAqi,
            aqi.severity,
            status,
            `${formatCategoryLabel(aqi.category)} AQI Alert — ${stationName}`,
            `Seeded Bengaluru reading exceeded AQI threshold (${DEFAULT_SETTINGS.alert_aqi_threshold}) at ${stationName}: AQI ${aqi.overallAqi} (${formatCategoryLabel(aqi.category)}), dominant pollutant ${POLLUTANT_LIMITS[aqi.dominantPollutant].label} (${observed} ${POLLUTANT_LIMITS[aqi.dominantPollutant].unit}).`,
            recordedAt,
            status !== 'OPEN' ? 'Bengaluru Control Desk' : null,
            status !== 'OPEN' ? formatMySqlDateTime(hoursAgo(Math.max(1, row.hoursBack - 2))) : null,
            status === 'RESOLVED' ? 'Bengaluru Control Desk' : null,
            status === 'RESOLVED' ? formatMySqlDateTime(hoursAgo(Math.max(1, row.hoursBack - 5))) : null,
            status === 'RESOLVED'
              ? 'Traffic signal pacing and roadside misting deployed along junction corridor.'
              : null,
          ]
        );
      }
    }

    await conn.execute(
      `INSERT INTO audit_logs (actor_username, actor_role, action, entity_type, entity_id, details)
       VALUES ('system', 'ADMIN', 'SEED_DATABASE', 'SYSTEM', 'bengaluru-v1', ?)`,
      [
        `Seeded ${SEED_STATIONS.length} Bengaluru stations, ${SEED_SENSORS.length} sensors, ${SEED_READING_SAMPLES.length} historical readings, and ${seededAlertCount} alerts.`,
      ]
    );
  });
}

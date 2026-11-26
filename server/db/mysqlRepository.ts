import type mysql from 'mysql2/promise';
import { getPool, withTransaction } from './pool';
import type {
  AeroGuardRepository,
  AppSettings,
  AuditEntryInput,
  CreateReadingInput,
  CreateSensorInput,
  CreateStationInput,
  CsvExportType,
  UserRecord,
} from './repository';
import {
  calculateAqi,
  categoryFromAqi,
  formatCategoryLabel,
  POLLUTANT_LIMITS,
  type AQICategory,
  type PollutantInput,
  type PollutantType,
} from '../services/aqiService';
import { DEFAULT_SETTINGS, observedValueForPollutant } from './seedData';

function toMySqlDateTime(date: Date): string {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

async function insertAudit(
  entry: AuditEntryInput,
  conn?: mysql.PoolConnection
): Promise<void> {
  const executor = conn ?? getPool();
  await executor.execute(
    `INSERT INTO audit_logs (actor_username, actor_role, action, entity_type, entity_id, details)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      entry.actorUsername.slice(0, 60),
      entry.actorRole.slice(0, 30),
      entry.action.slice(0, 64),
      entry.entityType.slice(0, 48),
      entry.entityId !== undefined && entry.entityId !== null
        ? String(entry.entityId).slice(0, 48)
        : null,
      entry.details ? entry.details.slice(0, 2000) : null,
    ]
  );
}

async function getAlertThreshold(conn: mysql.PoolConnection): Promise<number> {
  const [rows] = await conn.query<mysql.RowDataPacket[]>(
    `SELECT setting_value FROM app_settings WHERE setting_key = 'alert_aqi_threshold' LIMIT 1`
  );
  const parsed = Number(rows[0]?.setting_value ?? DEFAULT_SETTINGS.alert_aqi_threshold);
  return Number.isFinite(parsed) && parsed >= 50 ? parsed : DEFAULT_SETTINGS.alert_aqi_threshold;
}

function buildHttpError(message: string, statusCode: number): Error {
  const err = new Error(message) as Error & { statusCode?: number };
  err.statusCode = statusCode;
  return err;
}

export class MySqlRepository implements AeroGuardRepository {
  async countActiveAdmins(): Promise<number> {
    const pool = getPool();
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT COUNT(*) AS cnt FROM users WHERE role = 'ADMIN' AND is_active = 1`
    );
    return Number(rows[0]?.cnt ?? 0);
  }

  async findUserByUsername(username: string): Promise<UserRecord | null> {
    const pool = getPool();
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, username, full_name, email, password_hash, role, is_active
       FROM users WHERE username = ? LIMIT 1`,
      [username]
    );
    if (rows.length === 0) return null;
    const r = rows[0];
    return {
      id: Number(r.id),
      username: String(r.username),
      full_name: String(r.full_name),
      email: r.email ? String(r.email) : null,
      password_hash: String(r.password_hash),
      role: r.role as UserRecord['role'],
      is_active: Number(r.is_active),
    };
  }

  async createUser(input: {
    username: string;
    fullName: string;
    email: string | null;
    passwordHash: string;
    role: 'ADMIN' | 'OPERATOR' | 'VIEWER';
  }): Promise<{ id: number }> {
    const pool = getPool();
    const [res] = await pool.execute<mysql.ResultSetHeader>(
      `INSERT INTO users (username, full_name, email, password_hash, role, is_active)
       VALUES (?, ?, ?, ?, ?, 1)`,
      [input.username, input.fullName.slice(0, 120), input.email, input.passwordHash, input.role]
    );
    return { id: res.insertId };
  }

  async getDashboard(params: {
    stationId: number | null;
    days: number;
  }): Promise<Record<string, unknown>> {
    const pool = getPool();
    const { stationId, days } = params;

    const [stations] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT s.*,
        (SELECT COUNT(*) FROM sensors sn WHERE sn.station_id = s.id) AS sensor_count,
        (SELECT COUNT(*) FROM sensors sn WHERE sn.station_id = s.id AND sn.status = 'ONLINE') AS online_sensor_count
       FROM monitoring_stations s
       ORDER BY s.id ASC`
    );

    const [sensorRows] = await pool.query<mysql.RowDataPacket[]>(
      stationId
        ? 'SELECT status FROM sensors WHERE station_id = ?'
        : 'SELECT status FROM sensors',
      stationId ? [stationId] : []
    );

    const [readingCountRows] = await pool.query<mysql.RowDataPacket[]>(
      stationId
        ? 'SELECT COUNT(*) AS cnt FROM pollution_readings WHERE station_id = ?'
        : 'SELECT COUNT(*) AS cnt FROM pollution_readings',
      stationId ? [stationId] : []
    );

    const [latestReadings] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT r.*, s.station_code, s.name AS station_name, s.area AS station_area, s.zone AS station_zone, s.status AS station_status
       FROM pollution_readings r
       INNER JOIN (
         SELECT pr.station_id, MAX(pr.id) AS max_id
         FROM pollution_readings pr
         INNER JOIN (
           SELECT station_id, MAX(recorded_at) AS max_time
           FROM pollution_readings
           GROUP BY station_id
         ) lt ON lt.station_id = pr.station_id AND lt.max_time = pr.recorded_at
         GROUP BY pr.station_id
       ) latest ON latest.max_id = r.id
       JOIN monitoring_stations s ON s.id = r.station_id
       ORDER BY r.aqi_value DESC`
    );

    const scopedLatest = stationId
      ? latestReadings.filter((r) => Number(r.station_id) === stationId)
      : latestReadings;

    const avg = (key: string) =>
      scopedLatest.length
        ? Math.round(
          (scopedLatest.reduce((acc, row) => acc + Number(row[key] ?? 0), 0) /
            scopedLatest.length) *
          10
        ) / 10
        : 0;

    const cityAqi = Math.round(avg('aqi_value'));
    const cityCategory: AQICategory = categoryFromAqi(cityAqi);

    const whereClauses = ['r.recorded_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL ? DAY)'];
    const queryParams: unknown[] = [days];
    if (stationId) {
      whereClauses.push('r.station_id = ?');
      queryParams.push(stationId);
    }
    const whereSql = `WHERE ${whereClauses.join(' AND ')}`;

    const [trendRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT DATE_FORMAT(r.recorded_at, '%Y-%m-%d') AS day,
              ROUND(AVG(r.aqi_value), 1) AS avg_aqi,
              MAX(r.aqi_value) AS peak_aqi,
              ROUND(AVG(r.pm25), 1) AS avg_pm25,
              ROUND(AVG(r.pm10), 1) AS avg_pm10,
              COUNT(*) AS sample_count
       FROM pollution_readings r
       ${whereSql}
       GROUP BY DATE_FORMAT(r.recorded_at, '%Y-%m-%d')
       ORDER BY day ASC`,
      queryParams
    );

    const [categoryRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT r.aqi_category AS category, COUNT(*) AS count
       FROM pollution_readings r
       ${whereSql}
       GROUP BY r.aqi_category`,
      queryParams
    );

    const [pollutantRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT r.dominant_pollutant AS pollutant, COUNT(*) AS count
       FROM pollution_readings r
       ${whereSql}
       GROUP BY r.dominant_pollutant
       ORDER BY count DESC`,
      queryParams
    );

    const [recentReadings] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT r.*, s.station_code, s.name AS station_name, s.area AS station_area, s.zone AS station_zone
       FROM pollution_readings r
       JOIN monitoring_stations s ON s.id = r.station_id
       ${whereSql}
       ORDER BY r.recorded_at DESC, r.id DESC
       LIMIT 10`,
      queryParams
    );

    const alertWhere = stationId ? 'WHERE a.station_id = ? AND a.status != \'RESOLVED\'' : "WHERE a.status != 'RESOLVED'";
    const alertParams = stationId ? [stationId] : [];
    const [activeAlerts] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT a.*, s.station_code, s.name AS station_name, s.area AS station_area
       FROM alerts a
       JOIN monitoring_stations s ON s.id = a.station_id
       ${alertWhere}
       ORDER BY a.triggered_at DESC
       LIMIT 20`,
      alertParams
    );

    const [recRows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM recommendations WHERE aqi_category = ? LIMIT 1',
      [cityCategory]
    );

    const settings = await this.getSettings();

    const stationCounts = {
      total: stations.length,
      online: stations.filter((s) => s.status === 'ONLINE').length,
      maintenance: stations.filter((s) => s.status === 'MAINTENANCE').length,
      offline: stations.filter((s) => s.status === 'OFFLINE').length,
    };

    const sensorCounts = {
      total: sensorRows.length,
      online: sensorRows.filter((s) => s.status === 'ONLINE').length,
      calibrating: sensorRows.filter((s) => s.status === 'CALIBRATING').length,
      offline: sensorRows.filter((s) => s.status === 'OFFLINE').length,
      faulty: sensorRows.filter((s) => s.status === 'FAULTY').length,
    };

    const criticalAlertCount = activeAlerts.filter(
      (a) => a.severity === 'SEVERE' || a.severity === 'VERY_POOR'
    ).length;

    return {
      cityName: settings.city_name,
      alertThreshold: settings.alert_aqi_threshold,
      summary: {
        aqi: cityAqi,
        category: cityCategory,
        categoryLabel: formatCategoryLabel(cityCategory),
        pm25: avg('pm25'),
        pm10: avg('pm10'),
        no2: avg('no2'),
        so2: avg('so2'),
        co: avg('co'),
        o3: avg('o3'),
        temperature: avg('temperature'),
        humidity: avg('humidity'),
      },
      stationCounts,
      sensorCounts,
      totalReadings: Number(readingCountRows[0]?.cnt ?? 0),
      activeAlertCount: activeAlerts.length,
      criticalAlertCount,
      highestStation: latestReadings[0] ?? null,
      lowestStation: latestReadings.length > 0 ? latestReadings[latestReadings.length - 1] : null,
      stationSnapshots: latestReadings,
      trend: trendRows,
      categoryDistribution: categoryRows,
      pollutantDistribution: pollutantRows,
      recentReadings,
      activeAlerts: activeAlerts.slice(0, 8),
      recommendation: recRows[0] ?? null,
    };
  }

  async listStations(params: {
    search?: string;
    status?: string;
  }): Promise<Record<string, unknown>[]> {
    const pool = getPool();
    const where: string[] = [];
    const queryParams: unknown[] = [];

    if (params.search) {
      where.push('(s.station_code LIKE ? OR s.name LIKE ? OR s.area LIKE ? OR s.zone LIKE ?)');
      const like = `%${params.search}%`;
      queryParams.push(like, like, like, like);
    }
    if (params.status) {
      where.push('s.status = ?');
      queryParams.push(params.status);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT s.*,
        (SELECT COUNT(*) FROM sensors sn WHERE sn.station_id = s.id) AS sensor_count,
        (SELECT COUNT(*) FROM sensors sn WHERE sn.station_id = s.id AND sn.status = 'ONLINE') AS online_sensor_count,
        (SELECT COUNT(*) FROM pollution_readings pr WHERE pr.station_id = s.id) AS reading_count,
        (SELECT COUNT(*) FROM alerts al WHERE al.station_id = s.id AND al.status != 'RESOLVED') AS open_alert_count,
        (SELECT pr.aqi_value FROM pollution_readings pr WHERE pr.station_id = s.id ORDER BY pr.recorded_at DESC, pr.id DESC LIMIT 1) AS latest_aqi,
        (SELECT pr.aqi_category FROM pollution_readings pr WHERE pr.station_id = s.id ORDER BY pr.recorded_at DESC, pr.id DESC LIMIT 1) AS latest_category,
        (SELECT pr.dominant_pollutant FROM pollution_readings pr WHERE pr.station_id = s.id ORDER BY pr.recorded_at DESC, pr.id DESC LIMIT 1) AS latest_pollutant,
        (SELECT pr.recorded_at FROM pollution_readings pr WHERE pr.station_id = s.id ORDER BY pr.recorded_at DESC, pr.id DESC LIMIT 1) AS latest_reading_at
       FROM monitoring_stations s
       ${whereSql}
       ORDER BY s.id ASC`,
      queryParams
    );
    return rows;
  }

  async getStationDetail(id: number): Promise<{
    station: Record<string, unknown>;
    sensors: Record<string, unknown>[];
    readings: Record<string, unknown>[];
    alerts: Record<string, unknown>[];
  } | null> {
    const pool = getPool();
    const [stationRows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM monitoring_stations WHERE id = ? LIMIT 1',
      [id]
    );
    if (stationRows.length === 0) return null;

    const [sensors] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM sensors WHERE station_id = ? ORDER BY id ASC',
      [id]
    );
    const [readings] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM pollution_readings WHERE station_id = ? ORDER BY recorded_at DESC, id DESC LIMIT 15',
      [id]
    );
    const [alerts] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM alerts WHERE station_id = ? ORDER BY triggered_at DESC LIMIT 10',
      [id]
    );
    return { station: stationRows[0], sensors, readings, alerts };
  }

  async createStation(
    input: CreateStationInput,
    actor: { username: string; role: string }
  ): Promise<Record<string, unknown>> {
    const pool = getPool();
    const [result] = await pool.execute<mysql.ResultSetHeader>(
      `INSERT INTO monitoring_stations
        (station_code, name, area, zone, city, latitude, longitude, status, installation_date, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.station_code,
        input.name.slice(0, 120),
        input.area.slice(0, 120),
        input.zone.slice(0, 80),
        input.city.slice(0, 80),
        input.latitude,
        input.longitude,
        input.status,
        input.installation_date,
        input.description,
      ]
    );

    await insertAudit({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'CREATE_STATION',
      entityType: 'MONITORING_STATION',
      entityId: result.insertId,
      details: `Created station ${input.station_code} (${input.name})`,
    });

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM monitoring_stations WHERE id = ?',
      [result.insertId]
    );
    return rows[0];
  }

  async updateStation(
    id: number,
    input: CreateStationInput,
    actor: { username: string; role: string }
  ): Promise<Record<string, unknown> | null> {
    const pool = getPool();
    const [result] = await pool.execute<mysql.ResultSetHeader>(
      `UPDATE monitoring_stations
       SET station_code = ?, name = ?, area = ?, zone = ?, city = ?, latitude = ?, longitude = ?, status = ?, installation_date = ?, description = ?
       WHERE id = ?`,
      [
        input.station_code,
        input.name.slice(0, 120),
        input.area.slice(0, 120),
        input.zone.slice(0, 80),
        input.city.slice(0, 80),
        input.latitude,
        input.longitude,
        input.status,
        input.installation_date,
        input.description,
        id,
      ]
    );
    if (result.affectedRows === 0) return null;

    await insertAudit({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'UPDATE_STATION',
      entityType: 'MONITORING_STATION',
      entityId: id,
      details: `Updated station ${input.station_code} (${input.status})`,
    });

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM monitoring_stations WHERE id = ?',
      [id]
    );
    return rows[0] ?? null;
  }

  async deleteStation(
    id: number,
    actor: { username: string; role: string }
  ): Promise<boolean> {
    const pool = getPool();
    const [existing] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT station_code, name FROM monitoring_stations WHERE id = ?',
      [id]
    );
    if (existing.length === 0) return false;

    await pool.execute('DELETE FROM monitoring_stations WHERE id = ?', [id]);
    await insertAudit({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'DELETE_STATION',
      entityType: 'MONITORING_STATION',
      entityId: id,
      details: `Deleted station ${String(existing[0].station_code)} (${String(existing[0].name)})`,
    });
    return true;
  }

  async listSensors(params: {
    stationId?: number | null;
    status?: string;
    search?: string;
  }): Promise<Record<string, unknown>[]> {
    const pool = getPool();
    const where: string[] = [];
    const queryParams: unknown[] = [];

    if (params.stationId) {
      where.push('sn.station_id = ?');
      queryParams.push(params.stationId);
    }
    if (params.status) {
      where.push('sn.status = ?');
      queryParams.push(params.status);
    }
    if (params.search) {
      where.push('(sn.sensor_code LIKE ? OR sn.serial_number LIKE ? OR sn.model_name LIKE ?)');
      const like = `%${params.search}%`;
      queryParams.push(like, like, like);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT sn.*, st.station_code, st.name AS station_name,
        (SELECT pr.aqi_value FROM pollution_readings pr WHERE pr.sensor_id = sn.id ORDER BY pr.recorded_at DESC, pr.id DESC LIMIT 1) AS last_aqi_value
       FROM sensors sn
       JOIN monitoring_stations st ON st.id = sn.station_id
       ${whereSql}
       ORDER BY sn.id ASC`,
      queryParams
    );
    return rows;
  }

  async createSensor(
    input: CreateSensorInput,
    actor: { username: string; role: string }
  ): Promise<Record<string, unknown>> {
    const pool = getPool();
    const [stationCheck] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id FROM monitoring_stations WHERE id = ?',
      [input.station_id]
    );
    if (stationCheck.length === 0) {
      throw buildHttpError('Assigned monitoring station does not exist.', 404);
    }

    const [result] = await pool.execute<mysql.ResultSetHeader>(
      `INSERT INTO sensors
        (station_id, sensor_code, serial_number, model_name, sensor_type, measured_pollutant, unit, status, battery_level, installation_date, last_calibrated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
      [
        input.station_id,
        input.sensor_code.slice(0, 40),
        input.serial_number.slice(0, 64),
        input.model_name.slice(0, 120),
        input.sensor_type,
        input.measured_pollutant,
        input.unit.slice(0, 24),
        input.status,
        input.battery_level,
        input.installation_date,
      ]
    );

    await insertAudit({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'CREATE_SENSOR',
      entityType: 'SENSOR',
      entityId: result.insertId,
      details: `Registered sensor ${input.sensor_code} (${input.serial_number}) at station #${input.station_id}`,
    });

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT sn.*, st.station_code, st.name AS station_name
       FROM sensors sn JOIN monitoring_stations st ON st.id = sn.station_id
       WHERE sn.id = ?`,
      [result.insertId]
    );
    return rows[0];
  }

  async updateSensor(
    id: number,
    input: CreateSensorInput,
    actor: { username: string; role: string }
  ): Promise<Record<string, unknown> | null> {
    const pool = getPool();
    const [result] = await pool.execute<mysql.ResultSetHeader>(
      `UPDATE sensors
       SET station_id = ?, sensor_code = ?, serial_number = ?, model_name = ?, sensor_type = ?, measured_pollutant = ?, unit = ?, status = ?, battery_level = ?, installation_date = ?
       WHERE id = ?`,
      [
        input.station_id,
        input.sensor_code.slice(0, 40),
        input.serial_number.slice(0, 64),
        input.model_name.slice(0, 120),
        input.sensor_type,
        input.measured_pollutant,
        input.unit.slice(0, 24),
        input.status,
        input.battery_level,
        input.installation_date,
        id,
      ]
    );
    if (result.affectedRows === 0) return null;

    await insertAudit({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'UPDATE_SENSOR',
      entityType: 'SENSOR',
      entityId: id,
      details: `Updated sensor ${input.sensor_code} (status: ${input.status}, battery: ${input.battery_level}%)`,
    });

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT sn.*, st.station_code, st.name AS station_name
       FROM sensors sn JOIN monitoring_stations st ON st.id = sn.station_id
       WHERE sn.id = ?`,
      [id]
    );
    return rows[0] ?? null;
  }

  async calibrateSensor(
    id: number,
    actor: { username: string; role: string }
  ): Promise<Record<string, unknown> | null> {
    const pool = getPool();
    const [result] = await pool.execute<mysql.ResultSetHeader>(
      `UPDATE sensors SET status = 'ONLINE', battery_level = GREATEST(battery_level, 95), last_calibrated_at = UTC_TIMESTAMP() WHERE id = ?`,
      [id]
    );
    if (result.affectedRows === 0) return null;

    await insertAudit({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'CALIBRATE_SENSOR',
      entityType: 'SENSOR',
      entityId: id,
      details: 'Calibrated sensor and set status to ONLINE.',
    });

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT sn.*, st.station_code, st.name AS station_name
       FROM sensors sn JOIN monitoring_stations st ON st.id = sn.station_id
       WHERE sn.id = ?`,
      [id]
    );
    return rows[0] ?? null;
  }

  async deleteSensor(
    id: number,
    actor: { username: string; role: string }
  ): Promise<boolean> {
    const pool = getPool();
    const [existing] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT sensor_code FROM sensors WHERE id = ?',
      [id]
    );
    if (existing.length === 0) return false;

    await pool.execute('DELETE FROM sensors WHERE id = ?', [id]);
    await insertAudit({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'DELETE_SENSOR',
      entityType: 'SENSOR',
      entityId: id,
      details: `Deleted sensor ${String(existing[0].sensor_code)}`,
    });
    return true;
  }

  async listReadings(params: {
    stationId?: number | null;
    pollutant?: PollutantType | null;
    source?: string | null;
    from?: string | null;
    to?: string | null;
    search?: string;
    limit: number;
  }): Promise<Record<string, unknown>[]> {
    const pool = getPool();
    const where: string[] = [];
    const queryParams: unknown[] = [];

    if (params.stationId) {
      where.push('r.station_id = ?');
      queryParams.push(params.stationId);
    }
    if (params.pollutant) {
      where.push('r.dominant_pollutant = ?');
      queryParams.push(params.pollutant);
    }
    if (params.source) {
      where.push('r.data_source = ?');
      queryParams.push(params.source);
    }
    if (params.from) {
      where.push('r.recorded_at >= ?');
      queryParams.push(`${params.from} 00:00:00`);
    }
    if (params.to) {
      where.push('r.recorded_at <= ?');
      queryParams.push(`${params.to} 23:59:59`);
    }
    if (params.search) {
      where.push('(s.name LIKE ? OR s.station_code LIKE ? OR r.recorded_by LIKE ?)');
      const like = `%${params.search}%`;
      queryParams.push(like, like, like);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT r.*, s.station_code, s.name AS station_name, s.area AS station_area, s.zone AS station_zone,
              sn.sensor_code
       FROM pollution_readings r
       JOIN monitoring_stations s ON s.id = r.station_id
       LEFT JOIN sensors sn ON sn.id = r.sensor_id
       ${whereSql}
       ORDER BY r.recorded_at DESC, r.id DESC
       LIMIT ?`,
      [...queryParams, params.limit]
    );
    return rows;
  }

  async createReadingWithAlert(input: CreateReadingInput): Promise<{
    reading: Record<string, unknown>;
    alert: Record<string, unknown> | null;
  }> {
    return withTransaction(async (conn) => {
      const [stationRows] = await conn.query<mysql.RowDataPacket[]>(
        'SELECT id, station_code, name, zone FROM monitoring_stations WHERE id = ? LIMIT 1',
        [input.stationId]
      );
      if (stationRows.length === 0) {
        throw buildHttpError('Monitoring station not found.', 404);
      }
      const station = stationRows[0];

      let sensorId: number | null = input.sensorId ?? null;
      if (sensorId !== null) {
        const [sensorRows] = await conn.query<mysql.RowDataPacket[]>(
          'SELECT id FROM sensors WHERE id = ? AND station_id = ? LIMIT 1',
          [sensorId, input.stationId]
        );
        if (sensorRows.length === 0) {
          throw buildHttpError('Selected sensor does not belong to the chosen station.', 400);
        }
      } else {
        const [autoSensorRows] = await conn.query<mysql.RowDataPacket[]>(
          `SELECT id FROM sensors WHERE station_id = ? AND status = 'ONLINE' ORDER BY id ASC LIMIT 1`,
          [input.stationId]
        );
        if (autoSensorRows.length > 0) {
          sensorId = Number(autoSensorRows[0].id);
        }
      }

      const threshold = await getAlertThreshold(conn);
      const calc = calculateAqi(input, threshold);
      const recordedAtDate = input.recordedAt ?? new Date();
      const recordedAtSql = toMySqlDateTime(recordedAtDate);

      const [insertRes] = await conn.execute<mysql.ResultSetHeader>(
        `INSERT INTO pollution_readings
          (station_id, sensor_id, pm25, pm10, no2, so2, co, o3, temperature, humidity, aqi_value, aqi_category, dominant_pollutant, data_source, recorded_by, recorded_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          input.stationId,
          sensorId,
          input.pm25,
          input.pm10,
          input.no2,
          input.so2,
          input.co,
          input.o3,
          input.temperature,
          input.humidity,
          calc.overallAqi,
          calc.category,
          calc.dominantPollutant,
          input.dataSource,
          input.recordedBy.slice(0, 100),
          recordedAtSql,
        ]
      );

      const readingId = insertRes.insertId;
      if (sensorId !== null) {
        await conn.execute('UPDATE sensors SET last_reading_at = ? WHERE id = ?', [
          recordedAtSql,
          sensorId,
        ]);
      }

      let createdAlert: Record<string, unknown> | null = null;
      if (calc.severity) {
        const pollutantInfo = POLLUTANT_LIMITS[calc.dominantPollutant];
        const observed = observedValueForPollutant(input, calc.dominantPollutant);
        const catLabel = formatCategoryLabel(calc.category);
        const alertType =
          input.dataSource === 'SIMULATED'
            ? 'SIMULATED_POLLUTION_EVENT'
            : calc.severity === 'SEVERE' || calc.severity === 'VERY_POOR'
              ? 'CRITICAL_POLLUTION_SPIKE'
              : 'AQI_THRESHOLD_EXCEEDANCE';
        const title = `${catLabel} AQI Alert — ${String(station.name)}`;
        const description = `${catLabel} air quality recorded at ${String(station.name)} (${String(
          station.station_code
        )}): AQI ${calc.overallAqi} exceeded threshold ${threshold}, driven by ${pollutantInfo.label} (${observed} ${pollutantInfo.unit}).`;

        const [alertRes] = await conn.execute<mysql.ResultSetHeader>(
          `INSERT INTO alerts
            (station_id, reading_id, alert_type, pollutant, observed_value, threshold_value, aqi_value, severity, status, title, description, triggered_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', ?, ?, ?)`,
          [
            input.stationId,
            readingId,
            alertType,
            calc.dominantPollutant,
            observed,
            threshold,
            calc.overallAqi,
            calc.severity,
            title.slice(0, 180),
            description,
            recordedAtSql,
          ]
        );
        const [alertRows] = await conn.query<mysql.RowDataPacket[]>(
          `SELECT a.*, s.station_code, s.name AS station_name, s.area AS station_area
           FROM alerts a JOIN monitoring_stations s ON s.id = a.station_id
           WHERE a.id = ?`,
          [alertRes.insertId]
        );
        createdAlert = alertRows[0] ?? null;
      }

      await insertAudit(
        {
          actorUsername: input.actorUsername,
          actorRole: input.actorRole,
          action: input.dataSource === 'SIMULATED' ? 'SIMULATE_READING' : 'CREATE_READING',
          entityType: 'POLLUTION_READING',
          entityId: readingId,
          details: `Station ${String(station.station_code)} AQI=${calc.overallAqi} (${calc.category})${createdAlert ? ` -> Alert #${String(createdAlert.id)} triggered` : ''
            }`,
        },
        conn
      );

      const [readingRows] = await conn.query<mysql.RowDataPacket[]>(
        `SELECT r.*, s.station_code, s.name AS station_name, s.area AS station_area, s.zone AS station_zone, sn.sensor_code
         FROM pollution_readings r
         JOIN monitoring_stations s ON s.id = r.station_id
         LEFT JOIN sensors sn ON sn.id = r.sensor_id
         WHERE r.id = ?`,
        [readingId]
      );

      return { reading: readingRows[0], alert: createdAlert };
    });
  }

  async updateReading(
    id: number,
    payload: PollutantInput & { recordedAt?: Date | null },
    actor: { username: string; role: string }
  ): Promise<Record<string, unknown> | null> {
    return withTransaction(async (conn) => {
      const [existing] = await conn.query<mysql.RowDataPacket[]>(
        'SELECT * FROM pollution_readings WHERE id = ? LIMIT 1',
        [id]
      );
      if (existing.length === 0) return null;

      const threshold = await getAlertThreshold(conn);
      const calc = calculateAqi(payload, threshold);
      const timeSql = payload.recordedAt
        ? toMySqlDateTime(payload.recordedAt)
        : toMySqlDateTime(new Date(existing[0].recorded_at));

      await conn.execute(
        `UPDATE pollution_readings
         SET pm25 = ?, pm10 = ?, no2 = ?, so2 = ?, co = ?, o3 = ?, temperature = ?, humidity = ?,
             aqi_value = ?, aqi_category = ?, dominant_pollutant = ?, recorded_at = ?
         WHERE id = ?`,
        [
          payload.pm25,
          payload.pm10,
          payload.no2,
          payload.so2,
          payload.co,
          payload.o3,
          payload.temperature,
          payload.humidity,
          calc.overallAqi,
          calc.category,
          calc.dominantPollutant,
          timeSql,
          id,
        ]
      );

      await insertAudit(
        {
          actorUsername: actor.username,
          actorRole: actor.role,
          action: 'UPDATE_READING',
          entityType: 'POLLUTION_READING',
          entityId: id,
          details: `Recalculated AQI=${calc.overallAqi} (${calc.category})`,
        },
        conn
      );

      const [rows] = await conn.query<mysql.RowDataPacket[]>(
        `SELECT r.*, s.station_code, s.name AS station_name, s.area AS station_area, s.zone AS station_zone
         FROM pollution_readings r JOIN monitoring_stations s ON s.id = r.station_id
         WHERE r.id = ?`,
        [id]
      );
      return rows[0] ?? null;
    });
  }

  async deleteReading(
    id: number,
    actor: { username: string; role: string }
  ): Promise<boolean> {
    const pool = getPool();
    const [result] = await pool.execute<mysql.ResultSetHeader>(
      'DELETE FROM pollution_readings WHERE id = ?',
      [id]
    );
    if (result.affectedRows === 0) return false;

    await insertAudit({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'DELETE_READING',
      entityType: 'POLLUTION_READING',
      entityId: id,
      details: `Deleted reading #${id}`,
    });
    return true;
  }

  async listAlerts(params: {
    status?: string;
    severity?: string;
    stationId?: number | null;
  }): Promise<Record<string, unknown>[]> {
    const pool = getPool();
    const where: string[] = [];
    const queryParams: unknown[] = [];

    if (params.status) {
      where.push('a.status = ?');
      queryParams.push(params.status);
    }
    if (params.severity) {
      where.push('a.severity = ?');
      queryParams.push(params.severity);
    }
    if (params.stationId) {
      where.push('a.station_id = ?');
      queryParams.push(params.stationId);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT a.*, s.station_code, s.name AS station_name, s.area AS station_area, s.zone AS station_zone
       FROM alerts a
       JOIN monitoring_stations s ON s.id = a.station_id
       ${whereSql}
       ORDER BY FIELD(a.status, 'OPEN', 'ACKNOWLEDGED', 'RESOLVED'), a.triggered_at DESC
       LIMIT 200`,
      queryParams
    );
    return rows;
  }

  async acknowledgeAlert(
    id: number,
    actor: { username: string; fullName: string; role: string }
  ): Promise<Record<string, unknown> | null> {
    const pool = getPool();
    const [result] = await pool.execute<mysql.ResultSetHeader>(
      `UPDATE alerts
       SET status = 'ACKNOWLEDGED', acknowledged_by = ?, acknowledged_at = UTC_TIMESTAMP()
       WHERE id = ? AND status = 'OPEN'`,
      [actor.fullName, id]
    );
    if (result.affectedRows === 0) return null;

    await insertAudit({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'ACKNOWLEDGE_ALERT',
      entityType: 'ALERT',
      entityId: id,
      details: `Alert #${id} acknowledged.`,
    });

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT a.*, s.station_code, s.name AS station_name, s.area AS station_area
       FROM alerts a JOIN monitoring_stations s ON s.id = a.station_id WHERE a.id = ?`,
      [id]
    );
    return rows[0] ?? null;
  }

  async resolveAlert(
    id: number,
    resolutionNotes: string,
    actor: { username: string; fullName: string; role: string }
  ): Promise<Record<string, unknown> | null> {
    const pool = getPool();
    const [result] = await pool.execute<mysql.ResultSetHeader>(
      `UPDATE alerts
       SET status = 'RESOLVED',
           acknowledged_by = COALESCE(acknowledged_by, ?),
           acknowledged_at = COALESCE(acknowledged_at, UTC_TIMESTAMP()),
           resolved_by = ?,
           resolved_at = UTC_TIMESTAMP(),
           resolution_notes = ?
       WHERE id = ? AND status != 'RESOLVED'`,
      [actor.fullName, actor.fullName, resolutionNotes.slice(0, 1000), id]
    );
    if (result.affectedRows === 0) return null;

    await insertAudit({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'RESOLVE_ALERT',
      entityType: 'ALERT',
      entityId: id,
      details: resolutionNotes.slice(0, 500),
    });

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT a.*, s.station_code, s.name AS station_name, s.area AS station_area
       FROM alerts a JOIN monitoring_stations s ON s.id = a.station_id WHERE a.id = ?`,
      [id]
    );
    return rows[0] ?? null;
  }

  async deleteAlert(
    id: number,
    actor: { username: string; role: string }
  ): Promise<boolean> {
    const pool = getPool();
    const [result] = await pool.execute<mysql.ResultSetHeader>(
      'DELETE FROM alerts WHERE id = ?',
      [id]
    );
    if (result.affectedRows === 0) return false;

    await insertAudit({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'DELETE_ALERT',
      entityType: 'ALERT',
      entityId: id,
      details: `Deleted alert #${id}`,
    });
    return true;
  }

  async getAnalytics(params: {
    stationId: number | null;
    days: number;
    period: 'daily' | 'weekly' | 'monthly';
    pollutant?: PollutantType | null;
    from?: string | null;
    to?: string | null;
  }): Promise<Record<string, unknown>> {
    const pool = getPool();
    const { stationId, days, period, pollutant, from, to } = params;

    const groupExpr =
      period === 'monthly'
        ? `DATE_FORMAT(r.recorded_at, '%Y-%m')`
        : period === 'weekly'
          ? `DATE_FORMAT(r.recorded_at, '%x-W%v')`
          : `DATE_FORMAT(r.recorded_at, '%Y-%m-%d')`;

    const whereClauses: string[] = [];
    const queryParams: unknown[] = [];

    if (from || to) {
      if (from) {
        whereClauses.push('r.recorded_at >= ?');
        queryParams.push(`${from} 00:00:00`);
      }
      if (to) {
        whereClauses.push('r.recorded_at <= ?');
        queryParams.push(`${to} 23:59:59`);
      }
    } else {
      whereClauses.push('r.recorded_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL ? DAY)');
      queryParams.push(days);
    }

    if (stationId) {
      whereClauses.push('r.station_id = ?');
      queryParams.push(stationId);
    }
    if (pollutant) {
      whereClauses.push('r.dominant_pollutant = ?');
      queryParams.push(pollutant);
    }
    const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const settings = await this.getSettings();
    const hotspotThreshold = settings.hotspot_aqi_threshold;

    const [summaryRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT COUNT(*) AS sample_count,
              ROUND(AVG(r.aqi_value), 1) AS avg_aqi,
              COALESCE(MAX(r.aqi_value), 0) AS peak_aqi,
              COALESCE(MIN(r.aqi_value), 0) AS min_aqi,
              SUM(CASE WHEN r.aqi_value >= ? THEN 1 ELSE 0 END) AS exceedances,
              ROUND(AVG(r.pm25), 1) AS avg_pm25,
              ROUND(AVG(r.pm10), 1) AS avg_pm10,
              ROUND(AVG(r.no2), 1) AS avg_no2,
              ROUND(AVG(r.so2), 1) AS avg_so2,
              ROUND(AVG(r.co), 2) AS avg_co,
              ROUND(AVG(r.o3), 1) AS avg_o3
       FROM pollution_readings r
       ${whereSql}`,
      [hotspotThreshold, ...queryParams]
    );

    const [trendRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT ${groupExpr} AS bucket,
              ROUND(AVG(r.aqi_value), 1) AS avg_aqi,
              MAX(r.aqi_value) AS peak_aqi,
              MIN(r.aqi_value) AS min_aqi,
              COUNT(*) AS readings
       FROM pollution_readings r
       ${whereSql}
       GROUP BY bucket
       ORDER BY bucket ASC`,
      queryParams
    );

    // Station comparison keeps date & pollutant filter but compares across stations
    const compWhere: string[] = [];
    const compParams: unknown[] = [hotspotThreshold];
    if (from || to) {
      if (from) {
        compWhere.push('r.recorded_at >= ?');
        compParams.push(`${from} 00:00:00`);
      }
      if (to) {
        compWhere.push('r.recorded_at <= ?');
        compParams.push(`${to} 23:59:59`);
      }
    } else {
      compWhere.push('r.recorded_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL ? DAY)');
      compParams.push(days);
    }
    if (pollutant) {
      compWhere.push('r.dominant_pollutant = ?');
      compParams.push(pollutant);
    }
    const compWhereSql = compWhere.length ? `WHERE ${compWhere.join(' AND ')}` : '';

    const [stationRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT s.id AS station_id, s.station_code, s.name AS station_name, s.area, s.zone,
              COUNT(r.id) AS reading_count,
              ROUND(AVG(r.aqi_value), 1) AS avg_aqi,
              COALESCE(MAX(r.aqi_value), 0) AS peak_aqi,
              COALESCE(MIN(r.aqi_value), 0) AS min_aqi,
              SUM(CASE WHEN r.aqi_value >= ? THEN 1 ELSE 0 END) AS exceedance_count,
              ROUND(AVG(r.pm25), 1) AS avg_pm25,
              ROUND(AVG(r.pm10), 1) AS avg_pm10,
              ROUND(AVG(r.no2), 1) AS avg_no2
       FROM monitoring_stations s
       JOIN pollution_readings r ON r.station_id = s.id
       ${compWhereSql}
       GROUP BY s.id, s.station_code, s.name, s.area, s.zone
       ORDER BY avg_aqi DESC`,
      compParams
    );

    const hotspots = stationRows
      .map((row) => {
        const avgAqi = Number(row.avg_aqi ?? 0);
        const peakAqi = Number(row.peak_aqi ?? 0);
        const readingCount = Number(row.reading_count ?? 1);
        const exceedanceCount = Number(row.exceedance_count ?? 0);
        const exceedanceRate = readingCount > 0 ? exceedanceCount / readingCount : 0;
        const score =
          Math.round((avgAqi * 0.55 + peakAqi * 0.3 + exceedanceRate * 100 * 0.15) * 10) / 10;
        const riskLevel =
          score >= 250
            ? 'CRITICAL HOTSPOT'
            : score >= 165
              ? 'HIGH RISK'
              : score >= 95
                ? 'MODERATE WATCH'
                : 'LOW RISK';
        return { ...row, hotspot_score: score, risk_level: riskLevel };
      })
      .sort((a, b) => b.hotspot_score - a.hotspot_score);

    const [categoryRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT r.aqi_category AS category, COUNT(*) AS count
       FROM pollution_readings r ${whereSql}
       GROUP BY r.aqi_category`,
      queryParams
    );

    const [pollutantRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT r.dominant_pollutant AS pollutant, COUNT(*) AS count
       FROM pollution_readings r ${whereSql}
       GROUP BY r.dominant_pollutant`,
      queryParams
    );

    return {
      period,
      days,
      hotspotThreshold,
      summary: summaryRows[0] ?? null,
      trend: trendRows,
      stationComparison: stationRows,
      hotspots,
      highestStation: stationRows[0] ?? null,
      lowestStation: stationRows.length > 0 ? stationRows[stationRows.length - 1] : null,
      categoryDistribution: categoryRows,
      pollutantDistribution: pollutantRows,
    };
  }

  async getRecommendations(): Promise<{
    cityAqi: number;
    currentCategory: AQICategory;
    dominantPollutant: PollutantType;
    activeAlertCount: number;
    recommendations: Record<string, unknown>[];
  }> {
    const pool = getPool();
    const [recommendations] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM recommendations ORDER BY min_aqi ASC'
    );
    const [latest] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT r.aqi_value, r.dominant_pollutant
       FROM pollution_readings r
       INNER JOIN (
         SELECT pr.station_id, MAX(pr.id) AS max_id
         FROM pollution_readings pr
         INNER JOIN (
           SELECT station_id, MAX(recorded_at) AS max_time
           FROM pollution_readings
           GROUP BY station_id
         ) m ON m.station_id = pr.station_id AND m.max_time = pr.recorded_at
         GROUP BY pr.station_id
       ) latest ON latest.max_id = r.id`
    );
    const [alertCountRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT COUNT(*) AS cnt FROM alerts WHERE status != 'RESOLVED'`
    );

    const cityAqi =
      latest.length > 0
        ? Math.round(latest.reduce((acc, r) => acc + Number(r.aqi_value ?? 0), 0) / latest.length)
        : 0;
    const freq = new Map<PollutantType, number>();
    for (const r of latest) {
      const p = r.dominant_pollutant as PollutantType;
      freq.set(p, (freq.get(p) ?? 0) + 1);
    }
    let dominantPollutant: PollutantType = 'PM2_5';
    let bestCount = -1;
    for (const [p, cnt] of freq.entries()) {
      if (cnt > bestCount) {
        bestCount = cnt;
        dominantPollutant = p;
      }
    }

    return {
      cityAqi,
      currentCategory: categoryFromAqi(cityAqi),
      dominantPollutant,
      activeAlertCount: Number(alertCountRows[0]?.cnt ?? 0),
      recommendations,
    };
  }

  async getRecentSimulated(limit: number): Promise<Record<string, unknown>[]> {
    const pool = getPool();
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT r.*, s.station_code, s.name AS station_name
       FROM pollution_readings r
       JOIN monitoring_stations s ON s.id = r.station_id
       WHERE r.data_source = 'SIMULATED'
       ORDER BY r.recorded_at DESC, r.id DESC
       LIMIT ?`,
      [limit]
    );
    return rows;
  }

  async pickSimulationStation(stationId?: number | null): Promise<{
    id: number;
    name: string;
    zone: string;
  } | null> {
    const pool = getPool();
    if (stationId) {
      const [rows] = await pool.query<mysql.RowDataPacket[]>(
        'SELECT id, name, zone FROM monitoring_stations WHERE id = ? LIMIT 1',
        [stationId]
      );
      if (rows.length === 0) return null;
      return { id: Number(rows[0].id), name: String(rows[0].name), zone: String(rows[0].zone) };
    }
    const [online] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, name, zone FROM monitoring_stations WHERE status = 'ONLINE' ORDER BY id ASC`
    );
    const list =
      online.length > 0
        ? online
        : (
          await pool.query<mysql.RowDataPacket[]>(
            'SELECT id, name, zone FROM monitoring_stations ORDER BY id ASC LIMIT 1'
          )
        )[0];
    if (list.length === 0) return null;
    const chosen = list[Math.floor(Math.random() * list.length)];
    return { id: Number(chosen.id), name: String(chosen.name), zone: String(chosen.zone) };
  }

  async getReportSummary(params: {
    stationId: number | null;
    from: string | null;
    to: string | null;
  }): Promise<Record<string, unknown>> {
    const pool = getPool();
    const where: string[] = [];
    const queryParams: unknown[] = [];
    if (params.stationId) {
      where.push('r.station_id = ?');
      queryParams.push(params.stationId);
    }
    if (params.from) {
      where.push('r.recorded_at >= ?');
      queryParams.push(`${params.from} 00:00:00`);
    }
    if (params.to) {
      where.push('r.recorded_at <= ?');
      queryParams.push(`${params.to} 23:59:59`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [overall] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT COUNT(*) AS total_readings,
              SUM(CASE WHEN r.data_source = 'MANUAL' THEN 1 ELSE 0 END) AS manual_count,
              SUM(CASE WHEN r.data_source = 'SEEDED' THEN 1 ELSE 0 END) AS seeded_count,
              SUM(CASE WHEN r.data_source = 'SIMULATED' THEN 1 ELSE 0 END) AS simulated_count,
              ROUND(AVG(r.aqi_value), 1) AS avg_aqi,
              COALESCE(MAX(r.aqi_value), 0) AS peak_aqi,
              COALESCE(MIN(r.aqi_value), 0) AS min_aqi,
              ROUND(AVG(r.pm25), 1) AS avg_pm25,
              ROUND(AVG(r.pm10), 1) AS avg_pm10,
              ROUND(AVG(r.no2), 1) AS avg_no2,
              ROUND(AVG(r.so2), 1) AS avg_so2,
              ROUND(AVG(r.co), 2) AS avg_co,
              ROUND(AVG(r.o3), 1) AS avg_o3
       FROM pollution_readings r
       ${whereSql}`,
      queryParams
    );

    const [stationBreakdown] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT s.id AS station_id, s.station_code, s.name AS station_name, s.area, s.zone,
              COUNT(r.id) AS reading_count,
              ROUND(AVG(r.aqi_value), 1) AS avg_aqi,
              MAX(r.aqi_value) AS peak_aqi,
              ROUND(AVG(r.pm25), 1) AS avg_pm25,
              ROUND(AVG(r.pm10), 1) AS avg_pm10,
              ROUND(AVG(r.no2), 1) AS avg_no2
       FROM monitoring_stations s
       JOIN pollution_readings r ON r.station_id = s.id
       ${whereSql}
       GROUP BY s.id, s.station_code, s.name, s.area, s.zone
       ORDER BY avg_aqi DESC`,
      queryParams
    );

    return {
      generatedAt: new Date().toISOString(),
      filters: params,
      overall: overall[0] ?? null,
      stationBreakdown,
    };
  }

  async getCsvDataset(
    type: CsvExportType,
    params: { stationId: number | null; from: string | null; to: string | null }
  ): Promise<{ filename: string; headers: string[]; rows: unknown[][] }> {
    const stamp = new Date().toISOString().slice(0, 10);

    if (type === 'stations') {
      const stations = await this.listStations({});
      return {
        filename: `aeroguard_stations_${stamp}.csv`,
        headers: [
          'StationID',
          'StationCode',
          'Name',
          'Area',
          'Zone',
          'City',
          'Latitude',
          'Longitude',
          'Status',
          'InstallationDate',
          'SensorCount',
          'LatestAQI',
          'LatestCategory',
        ],
        rows: stations.map((s) => [
          s.id,
          s.station_code,
          s.name,
          s.area,
          s.zone,
          s.city,
          s.latitude,
          s.longitude,
          s.status,
          s.installation_date,
          s.sensor_count ?? 0,
          s.latest_aqi ?? '',
          s.latest_category ?? '',
        ]),
      };
    }

    if (type === 'sensors') {
      const sensors = await this.listSensors({ stationId: params.stationId });
      return {
        filename: `aeroguard_sensors_${stamp}.csv`,
        headers: [
          'SensorID',
          'SensorCode',
          'SerialNumber',
          'ModelName',
          'SensorType',
          'MeasuredPollutant',
          'Unit',
          'StationCode',
          'StationName',
          'Status',
          'BatteryPct',
          'InstallationDate',
          'LastCalibratedAt',
          'LastReadingAt',
        ],
        rows: sensors.map((s) => [
          s.id,
          s.sensor_code,
          s.serial_number,
          s.model_name,
          s.sensor_type,
          s.measured_pollutant,
          s.unit,
          s.station_code ?? '',
          s.station_name ?? '',
          s.status,
          s.battery_level ?? 100,
          s.installation_date,
          s.last_calibrated_at ?? '',
          s.last_reading_at ?? '',
        ]),
      };
    }

    if (type === 'alerts') {
      const alerts = await this.listAlerts({ stationId: params.stationId });
      return {
        filename: `aeroguard_alerts_${stamp}.csv`,
        headers: [
          'AlertID',
          'AlertType',
          'StationCode',
          'StationName',
          'Pollutant',
          'ObservedValue',
          'ThresholdAQI',
          'AQI',
          'Severity',
          'Status',
          'TriggeredAt',
          'AcknowledgedBy',
          'ResolvedBy',
          'ResolutionNotes',
        ],
        rows: alerts.map((a) => [
          a.id,
          a.alert_type ?? 'AQI_THRESHOLD_EXCEEDANCE',
          a.station_code ?? '',
          a.station_name ?? '',
          a.pollutant,
          a.observed_value ?? '',
          a.threshold_value ?? 150,
          a.aqi_value,
          a.severity,
          a.status,
          a.triggered_at,
          a.acknowledged_by ?? '',
          a.resolved_by ?? '',
          a.resolution_notes ?? '',
        ]),
      };
    }

    if (type === 'analytics') {
      const analytics = await this.getAnalytics({
        stationId: params.stationId,
        days: 30,
        period: 'daily',
        from: params.from,
        to: params.to,
      });
      const hotspots = (analytics.hotspots as Record<string, unknown>[]) ?? [];
      return {
        filename: `aeroguard_analytics_${stamp}.csv`,
        headers: [
          'StationCode',
          'StationName',
          'Area',
          'Zone',
          'Readings',
          'MeanAQI',
          'PeakAQI',
          'Exceedances',
          'MeanPM25',
          'MeanPM10',
          'MeanNO2',
          'HotspotScore',
          'RiskLevel',
        ],
        rows: hotspots.map((h) => [
          h.station_code,
          h.station_name,
          h.area,
          h.zone,
          h.reading_count,
          h.avg_aqi,
          h.peak_aqi,
          h.exceedance_count,
          h.avg_pm25,
          h.avg_pm10,
          h.avg_no2,
          h.hotspot_score,
          h.risk_level,
        ]),
      };
    }

    // Default: readings
    const readings = await this.listReadings({
      stationId: params.stationId,
      from: params.from,
      to: params.to,
      limit: 1000,
    });
    return {
      filename: `aeroguard_readings_${stamp}.csv`,
      headers: [
        'ReadingID',
        'StationCode',
        'StationName',
        'Area',
        'Zone',
        'SensorCode',
        'PM2.5',
        'PM10',
        'NO2',
        'SO2',
        'CO',
        'O3',
        'Temperature_C',
        'Humidity_Pct',
        'AQI',
        'Category',
        'DominantPollutant',
        'DataSource',
        'RecordedBy',
        'RecordedAt',
      ],
      rows: readings.map((r) => [
        r.id,
        r.station_code,
        r.station_name,
        r.station_area,
        r.station_zone,
        r.sensor_code ?? '',
        r.pm25,
        r.pm10,
        r.no2,
        r.so2,
        r.co,
        r.o3,
        r.temperature,
        r.humidity,
        r.aqi_value,
        r.aqi_category,
        POLLUTANT_LIMITS[r.dominant_pollutant as PollutantType]?.label ?? r.dominant_pollutant,
        r.data_source,
        r.recorded_by,
        new Date(String(r.recorded_at)).toISOString(),
      ]),
    };
  }

  async getSettings(): Promise<AppSettings> {
    const pool = getPool();
    const [rows] = await pool.query<mysql.RowDataPacket[]>('SELECT * FROM app_settings');
    const map: Record<string, string> = {};
    for (const r of rows) {
      map[String(r.setting_key)] = String(r.setting_value);
    }
    return {
      city_name: map.city_name ?? DEFAULT_SETTINGS.city_name,
      alert_aqi_threshold: Number(map.alert_aqi_threshold ?? DEFAULT_SETTINGS.alert_aqi_threshold),
      hotspot_aqi_threshold: Number(
        map.hotspot_aqi_threshold ?? DEFAULT_SETTINGS.hotspot_aqi_threshold
      ),
      simulation_interval_sec: Number(
        map.simulation_interval_sec ?? DEFAULT_SETTINGS.simulation_interval_sec
      ),
    };
  }

  async updateSettings(
    settings: AppSettings,
    actor: { username: string; role: string }
  ): Promise<AppSettings> {
    await withTransaction(async (conn) => {
      const pairs: [string, string][] = [
        ['city_name', settings.city_name.slice(0, 120)],
        ['alert_aqi_threshold', String(Math.round(settings.alert_aqi_threshold))],
        ['hotspot_aqi_threshold', String(Math.round(settings.hotspot_aqi_threshold))],
        ['simulation_interval_sec', String(Math.round(settings.simulation_interval_sec))],
      ];
      for (const [k, v] of pairs) {
        await conn.execute(
          `INSERT INTO app_settings (setting_key, setting_value)
           VALUES (?, ?)
           ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
          [k, v]
        );
      }
      await insertAudit(
        {
          actorUsername: actor.username,
          actorRole: actor.role,
          action: 'UPDATE_SETTINGS',
          entityType: 'SETTINGS',
          details: `Alert threshold=${Math.round(settings.alert_aqi_threshold)}, Hotspot=${Math.round(settings.hotspot_aqi_threshold)}`,
        },
        conn
      );
    });
    return {
      city_name: settings.city_name,
      alert_aqi_threshold: Math.round(settings.alert_aqi_threshold),
      hotspot_aqi_threshold: Math.round(settings.hotspot_aqi_threshold),
      simulation_interval_sec: Math.round(settings.simulation_interval_sec),
    };
  }

  async logAudit(entry: AuditEntryInput): Promise<void> {
    await insertAudit(entry);
  }

  async listAuditLogs(limit: number): Promise<Record<string, unknown>[]> {
    const pool = getPool();
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT * FROM audit_logs ORDER BY created_at DESC, id DESC LIMIT ?',
      [limit]
    );
    return rows;
  }
}

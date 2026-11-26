import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { getAdminEnvPassword, getAppDataMode } from '../config/env';
import { getRepository } from '../db/getRepository';
import { initializeDatabase } from '../db/init';
import { checkDatabaseHealth, sanitizeDbError } from '../db/pool';
import type { CsvExportType } from '../db/repository';
import {
  validateReadingPayload,
  type PollutantType,
  type SimulationScenario,
} from '../services/aqiService';
import {
  attachAuthUser,
  getAuthBootstrapStatus,
  hashPassword,
  issueSessionToken,
  requireAuth,
  verifyPassword,
} from '../services/authService';
import { simulationManager } from '../services/simulationService';

export const apiRouter = Router();

apiRouter.use(attachAuthUser);

const STATION_STATUSES = new Set(['ONLINE', 'MAINTENANCE', 'OFFLINE'] as const);
const SENSOR_TYPES = new Set(['PARTICULATE', 'GAS', 'MULTI_POLLUTANT'] as const);
const SENSOR_POLLUTANTS = new Set(['PM2_5', 'PM10', 'NO2', 'SO2', 'CO', 'O3', 'ALL'] as const);
const SENSOR_STATUSES = new Set(['ONLINE', 'OFFLINE', 'CALIBRATING', 'FAULTY'] as const);
const POLLUTANTS = new Set<PollutantType>(['PM2_5', 'PM10', 'NO2', 'SO2', 'CO', 'O3']);
const ALERT_SEVERITIES = new Set(['MODERATE', 'POOR', 'VERY_POOR', 'SEVERE']);
const ALERT_STATUSES = new Set(['OPEN', 'ACKNOWLEDGED', 'RESOLVED']);
const SIM_SCENARIOS = new Set<SimulationScenario>(['NORMAL', 'RUSH_HOUR', 'POLLUTION_EVENT']);
const CSV_TYPES = new Set<CsvExportType>(['readings', 'stations', 'sensors', 'alerts', 'analytics']);

function parsePositiveInt(raw: unknown): number | null {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) return null;
  return n;
}

function parseDateOnly(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const d = new Date(`${trimmed}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : trimmed;
}

function parseIsoDateTime(raw: unknown): Date | null {
  if (!raw) return new Date();
  if (typeof raw !== 'string') return null;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return null;
  if (d.getTime() > Date.now() + 24 * 3600 * 1000) return null;
  return d;
}

function safeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function handleRouteError(res: Response, err: unknown): void {
  const errorObj = err as Error & { code?: string; statusCode?: number };
  if (errorObj.statusCode && errorObj.statusCode >= 400 && errorObj.statusCode < 500) {
    res.status(errorObj.statusCode).json({ error: errorObj.message });
    return;
  }
  if (errorObj.code === 'ER_DUP_ENTRY') {
    res.status(409).json({
      error: 'A record with the same unique code or serial number already exists.',
    });
    return;
  }
  if (
    errorObj.code === 'ECONNREFUSED' ||
    errorObj.code === 'ENOTFOUND' ||
    errorObj.code === 'ETIMEDOUT' ||
    errorObj.code === 'ER_ACCESS_DENIED_ERROR' ||
    errorObj.code === 'ER_BAD_DB_ERROR' ||
    errorObj.code === 'ER_NO_SUCH_TABLE' ||
    String(errorObj.message ?? '').includes('MySQL is not configured')
  ) {
    res.status(503).json({
      error: `Database unavailable: ${sanitizeDbError(err)}`,
      code: errorObj.code ?? 'DB_UNAVAILABLE',
    });
    return;
  }
  res.status(500).json({ error: sanitizeDbError(err) });
}

function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch((err) => handleRouteError(res, err));
  };
}

// ============================================================================
// HEALTH & DATABASE INITIALIZATION
// ============================================================================

apiRouter.get(
  '/health',
  asyncHandler(async (_req, res) => {
    const db = await checkDatabaseHealth();
    const mode = getAppDataMode();
    res.status(db.connected ? 200 : 503).json({
      status: db.connected && db.tablesReady ? 'ok' : 'degraded',
      mode,
      timestamp: new Date().toISOString(),
      database: db,
      simulation: simulationManager.getStatus(),
    });
  })
);

apiRouter.post(
  '/db/init',
  asyncHandler(async (_req, res) => {
    const result = await initializeDatabase();
    const health = await checkDatabaseHealth();
    res.status(result.success ? 200 : 503).json({
      ...result,
      mode: getAppDataMode(),
      database: health,
    });
  })
);

// ============================================================================
// AUTHENTICATION (Server-Side scrypt + Bearer Token + First-Run Admin Claim)
// ============================================================================

apiRouter.get(
  '/auth/status',
  asyncHandler(async (req, res) => {
    const bootstrap = await getAuthBootstrapStatus();
    res.json({
      authenticated: Boolean(req.user),
      user: req.user ?? null,
      ...bootstrap,
    });
  })
);

apiRouter.post(
  '/auth/setup',
  asyncHandler(async (req, res) => {
    const bootstrap = await getAuthBootstrapStatus();
    if (!bootstrap.needsSetup) {
      res.status(409).json({
        error: 'Administrator account is already configured. Please sign in normally.',
      });
      return;
    }

    const username = String(req.body?.username ?? 'admin').trim().toLowerCase();
    const fullName = String(req.body?.fullName ?? 'AeroGuard Administrator').trim();
    const email = req.body?.email ? String(req.body.email).trim() : null;
    const password = String(req.body?.password ?? '');

    if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
      res
        .status(400)
        .json({ error: 'Username must be 3-40 letters, numbers, dots, or underscores.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Administrator password must be at least 8 characters long.' });
      return;
    }
    if (!fullName) {
      res.status(400).json({ error: 'Full name is required.' });
      return;
    }

    const repo = getRepository();
    const created = await repo.createUser({
      username,
      fullName: fullName.slice(0, 120),
      email: email ? email.slice(0, 160) : null,
      passwordHash: hashPassword(password),
      role: 'ADMIN',
    });

    const user = {
      id: created.id,
      username,
      fullName: fullName.slice(0, 120),
      role: 'ADMIN' as const,
    };

    await repo.logAudit({
      actorUsername: user.username,
      actorRole: user.role,
      action: 'CLAIM_ADMIN_ACCOUNT',
      entityType: 'USER',
      entityId: user.id,
      details: 'Initial administrator account claimed.',
    });

    const token = issueSessionToken(user);
    res.status(201).json({ token, user });
  })
);

apiRouter.post(
  '/auth/login',
  asyncHandler(async (req, res) => {
    const username = String(req.body?.username ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    if (!username || !password) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    const repo = getRepository();

    // Check server-side ADMIN_PASSWORD env override first using constant-time comparison
    const envAdminPass = getAdminEnvPassword();
    if (envAdminPass && username === 'admin') {
      const a = Buffer.from(password);
      const b = Buffer.from(envAdminPass);
      const valid = a.length === b.length && crypto.timingSafeEqual(a, b);
      if (valid) {
        const user = {
          id: 0,
          username: 'admin',
          fullName: 'AeroGuard Administrator',
          role: 'ADMIN' as const,
        };
        await repo.logAudit({
          actorUsername: user.username,
          actorRole: user.role,
          action: 'LOGIN',
          entityType: 'SESSION',
          details: 'Administrator signed in via server environment credentials.',
        });
        const token = issueSessionToken(user);
        res.json({ token, user });
        return;
      }
    }

    const record = await repo.findUserByUsername(username);
    if (!record || !record.is_active || !verifyPassword(password, record.password_hash)) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    const user = {
      id: record.id,
      username: record.username,
      fullName: record.full_name,
      role: record.role,
    };

    await repo.logAudit({
      actorUsername: user.username,
      actorRole: user.role,
      action: 'LOGIN',
      entityType: 'SESSION',
      entityId: user.id,
      details: `User ${user.username} signed in.`,
    });

    const token = issueSessionToken(user);
    res.json({ token, user });
  })
);

apiRouter.post(
  '/auth/users',
  requireAuth(['ADMIN']),
  asyncHandler(async (req, res) => {
    const username = String(req.body?.username ?? '').trim().toLowerCase();
    const fullName = String(req.body?.fullName ?? '').trim();
    const email = req.body?.email ? String(req.body.email).trim() : null;
    const password = String(req.body?.password ?? '');
    const role = String(req.body?.role ?? 'OPERATOR').toUpperCase() as
      | 'ADMIN'
      | 'OPERATOR'
      | 'VIEWER';

    if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
      res.status(400).json({ error: 'Username must be 3-40 alphanumeric characters.' });
      return;
    }
    if (!fullName) {
      res.status(400).json({ error: 'Full name is required.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    if (!['ADMIN', 'OPERATOR', 'VIEWER'].includes(role)) {
      res.status(400).json({ error: 'Invalid role.' });
      return;
    }

    const repo = getRepository();
    const created = await repo.createUser({
      username,
      fullName: fullName.slice(0, 120),
      email,
      passwordHash: hashPassword(password),
      role,
    });

    await repo.logAudit({
      actorUsername: req.user!.username,
      actorRole: req.user!.role,
      action: 'CREATE_USER',
      entityType: 'USER',
      entityId: created.id,
      details: `Created user ${username} with role ${role}.`,
    });

    res.status(201).json({
      id: created.id,
      username,
      fullName,
      email,
      role,
    });
  })
);

// ============================================================================
// DASHBOARD OVERVIEW
// ============================================================================

apiRouter.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const stationId = req.query.stationId ? parsePositiveInt(req.query.stationId) : null;
    const daysRaw = Number(req.query.days ?? 7);
    const days = Number.isFinite(daysRaw) && daysRaw >= 1 && daysRaw <= 365 ? Math.round(daysRaw) : 7;

    const data = await getRepository().getDashboard({ stationId, days });
    res.json(data);
  })
);

// ============================================================================
// STATIONS CRUD
// ============================================================================

apiRouter.get(
  '/stations',
  asyncHandler(async (req, res) => {
    const search = String(req.query.search ?? '').trim() || undefined;
    const rawStatus = String(req.query.status ?? '').trim().toUpperCase();
    const status = STATION_STATUSES.has(rawStatus as 'ONLINE' | 'MAINTENANCE' | 'OFFLINE')
      ? rawStatus
      : undefined;

    const stations = await getRepository().listStations({ search, status });
    res.json({ stations });
  })
);

apiRouter.get(
  '/stations/:id',
  asyncHandler(async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid station ID.' });
      return;
    }
    const detail = await getRepository().getStationDetail(id);
    if (!detail) {
      res.status(404).json({ error: 'Monitoring station not found.' });
      return;
    }
    res.json(detail);
  })
);

apiRouter.post(
  '/stations',
  requireAuth(['ADMIN', 'OPERATOR']),
  asyncHandler(async (req, res) => {
    const station_code = String(req.body?.station_code ?? '').trim().toUpperCase();
    const name = String(req.body?.name ?? '').trim();
    const area = String(req.body?.area ?? '').trim();
    const zone = String(req.body?.zone ?? '').trim();
    const city = String(req.body?.city ?? 'Bengaluru').trim() || 'Bengaluru';
    const latitude = Number(req.body?.latitude);
    const longitude = Number(req.body?.longitude);
    const status = String(req.body?.status ?? 'ONLINE').toUpperCase() as
      | 'ONLINE'
      | 'MAINTENANCE'
      | 'OFFLINE';
    const installation_date =
      parseDateOnly(req.body?.installation_date) ?? new Date().toISOString().slice(0, 10);
    const description = req.body?.description ? String(req.body.description).trim() : null;

    if (!station_code || station_code.length > 32) {
      res.status(400).json({ error: 'Station code is required (max 32 characters).' });
      return;
    }
    if (!name || !area || !zone) {
      res.status(400).json({ error: 'Station name, area, and zone are required.' });
      return;
    }
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
      res.status(400).json({ error: 'Latitude must be between -90 and 90.' });
      return;
    }
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      res.status(400).json({ error: 'Longitude must be between -180 and 180.' });
      return;
    }
    if (!STATION_STATUSES.has(status)) {
      res.status(400).json({ error: 'Status must be ONLINE, MAINTENANCE, or OFFLINE.' });
      return;
    }

    const station = await getRepository().createStation(
      {
        station_code,
        name,
        area,
        zone,
        city,
        latitude,
        longitude,
        status,
        installation_date,
        description,
      },
      { username: req.user!.username, role: req.user!.role }
    );
    res.status(201).json({ station });
  })
);

apiRouter.put(
  '/stations/:id',
  requireAuth(['ADMIN', 'OPERATOR']),
  asyncHandler(async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid station ID.' });
      return;
    }

    const station_code = String(req.body?.station_code ?? '').trim().toUpperCase();
    const name = String(req.body?.name ?? '').trim();
    const area = String(req.body?.area ?? '').trim();
    const zone = String(req.body?.zone ?? '').trim();
    const city = String(req.body?.city ?? 'Bengaluru').trim() || 'Bengaluru';
    const latitude = Number(req.body?.latitude);
    const longitude = Number(req.body?.longitude);
    const status = String(req.body?.status ?? 'ONLINE').toUpperCase() as
      | 'ONLINE'
      | 'MAINTENANCE'
      | 'OFFLINE';
    const installation_date = parseDateOnly(req.body?.installation_date);
    const description = req.body?.description ? String(req.body.description).trim() : null;

    if (!station_code || !name || !area || !zone || !installation_date) {
      res.status(400).json({ error: 'All station fields including installation date are required.' });
      return;
    }
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
      res.status(400).json({ error: 'Latitude must be between -90 and 90.' });
      return;
    }
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      res.status(400).json({ error: 'Longitude must be between -180 and 180.' });
      return;
    }
    if (!STATION_STATUSES.has(status)) {
      res.status(400).json({ error: 'Invalid station status.' });
      return;
    }

    const station = await getRepository().updateStation(
      id,
      {
        station_code,
        name,
        area,
        zone,
        city,
        latitude,
        longitude,
        status,
        installation_date,
        description,
      },
      { username: req.user!.username, role: req.user!.role }
    );
    if (!station) {
      res.status(404).json({ error: 'Monitoring station not found.' });
      return;
    }
    res.json({ station });
  })
);

apiRouter.delete(
  '/stations/:id',
  requireAuth(['ADMIN', 'OPERATOR']),
  asyncHandler(async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid station ID.' });
      return;
    }
    const deleted = await getRepository().deleteStation(id, {
      username: req.user!.username,
      role: req.user!.role,
    });
    if (!deleted) {
      res.status(404).json({ error: 'Monitoring station not found.' });
      return;
    }
    res.json({ deleted: true, id });
  })
);

// ============================================================================
// SENSORS CRUD
// ============================================================================

apiRouter.get(
  '/sensors',
  asyncHandler(async (req, res) => {
    const stationId = req.query.stationId ? parsePositiveInt(req.query.stationId) : null;
    const rawStatus = String(req.query.status ?? '').trim().toUpperCase();
    const status = SENSOR_STATUSES.has(rawStatus as 'ONLINE' | 'OFFLINE' | 'CALIBRATING' | 'FAULTY')
      ? rawStatus
      : undefined;
    const search = String(req.query.search ?? '').trim() || undefined;

    const sensors = await getRepository().listSensors({ stationId, status, search });
    res.json({ sensors });
  })
);

apiRouter.post(
  '/sensors',
  requireAuth(['ADMIN', 'OPERATOR']),
  asyncHandler(async (req, res) => {
    const station_id = parsePositiveInt(req.body?.station_id);
    const sensor_code = String(req.body?.sensor_code ?? '').trim().toUpperCase();
    const serial_number = String(req.body?.serial_number ?? '').trim().toUpperCase();
    const model_name = String(req.body?.model_name ?? '').trim();
    const sensor_type = String(req.body?.sensor_type ?? 'PARTICULATE').toUpperCase() as
      | 'PARTICULATE'
      | 'GAS'
      | 'MULTI_POLLUTANT';
    const measured_pollutant = String(req.body?.measured_pollutant ?? 'PM2_5').toUpperCase() as
      | 'PM2_5'
      | 'PM10'
      | 'NO2'
      | 'SO2'
      | 'CO'
      | 'O3'
      | 'ALL';
    const unit =
      String(req.body?.unit ?? '').trim() ||
      (measured_pollutant === 'CO' ? 'mg/m3' : 'ug/m3');
    const status = String(req.body?.status ?? 'ONLINE').toUpperCase() as
      | 'ONLINE'
      | 'OFFLINE'
      | 'CALIBRATING'
      | 'FAULTY';
    const batteryRaw = req.body?.battery_level !== undefined ? Number(req.body.battery_level) : 100;
    const battery_level = Number.isFinite(batteryRaw)
      ? Math.max(0, Math.min(100, Math.round(batteryRaw)))
      : 100;
    const installation_date =
      parseDateOnly(req.body?.installation_date) ?? new Date().toISOString().slice(0, 10);

    if (!station_id) {
      res.status(400).json({ error: 'Valid station assignment is required.' });
      return;
    }
    if (!sensor_code || !serial_number || !model_name) {
      res.status(400).json({ error: 'Sensor code, serial number, and model name are required.' });
      return;
    }
    if (
      !SENSOR_TYPES.has(sensor_type) ||
      !SENSOR_POLLUTANTS.has(measured_pollutant) ||
      !SENSOR_STATUSES.has(status)
    ) {
      res.status(400).json({ error: 'Invalid sensor type, pollutant, or status.' });
      return;
    }

    const sensor = await getRepository().createSensor(
      {
        station_id,
        sensor_code,
        serial_number,
        model_name,
        sensor_type,
        measured_pollutant,
        unit,
        status,
        battery_level,
        installation_date,
      },
      { username: req.user!.username, role: req.user!.role }
    );
    res.status(201).json({ sensor });
  })
);

apiRouter.put(
  '/sensors/:id',
  requireAuth(['ADMIN', 'OPERATOR']),
  asyncHandler(async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid sensor ID.' });
      return;
    }

    const station_id = parsePositiveInt(req.body?.station_id);
    const sensor_code = String(req.body?.sensor_code ?? '').trim().toUpperCase();
    const serial_number = String(req.body?.serial_number ?? '').trim().toUpperCase();
    const model_name = String(req.body?.model_name ?? '').trim();
    const sensor_type = String(req.body?.sensor_type ?? '').toUpperCase() as
      | 'PARTICULATE'
      | 'GAS'
      | 'MULTI_POLLUTANT';
    const measured_pollutant = String(req.body?.measured_pollutant ?? '').toUpperCase() as
      | 'PM2_5'
      | 'PM10'
      | 'NO2'
      | 'SO2'
      | 'CO'
      | 'O3'
      | 'ALL';
    const unit = String(req.body?.unit ?? 'ug/m3').trim();
    const status = String(req.body?.status ?? '').toUpperCase() as
      | 'ONLINE'
      | 'OFFLINE'
      | 'CALIBRATING'
      | 'FAULTY';
    const batteryRaw = req.body?.battery_level !== undefined ? Number(req.body.battery_level) : 100;
    const battery_level = Number.isFinite(batteryRaw)
      ? Math.max(0, Math.min(100, Math.round(batteryRaw)))
      : 100;
    const installation_date = parseDateOnly(req.body?.installation_date);

    if (!station_id || !sensor_code || !serial_number || !model_name || !installation_date) {
      res.status(400).json({ error: 'All sensor fields are required.' });
      return;
    }
    if (
      !SENSOR_TYPES.has(sensor_type) ||
      !SENSOR_POLLUTANTS.has(measured_pollutant) ||
      !SENSOR_STATUSES.has(status)
    ) {
      res.status(400).json({ error: 'Invalid sensor type, pollutant, or status.' });
      return;
    }

    const sensor = await getRepository().updateSensor(
      id,
      {
        station_id,
        sensor_code,
        serial_number,
        model_name,
        sensor_type,
        measured_pollutant,
        unit,
        status,
        battery_level,
        installation_date,
      },
      { username: req.user!.username, role: req.user!.role }
    );
    if (!sensor) {
      res.status(404).json({ error: 'Sensor not found.' });
      return;
    }
    res.json({ sensor });
  })
);

apiRouter.post(
  '/sensors/:id/calibrate',
  requireAuth(['ADMIN', 'OPERATOR']),
  asyncHandler(async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid sensor ID.' });
      return;
    }
    const sensor = await getRepository().calibrateSensor(id, {
      username: req.user!.username,
      role: req.user!.role,
    });
    if (!sensor) {
      res.status(404).json({ error: 'Sensor not found.' });
      return;
    }
    res.json({ sensor });
  })
);

apiRouter.delete(
  '/sensors/:id',
  requireAuth(['ADMIN', 'OPERATOR']),
  asyncHandler(async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid sensor ID.' });
      return;
    }
    const deleted = await getRepository().deleteSensor(id, {
      username: req.user!.username,
      role: req.user!.role,
    });
    if (!deleted) {
      res.status(404).json({ error: 'Sensor not found.' });
      return;
    }
    res.json({ deleted: true, id });
  })
);

// ============================================================================
// POLLUTION READINGS CRUD
// ============================================================================

apiRouter.get(
  '/readings',
  asyncHandler(async (req, res) => {
    const stationId = req.query.stationId ? parsePositiveInt(req.query.stationId) : null;
    const rawPollutant = String(req.query.pollutant ?? '').trim().toUpperCase() as PollutantType;
    const pollutant = POLLUTANTS.has(rawPollutant) ? rawPollutant : null;
    const rawSource = String(req.query.source ?? '').trim().toUpperCase();
    const source = ['MANUAL', 'SEEDED', 'SIMULATED'].includes(rawSource) ? rawSource : null;
    const from = parseDateOnly(req.query.from);
    const to = parseDateOnly(req.query.to);
    const search = String(req.query.search ?? '').trim() || undefined;
    const limitRaw = Number(req.query.limit ?? 150);
    const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(500, Math.round(limitRaw))) : 150;

    const readings = await getRepository().listReadings({
      stationId,
      pollutant,
      source,
      from,
      to,
      search,
      limit,
    });
    res.json({ readings });
  })
);

apiRouter.post(
  '/readings',
  requireAuth(['ADMIN', 'OPERATOR']),
  asyncHandler(async (req, res) => {
    const stationId = parsePositiveInt(req.body?.station_id);
    if (!stationId) {
      res.status(400).json({ error: 'Valid monitoring station ID is required.' });
      return;
    }

    const payload = {
      pm25: Number(req.body?.pm25),
      pm10: Number(req.body?.pm10),
      no2: Number(req.body?.no2),
      so2: Number(req.body?.so2),
      co: Number(req.body?.co),
      o3: Number(req.body?.o3),
      temperature: Number(req.body?.temperature),
      humidity: Number(req.body?.humidity),
    };

    const validationError = validateReadingPayload(payload);
    if (validationError) {
      res.status(400).json({ error: validationError });
      return;
    }

    const recordedAt = parseIsoDateTime(req.body?.recorded_at);
    if (!recordedAt) {
      res.status(400).json({ error: 'Invalid or future reading timestamp.' });
      return;
    }

    const sensorId = req.body?.sensor_id ? parsePositiveInt(req.body.sensor_id) : null;

    const created = await getRepository().createReadingWithAlert({
      stationId,
      sensorId,
      ...payload,
      dataSource: 'MANUAL',
      recordedBy: req.user!.fullName,
      actorUsername: req.user!.username,
      actorRole: req.user!.role,
      recordedAt,
    });

    res.status(201).json(created);
  })
);

apiRouter.put(
  '/readings/:id',
  requireAuth(['ADMIN', 'OPERATOR']),
  asyncHandler(async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid reading ID.' });
      return;
    }

    const payload = {
      pm25: Number(req.body?.pm25),
      pm10: Number(req.body?.pm10),
      no2: Number(req.body?.no2),
      so2: Number(req.body?.so2),
      co: Number(req.body?.co),
      o3: Number(req.body?.o3),
      temperature: Number(req.body?.temperature),
      humidity: Number(req.body?.humidity),
    };

    const validationError = validateReadingPayload(payload);
    if (validationError) {
      res.status(400).json({ error: validationError });
      return;
    }

    const recordedAt = req.body?.recorded_at ? parseIsoDateTime(req.body.recorded_at) : null;
    if (req.body?.recorded_at && !recordedAt) {
      res.status(400).json({ error: 'Invalid reading timestamp.' });
      return;
    }

    const updated = await getRepository().updateReading(
      id,
      { ...payload, recordedAt },
      { username: req.user!.username, role: req.user!.role }
    );
    if (!updated) {
      res.status(404).json({ error: 'Reading not found.' });
      return;
    }
    res.json({ reading: updated });
  })
);

apiRouter.delete(
  '/readings/:id',
  requireAuth(['ADMIN', 'OPERATOR']),
  asyncHandler(async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid reading ID.' });
      return;
    }
    const deleted = await getRepository().deleteReading(id, {
      username: req.user!.username,
      role: req.user!.role,
    });
    if (!deleted) {
      res.status(404).json({ error: 'Pollution reading not found.' });
      return;
    }
    res.json({ deleted: true, id });
  })
);

// ============================================================================
// ALERTS MANAGEMENT
// ============================================================================

apiRouter.get(
  '/alerts',
  asyncHandler(async (req, res) => {
    const rawStatus = String(req.query.status ?? '').trim().toUpperCase();
    const rawSeverity = String(req.query.severity ?? '').trim().toUpperCase();
    const stationId = req.query.stationId ? parsePositiveInt(req.query.stationId) : null;

    const alerts = await getRepository().listAlerts({
      status: ALERT_STATUSES.has(rawStatus) ? rawStatus : undefined,
      severity: ALERT_SEVERITIES.has(rawSeverity) ? rawSeverity : undefined,
      stationId,
    });
    res.json({ alerts });
  })
);

apiRouter.patch(
  '/alerts/:id/acknowledge',
  requireAuth(['ADMIN', 'OPERATOR']),
  asyncHandler(async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid alert ID.' });
      return;
    }
    const alert = await getRepository().acknowledgeAlert(id, {
      username: req.user!.username,
      fullName: req.user!.fullName,
      role: req.user!.role,
    });
    if (!alert) {
      res.status(404).json({ error: 'Open alert not found or already acknowledged/resolved.' });
      return;
    }
    res.json({ alert });
  })
);

apiRouter.patch(
  '/alerts/:id/resolve',
  requireAuth(['ADMIN', 'OPERATOR']),
  asyncHandler(async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid alert ID.' });
      return;
    }
    const notes = String(req.body?.resolution_notes ?? '').trim();
    if (!notes) {
      res.status(400).json({ error: 'Resolution notes are required.' });
      return;
    }
    const alert = await getRepository().resolveAlert(id, notes, {
      username: req.user!.username,
      fullName: req.user!.fullName,
      role: req.user!.role,
    });
    if (!alert) {
      res.status(404).json({ error: 'Active alert not found or already resolved.' });
      return;
    }
    res.json({ alert });
  })
);

apiRouter.delete(
  '/alerts/:id',
  requireAuth(['ADMIN', 'OPERATOR']),
  asyncHandler(async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid alert ID.' });
      return;
    }
    const deleted = await getRepository().deleteAlert(id, {
      username: req.user!.username,
      role: req.user!.role,
    });
    if (!deleted) {
      res.status(404).json({ error: 'Alert not found.' });
      return;
    }
    res.json({ deleted: true, id });
  })
);

// ============================================================================
// ANALYTICS & HOTSPOTS
// ============================================================================

apiRouter.get(
  '/analytics',
  asyncHandler(async (req, res) => {
    const stationId = req.query.stationId ? parsePositiveInt(req.query.stationId) : null;
    const daysRaw = Number(req.query.days ?? 30);
    const days = Number.isFinite(daysRaw) && daysRaw >= 1 && daysRaw <= 365 ? Math.round(daysRaw) : 30;
    const rawPeriod = String(req.query.period ?? 'daily').toLowerCase();
    const period: 'daily' | 'weekly' | 'monthly' =
      rawPeriod === 'monthly' ? 'monthly' : rawPeriod === 'weekly' ? 'weekly' : 'daily';
    const rawPollutant = String(req.query.pollutant ?? '').trim().toUpperCase() as PollutantType;
    const pollutant = POLLUTANTS.has(rawPollutant) ? rawPollutant : null;
    const from = parseDateOnly(req.query.from);
    const to = parseDateOnly(req.query.to);

    const data = await getRepository().getAnalytics({
      stationId,
      days,
      period,
      pollutant,
      from,
      to,
    });
    res.json(data);
  })
);

// ============================================================================
// RECOMMENDATIONS
// ============================================================================

apiRouter.get(
  '/recommendations',
  asyncHandler(async (_req, res) => {
    const data = await getRepository().getRecommendations();
    res.json(data);
  })
);

// ============================================================================
// SENSOR SIMULATION
// ============================================================================

apiRouter.get(
  '/simulation/status',
  asyncHandler(async (_req, res) => {
    const recentSimulated = await getRepository().getRecentSimulated(25);
    res.json({
      status: simulationManager.getStatus(),
      recentSimulated,
    });
  })
);

apiRouter.post(
  '/simulation/generate',
  requireAuth(['ADMIN', 'OPERATOR']),
  asyncHandler(async (req, res) => {
    const scenario = String(req.body?.scenario ?? 'NORMAL').toUpperCase() as SimulationScenario;
    if (!SIM_SCENARIOS.has(scenario)) {
      res.status(400).json({ error: 'Scenario must be NORMAL, RUSH_HOUR, or POLLUTION_EVENT.' });
      return;
    }
    const stationId = req.body?.station_id ? parsePositiveInt(req.body.station_id) : null;

    const created = await simulationManager.generateOnce({
      scenario,
      stationId,
      actorUsername: req.user!.username,
      actorRole: req.user!.role,
    });

    res.status(201).json({
      ...created,
      status: simulationManager.getStatus(),
    });
  })
);

apiRouter.post(
  '/simulation/start',
  requireAuth(['ADMIN', 'OPERATOR']),
  asyncHandler(async (req, res) => {
    const scenario = String(req.body?.scenario ?? 'NORMAL').toUpperCase() as SimulationScenario;
    if (!SIM_SCENARIOS.has(scenario)) {
      res.status(400).json({ error: 'Scenario must be NORMAL, RUSH_HOUR, or POLLUTION_EVENT.' });
      return;
    }
    const intervalSec = Number(req.body?.interval_sec ?? 6);
    const stationId = req.body?.station_id ? parsePositiveInt(req.body.station_id) : null;

    const status = simulationManager.start({
      scenario,
      intervalSec: Number.isFinite(intervalSec) ? intervalSec : 6,
      stationId,
      actorUsername: req.user!.username,
      actorRole: req.user!.role,
    });

    const first = await simulationManager.generateOnce({
      scenario,
      stationId,
      actorUsername: req.user!.username,
      actorRole: req.user!.role,
    });

    res.json({ status: simulationManager.getStatus(), initial: first, started: status.running });
  })
);

apiRouter.post(
  '/simulation/stop',
  requireAuth(['ADMIN', 'OPERATOR']),
  asyncHandler(async (_req, res) => {
    const status = simulationManager.stop();
    res.json({ status });
  })
);

// ============================================================================
// REPORTS & CSV EXPORTS (Readings, Stations, Sensors, Alerts, Analytics)
// ============================================================================

apiRouter.get(
  '/reports/summary',
  asyncHandler(async (req, res) => {
    const stationId = req.query.stationId ? parsePositiveInt(req.query.stationId) : null;
    const from = parseDateOnly(req.query.from);
    const to = parseDateOnly(req.query.to);

    const summary = await getRepository().getReportSummary({ stationId, from, to });
    res.json(summary);
  })
);

apiRouter.get(
  '/reports/csv',
  asyncHandler(async (req, res) => {
    const rawType = String(req.query.type ?? 'readings').trim().toLowerCase() as CsvExportType;
    const type: CsvExportType = CSV_TYPES.has(rawType) ? rawType : 'readings';
    const stationId = req.query.stationId ? parsePositiveInt(req.query.stationId) : null;
    const from = parseDateOnly(req.query.from);
    const to = parseDateOnly(req.query.to);

    const dataset = await getRepository().getCsvDataset(type, { stationId, from, to });
    const lines = [
      dataset.headers.join(','),
      ...dataset.rows.map((row) => row.map((cell) => safeCsvCell(cell)).join(',')),
    ];

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${dataset.filename}"`);
    res.send(lines.join('\n'));
  })
);

// ============================================================================
// SETTINGS & AUDIT LOGS
// ============================================================================

apiRouter.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    const settings = await getRepository().getSettings();
    res.json({ settings });
  })
);

apiRouter.put(
  '/settings',
  requireAuth(['ADMIN']),
  asyncHandler(async (req, res) => {
    const city_name = String(req.body?.city_name ?? '').trim();
    const alert_aqi_threshold = Number(req.body?.alert_aqi_threshold);
    const hotspot_aqi_threshold = Number(req.body?.hotspot_aqi_threshold);
    const simulation_interval_sec = Number(req.body?.simulation_interval_sec);

    if (!city_name) {
      res.status(400).json({ error: 'Network / city name cannot be empty.' });
      return;
    }
    if (!Number.isFinite(alert_aqi_threshold) || alert_aqi_threshold < 50 || alert_aqi_threshold > 450) {
      res.status(400).json({ error: 'Alert threshold must be between 50 and 450.' });
      return;
    }
    if (!Number.isFinite(hotspot_aqi_threshold) || hotspot_aqi_threshold < 50 || hotspot_aqi_threshold > 450) {
      res.status(400).json({ error: 'Hotspot threshold must be between 50 and 450.' });
      return;
    }
    if (!Number.isFinite(simulation_interval_sec) || simulation_interval_sec < 3 || simulation_interval_sec > 60) {
      res.status(400).json({ error: 'Simulation interval must be between 3 and 60 seconds.' });
      return;
    }

    const updated = await getRepository().updateSettings(
      {
        city_name,
        alert_aqi_threshold,
        hotspot_aqi_threshold,
        simulation_interval_sec,
      },
      { username: req.user!.username, role: req.user!.role }
    );
    res.json({ settings: updated });
  })
);

apiRouter.get(
  '/audit-logs',
  asyncHandler(async (req, res) => {
    const limitRaw = Number(req.query.limit ?? 50);
    const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(200, Math.round(limitRaw))) : 50;
    const logs = await getRepository().listAuditLogs(limit);
    res.json({ logs });
  })
);

import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import express from 'express';
import {
  alertSeverityFromAqi,
  calculateAqi,
  calculateSubIndex,
  categoryFromAqi,
  generateBengaluruSimulatedPollutants,
  validateReadingPayload,
} from '../server/services/aqiService';
import {
  hashPassword,
  issueSessionToken,
  verifyPassword,
  verifySessionToken,
} from '../server/services/authService';
import { getAppDataMode, getMissingMySqlVars, getMySqlConfig } from '../server/config/env';
import { apiRouter } from '../server/routes/api';

describe('CPCB AQI Calculation Engine', () => {
  it('computes Good AQI accurately for low concentrations', () => {
    const res = calculateAqi({
      pm25: 18,
      pm10: 32,
      no2: 19,
      so2: 9,
      co: 0.4,
      o3: 24,
    });
    assert.equal(res.category, 'GOOD');
    assert.ok(res.overallAqi >= 25 && res.overallAqi <= 50);
    assert.equal(res.severity, null);
  });

  it('computes Severe AQI and identifies dominant pollutant for extreme PM2.5', () => {
    const res = calculateAqi({
      pm25: 280,
      pm10: 360,
      no2: 140,
      so2: 45,
      co: 4.0,
      o3: 80,
    });
    assert.equal(res.category, 'SEVERE');
    assert.equal(res.dominantPollutant, 'PM2_5');
    assert.equal(res.severity, 'SEVERE');
    assert.ok(res.overallAqi > 400 && res.overallAqi <= 500);
  });

  it('caps sub-index cleanly at 500 above upper breakpoint', () => {
    assert.equal(calculateSubIndex('PM2_5', 900), 500);
    assert.equal(categoryFromAqi(420), 'SEVERE');
    assert.equal(alertSeverityFromAqi(180, 150), 'MODERATE');
    assert.equal(alertSeverityFromAqi(120, 150), null);
  });
});

describe('Input Validation & Simulation Generator', () => {
  it('rejects negative pollutant values and out-of-range humidity', () => {
    assert.ok(
      validateReadingPayload({
        pm25: -5,
        pm10: 50,
        no2: 30,
        so2: 10,
        co: 1,
        o3: 30,
        temperature: 25,
        humidity: 50,
      })
    );
    assert.ok(
      validateReadingPayload({
        pm25: 25,
        pm10: 50,
        no2: 30,
        so2: 10,
        co: 1,
        o3: 30,
        temperature: 25,
        humidity: 120,
      })
    );
  });

  it('generates valid high-AQI readings for POLLUTION_EVENT scenario', () => {
    const payload = generateBengaluruSimulatedPollutants('POLLUTION_EVENT', 'Industrial');
    assert.equal(validateReadingPayload(payload), null);
    const aqi = calculateAqi(payload, 150);
    assert.ok(aqi.overallAqi >= 200, `Expected high AQI, got ${aqi.overallAqi}`);
    assert.ok(aqi.severity !== null);
  });
});

describe('Password Hashing & Session Token Verification', () => {
  it('hashes and verifies passwords with scrypt and rejects tampered tokens', () => {
    const hash = hashPassword('AeroGuardSecure#2026');
    assert.equal(verifyPassword('AeroGuardSecure#2026', hash), true);
    assert.equal(verifyPassword('WrongPassword', hash), false);

    const token = issueSessionToken({
      id: 7,
      username: 'admin',
      fullName: 'AeroGuard Admin',
      role: 'ADMIN',
    });
    const decoded = verifySessionToken(token);
    assert.ok(decoded);
    assert.equal(decoded?.username, 'admin');
    assert.equal(decoded?.role, 'ADMIN');

    const tampered = `${token.slice(0, -4)}AAAA`;
    assert.equal(verifySessionToken(tampered), null);
  });
});

describe('Environment Mode Separation & Direct MySQL Config', () => {
  const keys = ['DB_MODE', 'DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD', 'DB_SSL'];
  const saved: Record<string, string | undefined> = {};

  before(() => {
    for (const k of keys) saved[k] = process.env[k];
  });

  after(() => {
    for (const k of keys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });

  it('respects strict DB_MODE=mysql and DB_MODE=demo flags', () => {
    process.env.DB_MODE = 'mysql';
    delete process.env.DB_HOST;
    assert.equal(getAppDataMode(), 'mysql');

    process.env.DB_MODE = 'demo';
    process.env.DB_HOST = 'localhost';
    assert.equal(getAppDataMode(), 'demo');

    delete process.env.DB_MODE;
    process.env.DB_HOST = 'localhost';
    assert.equal(getAppDataMode(), 'mysql');

    delete process.env.DB_HOST;
    assert.equal(getAppDataMode(), 'demo');
  });

  it('parses direct local MySQL 8 configuration from DB_* env vars', () => {
    process.env.DB_MODE = 'mysql';
    process.env.DB_HOST = '127.0.0.1';
    process.env.DB_PORT = '3306';
    process.env.DB_NAME = 'aeroguard_db';
    process.env.DB_USER = 'root';
    process.env.DB_PASSWORD = 'local_test_password';
    process.env.DB_SSL = 'false';

    const cfg = getMySqlConfig();
    assert.ok(cfg);
    assert.equal(cfg?.host, '127.0.0.1');
    assert.equal(cfg?.port, 3306);
    assert.equal(cfg?.database, 'aeroguard_db');
    assert.equal(cfg?.user, 'root');
    assert.equal(cfg?.ssl, false);
    assert.deepEqual(getMissingMySqlVars(), []);
  });
});

describe('End-to-End Express API Integration (Isolated Demo Mode)', () => {
  let server: http.Server;
  let baseUrl = '';
  let adminToken = '';
  let prevDbMode: string | undefined;

  async function apiFetch(
    path: string,
    opts?: { method?: string; body?: unknown; auth?: boolean }
  ) {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (opts?.body !== undefined) headers['Content-Type'] = 'application/json';
    if (opts?.auth && adminToken) headers.Authorization = `Bearer ${adminToken}`;

    const res = await fetch(`${baseUrl}${path}`, {
      method: opts?.method ?? 'GET',
      headers,
      body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    const text = await res.text();
    let json: Record<string, unknown> | null = null;
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = null;
    }
    return { status: res.status, text, json, headers: res.headers };
  }

  before(async () => {
    prevDbMode = process.env.DB_MODE;
    process.env.DB_MODE = 'demo';

    const app = express();
    app.use(express.json());
    app.use('/api', apiRouter);

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (prevDbMode === undefined) delete process.env.DB_MODE;
    else process.env.DB_MODE = prevDbMode;
  });

  it('serves health check and complete dashboard metrics in demo mode', async () => {
    const health = await apiFetch('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.json?.status, 'ok');
    assert.equal(health.json?.mode, 'demo');

    const dash = await apiFetch('/api/dashboard?days=7');
    assert.equal(dash.status, 200);
    const stationCounts = dash.json?.stationCounts as Record<string, number>;
    const sensorCounts = dash.json?.sensorCounts as Record<string, number>;
    assert.ok(stationCounts.total >= 6);
    assert.ok(sensorCounts.total >= 10);
    assert.ok(Number(dash.json?.totalReadings) >= 20);
    assert.ok(Array.isArray(dash.json?.pollutantDistribution));
  });

  it('enforces authentication on writes and supports first-run admin setup + login', async () => {
    const unauth = await apiFetch('/api/stations', {
      method: 'POST',
      body: { station_code: 'BLR-UNAUTH', name: 'Blocked', area: 'X', zone: 'Y', latitude: 12.9, longitude: 77.5 },
    });
    assert.equal(unauth.status, 401);

    const setup = await apiFetch('/api/auth/setup', {
      method: 'POST',
      body: {
        username: 'admin',
        fullName: 'Test Administrator',
        email: 'admin@aeroguard.local',
        password: 'TestPassword#2026',
      },
    });
    assert.equal(setup.status, 201);
    assert.ok(typeof setup.json?.token === 'string');

    const login = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { username: 'admin', password: 'TestPassword#2026' },
    });
    assert.equal(login.status, 200);
    adminToken = String(login.json?.token);
    assert.ok(adminToken.length > 20);
  });

  it('executes full CRUD on stations, sensors (with battery & calibration), readings, and alerts', async () => {
    // 1. Create & update station
    const stCreate = await apiFetch('/api/stations', {
      method: 'POST',
      auth: true,
      body: {
        station_code: 'BLR-TEST-99',
        name: 'Indiranagar 100ft Rd',
        area: 'Indiranagar',
        zone: 'Commercial',
        city: 'Bengaluru',
        latitude: 12.9784,
        longitude: 77.6408,
        status: 'ONLINE',
        installation_date: '2026-01-15',
        description: 'Automated test station',
      },
    });
    assert.equal(stCreate.status, 201);
    const station = stCreate.json?.station as Record<string, unknown>;
    const stationId = Number(station.id);
    assert.ok(stationId > 0);

    const stUpdate = await apiFetch(`/api/stations/${stationId}`, {
      method: 'PUT',
      auth: true,
      body: {
        station_code: 'BLR-TEST-99',
        name: 'Indiranagar Metro Hub',
        area: 'Indiranagar',
        zone: 'Commercial',
        city: 'Bengaluru',
        latitude: 12.9784,
        longitude: 77.6408,
        status: 'ONLINE',
        installation_date: '2026-01-15',
        description: 'Updated station',
      },
    });
    assert.equal(stUpdate.status, 200);

    // 2. Create sensor with battery_level, calibrate it
    const snCreate = await apiFetch('/api/sensors', {
      method: 'POST',
      auth: true,
      body: {
        station_id: stationId,
        sensor_code: 'SNS-TEST-01',
        serial_number: 'SN-TEST-9901',
        model_name: 'Sensirion SPS30',
        sensor_type: 'PARTICULATE',
        measured_pollutant: 'PM2_5',
        unit: 'ug/m3',
        status: 'CALIBRATING',
        battery_level: 84,
        installation_date: '2026-01-15',
      },
    });
    assert.equal(snCreate.status, 201);
    const sensor = snCreate.json?.sensor as Record<string, unknown>;
    const sensorId = Number(sensor.id);
    assert.equal(sensor.battery_level, 84);

    const snCal = await apiFetch(`/api/sensors/${sensorId}/calibrate`, {
      method: 'POST',
      auth: true,
    });
    assert.equal(snCal.status, 200);
    assert.equal((snCal.json?.sensor as Record<string, unknown>).status, 'ONLINE');

    // 3. Create high-pollution reading -> automatic alert creation
    const rdCreate = await apiFetch('/api/readings', {
      method: 'POST',
      auth: true,
      body: {
        station_id: stationId,
        sensor_id: sensorId,
        pm25: 195,
        pm10: 360,
        no2: 140,
        so2: 45,
        co: 4.5,
        o3: 82,
        temperature: 31.2,
        humidity: 44,
      },
    });
    assert.equal(rdCreate.status, 201);
    const reading = rdCreate.json?.reading as Record<string, unknown>;
    const alert = rdCreate.json?.alert as Record<string, unknown>;
    assert.ok(Number(reading.aqi_value) >= 300);
    assert.ok(alert && Number(alert.id) > 0);
    assert.equal(alert.alert_type, 'CRITICAL_POLLUTION_SPIKE');
    assert.ok(Number(alert.threshold_value) > 0);
    assert.ok(alert.observed_value !== null);

    // 4. Acknowledge & Resolve alert
    const alertId = Number(alert.id);
    const ack = await apiFetch(`/api/alerts/${alertId}/acknowledge`, {
      method: 'PATCH',
      auth: true,
    });
    assert.equal(ack.status, 200);
    assert.equal((ack.json?.alert as Record<string, unknown>).status, 'ACKNOWLEDGED');

    const resv = await apiFetch(`/api/alerts/${alertId}/resolve`, {
      method: 'PATCH',
      auth: true,
      body: { resolution_notes: 'Deployed water-mist sprinklers and traffic advisory.' },
    });
    assert.equal(resv.status, 200);
    assert.equal((resv.json?.alert as Record<string, unknown>).status, 'RESOLVED');

    // 5. Simulation generateOnce
    const sim = await apiFetch('/api/simulation/generate', {
      method: 'POST',
      auth: true,
      body: { scenario: 'RUSH_HOUR', station_id: stationId },
    });
    assert.equal(sim.status, 201);
    assert.equal((sim.json?.reading as Record<string, unknown>).data_source, 'SIMULATED');

    // 6. Clean up created station (cascades sensors/readings/alerts)
    const del = await apiFetch(`/api/stations/${stationId}`, {
      method: 'DELETE',
      auth: true,
    });
    assert.equal(del.status, 200);
  });

  it('serves analytics with pollutant filter, recommendations, and all 5 CSV export datasets', async () => {
    const analytics = await apiFetch('/api/analytics?days=30&period=daily&pollutant=PM2_5');
    assert.equal(analytics.status, 200);
    assert.ok(Array.isArray(analytics.json?.trend));
    assert.ok(Array.isArray(analytics.json?.hotspots));

    const recs = await apiFetch('/api/recommendations');
    assert.equal(recs.status, 200);
    assert.ok(typeof recs.json?.dominantPollutant === 'string');
    assert.ok(Array.isArray(recs.json?.recommendations));
    assert.equal((recs.json?.recommendations as unknown[]).length, 6);

    for (const type of ['readings', 'stations', 'sensors', 'alerts', 'analytics']) {
      const csv = await apiFetch(`/api/reports/csv?type=${type}`);
      assert.equal(csv.status, 200, `CSV export failed for type=${type}`);
      assert.ok(csv.headers.get('content-type')?.includes('text/csv'));
      assert.ok(csv.text.split('\n').length >= 2, `Expected non-empty CSV for type=${type}`);
    }
  });
});

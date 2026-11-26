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
  type AlertSeverity,
  type PollutantInput,
  type PollutantType,
} from '../services/aqiService';
import {
  DEFAULT_SETTINGS,
  observedValueForPollutant,
  SEED_READING_SAMPLES,
  SEED_RECOMMENDATIONS,
  SEED_SENSORS,
  SEED_STATIONS,
} from './seedData';

interface DemoStation {
  id: number;
  station_code: string;
  name: string;
  area: string;
  zone: string;
  city: string;
  latitude: number;
  longitude: number;
  status: 'ONLINE' | 'MAINTENANCE' | 'OFFLINE';
  installation_date: string;
  description: string | null;
  created_at: string;
}

interface DemoSensor {
  id: number;
  station_id: number;
  sensor_code: string;
  serial_number: string;
  model_name: string;
  sensor_type: 'PARTICULATE' | 'GAS' | 'MULTI_POLLUTANT';
  measured_pollutant: 'PM2_5' | 'PM10' | 'NO2' | 'SO2' | 'CO' | 'O3' | 'ALL';
  unit: string;
  status: 'ONLINE' | 'OFFLINE' | 'CALIBRATING' | 'FAULTY';
  battery_level: number;
  installation_date: string;
  last_calibrated_at: string | null;
  last_reading_at: string | null;
}

interface DemoReading {
  id: number;
  station_id: number;
  sensor_id: number | null;
  pm25: number;
  pm10: number;
  no2: number;
  so2: number;
  co: number;
  o3: number;
  temperature: number;
  humidity: number;
  aqi_value: number;
  aqi_category: AQICategory;
  dominant_pollutant: PollutantType;
  data_source: 'MANUAL' | 'SEEDED' | 'SIMULATED';
  recorded_by: string;
  recorded_at: string;
}

interface DemoAlert {
  id: number;
  station_id: number;
  reading_id: number;
  alert_type: string;
  pollutant: PollutantType;
  observed_value: number | null;
  threshold_value: number;
  aqi_value: number;
  severity: AlertSeverity;
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  title: string;
  description: string;
  triggered_at: string;
  acknowledged_by: string | null;
  acknowledged_at: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  resolution_notes: string | null;
}

interface DemoAuditLog {
  id: number;
  actor_username: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: string | null;
  created_at: string;
}

function dupError(): Error {
  const err = new Error('Duplicate unique key.') as Error & { code?: string };
  err.code = 'ER_DUP_ENTRY';
  return err;
}

function httpError(message: string, statusCode: number): Error {
  const err = new Error(message) as Error & { statusCode?: number };
  err.statusCode = statusCode;
  return err;
}

function isoHoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3600 * 1000).toISOString();
}

function formatBucket(iso: string, period: 'daily' | 'weekly' | 'monthly'): string {
  const d = new Date(iso);
  if (period === 'monthly') {
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  }
  if (period === 'weekly') {
    const tmp = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    const dayNum = tmp.getUTCDay() || 7;
    tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
    return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  }
  return iso.slice(0, 10);
}

/**
 * Isolated in-memory Demo Repository strictly used in Preview Demo Mode (DB_MODE=demo or unset DB_HOST).
 * Never touches or mixes with real MySQL records.
 */
export class DemoRepository implements AeroGuardRepository {
  private users: UserRecord[] = [];
  private stations: DemoStation[] = [];
  private sensors: DemoSensor[] = [];
  private readings: DemoReading[] = [];
  private alerts: DemoAlert[] = [];
  private auditLogs: DemoAuditLog[] = [];
  private settings: AppSettings = { ...DEFAULT_SETTINGS };
  private recommendations = SEED_RECOMMENDATIONS.map((r, idx) => ({ id: idx + 1, ...r }));

  private seq = {
    user: 1,
    station: 1,
    sensor: 1,
    reading: 1,
    alert: 1,
    audit: 1,
  };

  constructor() {
    this.seedInitialData();
  }

  private seedInitialData(): void {
    const stationIdByCode = new Map<string, number>();
    const stationNameByCode = new Map<string, string>();

    for (const s of SEED_STATIONS) {
      const id = this.seq.station++;
      this.stations.push({
        id,
        station_code: s.code,
        name: s.name,
        area: s.area,
        zone: s.zone,
        city: 'Bengaluru',
        latitude: s.lat,
        longitude: s.lng,
        status: s.status,
        installation_date: s.installed,
        description: s.desc,
        created_at: isoHoursAgo(720),
      });
      stationIdByCode.set(s.code, id);
      stationNameByCode.set(s.code, s.name);
    }

    const primarySensorByCode = new Map<string, number>();
    for (const s of SEED_SENSORS) {
      const stationId = stationIdByCode.get(s.stationCode)!;
      const id = this.seq.sensor++;
      this.sensors.push({
        id,
        station_id: stationId,
        sensor_code: s.sensorCode,
        serial_number: s.serialNumber,
        model_name: s.modelName,
        sensor_type: s.sensorType,
        measured_pollutant: s.measuredPollutant,
        unit: s.unit,
        status: s.status,
        battery_level: s.batteryLevel,
        installation_date: s.installed,
        last_calibrated_at: isoHoursAgo(144),
        last_reading_at: isoHoursAgo(1),
      });
      if (!primarySensorByCode.has(s.stationCode)) {
        primarySensorByCode.set(s.stationCode, id);
      }
    }

    for (const sample of SEED_READING_SAMPLES) {
      const stationId = stationIdByCode.get(sample.stationCode)!;
      const sensorId = primarySensorByCode.get(sample.stationCode) ?? null;
      const calc = calculateAqi(sample, this.settings.alert_aqi_threshold);
      const recordedAt = isoHoursAgo(sample.hoursBack);
      const readingId = this.seq.reading++;
      this.readings.push({
        id: readingId,
        station_id: stationId,
        sensor_id: sensorId,
        pm25: sample.pm25,
        pm10: sample.pm10,
        no2: sample.no2,
        so2: sample.so2,
        co: sample.co,
        o3: sample.o3,
        temperature: sample.temperature,
        humidity: sample.humidity,
        aqi_value: calc.overallAqi,
        aqi_category: calc.category,
        dominant_pollutant: calc.dominantPollutant,
        data_source: 'SEEDED',
        recorded_by: 'Bengaluru Seed Importer',
        recorded_at: recordedAt,
      });

      if (calc.severity && sample.hoursBack <= 72) {
        const stationName = stationNameByCode.get(sample.stationCode) ?? sample.stationCode;
        const status: DemoAlert['status'] =
          sample.hoursBack >= 44 ? 'RESOLVED' : sample.hoursBack >= 20 ? 'ACKNOWLEDGED' : 'OPEN';
        const observed = observedValueForPollutant(sample, calc.dominantPollutant);
        const alertType =
          calc.severity === 'SEVERE' || calc.severity === 'VERY_POOR'
            ? 'CRITICAL_POLLUTION_SPIKE'
            : 'AQI_THRESHOLD_EXCEEDANCE';
        this.alerts.push({
          id: this.seq.alert++,
          station_id: stationId,
          reading_id: readingId,
          alert_type: alertType,
          pollutant: calc.dominantPollutant,
          observed_value: observed,
          threshold_value: this.settings.alert_aqi_threshold,
          aqi_value: calc.overallAqi,
          severity: calc.severity,
          status,
          title: `${formatCategoryLabel(calc.category)} AQI Alert — ${stationName}`,
          description: `Seeded Bengaluru reading exceeded AQI threshold (${this.settings.alert_aqi_threshold}) at ${stationName}: AQI ${calc.overallAqi} (${formatCategoryLabel(calc.category)}), dominant pollutant ${POLLUTANT_LIMITS[calc.dominantPollutant].label} (${observed} ${POLLUTANT_LIMITS[calc.dominantPollutant].unit}).`,
          triggered_at: recordedAt,
          acknowledged_by: status !== 'OPEN' ? 'Bengaluru Control Desk' : null,
          acknowledged_at:
            status !== 'OPEN' ? isoHoursAgo(Math.max(1, sample.hoursBack - 2)) : null,
          resolved_by: status === 'RESOLVED' ? 'Bengaluru Control Desk' : null,
          resolved_at:
            status === 'RESOLVED' ? isoHoursAgo(Math.max(1, sample.hoursBack - 5)) : null,
          resolution_notes:
            status === 'RESOLVED'
              ? 'Traffic signal pacing and roadside misting deployed along junction corridor.'
              : null,
        });
      }
    }

    this.auditLogs.push({
      id: this.seq.audit++,
      actor_username: 'system',
      actor_role: 'ADMIN',
      action: 'DEMO_MODE_INIT',
      entity_type: 'SYSTEM',
      entity_id: 'preview-demo',
      details: `Initialized isolated Preview Demo dataset (${this.stations.length} Bengaluru stations, ${this.sensors.length} sensors, ${this.readings.length} readings, ${this.alerts.length} alerts).`,
      created_at: new Date().toISOString(),
    });
  }

  private stationMap(): Map<number, DemoStation> {
    return new Map(this.stations.map((s) => [s.id, s]));
  }

  private sensorMap(): Map<number, DemoSensor> {
    return new Map(this.sensors.map((s) => [s.id, s]));
  }

  private enrichReading(r: DemoReading): Record<string, unknown> {
    const st = this.stations.find((s) => s.id === r.station_id);
    const sn = r.sensor_id ? this.sensors.find((s) => s.id === r.sensor_id) : null;
    return {
      ...r,
      station_code: st?.station_code ?? '',
      station_name: st?.name ?? '',
      station_area: st?.area ?? '',
      station_zone: st?.zone ?? '',
      station_status: st?.status ?? 'ONLINE',
      sensor_code: sn?.sensor_code ?? null,
    };
  }

  private enrichAlert(a: DemoAlert): Record<string, unknown> {
    const st = this.stations.find((s) => s.id === a.station_id);
    return {
      ...a,
      station_code: st?.station_code ?? '',
      station_name: st?.name ?? '',
      station_area: st?.area ?? '',
      station_zone: st?.zone ?? '',
    };
  }

  private latestReadingPerStation(): DemoReading[] {
    const latest = new Map<number, DemoReading>();
    for (const r of this.readings) {
      const prev = latest.get(r.station_id);
      if (
        !prev ||
        r.recorded_at > prev.recorded_at ||
        (r.recorded_at === prev.recorded_at && r.id > prev.id)
      ) {
        latest.set(r.station_id, r);
      }
    }
    return Array.from(latest.values()).sort((a, b) => b.aqi_value - a.aqi_value);
  }

  async countActiveAdmins(): Promise<number> {
    return this.users.filter((u) => u.role === 'ADMIN' && u.is_active === 1).length;
  }

  async findUserByUsername(username: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.username === username) ?? null;
  }

  async createUser(input: {
    username: string;
    fullName: string;
    email: string | null;
    passwordHash: string;
    role: 'ADMIN' | 'OPERATOR' | 'VIEWER';
  }): Promise<{ id: number }> {
    if (this.users.some((u) => u.username === input.username)) {
      throw dupError();
    }
    const id = this.seq.user++;
    this.users.push({
      id,
      username: input.username,
      full_name: input.fullName,
      email: input.email,
      password_hash: input.passwordHash,
      role: input.role,
      is_active: 1,
    });
    return { id };
  }

  async getDashboard(params: {
    stationId: number | null;
    days: number;
  }): Promise<Record<string, unknown>> {
    const { stationId, days } = params;
    const cutoff = Date.now() - days * 86400 * 1000;

    const latestAll = this.latestReadingPerStation().map((r) => this.enrichReading(r));
    const scopedLatest = stationId
      ? latestAll.filter((r) => Number(r.station_id) === stationId)
      : latestAll;

    const avg = (key: string) =>
      scopedLatest.length
        ? Math.round(
            (scopedLatest.reduce((acc, row) => acc + Number(row[key] ?? 0), 0) /
              scopedLatest.length) *
              10
          ) / 10
        : 0;

    const cityAqi = Math.round(avg('aqi_value'));
    const cityCategory = categoryFromAqi(cityAqi);

    const windowReadings = this.readings.filter((r) => {
      if (new Date(r.recorded_at).getTime() < cutoff) return false;
      if (stationId && r.station_id !== stationId) return false;
      return true;
    });

    const dayBuckets = new Map<string, DemoReading[]>();
    for (const r of windowReadings) {
      const day = r.recorded_at.slice(0, 10);
      const arr = dayBuckets.get(day) ?? [];
      arr.push(r);
      dayBuckets.set(day, arr);
    }

    const trend = Array.from(dayBuckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, rows]) => ({
        day,
        avg_aqi: Math.round((rows.reduce((s, r) => s + r.aqi_value, 0) / rows.length) * 10) / 10,
        peak_aqi: Math.max(...rows.map((r) => r.aqi_value)),
        avg_pm25: Math.round((rows.reduce((s, r) => s + r.pm25, 0) / rows.length) * 10) / 10,
        avg_pm10: Math.round((rows.reduce((s, r) => s + r.pm10, 0) / rows.length) * 10) / 10,
        sample_count: rows.length,
      }));

    const catMap = new Map<AQICategory, number>();
    const polMap = new Map<PollutantType, number>();
    for (const r of windowReadings) {
      catMap.set(r.aqi_category, (catMap.get(r.aqi_category) ?? 0) + 1);
      polMap.set(r.dominant_pollutant, (polMap.get(r.dominant_pollutant) ?? 0) + 1);
    }

    const recentReadings = [...windowReadings]
      .sort((a, b) => b.recorded_at.localeCompare(a.recorded_at) || b.id - a.id)
      .slice(0, 10)
      .map((r) => this.enrichReading(r));

    const activeAlertsAll = this.alerts
      .filter((a) => a.status !== 'RESOLVED' && (!stationId || a.station_id === stationId))
      .sort((a, b) => b.triggered_at.localeCompare(a.triggered_at));

    const scopedSensors = stationId
      ? this.sensors.filter((s) => s.station_id === stationId)
      : this.sensors;

    const totalReadings = stationId
      ? this.readings.filter((r) => r.station_id === stationId).length
      : this.readings.length;

    return {
      cityName: this.settings.city_name,
      alertThreshold: this.settings.alert_aqi_threshold,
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
      stationCounts: {
        total: this.stations.length,
        online: this.stations.filter((s) => s.status === 'ONLINE').length,
        maintenance: this.stations.filter((s) => s.status === 'MAINTENANCE').length,
        offline: this.stations.filter((s) => s.status === 'OFFLINE').length,
      },
      sensorCounts: {
        total: scopedSensors.length,
        online: scopedSensors.filter((s) => s.status === 'ONLINE').length,
        calibrating: scopedSensors.filter((s) => s.status === 'CALIBRATING').length,
        offline: scopedSensors.filter((s) => s.status === 'OFFLINE').length,
        faulty: scopedSensors.filter((s) => s.status === 'FAULTY').length,
      },
      totalReadings,
      activeAlertCount: activeAlertsAll.length,
      criticalAlertCount: activeAlertsAll.filter(
        (a) => a.severity === 'SEVERE' || a.severity === 'VERY_POOR'
      ).length,
      highestStation: latestAll[0] ?? null,
      lowestStation: latestAll.length > 0 ? latestAll[latestAll.length - 1] : null,
      stationSnapshots: latestAll,
      trend,
      categoryDistribution: Array.from(catMap.entries()).map(([category, count]) => ({
        category,
        count,
      })),
      pollutantDistribution: Array.from(polMap.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([pollutant, count]) => ({ pollutant, count })),
      recentReadings,
      activeAlerts: activeAlertsAll.slice(0, 8).map((a) => this.enrichAlert(a)),
      recommendation:
        this.recommendations.find((r) => r.aqi_category === cityCategory) ?? null,
    };
  }

  async listStations(params: {
    search?: string;
    status?: string;
  }): Promise<Record<string, unknown>[]> {
    const q = (params.search ?? '').toLowerCase();
    return this.stations
      .filter((s) => {
        if (params.status && s.status !== params.status) return false;
        if (
          q &&
          !`${s.station_code} ${s.name} ${s.area} ${s.zone}`.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .map((s) => {
        const stSensors = this.sensors.filter((sn) => sn.station_id === s.id);
        const stReadings = this.readings
          .filter((r) => r.station_id === s.id)
          .sort((a, b) => b.recorded_at.localeCompare(a.recorded_at) || b.id - a.id);
        const latest = stReadings[0];
        return {
          ...s,
          sensor_count: stSensors.length,
          online_sensor_count: stSensors.filter((sn) => sn.status === 'ONLINE').length,
          reading_count: stReadings.length,
          open_alert_count: this.alerts.filter(
            (a) => a.station_id === s.id && a.status !== 'RESOLVED'
          ).length,
          latest_aqi: latest?.aqi_value ?? null,
          latest_category: latest?.aqi_category ?? null,
          latest_pollutant: latest?.dominant_pollutant ?? null,
          latest_reading_at: latest?.recorded_at ?? null,
        };
      });
  }

  async getStationDetail(id: number): Promise<{
    station: Record<string, unknown>;
    sensors: Record<string, unknown>[];
    readings: Record<string, unknown>[];
    alerts: Record<string, unknown>[];
  } | null> {
    const st = this.stations.find((s) => s.id === id);
    if (!st) return null;
    return {
      station: { ...st },
      sensors: this.sensors.filter((sn) => sn.station_id === id).map((sn) => ({ ...sn })),
      readings: this.readings
        .filter((r) => r.station_id === id)
        .sort((a, b) => b.recorded_at.localeCompare(a.recorded_at) || b.id - a.id)
        .slice(0, 15)
        .map((r) => ({ ...r })),
      alerts: this.alerts
        .filter((a) => a.station_id === id)
        .sort((a, b) => b.triggered_at.localeCompare(a.triggered_at))
        .slice(0, 10)
        .map((a) => ({ ...a })),
    };
  }

  async createStation(
    input: CreateStationInput,
    actor: { username: string; role: string }
  ): Promise<Record<string, unknown>> {
    if (this.stations.some((s) => s.station_code === input.station_code)) {
      throw dupError();
    }
    const station: DemoStation = {
      id: this.seq.station++,
      ...input,
      created_at: new Date().toISOString(),
    };
    this.stations.push(station);
    await this.logAudit({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'CREATE_STATION',
      entityType: 'MONITORING_STATION',
      entityId: station.id,
      details: `Created station ${station.station_code} (${station.name})`,
    });
    return { ...station };
  }

  async updateStation(
    id: number,
    input: CreateStationInput,
    actor: { username: string; role: string }
  ): Promise<Record<string, unknown> | null> {
    const idx = this.stations.findIndex((s) => s.id === id);
    if (idx === -1) return null;
    if (this.stations.some((s) => s.id !== id && s.station_code === input.station_code)) {
      throw dupError();
    }
    this.stations[idx] = { ...this.stations[idx], ...input };
    await this.logAudit({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'UPDATE_STATION',
      entityType: 'MONITORING_STATION',
      entityId: id,
      details: `Updated station ${input.station_code} (${input.status})`,
    });
    return { ...this.stations[idx] };
  }

  async deleteStation(
    id: number,
    actor: { username: string; role: string }
  ): Promise<boolean> {
    const idx = this.stations.findIndex((s) => s.id === id);
    if (idx === -1) return false;
    const removed = this.stations[idx];
    this.stations.splice(idx, 1);
    // Respect ON DELETE CASCADE relationships
    this.sensors = this.sensors.filter((sn) => sn.station_id !== id);
    this.readings = this.readings.filter((r) => r.station_id !== id);
    this.alerts = this.alerts.filter((a) => a.station_id !== id);
    await this.logAudit({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'DELETE_STATION',
      entityType: 'MONITORING_STATION',
      entityId: id,
      details: `Deleted station ${removed.station_code} (${removed.name})`,
    });
    return true;
  }

  async listSensors(params: {
    stationId?: number | null;
    status?: string;
    search?: string;
  }): Promise<Record<string, unknown>[]> {
    const stMap = this.stationMap();
    const q = (params.search ?? '').toLowerCase();
    return this.sensors
      .filter((sn) => {
        if (params.stationId && sn.station_id !== params.stationId) return false;
        if (params.status && sn.status !== params.status) return false;
        if (
          q &&
          !`${sn.sensor_code} ${sn.serial_number} ${sn.model_name}`.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .map((sn) => {
        const st = stMap.get(sn.station_id);
        const latestReading = this.readings
          .filter((r) => r.sensor_id === sn.id)
          .sort((a, b) => b.recorded_at.localeCompare(a.recorded_at) || b.id - a.id)[0];
        return {
          ...sn,
          station_code: st?.station_code ?? '',
          station_name: st?.name ?? '',
          last_aqi_value: latestReading?.aqi_value ?? null,
        };
      });
  }

  async createSensor(
    input: CreateSensorInput,
    actor: { username: string; role: string }
  ): Promise<Record<string, unknown>> {
    const st = this.stations.find((s) => s.id === input.station_id);
    if (!st) throw httpError('Assigned monitoring station does not exist.', 404);
    if (
      this.sensors.some(
        (sn) => sn.sensor_code === input.sensor_code || sn.serial_number === input.serial_number
      )
    ) {
      throw dupError();
    }
    const sensor: DemoSensor = {
      id: this.seq.sensor++,
      ...input,
      last_calibrated_at: new Date().toISOString(),
      last_reading_at: null,
    };
    this.sensors.push(sensor);
    await this.logAudit({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'CREATE_SENSOR',
      entityType: 'SENSOR',
      entityId: sensor.id,
      details: `Registered sensor ${sensor.sensor_code} (${sensor.serial_number}) at station #${sensor.station_id}`,
    });
    return { ...sensor, station_code: st.station_code, station_name: st.name };
  }

  async updateSensor(
    id: number,
    input: CreateSensorInput,
    actor: { username: string; role: string }
  ): Promise<Record<string, unknown> | null> {
    const idx = this.sensors.findIndex((sn) => sn.id === id);
    if (idx === -1) return null;
    if (
      this.sensors.some(
        (sn) =>
          sn.id !== id &&
          (sn.sensor_code === input.sensor_code || sn.serial_number === input.serial_number)
      )
    ) {
      throw dupError();
    }
    this.sensors[idx] = { ...this.sensors[idx], ...input };
    const st = this.stations.find((s) => s.id === input.station_id);
    await this.logAudit({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'UPDATE_SENSOR',
      entityType: 'SENSOR',
      entityId: id,
      details: `Updated sensor ${input.sensor_code} (status: ${input.status}, battery: ${input.battery_level}%)`,
    });
    return {
      ...this.sensors[idx],
      station_code: st?.station_code ?? '',
      station_name: st?.name ?? '',
    };
  }

  async calibrateSensor(
    id: number,
    actor: { username: string; role: string }
  ): Promise<Record<string, unknown> | null> {
    const sn = this.sensors.find((s) => s.id === id);
    if (!sn) return null;
    sn.status = 'ONLINE';
    sn.battery_level = Math.max(sn.battery_level, 95);
    sn.last_calibrated_at = new Date().toISOString();
    const st = this.stations.find((s) => s.id === sn.station_id);
    await this.logAudit({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'CALIBRATE_SENSOR',
      entityType: 'SENSOR',
      entityId: id,
      details: 'Calibrated sensor and set status to ONLINE.',
    });
    return { ...sn, station_code: st?.station_code ?? '', station_name: st?.name ?? '' };
  }

  async deleteSensor(
    id: number,
    actor: { username: string; role: string }
  ): Promise<boolean> {
    const idx = this.sensors.findIndex((s) => s.id === id);
    if (idx === -1) return false;
    const removed = this.sensors[idx];
    this.sensors.splice(idx, 1);
    // Respect ON DELETE SET NULL on pollution_readings.sensor_id
    for (const r of this.readings) {
      if (r.sensor_id === id) r.sensor_id = null;
    }
    await this.logAudit({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'DELETE_SENSOR',
      entityType: 'SENSOR',
      entityId: id,
      details: `Deleted sensor ${removed.sensor_code}`,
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
    const stMap = this.stationMap();
    const q = (params.search ?? '').toLowerCase();
    const fromMs = params.from ? new Date(`${params.from}T00:00:00Z`).getTime() : null;
    const toMs = params.to ? new Date(`${params.to}T23:59:59Z`).getTime() : null;

    return this.readings
      .filter((r) => {
        if (params.stationId && r.station_id !== params.stationId) return false;
        if (params.pollutant && r.dominant_pollutant !== params.pollutant) return false;
        if (params.source && r.data_source !== params.source) return false;
        const ts = new Date(r.recorded_at).getTime();
        if (fromMs !== null && ts < fromMs) return false;
        if (toMs !== null && ts > toMs) return false;
        if (q) {
          const st = stMap.get(r.station_id);
          const hay = `${st?.name ?? ''} ${st?.station_code ?? ''} ${r.recorded_by}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.recorded_at.localeCompare(a.recorded_at) || b.id - a.id)
      .slice(0, params.limit)
      .map((r) => this.enrichReading(r));
  }

  async createReadingWithAlert(input: CreateReadingInput): Promise<{
    reading: Record<string, unknown>;
    alert: Record<string, unknown> | null;
  }> {
    const st = this.stations.find((s) => s.id === input.stationId);
    if (!st) throw httpError('Monitoring station not found.', 404);

    let sensorId: number | null = input.sensorId ?? null;
    if (sensorId !== null) {
      const sn = this.sensors.find((s) => s.id === sensorId && s.station_id === input.stationId);
      if (!sn) throw httpError('Selected sensor does not belong to the chosen station.', 400);
    } else {
      const online = this.sensors.find(
        (s) => s.station_id === input.stationId && s.status === 'ONLINE'
      );
      sensorId = online?.id ?? null;
    }

    const threshold = this.settings.alert_aqi_threshold;
    const calc = calculateAqi(input, threshold);
    const recordedAt = (input.recordedAt ?? new Date()).toISOString();

    const reading: DemoReading = {
      id: this.seq.reading++,
      station_id: input.stationId,
      sensor_id: sensorId,
      pm25: input.pm25,
      pm10: input.pm10,
      no2: input.no2,
      so2: input.so2,
      co: input.co,
      o3: input.o3,
      temperature: input.temperature,
      humidity: input.humidity,
      aqi_value: calc.overallAqi,
      aqi_category: calc.category,
      dominant_pollutant: calc.dominantPollutant,
      data_source: input.dataSource,
      recorded_by: input.recordedBy.slice(0, 100),
      recorded_at: recordedAt,
    };
    this.readings.push(reading);

    if (sensorId !== null) {
      const sn = this.sensors.find((s) => s.id === sensorId);
      if (sn) sn.last_reading_at = recordedAt;
    }

    let createdAlert: DemoAlert | null = null;
    if (calc.severity) {
      const pol = POLLUTANT_LIMITS[calc.dominantPollutant];
      const observed = observedValueForPollutant(input, calc.dominantPollutant);
      const catLabel = formatCategoryLabel(calc.category);
      const alertType =
        input.dataSource === 'SIMULATED'
          ? 'SIMULATED_POLLUTION_EVENT'
          : calc.severity === 'SEVERE' || calc.severity === 'VERY_POOR'
            ? 'CRITICAL_POLLUTION_SPIKE'
            : 'AQI_THRESHOLD_EXCEEDANCE';
      createdAlert = {
        id: this.seq.alert++,
        station_id: input.stationId,
        reading_id: reading.id,
        alert_type: alertType,
        pollutant: calc.dominantPollutant,
        observed_value: observed,
        threshold_value: threshold,
        aqi_value: calc.overallAqi,
        severity: calc.severity,
        status: 'OPEN',
        title: `${catLabel} AQI Alert — ${st.name}`,
        description: `${catLabel} air quality recorded at ${st.name} (${st.station_code}): AQI ${calc.overallAqi} exceeded threshold ${threshold}, driven by ${pol.label} (${observed} ${pol.unit}).`,
        triggered_at: recordedAt,
        acknowledged_by: null,
        acknowledged_at: null,
        resolved_by: null,
        resolved_at: null,
        resolution_notes: null,
      };
      this.alerts.push(createdAlert);
    }

    await this.logAudit({
      actorUsername: input.actorUsername,
      actorRole: input.actorRole,
      action: input.dataSource === 'SIMULATED' ? 'SIMULATE_READING' : 'CREATE_READING',
      entityType: 'POLLUTION_READING',
      entityId: reading.id,
      details: `Station ${st.station_code} AQI=${calc.overallAqi} (${calc.category})${
        createdAlert ? ` -> Alert #${createdAlert.id} triggered` : ''
      }`,
    });

    return {
      reading: this.enrichReading(reading),
      alert: createdAlert ? this.enrichAlert(createdAlert) : null,
    };
  }

  async updateReading(
    id: number,
    payload: PollutantInput & { recordedAt?: Date | null },
    actor: { username: string; role: string }
  ): Promise<Record<string, unknown> | null> {
    const existing = this.readings.find((r) => r.id === id);
    if (!existing) return null;
    const calc = calculateAqi(payload, this.settings.alert_aqi_threshold);
    existing.pm25 = payload.pm25;
    existing.pm10 = payload.pm10;
    existing.no2 = payload.no2;
    existing.so2 = payload.so2;
    existing.co = payload.co;
    existing.o3 = payload.o3;
    existing.temperature = payload.temperature;
    existing.humidity = payload.humidity;
    existing.aqi_value = calc.overallAqi;
    existing.aqi_category = calc.category;
    existing.dominant_pollutant = calc.dominantPollutant;
    if (payload.recordedAt) existing.recorded_at = payload.recordedAt.toISOString();

    await this.logAudit({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'UPDATE_READING',
      entityType: 'POLLUTION_READING',
      entityId: id,
      details: `Recalculated AQI=${calc.overallAqi} (${calc.category})`,
    });
    return this.enrichReading(existing);
  }

  async deleteReading(
    id: number,
    actor: { username: string; role: string }
  ): Promise<boolean> {
    const idx = this.readings.findIndex((r) => r.id === id);
    if (idx === -1) return false;
    this.readings.splice(idx, 1);
    this.alerts = this.alerts.filter((a) => a.reading_id !== id);
    await this.logAudit({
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
    const statusOrder: Record<string, number> = { OPEN: 0, ACKNOWLEDGED: 1, RESOLVED: 2 };
    return this.alerts
      .filter((a) => {
        if (params.status && a.status !== params.status) return false;
        if (params.severity && a.severity !== params.severity) return false;
        if (params.stationId && a.station_id !== params.stationId) return false;
        return true;
      })
      .sort(
        (a, b) =>
          statusOrder[a.status] - statusOrder[b.status] ||
          b.triggered_at.localeCompare(a.triggered_at)
      )
      .slice(0, 200)
      .map((a) => this.enrichAlert(a));
  }

  async acknowledgeAlert(
    id: number,
    actor: { username: string; fullName: string; role: string }
  ): Promise<Record<string, unknown> | null> {
    const a = this.alerts.find((x) => x.id === id && x.status === 'OPEN');
    if (!a) return null;
    a.status = 'ACKNOWLEDGED';
    a.acknowledged_by = actor.fullName;
    a.acknowledged_at = new Date().toISOString();
    await this.logAudit({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'ACKNOWLEDGE_ALERT',
      entityType: 'ALERT',
      entityId: id,
      details: `Alert #${id} acknowledged.`,
    });
    return this.enrichAlert(a);
  }

  async resolveAlert(
    id: number,
    resolutionNotes: string,
    actor: { username: string; fullName: string; role: string }
  ): Promise<Record<string, unknown> | null> {
    const a = this.alerts.find((x) => x.id === id && x.status !== 'RESOLVED');
    if (!a) return null;
    const now = new Date().toISOString();
    a.status = 'RESOLVED';
    a.acknowledged_by = a.acknowledged_by ?? actor.fullName;
    a.acknowledged_at = a.acknowledged_at ?? now;
    a.resolved_by = actor.fullName;
    a.resolved_at = now;
    a.resolution_notes = resolutionNotes.slice(0, 1000);
    await this.logAudit({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'RESOLVE_ALERT',
      entityType: 'ALERT',
      entityId: id,
      details: resolutionNotes.slice(0, 500),
    });
    return this.enrichAlert(a);
  }

  async deleteAlert(
    id: number,
    actor: { username: string; role: string }
  ): Promise<boolean> {
    const idx = this.alerts.findIndex((a) => a.id === id);
    if (idx === -1) return false;
    this.alerts.splice(idx, 1);
    await this.logAudit({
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
    const { stationId, days, period, pollutant, from, to } = params;
    const hotspotThreshold = this.settings.hotspot_aqi_threshold;
    const cutoff = Date.now() - days * 86400 * 1000;
    const fromMs = from ? new Date(`${from}T00:00:00Z`).getTime() : null;
    const toMs = to ? new Date(`${to}T23:59:59Z`).getTime() : null;

    const inTimeAndPollutant = (r: DemoReading) => {
      const ts = new Date(r.recorded_at).getTime();
      if (fromMs !== null || toMs !== null) {
        if (fromMs !== null && ts < fromMs) return false;
        if (toMs !== null && ts > toMs) return false;
      } else if (ts < cutoff) {
        return false;
      }
      if (pollutant && r.dominant_pollutant !== pollutant) return false;
      return true;
    };

    const compReadings = this.readings.filter(inTimeAndPollutant);
    const scoped = stationId
      ? compReadings.filter((r) => r.station_id === stationId)
      : compReadings;

    const round1 = (n: number) => Math.round(n * 10) / 10;
    const round2 = (n: number) => Math.round(n * 100) / 100;
    const mean = (rows: DemoReading[], fn: (r: DemoReading) => number) =>
      rows.length ? rows.reduce((acc, r) => acc + fn(r), 0) / rows.length : 0;

    const summary = {
      sample_count: scoped.length,
      avg_aqi: round1(mean(scoped, (r) => r.aqi_value)),
      peak_aqi: scoped.length ? Math.max(...scoped.map((r) => r.aqi_value)) : 0,
      min_aqi: scoped.length ? Math.min(...scoped.map((r) => r.aqi_value)) : 0,
      exceedances: scoped.filter((r) => r.aqi_value >= hotspotThreshold).length,
      avg_pm25: round1(mean(scoped, (r) => r.pm25)),
      avg_pm10: round1(mean(scoped, (r) => r.pm10)),
      avg_no2: round1(mean(scoped, (r) => r.no2)),
      avg_so2: round1(mean(scoped, (r) => r.so2)),
      avg_co: round2(mean(scoped, (r) => r.co)),
      avg_o3: round1(mean(scoped, (r) => r.o3)),
    };

    const buckets = new Map<string, DemoReading[]>();
    for (const r of scoped) {
      const b = formatBucket(r.recorded_at, period);
      const arr = buckets.get(b) ?? [];
      arr.push(r);
      buckets.set(b, arr);
    }
    const trend = Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([bucket, rows]) => ({
        bucket,
        avg_aqi: round1(mean(rows, (r) => r.aqi_value)),
        peak_aqi: Math.max(...rows.map((r) => r.aqi_value)),
        min_aqi: Math.min(...rows.map((r) => r.aqi_value)),
        readings: rows.length,
      }));

    const stationComparison = this.stations
      .map((st) => {
        const rows = compReadings.filter((r) => r.station_id === st.id);
        if (rows.length === 0) return null;
        return {
          station_id: st.id,
          station_code: st.station_code,
          station_name: st.name,
          area: st.area,
          zone: st.zone,
          reading_count: rows.length,
          avg_aqi: round1(mean(rows, (r) => r.aqi_value)),
          peak_aqi: Math.max(...rows.map((r) => r.aqi_value)),
          min_aqi: Math.min(...rows.map((r) => r.aqi_value)),
          exceedance_count: rows.filter((r) => r.aqi_value >= hotspotThreshold).length,
          avg_pm25: round1(mean(rows, (r) => r.pm25)),
          avg_pm10: round1(mean(rows, (r) => r.pm10)),
          avg_no2: round1(mean(rows, (r) => r.no2)),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.avg_aqi - a.avg_aqi);

    const hotspots = stationComparison
      .map((row) => {
        const exceedanceRate = row.reading_count > 0 ? row.exceedance_count / row.reading_count : 0;
        const score = round1(row.avg_aqi * 0.55 + row.peak_aqi * 0.3 + exceedanceRate * 100 * 0.15);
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

    const catMap = new Map<AQICategory, number>();
    const polMap = new Map<PollutantType, number>();
    for (const r of scoped) {
      catMap.set(r.aqi_category, (catMap.get(r.aqi_category) ?? 0) + 1);
      polMap.set(r.dominant_pollutant, (polMap.get(r.dominant_pollutant) ?? 0) + 1);
    }

    return {
      period,
      days,
      hotspotThreshold,
      summary,
      trend,
      stationComparison,
      hotspots,
      highestStation: stationComparison[0] ?? null,
      lowestStation:
        stationComparison.length > 0 ? stationComparison[stationComparison.length - 1] : null,
      categoryDistribution: Array.from(catMap.entries()).map(([category, count]) => ({
        category,
        count,
      })),
      pollutantDistribution: Array.from(polMap.entries()).map(([pollutant, count]) => ({
        pollutant,
        count,
      })),
    };
  }

  async getRecommendations(): Promise<{
    cityAqi: number;
    currentCategory: AQICategory;
    dominantPollutant: PollutantType;
    activeAlertCount: number;
    recommendations: Record<string, unknown>[];
  }> {
    const latest = this.latestReadingPerStation();
    const cityAqi =
      latest.length > 0
        ? Math.round(latest.reduce((acc, r) => acc + r.aqi_value, 0) / latest.length)
        : 0;
    const freq = new Map<PollutantType, number>();
    for (const r of latest) {
      freq.set(r.dominant_pollutant, (freq.get(r.dominant_pollutant) ?? 0) + 1);
    }
    let dominantPollutant: PollutantType = 'PM2_5';
    let best = -1;
    for (const [p, c] of freq.entries()) {
      if (c > best) {
        best = c;
        dominantPollutant = p;
      }
    }
    return {
      cityAqi,
      currentCategory: categoryFromAqi(cityAqi),
      dominantPollutant,
      activeAlertCount: this.alerts.filter((a) => a.status !== 'RESOLVED').length,
      recommendations: this.recommendations.map((r) => ({ ...r })),
    };
  }

  async getRecentSimulated(limit: number): Promise<Record<string, unknown>[]> {
    return this.readings
      .filter((r) => r.data_source === 'SIMULATED')
      .sort((a, b) => b.recorded_at.localeCompare(a.recorded_at) || b.id - a.id)
      .slice(0, limit)
      .map((r) => this.enrichReading(r));
  }

  async pickSimulationStation(stationId?: number | null): Promise<{
    id: number;
    name: string;
    zone: string;
  } | null> {
    if (stationId) {
      const st = this.stations.find((s) => s.id === stationId);
      return st ? { id: st.id, name: st.name, zone: st.zone } : null;
    }
    const online = this.stations.filter((s) => s.status === 'ONLINE');
    const pool = online.length > 0 ? online : this.stations;
    if (pool.length === 0) return null;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    return { id: chosen.id, name: chosen.name, zone: chosen.zone };
  }

  async getReportSummary(params: {
    stationId: number | null;
    from: string | null;
    to: string | null;
  }): Promise<Record<string, unknown>> {
    const fromMs = params.from ? new Date(`${params.from}T00:00:00Z`).getTime() : null;
    const toMs = params.to ? new Date(`${params.to}T23:59:59Z`).getTime() : null;
    const rows = this.readings.filter((r) => {
      if (params.stationId && r.station_id !== params.stationId) return false;
      const ts = new Date(r.recorded_at).getTime();
      if (fromMs !== null && ts < fromMs) return false;
      if (toMs !== null && ts > toMs) return false;
      return true;
    });

    const round1 = (n: number) => Math.round(n * 10) / 10;
    const round2 = (n: number) => Math.round(n * 100) / 100;
    const mean = (arr: DemoReading[], fn: (r: DemoReading) => number) =>
      arr.length ? arr.reduce((a, r) => a + fn(r), 0) / arr.length : 0;

    const overall = {
      total_readings: rows.length,
      manual_count: rows.filter((r) => r.data_source === 'MANUAL').length,
      seeded_count: rows.filter((r) => r.data_source === 'SEEDED').length,
      simulated_count: rows.filter((r) => r.data_source === 'SIMULATED').length,
      avg_aqi: round1(mean(rows, (r) => r.aqi_value)),
      peak_aqi: rows.length ? Math.max(...rows.map((r) => r.aqi_value)) : 0,
      min_aqi: rows.length ? Math.min(...rows.map((r) => r.aqi_value)) : 0,
      avg_pm25: round1(mean(rows, (r) => r.pm25)),
      avg_pm10: round1(mean(rows, (r) => r.pm10)),
      avg_no2: round1(mean(rows, (r) => r.no2)),
      avg_so2: round1(mean(rows, (r) => r.so2)),
      avg_co: round2(mean(rows, (r) => r.co)),
      avg_o3: round1(mean(rows, (r) => r.o3)),
    };

    const stationBreakdown = this.stations
      .map((st) => {
        const stRows = rows.filter((r) => r.station_id === st.id);
        if (stRows.length === 0) return null;
        return {
          station_id: st.id,
          station_code: st.station_code,
          station_name: st.name,
          area: st.area,
          zone: st.zone,
          reading_count: stRows.length,
          avg_aqi: round1(mean(stRows, (r) => r.aqi_value)),
          peak_aqi: Math.max(...stRows.map((r) => r.aqi_value)),
          avg_pm25: round1(mean(stRows, (r) => r.pm25)),
          avg_pm10: round1(mean(stRows, (r) => r.pm10)),
          avg_no2: round1(mean(stRows, (r) => r.no2)),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.avg_aqi - a.avg_aqi);

    return {
      generatedAt: new Date().toISOString(),
      filters: params,
      overall,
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
          a.alert_type,
          a.station_code ?? '',
          a.station_name ?? '',
          a.pollutant,
          a.observed_value ?? '',
          a.threshold_value,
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
    return { ...this.settings };
  }

  async updateSettings(
    settings: AppSettings,
    actor: { username: string; role: string }
  ): Promise<AppSettings> {
    this.settings = {
      city_name: settings.city_name.slice(0, 120),
      alert_aqi_threshold: Math.round(settings.alert_aqi_threshold),
      hotspot_aqi_threshold: Math.round(settings.hotspot_aqi_threshold),
      simulation_interval_sec: Math.round(settings.simulation_interval_sec),
    };
    await this.logAudit({
      actorUsername: actor.username,
      actorRole: actor.role,
      action: 'UPDATE_SETTINGS',
      entityType: 'SETTINGS',
      details: `Alert threshold=${this.settings.alert_aqi_threshold}, Hotspot=${this.settings.hotspot_aqi_threshold}`,
    });
    return { ...this.settings };
  }

  async logAudit(entry: AuditEntryInput): Promise<void> {
    this.auditLogs.push({
      id: this.seq.audit++,
      actor_username: entry.actorUsername.slice(0, 60),
      actor_role: entry.actorRole.slice(0, 30),
      action: entry.action.slice(0, 64),
      entity_type: entry.entityType.slice(0, 48),
      entity_id:
        entry.entityId !== undefined && entry.entityId !== null
          ? String(entry.entityId).slice(0, 48)
          : null,
      details: entry.details ? entry.details.slice(0, 2000) : null,
      created_at: new Date().toISOString(),
    });
  }

  async listAuditLogs(limit: number): Promise<Record<string, unknown>[]> {
    return [...this.auditLogs]
      .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id)
      .slice(0, limit)
      .map((l) => ({ ...l }));
  }
}

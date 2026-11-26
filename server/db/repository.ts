import type {
  AQICategory,
  PollutantInput,
  PollutantType,
} from '../services/aqiService';

export type CsvExportType = 'readings' | 'stations' | 'sensors' | 'alerts' | 'analytics';

export interface UserRecord {
  id: number;
  username: string;
  full_name: string;
  email: string | null;
  password_hash: string;
  role: 'ADMIN' | 'OPERATOR' | 'VIEWER';
  is_active: number;
}

export interface AuditEntryInput {
  actorUsername: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  details?: string | null;
}

export interface CreateStationInput {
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
}

export interface CreateSensorInput {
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
}

export interface CreateReadingInput extends PollutantInput {
  stationId: number;
  sensorId?: number | null;
  dataSource: 'MANUAL' | 'SEEDED' | 'SIMULATED';
  recordedBy: string;
  actorUsername: string;
  actorRole: string;
  recordedAt?: Date;
}

export interface AppSettings {
  city_name: string;
  alert_aqi_threshold: number;
  hotspot_aqi_threshold: number;
  simulation_interval_sec: number;
}

export interface AeroGuardRepository {
  // Users & Auth
  countActiveAdmins(): Promise<number>;
  findUserByUsername(username: string): Promise<UserRecord | null>;
  createUser(input: {
    username: string;
    fullName: string;
    email: string | null;
    passwordHash: string;
    role: 'ADMIN' | 'OPERATOR' | 'VIEWER';
  }): Promise<{ id: number }>;

  // Dashboard
  getDashboard(params: { stationId: number | null; days: number }): Promise<Record<string, unknown>>;

  // Stations
  listStations(params: { search?: string; status?: string }): Promise<Record<string, unknown>[]>;
  getStationDetail(id: number): Promise<{
    station: Record<string, unknown>;
    sensors: Record<string, unknown>[];
    readings: Record<string, unknown>[];
    alerts: Record<string, unknown>[];
  } | null>;
  createStation(
    input: CreateStationInput,
    actor: { username: string; role: string }
  ): Promise<Record<string, unknown>>;
  updateStation(
    id: number,
    input: CreateStationInput,
    actor: { username: string; role: string }
  ): Promise<Record<string, unknown> | null>;
  deleteStation(
    id: number,
    actor: { username: string; role: string }
  ): Promise<boolean>;

  // Sensors
  listSensors(params: {
    stationId?: number | null;
    status?: string;
    search?: string;
  }): Promise<Record<string, unknown>[]>;
  createSensor(
    input: CreateSensorInput,
    actor: { username: string; role: string }
  ): Promise<Record<string, unknown>>;
  updateSensor(
    id: number,
    input: CreateSensorInput,
    actor: { username: string; role: string }
  ): Promise<Record<string, unknown> | null>;
  calibrateSensor(
    id: number,
    actor: { username: string; role: string }
  ): Promise<Record<string, unknown> | null>;
  deleteSensor(
    id: number,
    actor: { username: string; role: string }
  ): Promise<boolean>;

  // Readings
  listReadings(params: {
    stationId?: number | null;
    pollutant?: PollutantType | null;
    source?: string | null;
    from?: string | null;
    to?: string | null;
    search?: string;
    limit: number;
  }): Promise<Record<string, unknown>[]>;
  createReadingWithAlert(input: CreateReadingInput): Promise<{
    reading: Record<string, unknown>;
    alert: Record<string, unknown> | null;
  }>;
  updateReading(
    id: number,
    payload: PollutantInput & { recordedAt?: Date | null },
    actor: { username: string; role: string }
  ): Promise<Record<string, unknown> | null>;
  deleteReading(
    id: number,
    actor: { username: string; role: string }
  ): Promise<boolean>;

  // Alerts
  listAlerts(params: {
    status?: string;
    severity?: string;
    stationId?: number | null;
  }): Promise<Record<string, unknown>[]>;
  acknowledgeAlert(
    id: number,
    actor: { username: string; fullName: string; role: string }
  ): Promise<Record<string, unknown> | null>;
  resolveAlert(
    id: number,
    resolutionNotes: string,
    actor: { username: string; fullName: string; role: string }
  ): Promise<Record<string, unknown> | null>;
  deleteAlert(
    id: number,
    actor: { username: string; role: string }
  ): Promise<boolean>;

  // Analytics & Recommendations
  getAnalytics(params: {
    stationId: number | null;
    days: number;
    period: 'daily' | 'weekly' | 'monthly';
    pollutant?: PollutantType | null;
    from?: string | null;
    to?: string | null;
  }): Promise<Record<string, unknown>>;
  getRecommendations(): Promise<{
    cityAqi: number;
    currentCategory: AQICategory;
    dominantPollutant: PollutantType;
    activeAlertCount: number;
    recommendations: Record<string, unknown>[];
  }>;

  // Simulation helpers
  getRecentSimulated(limit: number): Promise<Record<string, unknown>[]>;
  pickSimulationStation(stationId?: number | null): Promise<{
    id: number;
    name: string;
    zone: string;
  } | null>;

  // Reports & CSV
  getReportSummary(params: {
    stationId: number | null;
    from: string | null;
    to: string | null;
  }): Promise<Record<string, unknown>>;
  getCsvDataset(
    type: CsvExportType,
    params: { stationId: number | null; from: string | null; to: string | null }
  ): Promise<{ filename: string; headers: string[]; rows: unknown[][] }>;

  // Settings & Audit Logs
  getSettings(): Promise<AppSettings>;
  updateSettings(
    settings: AppSettings,
    actor: { username: string; role: string }
  ): Promise<AppSettings>;
  logAudit(entry: AuditEntryInput): Promise<void>;
  listAuditLogs(limit: number): Promise<Record<string, unknown>[]>;
}

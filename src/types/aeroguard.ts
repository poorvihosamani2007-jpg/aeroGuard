export type AppDataMode = 'mysql' | 'demo';

export type CsvExportType = 'readings' | 'stations' | 'sensors' | 'alerts' | 'analytics';

export type AuthRole = 'ADMIN' | 'OPERATOR' | 'VIEWER';

export type StationStatus = 'ONLINE' | 'MAINTENANCE' | 'OFFLINE';

export type SensorType = 'PARTICULATE' | 'GAS' | 'MULTI_POLLUTANT';

export type SensorPollutant = 'PM2_5' | 'PM10' | 'NO2' | 'SO2' | 'CO' | 'O3' | 'ALL';

export type SensorStatus = 'ONLINE' | 'OFFLINE' | 'CALIBRATING' | 'FAULTY';

export type PollutantType = 'PM2_5' | 'PM10' | 'NO2' | 'SO2' | 'CO' | 'O3';

export type AQICategory =
  | 'GOOD'
  | 'SATISFACTORY'
  | 'MODERATE'
  | 'POOR'
  | 'VERY_POOR'
  | 'SEVERE';

export type AlertSeverity = 'MODERATE' | 'POOR' | 'VERY_POOR' | 'SEVERE';

export type AlertStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';

export type DataSource = 'MANUAL' | 'SEEDED' | 'SIMULATED';

export type SimulationScenario = 'NORMAL' | 'RUSH_HOUR' | 'POLLUTION_EVENT';

export type NavSection =
  | 'DASHBOARD'
  | 'STATIONS'
  | 'SENSORS'
  | 'READINGS'
  | 'ALERTS'
  | 'ANALYTICS'
  | 'RECOMMENDATIONS'
  | 'SIMULATION'
  | 'REPORTS';

export interface AuthUser {
  id: number;
  username: string;
  fullName: string;
  role: AuthRole;
}

export interface AuthStatusResponse {
  authenticated: boolean;
  user: AuthUser | null;
  envAdminConfigured: boolean;
  adminAccountExists: boolean;
  needsSetup: boolean;
}

export interface DatabaseStatus {
  mode: AppDataMode;
  configured: boolean;
  connected: boolean;
  missingVars: string[];
  host: string | null;
  port: number | null;
  database: string | null;
  error: string | null;
  tablesReady: boolean;
  serverVersion: string | null;
}

export interface SimulationStatus {
  running: boolean;
  scenario: SimulationScenario;
  intervalSec: number;
  stationId: number | null;
  generatedCount: number;
  lastError: string | null;
  lastRunAt: string | null;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  mode: AppDataMode;
  timestamp: string;
  database: DatabaseStatus;
  simulation: SimulationStatus;
}

export interface StationRecord {
  id: number;
  station_code: string;
  name: string;
  area: string;
  zone: string;
  city: string;
  latitude: number | string;
  longitude: number | string;
  status: StationStatus;
  installation_date: string;
  description: string | null;
  created_at: string;
  sensor_count?: number;
  online_sensor_count?: number;
  reading_count?: number;
  open_alert_count?: number;
  latest_aqi?: number | null;
  latest_category?: AQICategory | null;
  latest_pollutant?: PollutantType | null;
  latest_reading_at?: string | null;
}

export interface SensorRecord {
  id: number;
  station_id: number;
  station_code?: string;
  station_name?: string;
  sensor_code: string;
  serial_number: string;
  model_name: string;
  sensor_type: SensorType;
  measured_pollutant: SensorPollutant;
  unit: string;
  status: SensorStatus;
  battery_level: number;
  installation_date: string;
  last_calibrated_at: string | null;
  last_reading_at: string | null;
  last_aqi_value?: number | null;
}

export interface ReadingRecord {
  id: number;
  station_id: number;
  sensor_id: number | null;
  station_code?: string;
  station_name?: string;
  station_area?: string;
  station_zone?: string;
  sensor_code?: string | null;
  pm25: number | string;
  pm10: number | string;
  no2: number | string;
  so2: number | string;
  co: number | string;
  o3: number | string;
  temperature: number | string;
  humidity: number | string;
  aqi_value: number;
  aqi_category: AQICategory;
  dominant_pollutant: PollutantType;
  data_source: DataSource;
  recorded_by: string;
  recorded_at: string;
}

export interface AlertRecord {
  id: number;
  station_id: number;
  reading_id: number;
  station_code?: string;
  station_name?: string;
  station_area?: string;
  station_zone?: string;
  alert_type?: string;
  pollutant: PollutantType;
  observed_value?: number | string | null;
  threshold_value?: number;
  aqi_value: number;
  severity: AlertSeverity;
  status: AlertStatus;
  title: string;
  description: string;
  triggered_at: string;
  acknowledged_by: string | null;
  acknowledged_at: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  resolution_notes: string | null;
}

export interface RecommendationRecord {
  id: number;
  aqi_category: AQICategory;
  min_aqi: number;
  max_aqi: number;
  headline: string;
  outdoor_activity: string;
  mask_guidance: string;
  ventilation_advice: string;
  sensitive_groups_advice: string;
  environmental_action: string;
  disclaimer: string;
}

export interface AuditLogRecord {
  id: number;
  actor_username: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: string | null;
  created_at: string;
}

export interface AppSettingsRecord {
  city_name: string;
  alert_aqi_threshold: number;
  hotspot_aqi_threshold: number;
  simulation_interval_sec: number;
}

export interface DashboardResponse {
  cityName: string;
  alertThreshold: number;
  summary: {
    aqi: number;
    category: AQICategory;
    categoryLabel: string;
    pm25: number;
    pm10: number;
    no2: number;
    so2: number;
    co: number;
    o3: number;
    temperature: number;
    humidity: number;
  };
  stationCounts: {
    total: number;
    online: number;
    maintenance: number;
    offline: number;
  };
  sensorCounts: {
    total: number;
    online: number;
    calibrating: number;
    offline: number;
    faulty: number;
  };
  totalReadings: number;
  activeAlertCount: number;
  criticalAlertCount: number;
  highestStation: ReadingRecord | null;
  lowestStation: ReadingRecord | null;
  stationSnapshots: ReadingRecord[];
  trend: {
    day: string;
    avg_aqi: number;
    peak_aqi: number;
    avg_pm25: number;
    avg_pm10: number;
    sample_count: number;
  }[];
  categoryDistribution: { category: AQICategory; count: number }[];
  pollutantDistribution: { pollutant: PollutantType; count: number }[];
  recentReadings: ReadingRecord[];
  activeAlerts: AlertRecord[];
  recommendation: RecommendationRecord | null;
}

export interface AnalyticsResponse {
  period: string;
  days: number;
  hotspotThreshold: number;
  summary: {
    sample_count: number;
    avg_aqi: number;
    peak_aqi: number;
    min_aqi: number;
    exceedances: number;
    avg_pm25: number;
    avg_pm10: number;
    avg_no2: number;
    avg_so2: number;
    avg_co: number;
    avg_o3: number;
  } | null;
  trend: { bucket: string; avg_aqi: number; peak_aqi: number; min_aqi: number; readings: number }[];
  stationComparison: {
    station_id: number;
    station_code: string;
    station_name: string;
    area: string;
    zone: string;
    reading_count: number;
    avg_aqi: number;
    peak_aqi: number;
    min_aqi: number;
    exceedance_count: number;
    avg_pm25: number;
    avg_pm10: number;
    avg_no2: number;
  }[];
  hotspots: {
    station_id: number;
    station_code: string;
    station_name: string;
    area: string;
    zone: string;
    reading_count: number;
    avg_aqi: number;
    peak_aqi: number;
    exceedance_count: number;
    hotspot_score: number;
    risk_level: string;
  }[];
  highestStation: AnalyticsResponse['stationComparison'][number] | null;
  lowestStation: AnalyticsResponse['stationComparison'][number] | null;
  categoryDistribution: { category: AQICategory; count: number }[];
  pollutantDistribution: { pollutant: PollutantType; count: number }[];
}

export interface ReportSummaryResponse {
  generatedAt: string;
  filters: { stationId: number | null; from: string | null; to: string | null };
  overall: {
    total_readings: number;
    manual_count: number;
    seeded_count: number;
    simulated_count: number;
    avg_aqi: number;
    peak_aqi: number;
    min_aqi: number;
    avg_pm25: number;
    avg_pm10: number;
    avg_no2: number;
    avg_so2: number;
    avg_co: number;
    avg_o3: number;
  } | null;
  stationBreakdown: {
    station_id: number;
    station_code: string;
    station_name: string;
    area: string;
    zone: string;
    reading_count: number;
    avg_aqi: number;
    peak_aqi: number;
    avg_pm25: number;
    avg_pm10: number;
    avg_no2: number;
  }[];
}

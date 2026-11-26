import type {
  AlertRecord,
  AnalyticsResponse,
  AppDataMode,
  AppSettingsRecord,
  AuditLogRecord,
  AuthStatusResponse,
  AuthUser,
  CsvExportType,
  DashboardResponse,
  HealthResponse,
  PollutantType,
  ReadingRecord,
  RecommendationRecord,
  ReportSummaryResponse,
  SensorRecord,
  SimulationScenario,
  SimulationStatus,
  StationRecord,
} from '../types/aeroguard';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// Keep Bearer token strictly in JavaScript memory (never localStorage or sessionStorage)
let memoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return memoryAuthToken;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
  };
  if (memoryAuthToken) {
    headers.Authorization = `Bearer ${memoryAuthToken}`;
  }

  const res = await fetch(path, { ...init, headers });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = { error: text };
    }
  }

  if (!res.ok) {
    throw new ApiError(
      String(json.error ?? json.message ?? `Request failed with status ${res.status}`),
      res.status,
      json.code ? String(json.code) : undefined
    );
  }
  return json as T;
}

function buildQuery(params: Record<string, string | number | null | undefined>): string {
  const usp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      usp.set(k, String(v));
    }
  }
  const s = usp.toString();
  return s ? `?${s}` : '';
}

export const api = {
  async getHealth(): Promise<HealthResponse> {
    const res = await fetch('/api/health', { headers: { Accept: 'application/json' } });
    const json = (await res.json()) as HealthResponse;
    return json;
  },

  initDatabase(): Promise<{
    success: boolean;
    mode: AppDataMode;
    schemaCreated: boolean;
    seeded: boolean;
    message: string;
    database: HealthResponse['database'];
  }> {
    return request('/api/db/init', { method: 'POST' });
  },

  // Auth
  getAuthStatus(): Promise<AuthStatusResponse> {
    return request('/api/auth/status');
  },

  setupAdmin(body: {
    username: string;
    fullName: string;
    email?: string;
    password: string;
  }): Promise<{ token: string; user: AuthUser }> {
    return request('/api/auth/setup', { method: 'POST', body: JSON.stringify(body) });
  },

  login(body: { username: string; password: string }): Promise<{ token: string; user: AuthUser }> {
    return request('/api/auth/login', { method: 'POST', body: JSON.stringify(body) });
  },

  // Dashboard
  getDashboard(params?: { stationId?: number | null; days?: number }): Promise<DashboardResponse> {
    return request(`/api/dashboard${buildQuery(params ?? {})}`);
  },

  // Stations
  getStations(params?: { search?: string; status?: string }): Promise<{ stations: StationRecord[] }> {
    return request(`/api/stations${buildQuery(params ?? {})}`);
  },

  getStationDetail(id: number): Promise<{
    station: StationRecord;
    sensors: SensorRecord[];
    readings: ReadingRecord[];
    alerts: AlertRecord[];
  }> {
    return request(`/api/stations/${id}`);
  },

  createStation(body: Record<string, unknown>): Promise<{ station: StationRecord }> {
    return request('/api/stations', { method: 'POST', body: JSON.stringify(body) });
  },

  updateStation(id: number, body: Record<string, unknown>): Promise<{ station: StationRecord }> {
    return request(`/api/stations/${id}`, { method: 'PUT', body: JSON.stringify(body) });
  },

  deleteStation(id: number): Promise<{ deleted: boolean; id: number }> {
    return request(`/api/stations/${id}`, { method: 'DELETE' });
  },

  // Sensors
  getSensors(params?: {
    stationId?: number | null;
    status?: string;
    search?: string;
  }): Promise<{ sensors: SensorRecord[] }> {
    return request(`/api/sensors${buildQuery(params ?? {})}`);
  },

  createSensor(body: Record<string, unknown>): Promise<{ sensor: SensorRecord }> {
    return request('/api/sensors', { method: 'POST', body: JSON.stringify(body) });
  },

  updateSensor(id: number, body: Record<string, unknown>): Promise<{ sensor: SensorRecord }> {
    return request(`/api/sensors/${id}`, { method: 'PUT', body: JSON.stringify(body) });
  },

  calibrateSensor(id: number): Promise<{ sensor: SensorRecord }> {
    return request(`/api/sensors/${id}/calibrate`, { method: 'POST' });
  },

  deleteSensor(id: number): Promise<{ deleted: boolean; id: number }> {
    return request(`/api/sensors/${id}`, { method: 'DELETE' });
  },

  // Readings
  getReadings(params?: {
    stationId?: number | null;
    pollutant?: string;
    source?: string;
    from?: string;
    to?: string;
    search?: string;
    limit?: number;
  }): Promise<{ readings: ReadingRecord[] }> {
    return request(`/api/readings${buildQuery(params ?? {})}`);
  },

  createReading(body: Record<string, unknown>): Promise<{
    reading: ReadingRecord;
    alert: AlertRecord | null;
  }> {
    return request('/api/readings', { method: 'POST', body: JSON.stringify(body) });
  },

  updateReading(id: number, body: Record<string, unknown>): Promise<{ reading: ReadingRecord }> {
    return request(`/api/readings/${id}`, { method: 'PUT', body: JSON.stringify(body) });
  },

  deleteReading(id: number): Promise<{ deleted: boolean; id: number }> {
    return request(`/api/readings/${id}`, { method: 'DELETE' });
  },

  // Alerts
  getAlerts(params?: {
    status?: string;
    severity?: string;
    stationId?: number | null;
  }): Promise<{ alerts: AlertRecord[] }> {
    return request(`/api/alerts${buildQuery(params ?? {})}`);
  },

  acknowledgeAlert(id: number): Promise<{ alert: AlertRecord }> {
    return request(`/api/alerts/${id}/acknowledge`, { method: 'PATCH' });
  },

  resolveAlert(id: number, resolutionNotes: string): Promise<{ alert: AlertRecord }> {
    return request(`/api/alerts/${id}/resolve`, {
      method: 'PATCH',
      body: JSON.stringify({ resolution_notes: resolutionNotes }),
    });
  },

  deleteAlert(id: number): Promise<{ deleted: boolean; id: number }> {
    return request(`/api/alerts/${id}`, { method: 'DELETE' });
  },

  // Analytics
  getAnalytics(params?: {
    stationId?: number | null;
    days?: number;
    period?: 'daily' | 'weekly' | 'monthly';
    pollutant?: PollutantType | null;
    from?: string;
    to?: string;
  }): Promise<AnalyticsResponse> {
    return request(`/api/analytics${buildQuery(params ?? {})}`);
  },

  // Recommendations
  getRecommendations(): Promise<{
    cityAqi: number;
    currentCategory: string;
    dominantPollutant: PollutantType;
    activeAlertCount: number;
    recommendations: RecommendationRecord[];
  }> {
    return request('/api/recommendations');
  },

  // Simulation
  getSimulationStatus(): Promise<{
    status: SimulationStatus;
    recentSimulated: ReadingRecord[];
  }> {
    return request('/api/simulation/status');
  },

  generateSimulatedReading(body: {
    scenario: SimulationScenario;
    station_id?: number | null;
  }): Promise<{
    reading: ReadingRecord;
    alert: AlertRecord | null;
    status: SimulationStatus;
  }> {
    return request('/api/simulation/generate', { method: 'POST', body: JSON.stringify(body) });
  },

  startSimulation(body: {
    scenario: SimulationScenario;
    interval_sec: number;
    station_id?: number | null;
  }): Promise<{ status: SimulationStatus; started: boolean }> {
    return request('/api/simulation/start', { method: 'POST', body: JSON.stringify(body) });
  },

  stopSimulation(): Promise<{ status: SimulationStatus }> {
    return request('/api/simulation/stop', { method: 'POST' });
  },

  // Reports & CSV Exports
  getReportSummary(params?: {
    stationId?: number | null;
    from?: string;
    to?: string;
  }): Promise<ReportSummaryResponse> {
    return request(`/api/reports/summary${buildQuery(params ?? {})}`);
  },

  getCsvDownloadUrl(params?: {
    type?: CsvExportType;
    stationId?: number | null;
    from?: string;
    to?: string;
  }): string {
    return `/api/reports/csv${buildQuery(params ?? {})}`;
  },

  // Settings & Audit Logs
  getSettings(): Promise<{ settings: AppSettingsRecord }> {
    return request('/api/settings');
  },

  updateSettings(body: AppSettingsRecord): Promise<{ settings: AppSettingsRecord }> {
    return request('/api/settings', { method: 'PUT', body: JSON.stringify(body) });
  },

  getAuditLogs(limit = 40): Promise<{ logs: AuditLogRecord[] }> {
    return request(`/api/audit-logs${buildQuery({ limit })}`);
  },
};

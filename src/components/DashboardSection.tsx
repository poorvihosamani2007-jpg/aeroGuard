import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, RefreshCw } from 'lucide-react';
import type {
  AppDataMode,
  DashboardResponse,
  NavSection,
  StationRecord,
} from '../types/aeroguard';
import { api, ApiError } from '../lib/apiClient';
import {
  AQI_CATEGORY_META,
  POLLUTANT_META,
  SEVERITY_META,
  formatShortDateTime,
} from '../lib/aqiEngine';

interface DashboardSectionProps {
  stations: StationRecord[];
  dataMode: AppDataMode;
  refreshKey: number;
  onNavigate: (section: NavSection) => void;
  onSelectStation: (stationId: number) => void;
}

const POLLUTANT_COLORS: Record<string, string> = {
  PM2_5: '#0F766E',
  PM10: '#2563EB',
  NO2: '#D97706',
  SO2: '#DC2626',
  CO: '#475569',
  O3: '#7C3AED',
};

export const DashboardSection: React.FC<DashboardSectionProps> = ({
  stations,
  dataMode,
  refreshKey,
  onNavigate,
  onSelectStation,
}) => {
  const [stationId, setStationId] = useState<number>(0);
  const [days, setDays] = useState<number>(7);
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getDashboard({
        stationId: stationId || null,
        days,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, [stationId, days]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard, refreshKey]);

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />
          <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-6 text-sm text-red-800">
        <div className="font-semibold">Failed to load dashboard metrics</div>
        <p className="mt-1 text-xs">{error}</p>
        <button
          type="button"
          onClick={() => void loadDashboard()}
          className="mt-3 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white"
        >
          Retry Query
        </button>
      </div>
    );
  }

  if (!data) return null;

  const catMeta = AQI_CATEGORY_META[data.summary.category];
  const stationChartData = data.stationSnapshots.map((s) => ({
    code: (s.station_code ?? `STN-${s.station_id}`).replace('BLR-', ''),
    name: s.station_name ?? `Station #${s.station_id}`,
    aqi: s.aqi_value,
    color: AQI_CATEGORY_META[s.aqi_category].color,
  }));

  const categoryPieData = data.categoryDistribution.map((c) => ({
    name: AQI_CATEGORY_META[c.category].label,
    value: Number(c.count),
    color: AQI_CATEGORY_META[c.category].color,
  }));

  const pollutantDist = data.pollutantDistribution ?? [];
  const totalPollutantSamples = pollutantDist.reduce((acc, p) => acc + Number(p.count), 0) || 1;

  return (
    <div className="space-y-6">
      {/* Header + Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900">
            {data.cityName} — Live Air Quality Overview
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            SDG 3 Good Health · SDG 11 Sustainable Cities · SDG 13 Climate Action ·{' '}
            {dataMode === 'demo' ? 'Preview Demo Store' : 'MySQL 8 Database'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter dashboard by station"
            value={stationId}
            onChange={(e) => setStationId(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-700 focus:outline-none"
          >
            <option value={0}>All Bengaluru Stations</option>
            {stations.map((st) => (
              <option key={st.id} value={st.id}>
                {st.station_code} — {st.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {[1, 7, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                  days === d ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {d === 1 ? '24h' : `${d}d`}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-600 hover:text-emerald-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Primary KPI Row (6 core operational metrics) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Current Overall AQI</span>
            <span className="font-mono text-[11px]">CPCB {catMeta.range}</span>
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span
              className="font-mono text-3xl font-bold tabular-nums"
              style={{ color: catMeta.color }}
            >
              {data.summary.aqi}
            </span>
            <span className="text-sm font-semibold" style={{ color: catMeta.color }}>
              {catMeta.label}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-snug text-slate-500">{catMeta.healthDescription}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Monitoring Stations</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {data.stationCounts.online}
            </span>
            <span className="text-xs font-medium text-slate-500">
              / {data.stationCounts.total} Online
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Maintenance: {data.stationCounts.maintenance} · Offline: {data.stationCounts.offline}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Active Sensors</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {data.sensorCounts?.online ?? 0}
            </span>
            <span className="text-xs font-medium text-slate-500">
              / {data.sensorCounts?.total ?? 0} Online
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Calibrating: {data.sensorCounts?.calibrating ?? 0} · Faulty:{' '}
            {data.sensorCounts?.faulty ?? 0}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Total Recorded Readings</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
              {data.totalReadings ?? data.recentReadings.length}
            </span>
            <span className="text-xs font-medium text-slate-500">Multi-pollutant samples</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('READINGS')}
            className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:underline"
          >
            Inspect Readings <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            Active Alerts &amp; Critical Events
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span
              className={`font-mono text-3xl font-bold tabular-nums ${
                data.activeAlertCount > 0 ? 'text-red-700' : 'text-emerald-700'
              }`}
            >
              {data.activeAlertCount}
            </span>
            <span className="text-xs font-medium text-slate-500">
              Active ({data.criticalAlertCount ?? 0} Critical · Threshold ≥ {data.alertThreshold})
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('ALERTS')}
            className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:underline"
          >
            Review Alerts <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Highest Pollution Location</div>
          {data.highestStation ? (
            <>
              <div className="mt-2 truncate font-display text-base font-semibold text-slate-900">
                {data.highestStation.station_name}
              </div>
              <div className="mt-1 text-xs text-slate-600">
                <span
                  className="font-mono font-bold tabular-nums"
                  style={{
                    color: AQI_CATEGORY_META[data.highestStation.aqi_category].color,
                  }}
                >
                  AQI {data.highestStation.aqi_value}
                </span>
                <span className="mx-1.5 text-slate-300">·</span>
                <span>{POLLUTANT_META[data.highestStation.dominant_pollutant].label}</span>
              </div>
            </>
          ) : (
            <div className="mt-2 text-sm text-slate-400">No readings recorded</div>
          )}
        </div>
      </div>

      {/* Pollutant & Weather Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {[
          { label: 'PM2.5', value: data.summary.pm25, unit: 'ug/m3' },
          { label: 'PM10', value: data.summary.pm10, unit: 'ug/m3' },
          { label: 'NO2', value: data.summary.no2, unit: 'ug/m3' },
          { label: 'SO2', value: data.summary.so2, unit: 'ug/m3' },
          { label: 'CO', value: data.summary.co, unit: 'mg/m3' },
          { label: 'O3', value: data.summary.o3, unit: 'ug/m3' },
          { label: 'Temp', value: data.summary.temperature, unit: '°C' },
          { label: 'Humidity', value: data.summary.humidity, unit: '%' },
        ].map((metric) => (
          <div key={metric.label} className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
            <div className="text-[11px] font-medium text-slate-500">{metric.label}</div>
            <div className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums">
              {metric.value}
            </div>
            <div className="text-[11px] text-slate-400">{metric.unit}</div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            AQI Trend ({days === 1 ? 'Last 24 Hours' : `Last ${days} Days`})
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Daily mean and peak AQI calculated from recorded multi-pollutant readings.
          </p>
          <div className="mt-4 h-64">
            {data.trend.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No historical readings found in this time range.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.trend} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Line
                    type="monotone"
                    dataKey="avg_aqi"
                    name="Mean AQI"
                    stroke="#0F766E"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="peak_aqi"
                    name="Peak AQI"
                    stroke="#C2410C"
                    strokeWidth={1.75}
                    strokeDasharray="4 4"
                    dot={{ r: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Latest Station AQI Comparison
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Most recent AQI reading recorded per Bengaluru station.
          </p>
          <div className="mt-4 h-64">
            {stationChartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No station readings available yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stationChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Bar dataKey="aqi" name="Latest AQI" radius={[6, 6, 0, 0]}>
                    {stationChartData.map((item) => (
                      <Cell key={item.code} fill={item.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Distribution + Dominant Pollutant + Health Recommendation + Active Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Category & Dominant Pollutant Distribution */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            AQI &amp; Pollutant Distribution
          </h3>
          <div className="mt-2 h-40">
            {categoryPieData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No readings in selected window.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryPieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={34}
                    outerRadius={62}
                    paddingAngle={2}
                  >
                    {categoryPieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="mt-2 space-y-1 text-xs">
            {categoryPieData.map((item) => (
              <div key={item.name} className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-700">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-xs"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.name}
                </span>
                <span className="font-mono font-semibold text-slate-900">{item.value}</span>
              </div>
            ))}
          </div>

          {pollutantDist.length > 0 && (
            <div className="mt-4 border-t border-slate-100 pt-3">
              <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Dominant Pollutant Share
              </div>
              <div className="mt-2 space-y-1.5">
                {pollutantDist.map((p) => {
                  const pct = Math.round((Number(p.count) / totalPollutantSamples) * 100);
                  return (
                    <div key={p.pollutant} className="text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-slate-700">
                          {POLLUTANT_META[p.pollutant]?.label ?? p.pollutant}
                        </span>
                        <span className="font-mono text-slate-600">
                          {p.count} ({pct}%)
                        </span>
                      </div>
                      <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: POLLUTANT_COLORS[p.pollutant] ?? '#0F766E',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Health Recommendations */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Current Health Advisory
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('RECOMMENDATIONS')}
              className="text-xs font-medium text-emerald-800 hover:underline"
            >
              All Tiers →
            </button>
          </div>

          {data.recommendation ? (
            <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-600">
              <div className="font-semibold text-slate-900">{data.recommendation.headline}</div>
              <div>
                <span className="font-semibold text-slate-800">Outdoor Activity: </span>
                {data.recommendation.outdoor_activity}
              </div>
              <div>
                <span className="font-semibold text-slate-800">Mask Guidance: </span>
                {data.recommendation.mask_guidance}
              </div>
              <div>
                <span className="font-semibold text-slate-800">Ventilation: </span>
                {data.recommendation.ventilation_advice}
              </div>
              <div>
                <span className="font-semibold text-slate-800">Sensitive Groups: </span>
                {data.recommendation.sensitive_groups_advice}
              </div>
              <div className="border-t border-slate-100 pt-2 text-[11px] text-slate-400">
                {data.recommendation.disclaimer}
              </div>
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-500">No advisory record available.</p>
          )}
        </div>

        {/* Active Alerts Snapshot */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-slate-900">Active Alerts</h3>
            <button
              type="button"
              onClick={() => onNavigate('ALERTS')}
              className="text-xs font-medium text-emerald-800 hover:underline"
            >
              Manage →
            </button>
          </div>
          {data.activeAlerts.length === 0 ? (
            <p className="mt-6 text-center text-xs text-slate-500">
              No open or acknowledged pollution alerts right now.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {data.activeAlerts.slice(0, 5).map((al) => (
                <div key={al.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-slate-900">
                      {al.station_name}
                    </span>
                    <span
                      className="font-mono font-bold tabular-nums"
                      style={{ color: SEVERITY_META[al.severity].color }}
                    >
                      AQI {al.aqi_value}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      {SEVERITY_META[al.severity].label} · {al.status} ·{' '}
                      {POLLUTANT_META[al.pollutant].label}
                    </span>
                    <span className="font-mono">{formatShortDateTime(al.triggered_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Readings Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900">Recent Readings</h3>
            <p className="text-xs text-slate-500">
              Click any station name to inspect hardware sensors and detailed logs.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('READINGS')}
            className="text-xs font-medium text-emerald-800 hover:underline"
          >
            View All Readings →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Station</th>
                <th className="px-4 py-3">AQI · Category</th>
                <th className="px-4 py-3">PM2.5 / PM10</th>
                <th className="px-4 py-3">NO2 / SO2</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Recorded At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.recentReadings.map((r) => {
                const c = AQI_CATEGORY_META[r.aqi_category];
                return (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => onSelectStation(r.station_id)}
                        className="text-left font-medium text-slate-900 hover:text-emerald-800 hover:underline"
                      >
                        {r.station_name}
                      </button>
                      <div className="font-mono text-xs text-slate-500">{r.station_code}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="font-mono font-bold tabular-nums" style={{ color: c.color }}>
                        {r.aqi_value}
                      </span>
                      <span className="mx-1.5 text-slate-300">·</span>
                      <span className="text-xs font-medium" style={{ color: c.color }}>
                        {c.label}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-700 tabular-nums">
                      {r.pm25} / {r.pm10}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-700 tabular-nums">
                      {r.no2} / {r.so2}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">{r.data_source}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-500 tabular-nums">
                      {formatShortDateTime(r.recorded_at)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

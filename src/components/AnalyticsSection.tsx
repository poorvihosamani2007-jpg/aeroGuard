import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AnalyticsResponse, PollutantType, StationRecord } from '../types/aeroguard';
import { api, ApiError } from '../lib/apiClient';
import { AQI_CATEGORY_META, POLLUTANT_META, categoryFromAqi } from '../lib/aqiEngine';

interface AnalyticsSectionProps {
  stations: StationRecord[];
  refreshKey: number;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const RISK_COLORS: Record<string, string> = {
  'CRITICAL HOTSPOT': '#991B1B',
  'HIGH RISK': '#C2410C',
  'MODERATE WATCH': '#B45309',
  'LOW RISK': '#15803D',
};

export const AnalyticsSection: React.FC<AnalyticsSectionProps> = ({
  stations,
  refreshKey,
  onNotify,
}) => {
  const [stationId, setStationId] = useState<number>(0);
  const [pollutant, setPollutant] = useState<'ALL' | PollutantType>('ALL');
  const [days, setDays] = useState<number>(30);
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAnalytics({
        stationId: stationId || null,
        days,
        period,
        pollutant: pollutant === 'ALL' ? null : pollutant,
        from: fromDate || undefined,
        to: toDate || undefined,
      });
      setData(res);
    } catch (err) {
      onNotify('error', err instanceof ApiError ? err.message : 'Failed to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [stationId, days, period, pollutant, fromDate, toDate, onNotify]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics, refreshKey]);

  const pollutantBars = data?.summary
    ? [
        { name: 'PM2.5', value: Number(data.summary.avg_pm25 ?? 0), fill: '#0F766E' },
        { name: 'PM10', value: Number(data.summary.avg_pm10 ?? 0), fill: '#2563EB' },
        { name: 'NO2', value: Number(data.summary.avg_no2 ?? 0), fill: '#D97706' },
        { name: 'SO2', value: Number(data.summary.avg_so2 ?? 0), fill: '#DC2626' },
        { name: 'O3', value: Number(data.summary.avg_o3 ?? 0), fill: '#7C3AED' },
      ]
    : [];

  const stationBars = (data?.stationComparison ?? []).map((st) => ({
    code: st.station_code.replace('BLR-', ''),
    name: st.station_name,
    avg_aqi: Number(st.avg_aqi),
    color: AQI_CATEGORY_META[categoryFromAqi(Math.round(Number(st.avg_aqi)))].color,
  }));

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Historical Analytics &amp; Pollution Hotspots
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Daily, weekly, and monthly AQI trends, pollutant comparisons, and hotspot rankings
              filterable by station, dominant pollutant, and date window.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['daily', 'weekly', 'monthly'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize ${
                    period === p ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {[7, 30, 90, 365].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setDays(d);
                    setFromDate('');
                    setToDate('');
                  }}
                  className={`rounded-md px-2 py-1 text-xs font-medium ${
                    days === d && !fromDate && !toDate
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <select
            aria-label="Filter analytics by station"
            value={stationId}
            onChange={(e) => setStationId(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value={0}>All Stations</option>
            {stations.map((st) => (
              <option key={st.id} value={st.id}>
                {st.station_code} — {st.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter analytics by dominant pollutant"
            value={pollutant}
            onChange={(e) => setPollutant(e.target.value as 'ALL' | PollutantType)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Dominant Pollutants</option>
            {(Object.keys(POLLUTANT_META) as PollutantType[]).map((p) => (
              <option key={p} value={p}>
                Dominant: {POLLUTANT_META[p].label}
              </option>
            ))}
          </select>

          <input
            type="date"
            aria-label="Analytics from date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs text-slate-700"
          />

          <div className="flex items-center gap-2">
            <input
              type="date"
              aria-label="Analytics to date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs text-slate-700"
            />
            {(fromDate || toDate || pollutant !== 'ALL' || stationId !== 0) && (
              <button
                type="button"
                onClick={() => {
                  setStationId(0);
                  setPollutant('ALL');
                  setFromDate('');
                  setToDate('');
                }}
                className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {loading && !data ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          Computing historical analytics...
        </div>
      ) : !data ? null : (
        <>
          {/* Summary Stats */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">Period Average AQI</div>
              <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {data.summary?.avg_aqi ?? 0}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Samples: {data.summary?.sample_count ?? 0} · Exceedances:{' '}
                {data.summary?.exceedances ?? 0}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">Peak / Lowest AQI</div>
              <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {data.summary?.peak_aqi ?? 0}{' '}
                <span className="text-sm font-normal text-slate-400">
                  / {data.summary?.min_aqi ?? 0}
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-500">
                CO Mean: {data.summary?.avg_co ?? 0} mg/m3
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">Highest Pollution Area</div>
              <div className="mt-1.5 truncate font-display text-base font-semibold text-red-800">
                {data.highestStation?.station_name ?? '—'}
              </div>
              <div className="mt-1 font-mono text-xs text-slate-600">
                {data.highestStation ? `Mean AQI ${data.highestStation.avg_aqi}` : 'No data'}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">Cleanest Monitoring Area</div>
              <div className="mt-1.5 truncate font-display text-base font-semibold text-emerald-800">
                {data.lowestStation?.station_name ?? '—'}
              </div>
              <div className="mt-1 font-mono text-xs text-slate-600">
                {data.lowestStation ? `Mean AQI ${data.lowestStation.avg_aqi}` : 'No data'}
              </div>
            </div>
          </div>

          {/* Historical Trend Chart */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-sm font-semibold text-slate-900 capitalize">
              {period} Historical AQI Trend
            </h3>
            <div className="mt-4 h-64">
              {data.trend.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">
                  No readings match the selected filters.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.trend} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#64748B' }} />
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

          {/* Pollutant Comparison & Station Comparison */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Average Pollutant Concentrations (ug/m3)
              </h3>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={pollutantBars} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                    <Bar dataKey="value" name="Mean ug/m3" radius={[6, 6, 0, 0]}>
                      {pollutantBars.map((p) => (
                        <Cell key={p.name} fill={p.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Station-Wise Mean AQI Comparison
              </h3>
              <div className="mt-4 h-64">
                {stationBars.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                    No station readings match the selected filters.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stationBars} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#64748B' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                      <Bar dataKey="avg_aqi" name="Mean AQI" radius={[6, 6, 0, 0]}>
                        {stationBars.map((s) => (
                          <Cell key={s.code} fill={s.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          {/* Hotspot Detection Ranking */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Pollution Hotspot Ranking (Threshold ≥ {data.hotspotThreshold} AQI)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Rank</th>
                    <th className="px-4 py-3">Station</th>
                    <th className="px-4 py-3">Mean AQI</th>
                    <th className="px-4 py-3">Peak AQI</th>
                    <th className="px-4 py-3">Exceedances</th>
                    <th className="px-4 py-3">Score</th>
                    <th className="px-4 py-3">Risk Level</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.hotspots.map((h, idx) => (
                    <tr key={h.station_id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-500">
                        #{idx + 1}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{h.station_name}</div>
                        <div className="font-mono text-xs text-slate-500">
                          {h.station_code} · {h.zone}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                        {h.avg_aqi}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-700">{h.peak_aqi}</td>
                      <td className="px-4 py-3 font-mono text-slate-700">
                        {h.exceedance_count} / {h.reading_count}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">
                        {h.hotspot_score}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className="text-xs font-semibold"
                          style={{ color: RISK_COLORS[h.risk_level] ?? '#334155' }}
                        >
                          {h.risk_level}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

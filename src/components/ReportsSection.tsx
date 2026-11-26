import React, { useCallback, useEffect, useState } from 'react';
import { Download, FileText, Save } from 'lucide-react';
import type {
  AppSettingsRecord,
  AuditLogRecord,
  AuthUser,
  CsvExportType,
  ReportSummaryResponse,
  StationRecord,
} from '../types/aeroguard';
import { api, ApiError } from '../lib/apiClient';
import { formatShortDateTime } from '../lib/aqiEngine';

interface ReportsSectionProps {
  stations: StationRecord[];
  currentUser: AuthUser | null;
  refreshKey: number;
  onDataMutated: () => void;
  onRequireAuth: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const CSV_EXPORTS: { type: CsvExportType; label: string; description: string }[] = [
  { type: 'readings', label: 'Readings CSV', description: 'Multi-pollutant samples & AQI' },
  { type: 'stations', label: 'Stations CSV', description: 'Station metadata & GPS' },
  { type: 'sensors', label: 'Sensors CSV', description: 'Hardware, health & battery' },
  { type: 'alerts', label: 'Alerts CSV', description: 'Incidents & resolution log' },
  { type: 'analytics', label: 'Analytics CSV', description: 'Station AQI summary & peaks' },
];

export const ReportsSection: React.FC<ReportsSectionProps> = ({
  stations,
  currentUser,
  refreshKey,
  onDataMutated,
  onRequireAuth,
  onNotify,
}) => {
  const [stationId, setStationId] = useState<number>(0);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [report, setReport] = useState<ReportSummaryResponse | null>(null);
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [settings, setSettings] = useState<AppSettingsRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [repRes, setRes, logRes] = await Promise.all([
        api.getReportSummary({
          stationId: stationId || null,
          from: fromDate || undefined,
          to: toDate || undefined,
        }),
        api.getSettings(),
        api.getAuditLogs(25),
      ]);
      setReport(repRes);
      setSettings(setRes.settings);
      setLogs(logRes.logs);
    } catch (err) {
      onNotify('error', err instanceof ApiError ? err.message : 'Failed to load reports.');
    } finally {
      setLoading(false);
    }
  }, [stationId, fromDate, toDate, onNotify]);

  useEffect(() => {
    void loadAll();
  }, [loadAll, refreshKey]);

  function handleDownloadCsv(type: CsvExportType, label: string) {
    const url = api.getCsvDownloadUrl({
      type,
      stationId: stationId || null,
      from: fromDate || undefined,
      to: toDate || undefined,
    });
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `aeroguard_${type}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    onNotify('success', `Downloading ${label}...`);
  }

  function handleDownloadTextSummary() {
    if (!report) return;
    const o = report.overall;
    const lines = [
      '========================================================================',
      '  AEROGUARD — AIR QUALITY & POLLUTION SUMMARY REPORT',
      '========================================================================',
      `Generated At      : ${report.generatedAt}`,
      `Date Window       : ${fromDate || 'Earliest'} to ${toDate || 'Latest'}`,
      `Total Readings    : ${o?.total_readings ?? 0} (Manual: ${o?.manual_count ?? 0}, Seeded: ${o?.seeded_count ?? 0}, Simulated: ${o?.simulated_count ?? 0})`,
      `Average AQI       : ${o?.avg_aqi ?? 0} | Peak: ${o?.peak_aqi ?? 0} | Min: ${o?.min_aqi ?? 0}`,
      `Mean Pollutants   : PM2.5=${o?.avg_pm25 ?? 0}, PM10=${o?.avg_pm10 ?? 0}, NO2=${o?.avg_no2 ?? 0}, SO2=${o?.avg_so2 ?? 0}, CO=${o?.avg_co ?? 0}, O3=${o?.avg_o3 ?? 0}`,
      '------------------------------------------------------------------------',
      'STATION BREAKDOWN:',
      ...report.stationBreakdown.map(
        (s) =>
          `  - ${s.station_code} (${s.station_name}): ${s.reading_count} readings | Avg AQI ${s.avg_aqi} | Peak ${s.peak_aqi} | PM2.5 ${s.avg_pm25}`
      ),
      '========================================================================',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aeroguard_summary_${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify('success', 'Downloaded executive summary (.txt).');
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!settings) return;
    if (!currentUser || currentUser.role !== 'ADMIN') {
      onRequireAuth();
      return;
    }
    setSavingSettings(true);
    try {
      const res = await api.updateSettings(settings);
      setSettings(res.settings);
      onNotify('success', 'Threshold settings saved.');
      onDataMutated();
      await loadAll();
    } catch (err) {
      onNotify('error', err instanceof ApiError ? err.message : 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-slate-900">
          Reports, CSV Exports, Settings &amp; Audit Logs
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Export structured CSV datasets for readings, stations, sensors, alerts, and historical
          analytics, configure alert thresholds, and inspect the audit trail.
        </p>
      </div>

      {/* Report Filters & Multi-Dataset Export Actions */}
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Report Builder &amp; CSV Dataset Exports
          </h3>
          <button
            type="button"
            onClick={handleDownloadTextSummary}
            disabled={!report}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-700 hover:text-emerald-800 disabled:opacity-50"
          >
            <FileText className="h-3.5 w-3.5" />
            Download Executive Summary (.txt)
          </button>
        </div>

        {/* 5 CSV Export Buttons */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {CSV_EXPORTS.map((exp, idx) => (
            <button
              key={exp.type}
              type="button"
              onClick={() => handleDownloadCsv(exp.type, exp.label)}
              className={`flex flex-col items-start rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                idx === 0
                  ? 'border-emerald-800 bg-emerald-800 text-white hover:bg-emerald-900'
                  : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:border-emerald-700 hover:bg-emerald-50/40'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                <Download className="h-3.5 w-3.5" />
                {exp.label}
              </span>
              <span
                className={`mt-0.5 text-[11px] ${
                  idx === 0 ? 'text-emerald-100' : 'text-slate-500'
                }`}
              >
                {exp.description}
              </span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-600">Station Filter</label>
            <select
              value={stationId}
              onChange={(e) => setStationId(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value={0}>All Bengaluru Stations</option>
              {stations.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.station_code} — {st.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">From Date</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">To Date</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs"
            />
          </div>
        </div>

        {loading && !report ? (
          <div className="py-6 text-center text-xs text-slate-500">Generating report...</div>
        ) : report?.overall ? (
          <>
            <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
              <div>
                <div className="text-[11px] text-slate-500">Total Readings</div>
                <div className="font-mono text-lg font-bold text-slate-900">
                  {report.overall.total_readings}
                </div>
                <div className="text-[11px] text-slate-500">
                  Manual {report.overall.manual_count ?? 0} · Sim {report.overall.simulated_count ?? 0}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Mean / Peak AQI</div>
                <div className="font-mono text-lg font-bold text-slate-900">
                  {report.overall.avg_aqi ?? 0} / {report.overall.peak_aqi ?? 0}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Mean PM2.5 / PM10</div>
                <div className="font-mono text-lg font-bold text-slate-900">
                  {report.overall.avg_pm25 ?? 0} / {report.overall.avg_pm10 ?? 0}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Mean NO2 / SO2 / O3</div>
                <div className="font-mono text-sm font-bold text-slate-900">
                  {report.overall.avg_no2 ?? 0} / {report.overall.avg_so2 ?? 0} /{' '}
                  {report.overall.avg_o3 ?? 0}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto border-t border-slate-100 pt-3">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="py-2 pr-3">Station</th>
                    <th className="py-2 pr-3">Readings</th>
                    <th className="py-2 pr-3">Mean AQI</th>
                    <th className="py-2 pr-3">Peak AQI</th>
                    <th className="py-2 pr-3">PM2.5</th>
                    <th className="py-2">PM10</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.stationBreakdown.map((st) => (
                    <tr key={st.station_id}>
                      <td className="py-2 pr-3 font-medium text-slate-900">
                        {st.station_code} · {st.station_name}
                      </td>
                      <td className="py-2 pr-3 font-mono">{st.reading_count}</td>
                      <td className="py-2 pr-3 font-mono font-semibold">{st.avg_aqi}</td>
                      <td className="py-2 pr-3 font-mono">{st.peak_aqi}</td>
                      <td className="py-2 pr-3 font-mono">{st.avg_pm25}</td>
                      <td className="py-2 font-mono">{st.avg_pm10}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </div>

      {/* Settings & Audit Logs */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {settings && (
          <form
            onSubmit={handleSaveSettings}
            className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-5 xl:col-span-5"
          >
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Threshold Settings
            </h3>
            <div>
              <label className="block text-xs font-medium text-slate-700">Network Name</label>
              <input
                type="text"
                value={settings.city_name}
                onChange={(e) => setSettings({ ...settings, city_name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">Alert AQI Threshold</label>
                <input
                  type="number"
                  value={settings.alert_aqi_threshold}
                  onChange={(e) =>
                    setSettings({ ...settings, alert_aqi_threshold: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Hotspot Threshold</label>
                <input
                  type="number"
                  value={settings.hotspot_aqi_threshold}
                  onChange={(e) =>
                    setSettings({ ...settings, hotspot_aqi_threshold: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {savingSettings ? 'Saving...' : 'Save Threshold Settings'}
            </button>
          </form>
        )}

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white xl:col-span-7">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Recent Audit Logs
            </h3>
          </div>
          <div className="max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-2">Time</th>
                  <th className="px-4 py-2">Actor</th>
                  <th className="px-4 py-2">Action</th>
                  <th className="px-4 py-2">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-2 font-mono text-[11px] text-slate-500">
                      {formatShortDateTime(log.created_at)}
                    </td>
                    <td className="px-4 py-2 font-medium text-slate-800">{log.actor_username}</td>
                    <td className="px-4 py-2 font-mono text-slate-700">{log.action}</td>
                    <td className="px-4 py-2 text-slate-600">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

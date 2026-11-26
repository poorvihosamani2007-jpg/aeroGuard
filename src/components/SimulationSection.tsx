import React, { useCallback, useEffect, useState } from 'react';
import { Play, Radio, Square, Zap } from 'lucide-react';
import type {
  AuthUser,
  ReadingRecord,
  SimulationScenario,
  SimulationStatus,
  StationRecord,
} from '../types/aeroguard';
import { api, ApiError } from '../lib/apiClient';
import { AQI_CATEGORY_META, POLLUTANT_META, formatShortDateTime } from '../lib/aqiEngine';

interface SimulationSectionProps {
  stations: StationRecord[];
  currentUser: AuthUser | null;
  refreshKey: number;
  onDataMutated: () => void;
  onRequireAuth: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const SCENARIO_INFO: Record<
  SimulationScenario,
  { title: string; subtitle: string; multiplier: string }
> = {
  NORMAL: {
    title: 'Normal Conditions',
    subtitle: 'Typical Bengaluru urban baseline across traffic, residential, and green zones.',
    multiplier: '1.0x',
  },
  RUSH_HOUR: {
    title: 'Rush Hour Peak',
    subtitle: 'Heavy commuter traffic raising PM2.5, PM10, NO2, and CO along arterial corridors.',
    multiplier: '1.9x',
  },
  POLLUTION_EVENT: {
    title: 'Pollution Event',
    subtitle: 'Acute smog or industrial spike guaranteed to trigger automatic pollution alerts.',
    multiplier: '3.2x',
  },
};

export const SimulationSection: React.FC<SimulationSectionProps> = ({
  stations,
  currentUser,
  refreshKey,
  onDataMutated,
  onRequireAuth,
  onNotify,
}) => {
  const [status, setStatus] = useState<SimulationStatus | null>(null);
  const [recent, setRecent] = useState<ReadingRecord[]>([]);
  const [scenario, setScenario] = useState<SimulationScenario>('NORMAL');
  const [intervalSec, setIntervalSec] = useState<number>(6);
  const [targetStationId, setTargetStationId] = useState<number>(0);
  const [busy, setBusy] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const res = await api.getSimulationStatus();
      setStatus(res.status);
      setRecent(res.recentSimulated);
      if (res.status.running) {
        setScenario(res.status.scenario);
        setIntervalSec(res.status.intervalSec);
      }
    } catch {
      // handled globally
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus, refreshKey]);

  // Poll MySQL while server-side simulation is active
  useEffect(() => {
    if (!status?.running) return;
    const timer = window.setInterval(() => {
      void loadStatus();
      onDataMutated();
    }, Math.max(3, status.intervalSec) * 1000);
    return () => window.clearInterval(timer);
  }, [status?.running, status?.intervalSec, loadStatus, onDataMutated]);

  async function handleStart() {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    try {
      await api.startSimulation({
        scenario,
        interval_sec: intervalSec,
        station_id: targetStationId || null,
      });
      onNotify('success', `Server-side sensor simulation started (${scenario}).`);
      onDataMutated();
      await loadStatus();
    } catch (err) {
      onNotify('error', err instanceof ApiError ? err.message : 'Failed to start simulation.');
    } finally {
      setBusy(false);
    }
  }

  async function handleStop() {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    try {
      await api.stopSimulation();
      onNotify('success', 'Server-side sensor simulation stopped.');
      await loadStatus();
    } catch (err) {
      onNotify('error', err instanceof ApiError ? err.message : 'Failed to stop simulation.');
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateOne() {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    try {
      const res = await api.generateSimulatedReading({
        scenario,
        station_id: targetStationId || null,
      });
      onNotify(
        'success',
        `Simulated reading #${res.reading.id} saved (AQI ${res.reading.aqi_value})${
          res.alert ? ` — Alert #${res.alert.id} triggered!` : '.'
        }`
      );
      onDataMutated();
      await loadStatus();
    } catch (err) {
      onNotify('error', err instanceof ApiError ? err.message : 'Failed to generate reading.');
    } finally {
      setBusy(false);
    }
  }

  const running = Boolean(status?.running);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Backend Sensor Simulation Engine
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Generates realistic Bengaluru sensor readings on the Express backend and feeds every
            sample through the CPCB AQI &amp; alerting pipeline (
            <span className="font-mono text-xs">data_source = SIMULATED</span>).
          </p>
        </div>
        <div className="text-xs font-medium text-amber-800">
          Simulated Readings Explicitly Tagged
        </div>
      </div>

      {/* Controls Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex-1 space-y-3">
            <div className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              Scenario Profile
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(['NORMAL', 'RUSH_HOUR', 'POLLUTION_EVENT'] as SimulationScenario[]).map((key) => {
                const info = SCENARIO_INFO[key];
                const active = scenario === key;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={busy || running}
                    onClick={() => setScenario(key)}
                    className={`rounded-lg border p-3.5 text-left transition-colors ${
                      active
                        ? 'border-emerald-700 bg-emerald-50/50'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    } disabled:opacity-65`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-semibold text-slate-900">
                        {info.title}
                      </span>
                      <span className="font-mono text-xs text-slate-500">{info.multiplier}</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{info.subtitle}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 lg:w-72 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5">
            <div>
              <label className="block text-xs font-semibold text-slate-600">Target Station</label>
              <select
                disabled={running}
                value={targetStationId}
                onChange={(e) => setTargetStationId(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value={0}>Rotate Across Online Stations</option>
                {stations.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.station_code} — {st.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-600">Interval</span>
              <div className="flex items-center gap-1 rounded-md bg-slate-100 p-0.5">
                {[4, 6, 10].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    disabled={running}
                    onClick={() => setIntervalSec(sec)}
                    className={`rounded px-2 py-1 font-mono text-xs font-medium ${
                      intervalSec === sec ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              {running ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleStop()}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                >
                  <Square className="h-3.5 w-3.5" />
                  Stop Server Simulation
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy || stations.length === 0}
                  onClick={() => void handleStart()}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5" />
                  Start Simulation ({intervalSec}s)
                </button>
              )}

              <button
                type="button"
                disabled={busy || stations.length === 0}
                onClick={() => void handleGenerateOne()}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-700 hover:text-emerald-800 disabled:opacity-50"
              >
                <Zap className="h-3.5 w-3.5" />
                Generate 1 Simulated Reading
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Persisted Simulated Stream */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-emerald-700" />
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Recent Simulated Readings
            </h3>
          </div>
          <span className="font-mono text-xs text-slate-500">
            Status: {running ? `RUNNING (${status?.scenario})` : 'IDLE'} · Server Session:{' '}
            {status?.generatedCount ?? 0}
          </span>
        </div>

        {recent.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No simulated readings yet. Click <strong>Generate 1 Simulated Reading</strong> or start
            the background simulator.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">ID · Time</th>
                  <th className="px-4 py-3">Station</th>
                  <th className="px-4 py-3">PM2.5 / PM10</th>
                  <th className="px-4 py-3">NO2 / SO2</th>
                  <th className="px-4 py-3">AQI · Category</th>
                  <th className="px-4 py-3">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recent.map((r) => {
                  const cat = AQI_CATEGORY_META[r.aqi_category];
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-500">
                        #{r.id} · {formatShortDateTime(r.recorded_at)}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">{r.station_name}</td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-700">
                        {r.pm25} / {r.pm10}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-700">
                        {r.no2} / {r.so2}
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        <span className="font-mono font-bold" style={{ color: cat.color }}>
                          {r.aqi_value} · {cat.label}
                        </span>
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span className="text-slate-600">
                          {POLLUTANT_META[r.dominant_pollutant].label}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-500">{r.recorded_by}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

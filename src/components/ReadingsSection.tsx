import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type {
  AuthUser,
  DataSource,
  PollutantType,
  ReadingRecord,
  StationRecord,
} from '../types/aeroguard';
import { api, ApiError } from '../lib/apiClient';
import {
  AQI_CATEGORY_META,
  POLLUTANT_META,
  calculatePreviewAqi,
  formatShortDateTime,
} from '../lib/aqiEngine';
import { ConfirmDialog } from './ConfirmDialog';

interface ReadingsSectionProps {
  stations: StationRecord[];
  currentUser: AuthUser | null;
  refreshKey: number;
  onDataMutated: () => void;
  onRequireAuth: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const ReadingsSection: React.FC<ReadingsSectionProps> = ({
  stations,
  currentUser,
  refreshKey,
  onDataMutated,
  onRequireAuth,
  onNotify,
}) => {
  const [readings, setReadings] = useState<ReadingRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [filterStation, setFilterStation] = useState<number>(0);
  const [filterPollutant, setFilterPollutant] = useState<'ALL' | PollutantType>('ALL');
  const [filterSource, setFilterSource] = useState<'ALL' | DataSource>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');

  // Form (Add / Edit)
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ReadingRecord | null>(null);
  const [stationId, setStationId] = useState<number>(stations[0]?.id ?? 0);
  const [pm25, setPm25] = useState('68');
  const [pm10, setPm10] = useState('140');
  const [no2, setNo2] = useState('72');
  const [so2, setSo2] = useState('22');
  const [co, setCo] = useState('2.1');
  const [o3, setO3] = useState('54');
  const [temperature, setTemperature] = useState('29.2');
  const [humidity, setHumidity] = useState('56');
  const [recordedAt, setRecordedAt] = useState('');
  const [saving, setSaving] = useState(false);

  const [pendingDelete, setPendingDelete] = useState<ReadingRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (stationId === 0 && stations.length > 0) setStationId(stations[0].id);
  }, [stations, stationId]);

  const loadReadings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getReadings({
        stationId: filterStation || null,
        pollutant: filterPollutant === 'ALL' ? undefined : filterPollutant,
        source: filterSource === 'ALL' ? undefined : filterSource,
        from: fromDate || undefined,
        to: toDate || undefined,
        search: search.trim() || undefined,
        limit: 150,
      });
      setReadings(res.readings);
    } catch (err) {
      onNotify('error', err instanceof ApiError ? err.message : 'Failed to load readings.');
    } finally {
      setLoading(false);
    }
  }, [filterStation, filterPollutant, filterSource, fromDate, toDate, search, onNotify]);

  useEffect(() => {
    void loadReadings();
  }, [loadReadings, refreshKey]);

  const livePreview = useMemo(() => {
    return calculatePreviewAqi({
      pm25: Number(pm25) || 0,
      pm10: Number(pm10) || 0,
      no2: Number(no2) || 0,
      so2: Number(so2) || 0,
      co: Number(co) || 0,
      o3: Number(o3) || 0,
    });
  }, [pm25, pm10, no2, so2, co, o3]);

  function openAdd() {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setEditing(null);
    setStationId(stations[0]?.id ?? 0);
    setPm25('68');
    setPm10('140');
    setNo2('72');
    setSo2('22');
    setCo('2.1');
    setO3('54');
    setTemperature('29.2');
    setHumidity('56');
    setRecordedAt('');
    setFormOpen(true);
  }

  function openEdit(r: ReadingRecord) {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setEditing(r);
    setStationId(r.station_id);
    setPm25(String(r.pm25));
    setPm10(String(r.pm10));
    setNo2(String(r.no2));
    setSo2(String(r.so2));
    setCo(String(r.co));
    setO3(String(r.o3));
    setTemperature(String(r.temperature));
    setHumidity(String(r.humidity));
    setRecordedAt(new Date(r.recorded_at).toISOString().slice(0, 16));
    setFormOpen(true);
  }

  function applyHighPollutionPreset() {
    setPm25('182');
    setPm10('365');
    setNo2('195');
    setSo2('96');
    setCo('7.2');
    setO3('124');
    setTemperature('32.1');
    setHumidity('45');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setSaving(true);
    try {
      const payload = {
        station_id: stationId,
        pm25: Number(pm25),
        pm10: Number(pm10),
        no2: Number(no2),
        so2: Number(so2),
        co: Number(co),
        o3: Number(o3),
        temperature: Number(temperature),
        humidity: Number(humidity),
        recorded_at: recordedAt ? new Date(recordedAt).toISOString() : undefined,
      };

      if (editing) {
        const res = await api.updateReading(editing.id, payload);
        onNotify(
          'success',
          `Reading #${res.reading.id} updated (Recalculated AQI: ${res.reading.aqi_value}).`
        );
      } else {
        const res = await api.createReading(payload);
        onNotify(
          'success',
          `Reading #${res.reading.id} saved (AQI ${res.reading.aqi_value})${
            res.alert ? ` — Alert #${res.alert.id} triggered!` : '.'
          }`
        );
      }
      setFormOpen(false);
      onDataMutated();
      await loadReadings();
    } catch (err) {
      onNotify('error', err instanceof ApiError ? err.message : 'Failed to store reading.');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await api.deleteReading(pendingDelete.id);
      onNotify('success', `Reading #${pendingDelete.id} deleted.`);
      setPendingDelete(null);
      onDataMutated();
      await loadReadings();
    } catch (err) {
      onNotify('error', err instanceof ApiError ? err.message : 'Failed to delete reading.');
    } finally {
      setDeleting(false);
    }
  }

  const previewMeta = AQI_CATEGORY_META[livePreview.category];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Pollution Readings &amp; CPCB AQI Calculator
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Record, edit, filter, and audit multi-pollutant measurements with automatic CPCB AQI
            calculation and threshold alerting.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          disabled={stations.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" />
          Record Reading
        </button>
      </div>

      {/* Add / Edit Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-emerald-200 bg-white p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              {editing ? `Edit Reading #${editing.id}` : 'Record New Multi-Pollutant Reading'}
            </h3>
            <div className="flex items-center gap-3">
              {!editing && (
                <button
                  type="button"
                  onClick={applyHighPollutionPreset}
                  className="text-xs font-medium text-amber-800 hover:underline"
                >
                  Fill High-Pollution Test Sample
                </button>
              )}
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Station *</label>
              <select
                disabled={Boolean(editing)}
                value={stationId}
                onChange={(e) => setStationId(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm disabled:bg-slate-50"
              >
                {stations.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.station_code} — {st.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">
                Timestamp (leave empty for current UTC time)
              </label>
              <input
                type="datetime-local"
                value={recordedAt}
                onChange={(e) => setRecordedAt(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-xs"
              />
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <div className="text-[11px] font-medium text-slate-500">Live AQI Preview</div>
              <div
                className="font-mono text-lg font-bold tabular-nums"
                style={{ color: previewMeta.color }}
              >
                {livePreview.overallAqi} · {previewMeta.label}
              </div>
              <div className="text-[11px] text-slate-500">
                Dominant: {POLLUTANT_META[livePreview.dominantPollutant].label}
              </div>
            </div>

            {[
              { label: 'PM2.5 (ug/m3)', val: pm25, set: setPm25 },
              { label: 'PM10 (ug/m3)', val: pm10, set: setPm10 },
              { label: 'NO2 (ug/m3)', val: no2, set: setNo2 },
              { label: 'SO2 (ug/m3)', val: so2, set: setSo2 },
              { label: 'CO (mg/m3)', val: co, set: setCo },
              { label: 'O3 (ug/m3)', val: o3, set: setO3 },
              { label: 'Temperature (°C)', val: temperature, set: setTemperature },
              { label: 'Humidity (%)', val: humidity, set: setHumidity },
            ].map((field) => (
              <div key={field.label}>
                <label className="block text-xs font-medium text-slate-700">{field.label}</label>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={field.val}
                  onChange={(e) => field.set(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editing ? 'Update Reading' : 'Store Reading'}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search station / actor..."
            className="w-full rounded-lg border border-slate-200 py-1.5 pr-2 pl-8 text-xs"
          />
        </div>
        <select
          value={filterStation}
          onChange={(e) => setFilterStation(Number(e.target.value))}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
        >
          <option value={0}>All Stations</option>
          {stations.map((st) => (
            <option key={st.id} value={st.id}>
              {st.station_code} — {st.name}
            </option>
          ))}
        </select>
        <select
          value={filterPollutant}
          onChange={(e) => setFilterPollutant(e.target.value as 'ALL' | PollutantType)}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
        >
          <option value="ALL">All Dominant Pollutants</option>
          {(Object.keys(POLLUTANT_META) as PollutantType[]).map((p) => (
            <option key={p} value={p}>
              {POLLUTANT_META[p].label}
            </option>
          ))}
        </select>
        <select
          value={filterSource}
          onChange={(e) => setFilterSource(e.target.value as 'ALL' | DataSource)}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
        >
          <option value="ALL">All Sources</option>
          <option value="MANUAL">MANUAL</option>
          <option value="SEEDED">SEEDED</option>
          <option value="SIMULATED">SIMULATED</option>
        </select>
        <input
          type="date"
          aria-label="From date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs"
        />
        <input
          type="date"
          aria-label="To date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs"
        />
      </div>

      {/* Readings Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Querying historical readings...
          </div>
        ) : readings.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No readings match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Station</th>
                  <th className="px-4 py-3">AQI · Category</th>
                  <th className="px-4 py-3">PM2.5 / PM10</th>
                  <th className="px-4 py-3">NO2 / SO2 / CO / O3</th>
                  <th className="px-4 py-3">Temp / RH</th>
                  <th className="px-4 py-3">Source · Time</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {readings.map((r) => {
                  const c = AQI_CATEGORY_META[r.aqi_category];
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-900">{r.station_name}</div>
                        <div className="font-mono text-xs text-slate-500">
                          #{r.id} · {r.station_code}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-mono font-bold tabular-nums" style={{ color: c.color }}>
                          {r.aqi_value} · {c.label}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Dominant: {POLLUTANT_META[r.dominant_pollutant].label}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-700 tabular-nums">
                        {r.pm25} / {r.pm10}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-700 tabular-nums">
                        {r.no2} / {r.so2} / {r.co} / {r.o3}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-600 tabular-nums">
                        {r.temperature}°C / {r.humidity}%
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        <div className="font-medium text-slate-700">{r.data_source}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {formatShortDateTime(r.recorded_at)}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="Edit reading"
                            onClick={() => openEdit(r)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Delete reading"
                            onClick={() => {
                              if (!currentUser) {
                                onRequireAuth();
                                return;
                              }
                              setPendingDelete(r);
                            }}
                            className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={`Delete reading #${pendingDelete?.id ?? ''}?`}
        description="This reading and any alerts triggered directly by it will be permanently removed."
        busy={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
};

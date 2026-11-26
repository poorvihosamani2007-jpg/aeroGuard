import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type {
  AlertRecord,
  AuthUser,
  ReadingRecord,
  SensorRecord,
  StationRecord,
  StationStatus,
} from '../types/aeroguard';
import { api, ApiError } from '../lib/apiClient';
import { AQI_CATEGORY_META, formatDateOnly, formatShortDateTime } from '../lib/aqiEngine';
import { ConfirmDialog } from './ConfirmDialog';

interface StationsSectionProps {
  currentUser: AuthUser | null;
  initialSelectedStationId?: number | null;
  refreshKey: number;
  onDataMutated: () => void;
  onRequireAuth: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const STATUS_COLOR: Record<StationStatus, string> = {
  ONLINE: '#15803D',
  MAINTENANCE: '#B45309',
  OFFLINE: '#B91C1C',
};

export const StationsSection: React.FC<StationsSectionProps> = ({
  currentUser,
  initialSelectedStationId,
  refreshKey,
  onDataMutated,
  onRequireAuth,
  onNotify,
}) => {
  const [stations, setStations] = useState<StationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | StationStatus>('ALL');
  const [selectedId, setSelectedId] = useState<number | null>(initialSelectedStationId ?? null);

  // Station detail panel
  const [detail, setDetail] = useState<{
    station: StationRecord;
    sensors: SensorRecord[];
    readings: ReadingRecord[];
    alerts: AlertRecord[];
  } | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Form state
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<StationRecord | null>(null);
  const [stationCode, setStationCode] = useState('');
  const [name, setName] = useState('');
  const [area, setArea] = useState('');
  const [zone, setZone] = useState('Traffic Corridor');
  const [latitude, setLatitude] = useState('12.971599');
  const [longitude, setLongitude] = useState('77.594563');
  const [status, setStatus] = useState<StationStatus>('ONLINE');
  const [installationDate, setInstallationDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  // Delete confirmation
  const [pendingDelete, setPendingDelete] = useState<StationRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadStations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getStations({
        search: search.trim() || undefined,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
      });
      setStations(res.stations);
      if (res.stations.length > 0 && !selectedId) {
        setSelectedId(initialSelectedStationId ?? res.stations[0].id);
      }
    } catch (err) {
      onNotify('error', err instanceof ApiError ? err.message : 'Failed to fetch stations.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, initialSelectedStationId, selectedId, onNotify]);

  useEffect(() => {
    void loadStations();
  }, [loadStations, refreshKey]);

  useEffect(() => {
    if (initialSelectedStationId) setSelectedId(initialSelectedStationId);
  }, [initialSelectedStationId]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    api
      .getStationDetail(selectedId)
      .then((res) => {
        if (!cancelled) setDetail(res);
      })
      .catch(() => {
        if (!cancelled) setDetail(null);
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, refreshKey]);

  function openAddForm() {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setEditing(null);
    setStationCode('');
    setName('');
    setArea('');
    setZone('Traffic Corridor');
    setLatitude('12.971599');
    setLongitude('77.594563');
    setStatus('ONLINE');
    setInstallationDate(new Date().toISOString().slice(0, 10));
    setDescription('');
    setFormOpen(true);
  }

  function openEditForm(st: StationRecord) {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setEditing(st);
    setStationCode(st.station_code);
    setName(st.name);
    setArea(st.area);
    setZone(st.zone);
    setLatitude(String(st.latitude));
    setLongitude(String(st.longitude));
    setStatus(st.status);
    setInstallationDate(formatDateOnly(st.installation_date));
    setDescription(st.description ?? '');
    setFormOpen(true);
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
        station_code: stationCode.trim().toUpperCase(),
        name: name.trim(),
        area: area.trim(),
        zone: zone.trim(),
        city: 'Bengaluru',
        latitude: Number(latitude),
        longitude: Number(longitude),
        status,
        installation_date: installationDate,
        description: description.trim() || null,
      };
      if (editing) {
        const res = await api.updateStation(editing.id, payload);
        onNotify('success', `Station ${res.station.station_code} updated.`);
        setSelectedId(res.station.id);
      } else {
        const res = await api.createStation(payload);
        onNotify('success', `Station ${res.station.station_code} created.`);
        setSelectedId(res.station.id);
      }
      setFormOpen(false);
      onDataMutated();
      await loadStations();
    } catch (err) {
      onNotify('error', err instanceof ApiError ? err.message : 'Station save failed.');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await api.deleteStation(pendingDelete.id);
      onNotify('success', `Station ${pendingDelete.station_code} deleted.`);
      if (selectedId === pendingDelete.id) setSelectedId(null);
      setPendingDelete(null);
      onDataMutated();
      await loadStations();
    } catch (err) {
      onNotify('error', err instanceof ApiError ? err.message : 'Delete failed.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Monitoring Stations
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Manage Bengaluru monitoring station metadata, GPS coordinates, installation dates, and
            associated hardware.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddForm}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Station
        </button>
      </div>

      {/* Add / Edit Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-emerald-200 bg-white p-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              {editing ? `Edit Station ${editing.station_code}` : 'Register New Monitoring Station'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Station Code *</label>
              <input
                type="text"
                required
                placeholder="BLR-KOR-07"
                value={stationCode}
                onChange={(e) => setStationCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Station Name *</label>
              <input
                type="text"
                required
                placeholder="Koramangala Sony Signal"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Area / Locality *</label>
              <input
                type="text"
                required
                placeholder="Koramangala 4th Block"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Zone Type *</label>
              <input
                type="text"
                required
                placeholder="Traffic Corridor"
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Latitude *</label>
              <input
                type="number"
                step="0.000001"
                required
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Longitude *</label>
              <input
                type="number"
                step="0.000001"
                required
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as StationStatus)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm focus:border-emerald-700 focus:outline-none"
              >
                <option value="ONLINE">ONLINE</option>
                <option value="MAINTENANCE">MAINTENANCE</option>
                <option value="OFFLINE">OFFLINE</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Installation Date</label>
              <input
                type="date"
                required
                value={installationDate}
                onChange={(e) => setInstallationDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Site monitoring objectives and surrounding emission sources..."
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-emerald-700 focus:outline-none"
            />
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
              {saving ? 'Saving...' : editing ? 'Update Station' : 'Save Station'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Status Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by code, name, area, or zone..."
            className="w-full rounded-lg border border-slate-200 py-1.5 pr-3 pl-9 text-xs text-slate-800 focus:border-emerald-700 focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(['ALL', 'ONLINE', 'MAINTENANCE', 'OFFLINE'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                statusFilter === s
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Stations Table + Detail Inspector */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white xl:col-span-7">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Loading monitoring stations...</div>
          ) : stations.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No monitoring stations match the current filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Station</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Latest AQI</th>
                    <th className="px-4 py-3">Sensors</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stations.map((st) => {
                    const selected = st.id === selectedId;
                    const cat = st.latest_category ? AQI_CATEGORY_META[st.latest_category] : null;
                    return (
                      <tr
                        key={st.id}
                        onClick={() => setSelectedId(st.id)}
                        className={`cursor-pointer transition-colors ${
                          selected ? 'bg-emerald-50/60' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{st.name}</div>
                          <div className="font-mono text-xs text-slate-500">
                            {st.station_code} · {st.area}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className="text-xs font-semibold"
                            style={{ color: STATUS_COLOR[st.status] }}
                          >
                            {st.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs tabular-nums">
                          {st.latest_aqi != null && cat ? (
                            <span className="font-bold" style={{ color: cat.color }}>
                              {st.latest_aqi} ({cat.label})
                            </span>
                          ) : (
                            <span className="text-slate-400">No readings</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-700">
                          {st.online_sensor_count ?? 0}/{st.sensor_count ?? 0}
                        </td>
                        <td
                          className="px-4 py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              title="Edit station"
                              onClick={() => openEditForm(st)}
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Delete station"
                              onClick={() => {
                                if (!currentUser) {
                                  onRequireAuth();
                                  return;
                                }
                                setPendingDelete(st);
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

        {/* Station Detail Panel */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-5">
          {detailLoading ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Loading station details...
            </div>
          ) : detail ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-xs text-slate-500">
                    {detail.station.station_code} · {detail.station.zone}
                  </div>
                  <h3 className="mt-0.5 font-display text-base font-semibold text-slate-900">
                    {detail.station.name}
                  </h3>
                  <div className="text-xs text-slate-500">
                    {detail.station.area}, {detail.station.city}
                  </div>
                </div>
                <span
                  className="text-xs font-semibold"
                  style={{ color: STATUS_COLOR[detail.station.status] }}
                >
                  {detail.station.status}
                </span>
              </div>

              {detail.station.description && (
                <p className="text-xs leading-relaxed text-slate-600">
                  {detail.station.description}
                </p>
              )}

              <dl className="grid grid-cols-2 gap-3 border-y border-slate-100 py-3 text-xs">
                <div>
                  <dt className="text-slate-500">Coordinates</dt>
                  <dd className="mt-0.5 font-mono text-slate-800">
                    {Number(detail.station.latitude).toFixed(5)},{' '}
                    {Number(detail.station.longitude).toFixed(5)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Installed</dt>
                  <dd className="mt-0.5 font-mono text-slate-800">
                    {formatDateOnly(detail.station.installation_date)}
                  </dd>
                </div>
              </dl>

              <div>
                <h4 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Associated Sensors ({detail.sensors.length})
                </h4>
                {detail.sensors.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-400">No sensors assigned to this station.</p>
                ) : (
                  <ul className="mt-2 divide-y divide-slate-100 text-xs">
                    {detail.sensors.map((sn) => (
                      <li key={sn.id} className="flex items-center justify-between py-2">
                        <div>
                          <div className="font-medium text-slate-800">
                            {sn.sensor_code} · {sn.model_name}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {sn.serial_number} · {sn.measured_pollutant}
                          </div>
                        </div>
                        <span className="font-semibold text-slate-700">{sn.status}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="border-t border-slate-100 pt-3">
                <h4 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Latest Readings ({detail.readings.length})
                </h4>
                {detail.readings.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-400">No readings recorded yet.</p>
                ) : (
                  <ul className="mt-2 divide-y divide-slate-100 text-xs">
                    {detail.readings.slice(0, 5).map((r) => (
                      <li key={r.id} className="flex items-center justify-between py-1.5">
                        <span className="font-mono text-slate-500">
                          {formatShortDateTime(r.recorded_at)}
                        </span>
                        <span
                          className="font-mono font-semibold"
                          style={{ color: AQI_CATEGORY_META[r.aqi_category].color }}
                        >
                          AQI {r.aqi_value} · {r.data_source}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <div className="py-10 text-center text-xs text-slate-500">
              Select a station to inspect coordinates, sensors, and recent readings.
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={`Delete station ${pendingDelete?.station_code ?? ''}?`}
        description="Deleting this station will permanently remove its associated sensors, readings, and alerts."
        busy={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
};

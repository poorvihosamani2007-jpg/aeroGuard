import React, { useCallback, useEffect, useState } from 'react';
import { Battery, Pencil, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import type {
  AuthUser,
  SensorPollutant,
  SensorRecord,
  SensorStatus,
  SensorType,
  StationRecord,
} from '../types/aeroguard';
import { api, ApiError } from '../lib/apiClient';
import { formatDateOnly, formatShortDateTime } from '../lib/aqiEngine';
import { ConfirmDialog } from './ConfirmDialog';

interface SensorsSectionProps {
  stations: StationRecord[];
  currentUser: AuthUser | null;
  refreshKey: number;
  onDataMutated: () => void;
  onRequireAuth: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const SENSOR_STATUS_COLOR: Record<SensorStatus, string> = {
  ONLINE: '#15803D',
  CALIBRATING: '#B45309',
  OFFLINE: '#64748B',
  FAULTY: '#B91C1C',
};

function batteryColor(level: number): string {
  if (level >= 60) return '#15803D';
  if (level >= 25) return '#B45309';
  return '#B91C1C';
}

export const SensorsSection: React.FC<SensorsSectionProps> = ({
  stations,
  currentUser,
  refreshKey,
  onDataMutated,
  onRequireAuth,
  onNotify,
}) => {
  const [sensors, setSensors] = useState<SensorRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [stationFilter, setStationFilter] = useState<number>(0);
  const [statusFilter, setStatusFilter] = useState<'ALL' | SensorStatus>('ALL');
  const [search, setSearch] = useState('');

  // Add / Edit form
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SensorRecord | null>(null);
  const [stationId, setStationId] = useState<number>(stations[0]?.id ?? 0);
  const [sensorCode, setSensorCode] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [modelName, setModelName] = useState('');
  const [sensorType, setSensorType] = useState<SensorType>('PARTICULATE');
  const [pollutant, setPollutant] = useState<SensorPollutant>('PM2_5');
  const [status, setStatus] = useState<SensorStatus>('ONLINE');
  const [batteryLevel, setBatteryLevel] = useState<string>('100');
  const [installDate, setInstallDate] = useState(new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);

  const [pendingDelete, setPendingDelete] = useState<SensorRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (stationId === 0 && stations.length > 0) {
      setStationId(stations[0].id);
    }
  }, [stations, stationId]);

  const loadSensors = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getSensors({
        stationId: stationFilter || null,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        search: search.trim() || undefined,
      });
      setSensors(res.sensors);
    } catch (err) {
      onNotify('error', err instanceof ApiError ? err.message : 'Failed to load sensors.');
    } finally {
      setLoading(false);
    }
  }, [stationFilter, statusFilter, search, onNotify]);

  useEffect(() => {
    void loadSensors();
  }, [loadSensors, refreshKey]);

  function openAdd() {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setEditing(null);
    setStationId(stations[0]?.id ?? 0);
    setSensorCode('');
    setSerialNumber('');
    setModelName('');
    setSensorType('PARTICULATE');
    setPollutant('PM2_5');
    setStatus('ONLINE');
    setBatteryLevel('100');
    setInstallDate(new Date().toISOString().slice(0, 10));
    setFormOpen(true);
  }

  function openEdit(sn: SensorRecord) {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setEditing(sn);
    setStationId(sn.station_id);
    setSensorCode(sn.sensor_code);
    setSerialNumber(sn.serial_number);
    setModelName(sn.model_name);
    setSensorType(sn.sensor_type);
    setPollutant(sn.measured_pollutant);
    setStatus(sn.status);
    setBatteryLevel(String(sn.battery_level ?? 100));
    setInstallDate(formatDateOnly(sn.installation_date));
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
      const parsedBattery = Math.max(0, Math.min(100, Math.round(Number(batteryLevel) || 0)));
      const payload = {
        station_id: stationId,
        sensor_code: sensorCode.trim().toUpperCase(),
        serial_number: serialNumber.trim().toUpperCase(),
        model_name: modelName.trim(),
        sensor_type: sensorType,
        measured_pollutant: pollutant,
        unit: pollutant === 'CO' ? 'mg/m3' : 'ug/m3',
        status,
        battery_level: parsedBattery,
        installation_date: installDate,
      };
      if (editing) {
        const res = await api.updateSensor(editing.id, payload);
        onNotify('success', `Sensor ${res.sensor.sensor_code} updated.`);
      } else {
        const res = await api.createSensor(payload);
        onNotify('success', `Sensor ${res.sensor.sensor_code} registered.`);
      }
      setFormOpen(false);
      onDataMutated();
      await loadSensors();
    } catch (err) {
      onNotify('error', err instanceof ApiError ? err.message : 'Failed to save sensor.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCalibrate(sn: SensorRecord) {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    try {
      await api.calibrateSensor(sn.id);
      onNotify('success', `Sensor ${sn.sensor_code} calibrated and set ONLINE.`);
      onDataMutated();
      await loadSensors();
    } catch (err) {
      onNotify('error', err instanceof ApiError ? err.message : 'Calibration failed.');
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await api.deleteSensor(pendingDelete.id);
      onNotify('success', `Sensor ${pendingDelete.sensor_code} deleted.`);
      setPendingDelete(null);
      onDataMutated();
      await loadSensors();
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
            Sensor Hardware &amp; Health Monitoring
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Register particulate and gas sensors, assign them to stations, track serial numbers,
            battery health, and calibration timestamps.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          disabled={stations.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Sensor
        </button>
      </div>

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-emerald-200 bg-white p-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              {editing ? `Edit Sensor ${editing.sensor_code}` : 'Register New Sensor'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Assigned Station *</label>
              <select
                value={stationId}
                onChange={(e) => setStationId(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm focus:border-emerald-700 focus:outline-none"
              >
                {stations.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.station_code} — {st.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Sensor Code *</label>
              <input
                type="text"
                required
                placeholder="SNS-KOR-PM01"
                value={sensorCode}
                onChange={(e) => setSensorCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Serial Number *</label>
              <input
                type="text"
                required
                placeholder="SN-SPS30-9910"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Model Name *</label>
              <input
                type="text"
                required
                placeholder="Sensirion SPS30 PM"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Sensor Type</label>
              <select
                value={sensorType}
                onChange={(e) => setSensorType(e.target.value as SensorType)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm focus:border-emerald-700 focus:outline-none"
              >
                <option value="PARTICULATE">PARTICULATE</option>
                <option value="GAS">GAS</option>
                <option value="MULTI_POLLUTANT">MULTI_POLLUTANT</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Pollutant</label>
              <select
                value={pollutant}
                onChange={(e) => setPollutant(e.target.value as SensorPollutant)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm focus:border-emerald-700 focus:outline-none"
              >
                <option value="PM2_5">PM2.5</option>
                <option value="PM10">PM10</option>
                <option value="NO2">NO2</option>
                <option value="SO2">SO2</option>
                <option value="CO">CO</option>
                <option value="O3">O3</option>
                <option value="ALL">ALL (Multi-Pollutant)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as SensorStatus)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm focus:border-emerald-700 focus:outline-none"
              >
                <option value="ONLINE">ONLINE</option>
                <option value="CALIBRATING">CALIBRATING</option>
                <option value="OFFLINE">OFFLINE</option>
                <option value="FAULTY">FAULTY</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Battery Health (0–100%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                required
                value={batteryLevel}
                onChange={(e) => setBatteryLevel(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Installation Date</label>
              <input
                type="date"
                required
                value={installDate}
                onChange={(e) => setInstallDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>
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
              {saving ? 'Saving...' : editing ? 'Update Sensor' : 'Save Sensor'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search code, serial number, or model..."
            className="w-full rounded-lg border border-slate-200 py-1.5 pr-3 pl-9 text-xs text-slate-800 focus:border-emerald-700 focus:outline-none"
          />
        </div>
        <select
          value={stationFilter}
          onChange={(e) => setStationFilter(Number(e.target.value))}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
        >
          <option value={0}>All Stations</option>
          {stations.map((st) => (
            <option key={st.id} value={st.id}>
              {st.station_code} — {st.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | SensorStatus)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
        >
          <option value="ALL">All Statuses</option>
          <option value="ONLINE">ONLINE</option>
          <option value="CALIBRATING">CALIBRATING</option>
          <option value="OFFLINE">OFFLINE</option>
          <option value="FAULTY">FAULTY</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading sensors...</div>
        ) : sensors.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No sensors found for the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Sensor &amp; Serial</th>
                  <th className="px-4 py-3">Station</th>
                  <th className="px-4 py-3">Type · Pollutant</th>
                  <th className="px-4 py-3">Health &amp; Battery</th>
                  <th className="px-4 py-3">Installed · Last Reading</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sensors.map((sn) => {
                  const battery = Number(sn.battery_level ?? 100);
                  const batColor = batteryColor(battery);
                  return (
                    <tr key={sn.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {sn.sensor_code} · {sn.model_name}
                        </div>
                        <div className="font-mono text-xs text-slate-500">{sn.serial_number}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-medium text-slate-800">{sn.station_name}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {sn.station_code}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        {sn.sensor_type} · {sn.measured_pollutant}
                      </td>
                      <td className="px-4 py-3">
                        <div
                          className="text-xs font-semibold"
                          style={{ color: SENSOR_STATUS_COLOR[sn.status] }}
                        >
                          {sn.status}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5">
                          <Battery className="h-3.5 w-3.5" style={{ color: batColor }} />
                          <div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${battery}%`, backgroundColor: batColor }}
                            />
                          </div>
                          <span className="font-mono text-[11px] text-slate-600">{battery}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">
                        <div>Inst: {formatDateOnly(sn.installation_date)}</div>
                        <div>Last: {formatShortDateTime(sn.last_reading_at)}</div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="Calibrate & set ONLINE"
                            onClick={() => void handleCalibrate(sn)}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:border-emerald-600 hover:text-emerald-800"
                          >
                            <RefreshCw className="h-3 w-3" />
                            Calibrate
                          </button>
                          <button
                            type="button"
                            title="Edit sensor"
                            onClick={() => openEdit(sn)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Delete sensor"
                            onClick={() => {
                              if (!currentUser) {
                                onRequireAuth();
                                return;
                              }
                              setPendingDelete(sn);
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
        title={`Delete sensor ${pendingDelete?.sensor_code ?? ''}?`}
        description="This sensor will be removed. Historical readings will remain preserved with sensor reference cleared."
        busy={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
};

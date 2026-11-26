import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, CheckCircle2, ShieldAlert, Trash2 } from 'lucide-react';
import type {
  AlertRecord,
  AlertSeverity,
  AlertStatus,
  AuthUser,
  StationRecord,
} from '../types/aeroguard';
import { api, ApiError } from '../lib/apiClient';
import { POLLUTANT_META, SEVERITY_META, formatShortDateTime } from '../lib/aqiEngine';
import { ConfirmDialog } from './ConfirmDialog';

interface AlertsSectionProps {
  stations: StationRecord[];
  currentUser: AuthUser | null;
  refreshKey: number;
  onDataMutated: () => void;
  onRequireAuth: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const STATUS_COLOR: Record<AlertStatus, string> = {
  OPEN: '#B91C1C',
  ACKNOWLEDGED: '#B45309',
  RESOLVED: '#15803D',
};

export const AlertsSection: React.FC<AlertsSectionProps> = ({
  stations,
  currentUser,
  refreshKey,
  onDataMutated,
  onRequireAuth,
  onNotify,
}) => {
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | AlertStatus>('ALL');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | AlertSeverity>('ALL');
  const [stationFilter, setStationFilter] = useState<number>(0);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [pendingDelete, setPendingDelete] = useState<AlertRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAlerts({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        severity: severityFilter === 'ALL' ? undefined : severityFilter,
        stationId: stationFilter || null,
      });
      setAlerts(res.alerts);
      if (res.alerts.length > 0 && !selectedId) {
        setSelectedId(res.alerts[0].id);
      }
    } catch (err) {
      onNotify('error', err instanceof ApiError ? err.message : 'Failed to load alerts.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, severityFilter, stationFilter, selectedId, onNotify]);

  useEffect(() => {
    void loadAlerts();
  }, [loadAlerts, refreshKey]);

  const selectedAlert = useMemo(() => {
    if (selectedId) {
      const found = alerts.find((a) => a.id === selectedId);
      if (found) return found;
    }
    return alerts[0] ?? null;
  }, [alerts, selectedId]);

  async function handleAcknowledge(al: AlertRecord) {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setSubmitting(true);
    try {
      await api.acknowledgeAlert(al.id);
      onNotify('success', `Alert #${al.id} acknowledged.`);
      onDataMutated();
      await loadAlerts();
    } catch (err) {
      onNotify('error', err instanceof ApiError ? err.message : 'Failed to acknowledge alert.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResolve(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedAlert) return;
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!resolutionNotes.trim()) {
      onNotify('error', 'Please enter resolution notes before resolving this alert.');
      return;
    }
    setSubmitting(true);
    try {
      await api.resolveAlert(selectedAlert.id, resolutionNotes.trim());
      setResolutionNotes('');
      onNotify('success', `Alert #${selectedAlert.id} marked RESOLVED.`);
      onDataMutated();
      await loadAlerts();
    } catch (err) {
      onNotify('error', err instanceof ApiError ? err.message : 'Failed to resolve alert.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await api.deleteAlert(pendingDelete.id);
      onNotify('success', `Alert #${pendingDelete.id} deleted.`);
      if (selectedId === pendingDelete.id) setSelectedId(null);
      setPendingDelete(null);
      onDataMutated();
      await loadAlerts();
    } catch (err) {
      onNotify('error', err instanceof ApiError ? err.message : 'Failed to delete alert.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-slate-900">
          Pollution Alerts &amp; Incident Management
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Automatically generated when pollution readings exceed configured AQI thresholds.
          Acknowledge, resolve, or remove alerts with full audit logging.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(['ALL', 'OPEN', 'ACKNOWLEDGED', 'RESOLVED'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as 'ALL' | AlertSeverity)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Severities</option>
            <option value="SEVERE">Severe (401+)</option>
            <option value="VERY_POOR">Very Poor (301–400)</option>
            <option value="POOR">Poor (201–300)</option>
            <option value="MODERATE">Moderate (101–200)</option>
          </select>

          <select
            value={stationFilter}
            onChange={(e) => setStationFilter(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value={0}>All Stations</option>
            {stations.map((st) => (
              <option key={st.id} value={st.id}>
                {st.station_code} — {st.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white xl:col-span-7">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Loading alerts...</div>
          ) : alerts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No pollution alerts match the selected filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Location &amp; Type</th>
                    <th className="px-4 py-3">AQI · Observed / Threshold</th>
                    <th className="px-4 py-3">Severity</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Triggered</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {alerts.map((al) => {
                    const isSelected = selectedAlert?.id === al.id;
                    const pMeta = POLLUTANT_META[al.pollutant];
                    return (
                      <tr
                        key={al.id}
                        onClick={() => setSelectedId(al.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-emerald-50/60' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{al.station_name}</div>
                          <div className="font-mono text-[11px] text-slate-500">
                            #{al.id} · {al.station_code} ·{' '}
                            {(al.alert_type ?? 'AQI_THRESHOLD_EXCEEDED').replace(/_/g, ' ')}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">
                          <div>
                            <span className="font-bold text-slate-900">AQI {al.aqi_value}</span>
                            <span className="mx-1 text-slate-300">/</span>
                            <span className="text-slate-500">≥ {al.threshold_value ?? 150}</span>
                          </div>
                          <div className="text-[11px] text-slate-600">
                            {pMeta.label}
                            {al.observed_value != null ? `: ${al.observed_value} ${pMeta.unit}` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className="text-xs font-semibold"
                            style={{ color: SEVERITY_META[al.severity].color }}
                          >
                            {SEVERITY_META[al.severity].label}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className="text-xs font-semibold"
                            style={{ color: STATUS_COLOR[al.status] }}
                          >
                            {al.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-500">
                          {formatShortDateTime(al.triggered_at)}
                        </td>
                        <td
                          className="px-4 py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            {al.status === 'OPEN' && (
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => void handleAcknowledge(al)}
                                className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:border-emerald-600 hover:text-emerald-800"
                              >
                                <Check className="h-3 w-3" />
                                Ack
                              </button>
                            )}
                            <button
                              type="button"
                              title="Delete alert"
                              onClick={() => {
                                if (!currentUser) {
                                  onRequireAuth();
                                  return;
                                }
                                setPendingDelete(al);
                              }}
                              className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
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

        {/* Detail & Resolution Pane */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-5">
          {selectedAlert ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <ShieldAlert
                      className="h-4 w-4"
                      style={{ color: SEVERITY_META[selectedAlert.severity].color }}
                    />
                    <span>Alert #{selectedAlert.id}</span>
                    <span>·</span>
                    <span
                      className="font-semibold"
                      style={{ color: SEVERITY_META[selectedAlert.severity].color }}
                    >
                      {SEVERITY_META[selectedAlert.severity].label}
                    </span>
                  </div>
                  <h3 className="mt-1 font-display text-base font-semibold text-slate-900">
                    {selectedAlert.title}
                  </h3>
                </div>
                <div
                  className="font-mono text-2xl font-bold tabular-nums"
                  style={{ color: SEVERITY_META[selectedAlert.severity].color }}
                >
                  {selectedAlert.aqi_value}
                </div>
              </div>

              <p className="text-sm text-slate-700">{selectedAlert.description}</p>

              <dl className="grid grid-cols-2 gap-3 border-y border-slate-100 py-3 text-xs">
                <div>
                  <dt className="text-slate-500">Alert Type</dt>
                  <dd className="mt-0.5 font-mono text-slate-800">
                    {selectedAlert.alert_type ?? 'AQI_THRESHOLD_EXCEEDED'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Triggered At</dt>
                  <dd className="mt-0.5 font-mono text-slate-800">
                    {formatShortDateTime(selectedAlert.triggered_at)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Dominant Pollutant &amp; Observed</dt>
                  <dd className="mt-0.5 font-mono font-medium text-slate-800">
                    {POLLUTANT_META[selectedAlert.pollutant].label}
                    {selectedAlert.observed_value != null
                      ? ` · ${selectedAlert.observed_value} ${POLLUTANT_META[selectedAlert.pollutant].unit}`
                      : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Configured AQI Threshold</dt>
                  <dd className="mt-0.5 font-mono font-medium text-slate-800">
                    ≥ {selectedAlert.threshold_value ?? 150} AQI
                  </dd>
                </div>
                {selectedAlert.acknowledged_by && (
                  <div className="col-span-2">
                    <dt className="text-slate-500">Acknowledged By</dt>
                    <dd className="mt-0.5 text-slate-800">
                      {selectedAlert.acknowledged_by} (
                      {formatShortDateTime(selectedAlert.acknowledged_at)})
                    </dd>
                  </div>
                )}
              </dl>

              {selectedAlert.status === 'RESOLVED' ? (
                <div className="space-y-1 text-xs text-slate-700">
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    Resolved by {selectedAlert.resolved_by ?? 'Operator'} ·{' '}
                    {formatShortDateTime(selectedAlert.resolved_at)}
                  </div>
                  <p className="text-slate-600">{selectedAlert.resolution_notes}</p>
                </div>
              ) : (
                <form onSubmit={handleResolve} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">
                      Mitigation &amp; Resolution Notes
                    </label>
                    {selectedAlert.status === 'OPEN' && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleAcknowledge(selectedAlert)}
                        className="text-xs font-medium text-amber-800 hover:underline"
                      >
                        Acknowledge First
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={3}
                    value={resolutionNotes}
                    onChange={(e) => setResolutionNotes(e.target.value)}
                    placeholder="Document mitigation actions taken at this Bengaluru monitoring zone..."
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
                  >
                    {submitting ? 'Updating...' : `Resolve Alert #${selectedAlert.id}`}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="py-10 text-center text-xs text-slate-500">
              Select an alert to inspect details or record resolution notes.
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={`Delete Alert #${pendingDelete?.id ?? ''}?`}
        description="This alert record will be permanently deleted."
        busy={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
};

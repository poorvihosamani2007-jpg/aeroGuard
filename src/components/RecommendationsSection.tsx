import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, HeartPulse, Info, Wind } from 'lucide-react';
import type { AQICategory, PollutantType, RecommendationRecord } from '../types/aeroguard';
import { api, ApiError } from '../lib/apiClient';
import { AQI_CATEGORY_META, POLLUTANT_GUIDANCE, POLLUTANT_META } from '../lib/aqiEngine';

interface RecommendationsSectionProps {
  refreshKey: number;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const RecommendationsSection: React.FC<RecommendationsSectionProps> = ({
  refreshKey,
  onNotify,
}) => {
  const [cityAqi, setCityAqi] = useState<number>(0);
  const [currentCategory, setCurrentCategory] = useState<AQICategory>('GOOD');
  const [dominantPollutant, setDominantPollutant] = useState<PollutantType>('PM2_5');
  const [activeAlertCount, setActiveAlertCount] = useState<number>(0);
  const [items, setItems] = useState<RecommendationRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const loadRecommendations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getRecommendations();
      setCityAqi(res.cityAqi);
      setCurrentCategory(res.currentCategory as AQICategory);
      setDominantPollutant(res.dominantPollutant ?? 'PM2_5');
      setActiveAlertCount(res.activeAlertCount ?? 0);
      setItems(res.recommendations);
    } catch (err) {
      onNotify('error', err instanceof ApiError ? err.message : 'Failed to load recommendations.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadRecommendations();
  }, [loadRecommendations, refreshKey]);

  const activeRec = items.find((r) => r.aqi_category === currentCategory) ?? items[0] ?? null;
  const activeMeta = AQI_CATEGORY_META[currentCategory];
  const dominantGuide = POLLUTANT_GUIDANCE[dominantPollutant] ?? POLLUTANT_GUIDANCE.PM2_5;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Actionable Health &amp; Environmental Recommendations
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Guidance dynamically matched to live Bengaluru AQI levels, dominant pollutant, and
            active alerts.
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
          <Info className="h-3.5 w-3.5" />
          General Informational Advice (Not Medical Diagnosis)
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          Loading CPCB recommendations...
        </div>
      ) : (
        <>
          {/* Highlighted Active Guidance */}
          {activeRec && (
            <div className="rounded-xl border border-emerald-200 bg-white p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-emerald-800 uppercase">
                    <HeartPulse className="h-4 w-4" />
                    <span>Active Citywide Advisory</span>
                    {activeAlertCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-red-700 normal-case">
                        · <AlertCircle className="h-3.5 w-3.5" />
                        {activeAlertCount} Active Alert{activeAlertCount === 1 ? '' : 's'}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1.5 font-display text-lg font-semibold text-slate-900">
                    {activeRec.headline}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">{activeMeta.healthDescription}</p>
                </div>
                <div className="text-right">
                  <div
                    className="font-mono text-3xl font-bold tabular-nums"
                    style={{ color: activeMeta.color }}
                  >
                    AQI {cityAqi}
                  </div>
                  <div className="text-xs font-semibold" style={{ color: activeMeta.color }}>
                    {activeMeta.label} ({activeRec.min_aqi}–{activeRec.max_aqi})
                  </div>
                </div>
              </div>

              {/* Dominant Pollutant Targeted Guidance */}
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                  <Wind className="h-4 w-4 text-emerald-800" />
                  <span>
                    Current Dominant Pollutant: {POLLUTANT_META[dominantPollutant].label} —{' '}
                    {dominantGuide.title}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-1 gap-3 text-xs text-slate-600 md:grid-cols-2">
                  <div>
                    <strong className="text-slate-800">Typical Local Sources:</strong>{' '}
                    {dominantGuide.primarySource}
                  </div>
                  <div>
                    <strong className="text-slate-800">Targeted Precaution:</strong>{' '}
                    {dominantGuide.protectiveStep}
                  </div>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 md:grid-cols-2 lg:grid-cols-3">
                <div>
                  <div className="text-xs font-semibold text-slate-900">Outdoor Activity</div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {activeRec.outdoor_activity}
                  </p>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-900">Mask Recommendation</div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {activeRec.mask_guidance}
                  </p>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-900">Windows &amp; Ventilation</div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {activeRec.ventilation_advice}
                  </p>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-900">Sensitive Groups</div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {activeRec.sensitive_groups_advice}
                  </p>
                </div>
                <div className="md:col-span-2">
                  <div className="text-xs font-semibold text-slate-900">
                    Municipal &amp; Environmental Mitigation (SDG 11 &amp; 13)
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {activeRec.environmental_action}
                  </p>
                </div>
              </div>

              <p className="mt-4 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                Disclaimer: {activeRec.disclaimer}
              </p>
            </div>
          )}

          {/* Full 6-Tier CPCB Matrix */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {items.map((rec) => {
              const meta = AQI_CATEGORY_META[rec.aqi_category];
              const isCurrent = rec.aqi_category === currentCategory;
              return (
                <div
                  key={rec.id}
                  className={`rounded-xl border bg-white p-5 ${
                    isCurrent ? 'border-emerald-700' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold" style={{ color: meta.color }}>
                      {meta.label} · AQI {rec.min_aqi}–{rec.max_aqi}
                    </span>
                    {isCurrent && (
                      <span className="font-semibold text-emerald-800">Current Level</span>
                    )}
                  </div>
                  <h4 className="mt-1.5 font-display text-sm font-semibold text-slate-900">
                    {rec.headline}
                  </h4>
                  <div className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600">
                    <p>
                      <strong className="text-slate-800">Activity:</strong> {rec.outdoor_activity}
                    </p>
                    <p>
                      <strong className="text-slate-800">Mask:</strong> {rec.mask_guidance}
                    </p>
                    <p>
                      <strong className="text-slate-800">Ventilation:</strong>{' '}
                      {rec.ventilation_advice}
                    </p>
                    <p>
                      <strong className="text-slate-800">Sensitive Groups:</strong>{' '}
                      {rec.sensitive_groups_advice}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

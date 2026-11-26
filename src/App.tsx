/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Cpu,
  Database,
  FileBarChart2,
  HeartPulse,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Radio,
  ShieldCheck,
  Wind,
  X,
} from 'lucide-react';
import type {
  AppDataMode,
  AuthStatusResponse,
  AuthUser,
  HealthResponse,
  NavSection,
  StationRecord,
} from './types/aeroguard';
import { api, setAuthToken } from './lib/apiClient';
import { DashboardSection } from './components/DashboardSection';
import { StationsSection } from './components/StationsSection';
import { SensorsSection } from './components/SensorsSection';
import { ReadingsSection } from './components/ReadingsSection';
import { AlertsSection } from './components/AlertsSection';
import { AnalyticsSection } from './components/AnalyticsSection';
import { RecommendationsSection } from './components/RecommendationsSection';
import { SimulationSection } from './components/SimulationSection';
import { ReportsSection } from './components/ReportsSection';
import { DatabaseErrorPanel } from './components/DatabaseErrorPanel';
import { AuthModal } from './components/AuthModal';

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'DASHBOARD', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'STATIONS', label: 'Stations', icon: MapPin },
  { id: 'SENSORS', label: 'Sensors', icon: Cpu },
  { id: 'READINGS', label: 'Readings', icon: Activity },
  { id: 'ALERTS', label: 'Alerts', icon: Bell },
  { id: 'ANALYTICS', label: 'Analytics & Hotspots', icon: BarChart3 },
  { id: 'RECOMMENDATIONS', label: 'Recommendations', icon: HeartPulse },
  { id: 'SIMULATION', label: 'Sensor Simulation', icon: Radio },
  { id: 'REPORTS', label: 'Reports & Audit', icon: FileBarChart2 },
];

export default function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [initializingDb, setInitializingDb] = useState(false);
  const [initMessage, setInitMessage] = useState<string | null>(null);

  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [stations, setStations] = useState<StationRecord[]>([]);
  const [activeSection, setActiveSection] = useState<NavSection>('DASHBOARD');
  const [selectedStationId, setSelectedStationId] = useState<number | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const checkHealthAndBootstrap = useCallback(async () => {
    setHealthLoading(true);
    try {
      const h = await api.getHealth();
      setHealth(h);
      if (h.database.connected && h.database.tablesReady) {
        const [stRes, authRes] = await Promise.all([api.getStations(), api.getAuthStatus()]);
        setStations(stRes.stations);
        setAuthStatus(authRes);
        if (authRes.user) setCurrentUser(authRes.user);
      }
    } catch {
      setHealth({
        status: 'degraded',
        mode: 'mysql',
        timestamp: new Date().toISOString(),
        database: {
          mode: 'mysql',
          configured: false,
          connected: false,
          missingVars: ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'],
          host: null,
          port: null,
          database: null,
          error: 'Could not reach Express backend /api/health.',
          tablesReady: false,
          serverVersion: null,
        },
        simulation: {
          running: false,
          scenario: 'NORMAL',
          intervalSec: 6,
          stationId: null,
          generatedCount: 0,
          lastError: null,
          lastRunAt: null,
        },
      });
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    void checkHealthAndBootstrap();
  }, [checkHealthAndBootstrap]);

  const handleDataMutated = useCallback(() => {
    setRefreshKey((k) => k + 1);
    api
      .getStations()
      .then((res) => setStations(res.stations))
      .catch(() => {
        // handled by active section
      });
  }, []);

  async function handleRetryDbInit() {
    setInitializingDb(true);
    setInitMessage(null);
    try {
      const res = await api.initDatabase();
      setInitMessage(res.message);
      await checkHealthAndBootstrap();
      if (res.success) {
        showToast('success', res.message);
      } else {
        showToast('error', res.message);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Database initialization failed.';
      setInitMessage(msg);
      showToast('error', msg);
      await checkHealthAndBootstrap();
    } finally {
      setInitializingDb(false);
    }
  }

  function handleSignOut() {
    setAuthToken(null);
    setCurrentUser(null);
    showToast('success', 'Signed out. Read-only viewing remains available.');
  }

  const dataMode: AppDataMode = health?.mode ?? health?.database.mode ?? 'demo';
  const dbReady = Boolean(health?.database.connected && health?.database.tablesReady);
  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeSection) ?? NAV_ITEMS[0];

  return (
    <div className="flex min-h-screen bg-[#f6f8f7] text-slate-900">
      {/* Mobile Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/35 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-800 text-white">
              <Wind className="h-4 w-4" />
            </div>
            <div>
              <div className="font-display text-sm font-bold tracking-tight text-slate-900">
                AeroGuard
              </div>
              <div className="text-[11px] text-slate-500">
                {dataMode === 'demo' ? 'Bengaluru AQI · Demo Mode' : 'Bengaluru AQI · MySQL 8'}
              </div>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileNavOpen(false)}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={!dbReady}
                onClick={() => {
                  setActiveSection(item.id);
                  setMobileNavOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                  active && dbReady
                    ? 'bg-emerald-50 text-emerald-900'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 ${active && dbReady ? 'text-emerald-800' : 'text-slate-400'}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Auth Footer */}
        <div className="border-t border-slate-200 p-4">
          {currentUser ? (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-slate-900">
                  {currentUser.fullName}
                </div>
                <div className="flex items-center gap-1 text-[11px] text-emerald-700">
                  <ShieldCheck className="h-3 w-3" />
                  <span>{currentUser.role}</span>
                </div>
              </div>
              <button
                type="button"
                title="Sign out"
                onClick={handleSignOut}
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={!dbReady}
              onClick={() => setAuthModalOpen(true)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:border-emerald-700 hover:text-emerald-800 disabled:opacity-45"
            >
              <LogIn className="h-3.5 w-3.5" />
              {authStatus?.needsSetup ? 'Claim Admin Account' : 'Sign In for Write Access'}
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-medium text-slate-700">AeroGuard</span>
                <span>/</span>
                <span className="font-semibold text-slate-900">
                  {dbReady ? activeNavMeta.label : 'Database Connection'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px]">
                <Database
                  className={`h-3 w-3 ${
                    !dbReady
                      ? 'text-red-700'
                      : dataMode === 'demo'
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                  }`}
                />
                <span
                  className={
                    !dbReady
                      ? 'text-red-700'
                      : dataMode === 'demo'
                        ? 'text-amber-800'
                        : 'text-emerald-800'
                  }
                >
                  {!dbReady
                    ? 'MySQL 8 Not Connected — Check Local .env Configuration'
                    : dataMode === 'demo'
                      ? 'Preview Demo Mode (Isolated In-Memory Store · Configure Local MySQL 8 via .env)'
                      : `MySQL 8 Connected (${health?.database.database} · ${health?.database.serverVersion})`}
                </span>
              </div>
            </div>
          </div>

          {dbReady && !currentUser && (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900"
            >
              {authStatus?.needsSetup ? 'Claim Admin' : 'Sign In'}
            </button>
          )}
        </header>

        {/* Toast Notification */}
        {toast && (
          <div className="fixed right-4 bottom-4 z-50 max-w-md rounded-xl border bg-white px-4 py-3 text-xs font-medium shadow-lg">
            <div className="flex items-center justify-between gap-3">
              <span className={toast.type === 'error' ? 'text-red-800' : 'text-emerald-800'}>
                {toast.text}
              </span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {healthLoading ? (
            <div className="py-16 text-center text-sm text-slate-500">
              Checking Express API &amp; backend data engine...
            </div>
          ) : !dbReady && health ? (
            <DatabaseErrorPanel
              db={health.database}
              initializing={initializingDb}
              initMessage={initMessage}
              onRetryInit={() => void handleRetryDbInit()}
            />
          ) : (
            <>
              {activeSection === 'DASHBOARD' && (
                <DashboardSection
                  stations={stations}
                  dataMode={dataMode}
                  refreshKey={refreshKey}
                  onNavigate={setActiveSection}
                  onSelectStation={(id) => {
                    setSelectedStationId(id);
                    setActiveSection('STATIONS');
                  }}
                />
              )}

              {activeSection === 'STATIONS' && (
                <StationsSection
                  currentUser={currentUser}
                  initialSelectedStationId={selectedStationId}
                  refreshKey={refreshKey}
                  onDataMutated={handleDataMutated}
                  onRequireAuth={() => setAuthModalOpen(true)}
                  onNotify={showToast}
                />
              )}

              {activeSection === 'SENSORS' && (
                <SensorsSection
                  stations={stations}
                  currentUser={currentUser}
                  refreshKey={refreshKey}
                  onDataMutated={handleDataMutated}
                  onRequireAuth={() => setAuthModalOpen(true)}
                  onNotify={showToast}
                />
              )}

              {activeSection === 'READINGS' && (
                <ReadingsSection
                  stations={stations}
                  currentUser={currentUser}
                  refreshKey={refreshKey}
                  onDataMutated={handleDataMutated}
                  onRequireAuth={() => setAuthModalOpen(true)}
                  onNotify={showToast}
                />
              )}

              {activeSection === 'ALERTS' && (
                <AlertsSection
                  stations={stations}
                  currentUser={currentUser}
                  refreshKey={refreshKey}
                  onDataMutated={handleDataMutated}
                  onRequireAuth={() => setAuthModalOpen(true)}
                  onNotify={showToast}
                />
              )}

              {activeSection === 'ANALYTICS' && (
                <AnalyticsSection
                  stations={stations}
                  refreshKey={refreshKey}
                  onNotify={showToast}
                />
              )}

              {activeSection === 'RECOMMENDATIONS' && (
                <RecommendationsSection refreshKey={refreshKey} onNotify={showToast} />
              )}

              {activeSection === 'SIMULATION' && (
                <SimulationSection
                  stations={stations}
                  currentUser={currentUser}
                  refreshKey={refreshKey}
                  onDataMutated={handleDataMutated}
                  onRequireAuth={() => setAuthModalOpen(true)}
                  onNotify={showToast}
                />
              )}

              {activeSection === 'REPORTS' && (
                <ReportsSection
                  stations={stations}
                  currentUser={currentUser}
                  refreshKey={refreshKey}
                  onDataMutated={handleDataMutated}
                  onRequireAuth={() => setAuthModalOpen(true)}
                  onNotify={showToast}
                />
              )}
            </>
          )}
        </main>
      </div>

      <AuthModal
        open={authModalOpen}
        authStatus={authStatus}
        dataMode={dataMode}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(user) => {
          setCurrentUser(user);
          setAuthStatus((prev) =>
            prev ? { ...prev, authenticated: true, user, needsSetup: false } : prev
          );
          showToast('success', `Signed in as ${user.fullName} (${user.role}).`);
        }}
      />
    </div>
  );
}

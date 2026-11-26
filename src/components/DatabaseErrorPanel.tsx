import React from 'react';
import { AlertTriangle, Database, RefreshCw, Terminal } from 'lucide-react';
import type { DatabaseStatus } from '../types/aeroguard';

interface DatabaseErrorPanelProps {
  db: DatabaseStatus;
  initializing: boolean;
  initMessage: string | null;
  onRetryInit: () => void;
}

export const DatabaseErrorPanel: React.FC<DatabaseErrorPanelProps> = ({
  db,
  initializing,
  initMessage,
  onRetryInit,
}) => {
  return (
    <div className="mx-auto max-w-3xl space-y-6 py-8">
      <div className="rounded-2xl border border-red-200 bg-white p-6 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-700">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              MySQL 8 Database Connection Required
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              AeroGuard is running in strict <strong className="text-slate-900">MySQL Mode</strong>{' '}
              (<code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">DB_MODE=mysql</code>)
              and will not silently fall back to demo data. Configure your local MySQL 8 server in{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">.env</code> and
              retry initialization.
            </p>
          </div>
        </div>

        {/* Diagnostics */}
        <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-3">
          <div>
            <div className="text-slate-500">Target Host</div>
            <div className="mt-0.5 font-mono font-semibold text-slate-900">
              {db.host ? `${db.host}:${db.port ?? 3306}` : 'Not configured'}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Database Schema</div>
            <div className="mt-0.5 font-mono font-semibold text-slate-900">
              {db.database ?? 'Not configured'}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Tables Status</div>
            <div className="mt-0.5 font-mono font-semibold text-red-700">
              {db.connected ? (db.tablesReady ? 'Ready' : 'Not Initialized') : 'Disconnected'}
            </div>
          </div>
        </div>

        {db.missingVars.length > 0 && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 text-xs text-amber-900">
            <div className="font-semibold">Missing Server Environment Variables:</div>
            <div className="mt-1 font-mono">{db.missingVars.join(', ')}</div>
          </div>
        )}

        {db.error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50/60 p-3.5 text-xs text-red-900">
            <div className="font-semibold">MySQL Diagnostic Message</div>
            <div className="mt-1 font-mono break-words">{db.error}</div>
          </div>
        )}

        {initMessage && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
            {initMessage}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={initializing}
            onClick={onRetryInit}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${initializing ? 'animate-spin' : ''}`} />
            {initializing ? 'Connecting & Initializing MySQL...' : 'Retry Connect & Initialize MySQL'}
          </button>
        </div>
      </div>

      {/* Local MySQL 8 Setup Checklist */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Terminal className="h-4 w-4 text-emerald-800" />
          Local MySQL 8 Setup Checklist
        </div>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-xs leading-relaxed text-slate-600">
          <li>
            Ensure the MySQL 8 service (e.g., <code className="font-mono text-slate-800">MySQL80</code>)
            is running locally on port <code className="font-mono text-slate-800">3306</code>.
          </li>
          <li>
            Copy <code className="font-mono text-slate-800">.env.example</code> to{' '}
            <code className="font-mono text-slate-800">.env</code> in the project root and set{' '}
            <code className="font-mono text-slate-800">DB_HOST</code>,{' '}
            <code className="font-mono text-slate-800">DB_PORT</code>,{' '}
            <code className="font-mono text-slate-800">DB_NAME</code>,{' '}
            <code className="font-mono text-slate-800">DB_USER</code>, and{' '}
            <code className="font-mono text-slate-800">DB_PASSWORD</code>.
          </li>
          <li>
            Run <code className="font-mono text-slate-800">npm run db:init</code> in your terminal to
            create the <code className="font-mono text-slate-800">aeroguard_db</code> schema and
            seed initial Bengaluru monitoring data, or click{' '}
            <strong>Retry Connect &amp; Initialize MySQL</strong> above.
          </li>
          <li>
            Restart <code className="font-mono text-slate-800">npm run dev</code> after updating{' '}
            <code className="font-mono text-slate-800">.env</code> so the server loads the new
            environment values.
          </li>
        </ol>
        <div className="mt-4 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
          <Database className="h-3.5 w-3.5 text-slate-400" />
          Database credentials are read exclusively on the Node.js backend from server environment
          variables and are never stored in browser code.
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';
import type { AppDataMode, AuthStatusResponse, AuthUser } from '../types/aeroguard';
import { api, ApiError, setAuthToken } from '../lib/apiClient';

interface AuthModalProps {
  open: boolean;
  authStatus: AuthStatusResponse | null;
  dataMode?: AppDataMode;
  onClose: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  authStatus,
  dataMode = 'mysql',
  onClose,
  onAuthenticated,
}) => {
  const needsSetup = Boolean(authStatus?.needsSetup);

  const [username, setUsername] = useState('admin');
  const [fullName, setFullName] = useState('Bengaluru Air Quality Admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = needsSetup
        ? await api.setupAdmin({
            username: username.trim(),
            fullName: fullName.trim(),
            email: email.trim() || undefined,
            password,
          })
        : await api.login({ username: username.trim(), password });

      setAuthToken(res.token);
      setPassword('');
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-800 text-white">
              {needsSetup ? <ShieldCheck className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            </div>
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                {needsSetup ? 'Claim Administrator Account' : 'Sign In to AeroGuard'}
              </h3>
              <p className="text-xs text-slate-500">
                {needsSetup
                  ? dataMode === 'demo'
                    ? 'Preview Demo setup: set a session administrator password to test write operations.'
                    : 'First-run setup: set your administrator password in MySQL 8.'
                  : 'Authenticate to create, edit, delete, or simulate records.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700">Username</label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
          </div>

          {needsSetup && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Email (optional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700">
              {needsSetup ? 'Choose Password (min 8 chars)' : 'Password'}
            </label>
            <input
              type="password"
              required
              minLength={needsSetup ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
          </div>

          {error && <p className="text-xs font-medium text-red-700">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-emerald-800 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-900 disabled:opacity-50"
          >
            {busy
              ? 'Verifying...'
              : needsSetup
                ? 'Create Admin & Sign In'
                : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
};

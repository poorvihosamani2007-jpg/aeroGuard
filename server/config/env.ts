import dotenv from 'dotenv';

dotenv.config();

export type AppDataMode = 'mysql' | 'demo';

export interface MySqlEnvConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  ssl: boolean;
}

export const REQUIRED_MYSQL_VARS = [
  'DB_HOST',
  'DB_PORT',
  'DB_NAME',
  'DB_USER',
  'DB_PASSWORD',
] as const;

/**
 * Determines whether the backend runs in Real MySQL Mode or isolated Preview Demo Mode.
 *
 * - DB_MODE=mysql  -> Strictly Real MySQL Mode (never falls back to demo data).
 * - DB_MODE=demo   -> Isolated in-memory Demo Mode for preview/evaluation.
 * - DB_MODE unset  -> Uses Real MySQL Mode if DB_HOST is configured; otherwise uses
 *                     Demo Mode so cloud previews work immediately without requiring credentials.
 */
export function getAppDataMode(): AppDataMode {
  const explicit = String(process.env.DB_MODE ?? '').trim().toLowerCase();
  if (explicit === 'mysql') return 'mysql';
  if (explicit === 'demo') return 'demo';

  // Auto-detect: local setups define DB_HOST in .env
  const dbHost = process.env.DB_HOST?.trim();
  if (dbHost) return 'mysql';

  return 'demo';
}

function resolveSsl(): boolean {
  const raw = String(process.env.DB_SSL ?? process.env.MYSQL_SSL ?? '')
    .trim()
    .toLowerCase();
  return raw === 'true' || raw === '1' || raw === 'require';
}

export function getMissingMySqlVars(): string[] {
  const host = process.env.DB_HOST?.trim() || process.env.MYSQL_HOST?.trim() || '';
  const port = process.env.DB_PORT?.trim() || process.env.MYSQL_PORT?.trim() || '';
  const database = process.env.DB_NAME?.trim() || process.env.MYSQL_DATABASE?.trim() || '';
  const user = process.env.DB_USER?.trim() || process.env.MYSQL_USER?.trim() || '';
  const password = process.env.DB_PASSWORD ?? process.env.MYSQL_PASSWORD ?? '';

  const missing: string[] = [];
  if (!host) missing.push('DB_HOST');
  if (!port) missing.push('DB_PORT');
  if (!database) missing.push('DB_NAME');
  if (!user) missing.push('DB_USER');
  if (!password) missing.push('DB_PASSWORD');
  return missing;
}

export function getMySqlConfig(): MySqlEnvConfig | null {
  const host = process.env.DB_HOST?.trim() || process.env.MYSQL_HOST?.trim() || '';
  const rawPort = process.env.DB_PORT?.trim() || process.env.MYSQL_PORT?.trim() || '3306';
  const database = process.env.DB_NAME?.trim() || process.env.MYSQL_DATABASE?.trim() || '';
  const user = process.env.DB_USER?.trim() || process.env.MYSQL_USER?.trim() || '';
  const password = process.env.DB_PASSWORD ?? process.env.MYSQL_PASSWORD ?? '';

  if (!host || !database || !user || !password) {
    return null;
  }

  const parsedPort = Number(rawPort);
  return {
    host,
    port: Number.isFinite(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : 3306,
    database,
    user,
    password,
    ssl: resolveSsl(),
  };
}

export function getServerPort(): number {
  const port = Number(process.env.PORT ?? 3000);
  return Number.isFinite(port) && port > 0 ? port : 3000;
}

export function getAdminEnvPassword(): string | null {
  const val = process.env.ADMIN_PASSWORD;
  return val && val.trim().length > 0 ? val.trim() : null;
}

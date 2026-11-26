import mysql from 'mysql2/promise';
import { getAppDataMode, getMissingMySqlVars, getMySqlConfig, type AppDataMode } from '../config/env';

let pool: mysql.Pool | null = null;
let lastConnectionError: string | null = null;

export interface DatabaseStatus {
  mode: AppDataMode;
  configured: boolean;
  connected: boolean;
  missingVars: string[];
  host: string | null;
  port: number | null;
  database: string | null;
  error: string | null;
  tablesReady: boolean;
  serverVersion: string | null;
}

function buildPool(cfg: NonNullable<ReturnType<typeof getMySqlConfig>>): mysql.Pool {
  return mysql.createPool({
    host: cfg.host,
    port: cfg.port,
    database: cfg.database,
    user: cfg.user,
    password: cfg.password,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    connectTimeout: 10000,
    timezone: 'Z',
    dateStrings: false,
    ...(cfg.ssl ? { ssl: { rejectUnauthorized: false } } : {}),
  });
}

export function getPool(): mysql.Pool {
  const cfg = getMySqlConfig();
  if (!cfg) {
    const missing = getMissingMySqlVars();
    throw new Error(
      `MySQL is not configured. Missing server environment variables: ${missing.join(', ')}`
    );
  }
  if (!pool) {
    pool = buildPool(cfg);
  }
  return pool;
}

export async function resetPool(): Promise<void> {
  if (pool) {
    try {
      await pool.end();
    } catch {
      // ignore pool close errors
    }
    pool = null;
  }
}

export async function withTransaction<T>(
  work: (conn: mysql.PoolConnection) => Promise<T>
): Promise<T> {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (err) {
    try {
      await conn.rollback();
    } catch {
      // ignore rollback errors
    }
    throw err;
  } finally {
    conn.release();
  }
}

export function sanitizeDbError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  const secrets = [process.env.DB_PASSWORD, process.env.MYSQL_PASSWORD];
  let safe = message;
  for (const s of secrets) {
    if (s && s.length > 0) {
      safe = safe.split(s).join('***');
    }
  }
  return safe;
}

export async function checkDatabaseHealth(): Promise<DatabaseStatus> {
  const mode = getAppDataMode();

  if (mode === 'demo') {
    return {
      mode: 'demo',
      configured: true,
      connected: true,
      missingVars: [],
      host: 'in-memory',
      port: null,
      database: 'aeroguard_demo',
      error: null,
      tablesReady: true,
      serverVersion: 'Preview Demo Engine (In-Memory)',
    };
  }

  const missing = getMissingMySqlVars();
  const cfg = getMySqlConfig();
  if (!cfg) {
    return {
      mode: 'mysql',
      configured: false,
      connected: false,
      missingVars: missing,
      host: null,
      port: null,
      database: null,
      error: `Missing required MySQL environment variables in .env: ${missing.join(', ')}`,
      tablesReady: false,
      serverVersion: null,
    };
  }

  try {
    const activePool = getPool();
    const [rows] = await activePool.query<mysql.RowDataPacket[]>('SELECT VERSION() AS version');
    const version = String(rows[0]?.version ?? 'MySQL 8');

    const [tables] = await activePool.query<mysql.RowDataPacket[]>(
      `SELECT TABLE_NAME FROM information_schema.TABLES
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME IN (
         'monitoring_stations','sensors','pollution_readings','alerts','users','recommendations','audit_logs','app_settings'
       )`,
      [cfg.database]
    );
    lastConnectionError = null;
    return {
      mode: 'mysql',
      configured: true,
      connected: true,
      missingVars: [],
      host: cfg.host,
      port: cfg.port,
      database: cfg.database,
      error: null,
      tablesReady: tables.length >= 8,
      serverVersion: version,
    };
  } catch (err) {
    const safeError = sanitizeDbError(err);
    lastConnectionError = safeError;
    return {
      mode: 'mysql',
      configured: true,
      connected: false,
      missingVars: [],
      host: cfg.host,
      port: cfg.port,
      database: cfg.database,
      error: safeError,
      tablesReady: false,
      serverVersion: null,
    };
  }
}

export function getLastConnectionError(): string | null {
  return lastConnectionError;
}

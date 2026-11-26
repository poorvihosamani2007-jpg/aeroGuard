import { getAppDataMode } from '../config/env';
import { initializeDatabase } from './init';
import { checkDatabaseHealth, resetPool } from './pool';

async function main() {
  const mode = getAppDataMode();
  if (mode !== 'mysql') {
    console.log(
      '[AeroGuard db:init] Current DB_MODE is "demo". Set DB_MODE=mysql and configure DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD in .env to initialize MySQL 8.'
    );
    process.exit(0);
  }

  console.log('[AeroGuard db:init] Connecting to MySQL 8 and verifying schema...');
  const result = await initializeDatabase();
  const health = await checkDatabaseHealth();
  await resetPool();

  if (!result.success || !health.connected) {
    console.error(`[AeroGuard db:init] FAILED: ${result.message}`);
    if (health.error) {
      console.error(`[AeroGuard db:init] Details: ${health.error}`);
    }
    process.exit(1);
  }

  console.log(`[AeroGuard db:init] SUCCESS: ${result.message}`);
  console.log(
    `[AeroGuard db:init] Connected to ${health.host}:${health.port}/${health.database} (${health.serverVersion}), tablesReady=${health.tablesReady}`
  );
}

void main();

import { getAppDataMode } from '../config/env';
import type { AeroGuardRepository } from './repository';
import { MySqlRepository } from './mysqlRepository';
import { DemoRepository } from './demoRepository';

const mysqlRepo = new MySqlRepository();
const demoRepo = new DemoRepository();

/**
 * Strictly separates Real MySQL Mode from Preview Demo Mode.
 * Never falls back from MySQL to Demo if DB_MODE=mysql or DB_HOST is configured.
 */
export function getRepository(): AeroGuardRepository {
  return getAppDataMode() === 'demo' ? demoRepo : mysqlRepo;
}

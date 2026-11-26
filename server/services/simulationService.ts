import { getRepository } from '../db/getRepository';
import { sanitizeDbError } from '../db/pool';
import {
  generateBengaluruSimulatedPollutants,
  type SimulationScenario,
} from './aqiService';

export interface SimulationStatus {
  running: boolean;
  scenario: SimulationScenario;
  intervalSec: number;
  stationId: number | null;
  generatedCount: number;
  lastError: string | null;
  lastRunAt: string | null;
}

class ServerSimulationManager {
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private scenario: SimulationScenario = 'NORMAL';
  private intervalSec = 6;
  private stationId: number | null = null;
  private generatedCount = 0;
  private lastError: string | null = null;
  private lastRunAt: string | null = null;
  private actorUsername = 'simulator';
  private actorRole = 'OPERATOR';

  getStatus(): SimulationStatus {
    return {
      running: this.running,
      scenario: this.scenario,
      intervalSec: this.intervalSec,
      stationId: this.stationId,
      generatedCount: this.generatedCount,
      lastError: this.lastError,
      lastRunAt: this.lastRunAt,
    };
  }

  async generateOnce(params: {
    scenario: SimulationScenario;
    stationId?: number | null;
    actorUsername: string;
    actorRole: string;
  }): Promise<{
    reading: Record<string, unknown>;
    alert: Record<string, unknown> | null;
  }> {
    const repo = getRepository();
    const targetStation = await repo.pickSimulationStation(params.stationId);

    if (!targetStation) {
      throw new Error('No monitoring stations available to simulate.');
    }

    const pollutants = generateBengaluruSimulatedPollutants(
      params.scenario,
      targetStation.zone || 'Traffic Corridor'
    );

    const created = await repo.createReadingWithAlert({
      stationId: targetStation.id,
      ...pollutants,
      dataSource: 'SIMULATED',
      recordedBy: `Simulator (${params.scenario})`,
      actorUsername: params.actorUsername,
      actorRole: params.actorRole,
    });

    this.generatedCount += 1;
    this.lastRunAt = new Date().toISOString();
    this.lastError = null;
    return created;
  }

  start(params: {
    scenario: SimulationScenario;
    intervalSec: number;
    stationId?: number | null;
    actorUsername: string;
    actorRole: string;
  }): SimulationStatus {
    this.stop();
    this.scenario = params.scenario;
    this.intervalSec = Math.max(3, Math.min(60, Math.round(params.intervalSec)));
    this.stationId = params.stationId ?? null;
    this.actorUsername = params.actorUsername;
    this.actorRole = params.actorRole;
    this.running = true;
    this.lastError = null;

    this.timer = setInterval(() => {
      void this.generateOnce({
        scenario: this.scenario,
        stationId: this.stationId,
        actorUsername: this.actorUsername,
        actorRole: this.actorRole,
      }).catch((err) => {
        this.lastError = sanitizeDbError(err);
        this.stop();
      });
    }, this.intervalSec * 1000);

    return this.getStatus();
  }

  stop(): SimulationStatus {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.running = false;
    return this.getStatus();
  }
}

export const simulationManager = new ServerSimulationManager();

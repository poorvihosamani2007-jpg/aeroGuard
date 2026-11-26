export type PollutantType = 'PM2_5' | 'PM10' | 'NO2' | 'SO2' | 'CO' | 'O3';

export type AQICategory =
  | 'GOOD'
  | 'SATISFACTORY'
  | 'MODERATE'
  | 'POOR'
  | 'VERY_POOR'
  | 'SEVERE';

export type AlertSeverity = 'MODERATE' | 'POOR' | 'VERY_POOR' | 'SEVERE';

export type SimulationScenario = 'NORMAL' | 'RUSH_HOUR' | 'POLLUTION_EVENT';

export interface PollutantInput {
  pm25: number;
  pm10: number;
  no2: number;
  so2: number;
  co: number;
  o3: number;
  temperature: number;
  humidity: number;
}

export interface AqiCalculationResult {
  overallAqi: number;
  category: AQICategory;
  dominantPollutant: PollutantType;
  severity: AlertSeverity | null;
  subIndices: Record<PollutantType, number>;
}

export const POLLUTANT_LIMITS: Record<PollutantType, { label: string; unit: string; max: number }> = {
  PM2_5: { label: 'PM2.5', unit: 'ug/m3', max: 1000 },
  PM10: { label: 'PM10', unit: 'ug/m3', max: 1200 },
  NO2: { label: 'NO2', unit: 'ug/m3', max: 1000 },
  SO2: { label: 'SO2', unit: 'ug/m3', max: 3000 },
  CO: { label: 'CO', unit: 'mg/m3', max: 100 },
  O3: { label: 'O3', unit: 'ug/m3', max: 1500 },
};

const BREAKPOINTS: Record<PollutantType, [number, number, number, number][]> = {
  PM2_5: [
    [0, 30, 0, 50],
    [30, 60, 51, 100],
    [60, 90, 101, 200],
    [90, 120, 201, 300],
    [120, 250, 301, 400],
    [250, 500, 401, 500],
  ],
  PM10: [
    [0, 50, 0, 50],
    [50, 100, 51, 100],
    [100, 250, 101, 200],
    [250, 350, 201, 300],
    [350, 430, 301, 400],
    [430, 600, 401, 500],
  ],
  NO2: [
    [0, 40, 0, 50],
    [40, 80, 51, 100],
    [80, 180, 101, 200],
    [180, 280, 201, 300],
    [280, 400, 301, 400],
    [400, 600, 401, 500],
  ],
  SO2: [
    [0, 40, 0, 50],
    [40, 80, 51, 100],
    [80, 380, 101, 200],
    [380, 800, 201, 300],
    [800, 1600, 301, 400],
    [1600, 2400, 401, 500],
  ],
  CO: [
    [0, 1.0, 0, 50],
    [1.0, 2.0, 51, 100],
    [2.0, 10.0, 101, 200],
    [10.0, 17.0, 201, 300],
    [17.0, 34.0, 301, 400],
    [34.0, 50.0, 401, 500],
  ],
  O3: [
    [0, 50, 0, 50],
    [50, 100, 51, 100],
    [100, 168, 101, 200],
    [168, 208, 201, 300],
    [208, 748, 301, 400],
    [748, 1000, 401, 500],
  ],
};

export function calculateSubIndex(pollutant: PollutantType, concentration: number): number {
  if (concentration <= 0) return 0;
  for (const [cLow, cHigh, iLow, iHigh] of BREAKPOINTS[pollutant]) {
    if (concentration >= cLow && concentration <= cHigh) {
      const value = ((iHigh - iLow) / (cHigh - cLow)) * (concentration - cLow) + iLow;
      return Math.round(value);
    }
  }
  return 500;
}

export function categoryFromAqi(aqi: number): AQICategory {
  if (aqi <= 50) return 'GOOD';
  if (aqi <= 100) return 'SATISFACTORY';
  if (aqi <= 200) return 'MODERATE';
  if (aqi <= 300) return 'POOR';
  if (aqi <= 400) return 'VERY_POOR';
  return 'SEVERE';
}

export function alertSeverityFromAqi(aqi: number, threshold = 150): AlertSeverity | null {
  if (aqi < threshold) return null;
  if (aqi >= 401) return 'SEVERE';
  if (aqi >= 301) return 'VERY_POOR';
  if (aqi >= 201) return 'POOR';
  return 'MODERATE';
}

export function calculateAqi(
  values: Pick<PollutantInput, 'pm25' | 'pm10' | 'no2' | 'so2' | 'co' | 'o3'>,
  alertThreshold = 150
): AqiCalculationResult {
  const map: Record<PollutantType, number> = {
    PM2_5: values.pm25,
    PM10: values.pm10,
    NO2: values.no2,
    SO2: values.so2,
    CO: values.co,
    O3: values.o3,
  };

  let overallAqi = 0;
  let dominantPollutant: PollutantType = 'PM2_5';
  const subIndices: Record<PollutantType, number> = {
    PM2_5: 0,
    PM10: 0,
    NO2: 0,
    SO2: 0,
    CO: 0,
    O3: 0,
  };

  for (const key of Object.keys(map) as PollutantType[]) {
    const sub = calculateSubIndex(key, map[key]);
    subIndices[key] = sub;
    if (sub >= overallAqi) {
      overallAqi = sub;
      dominantPollutant = key;
    }
  }

  return {
    overallAqi,
    category: categoryFromAqi(overallAqi),
    dominantPollutant,
    severity: alertSeverityFromAqi(overallAqi, alertThreshold),
    subIndices,
  };
}

export function validateReadingPayload(input: Partial<PollutantInput>): string | null {
  const checks: [PollutantType, unknown][] = [
    ['PM2_5', input.pm25],
    ['PM10', input.pm10],
    ['NO2', input.no2],
    ['SO2', input.so2],
    ['CO', input.co],
    ['O3', input.o3],
  ];

  for (const [p, raw] of checks) {
    const v = Number(raw);
    if (raw === undefined || raw === null || Number.isNaN(v) || !Number.isFinite(v)) {
      return `${POLLUTANT_LIMITS[p].label} must be a valid finite number.`;
    }
    if (v < 0) return `${POLLUTANT_LIMITS[p].label} cannot be negative.`;
    if (v > POLLUTANT_LIMITS[p].max) {
      return `${POLLUTANT_LIMITS[p].label} cannot exceed ${POLLUTANT_LIMITS[p].max} ${POLLUTANT_LIMITS[p].unit}.`;
    }
  }

  const temp = Number(input.temperature);
  if (input.temperature === undefined || Number.isNaN(temp) || temp < -50 || temp > 70) {
    return 'Temperature must be between -50 C and 70 C.';
  }
  const hum = Number(input.humidity);
  if (input.humidity === undefined || Number.isNaN(hum) || hum < 0 || hum > 100) {
    return 'Humidity must be between 0% and 100%.';
  }
  return null;
}

export function generateBengaluruSimulatedPollutants(
  scenario: SimulationScenario,
  zone = 'Traffic Corridor'
): PollutantInput {
  const zoneBias =
    zone.toLowerCase().includes('green')
      ? 0.58
      : zone.toLowerCase().includes('residential')
        ? 0.78
        : zone.toLowerCase().includes('industrial')
          ? 1.15
          : 1.05;
  const scenarioMult =
    scenario === 'NORMAL' ? 1.0 : scenario === 'RUSH_HOUR' ? 1.9 : 3.2;
  const mult = zoneBias * scenarioMult;
  const rand = (min: number, max: number) => min + Math.random() * (max - min);
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const r2 = (n: number) => Math.round(n * 100) / 100;

  return {
    pm25: Math.min(900, Math.max(4, r1(rand(22, 54) * mult))),
    pm10: Math.min(1100, Math.max(8, r1(rand(42, 98) * mult))),
    no2: Math.min(900, Math.max(5, r1(rand(24, 68) * mult))),
    so2: Math.min(2400, Math.max(3, r1(rand(10, 42) * mult))),
    co: Math.min(50, Math.max(0.2, r2(rand(0.6, 2.3) * mult))),
    o3: Math.min(1000, Math.max(8, r1(rand(24, 68) * mult))),
    temperature: r1(rand(21.5, 33.4)),
    humidity: r1(rand(42.0, 78.0)),
  };
}

export function formatCategoryLabel(category: AQICategory): string {
  switch (category) {
    case 'GOOD':
      return 'Good';
    case 'SATISFACTORY':
      return 'Satisfactory';
    case 'MODERATE':
      return 'Moderate';
    case 'POOR':
      return 'Poor';
    case 'VERY_POOR':
      return 'Very Poor';
    case 'SEVERE':
      return 'Severe';
  }
}

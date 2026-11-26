import type {
  AQICategory,
  AlertSeverity,
  PollutantType,
} from '../types/aeroguard';

export const POLLUTANT_META: Record<
  PollutantType,
  { label: string; unit: string; maxValid: number }
> = {
  PM2_5: { label: 'PM2.5', unit: 'ug/m3', maxValid: 1000 },
  PM10: { label: 'PM10', unit: 'ug/m3', maxValid: 1200 },
  NO2: { label: 'NO2', unit: 'ug/m3', maxValid: 1000 },
  SO2: { label: 'SO2', unit: 'ug/m3', maxValid: 3000 },
  CO: { label: 'CO', unit: 'mg/m3', maxValid: 100 },
  O3: { label: 'O3', unit: 'ug/m3', maxValid: 1500 },
};

export const AQI_CATEGORY_META: Record<
  AQICategory,
  { label: string; color: string; range: string; healthDescription: string }
> = {
  GOOD: {
    label: 'Good',
    color: '#15803D',
    range: '0–50',
    healthDescription: 'Minimal health impact; air quality is clean and safe for all groups.',
  },
  SATISFACTORY: {
    label: 'Satisfactory',
    color: '#4D7C0F',
    range: '51–100',
    healthDescription: 'Minor breathing discomfort possible for unusually sensitive people.',
  },
  MODERATE: {
    label: 'Moderate',
    color: '#B45309',
    range: '101–200',
    healthDescription: 'Breathing discomfort for people with asthma, lung, or heart conditions.',
  },
  POOR: {
    label: 'Poor',
    color: '#C2410C',
    range: '201–300',
    healthDescription: 'Breathing discomfort on prolonged outdoor exposure for most people.',
  },
  VERY_POOR: {
    label: 'Very Poor',
    color: '#B91C1C',
    range: '301–400',
    healthDescription: 'Respiratory illness risk on prolonged exposure; limit outdoor activity.',
  },
  SEVERE: {
    label: 'Severe',
    color: '#7F1D1D',
    range: '401–500',
    healthDescription: 'Health emergency affecting healthy people and seriously impacting sensitive groups.',
  },
};

export const POLLUTANT_GUIDANCE: Record<
  PollutantType,
  { title: string; primarySource: string; protectiveStep: string }
> = {
  PM2_5: {
    title: 'Fine Particulate Matter (PM2.5)',
    primarySource: 'Diesel/petrol exhaust, biomass smoke, and secondary combustion aerosols.',
    protectiveStep: 'Use certified N95/KN95 respirators outdoors and run HEPA filtration indoors.',
  },
  PM10: {
    title: 'Coarse Particulate Matter (PM10)',
    primarySource: 'Road dust resuspension, metro/building construction, and dry industrial yards.',
    protectiveStep: 'Avoid dusty arterial corridors, wear eye/dust protection, and deploy water-mist dust suppression.',
  },
  NO2: {
    title: 'Nitrogen Dioxide (NO2)',
    primarySource: 'Dense vehicular traffic congestion and backup diesel generators.',
    protectiveStep: 'Avoid peak-hour roadside jogging; stagger commutes and reduce idling along traffic corridors.',
  },
  SO2: {
    title: 'Sulfur Dioxide (SO2)',
    primarySource: 'Industrial fuel combustion and heavy-duty transport emissions.',
    protectiveStep: 'Asthma-sensitive individuals should keep reliever inhalers accessible and stay indoors during plumes.',
  },
  CO: {
    title: 'Carbon Monoxide (CO)',
    primarySource: 'Incomplete vehicle combustion in congested junctions and enclosed parking.',
    protectiveStep: 'Avoid prolonged stays near idling queues; keep vehicle cabin air on recirculation mode in traffic.',
  },
  O3: {
    title: 'Ground-Level Ozone (O3)',
    primarySource: 'Photochemical reaction of NOx and VOCs under strong afternoon sunlight.',
    protectiveStep: 'Schedule strenuous outdoor workouts in early morning rather than hot afternoon hours.',
  },
};

export const SEVERITY_META: Record<AlertSeverity, { label: string; color: string }> = {
  MODERATE: { label: 'Moderate', color: '#B45309' },
  POOR: { label: 'Poor', color: '#C2410C' },
  VERY_POOR: { label: 'Very Poor', color: '#B91C1C' },
  SEVERE: { label: 'Severe', color: '#7F1D1D' },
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
  if (concentration <= 0 || Number.isNaN(concentration)) return 0;
  for (const [cLow, cHigh, iLow, iHigh] of BREAKPOINTS[pollutant]) {
    if (concentration >= cLow && concentration <= cHigh) {
      return Math.round(((iHigh - iLow) / (cHigh - cLow)) * (concentration - cLow) + iLow);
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

export function calculatePreviewAqi(values: {
  pm25: number;
  pm10: number;
  no2: number;
  so2: number;
  co: number;
  o3: number;
}) {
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
  for (const p of Object.keys(map) as PollutantType[]) {
    const sub = calculateSubIndex(p, map[p]);
    if (sub >= overallAqi) {
      overallAqi = sub;
      dominantPollutant = p;
    }
  }
  return {
    overallAqi,
    category: categoryFromAqi(overallAqi),
    dominantPollutant,
  };
}

export function formatShortDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateOnly(iso: string | null | undefined): string {
  if (!iso) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toISOString().slice(0, 10);
}

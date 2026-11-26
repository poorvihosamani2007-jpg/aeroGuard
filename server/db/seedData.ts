import type { AQICategory, PollutantType } from '../services/aqiService';

export interface SeedStation {
  code: string;
  name: string;
  area: string;
  zone: string;
  lat: number;
  lng: number;
  status: 'ONLINE' | 'MAINTENANCE' | 'OFFLINE';
  installed: string;
  desc: string;
}

export interface SeedSensor {
  stationCode: string;
  sensorCode: string;
  serialNumber: string;
  modelName: string;
  sensorType: 'PARTICULATE' | 'GAS' | 'MULTI_POLLUTANT';
  measuredPollutant: 'PM2_5' | 'PM10' | 'NO2' | 'SO2' | 'CO' | 'O3' | 'ALL';
  unit: string;
  status: 'ONLINE' | 'OFFLINE' | 'CALIBRATING' | 'FAULTY';
  batteryLevel: number;
  installed: string;
}

export interface SeedReadingSample {
  stationCode: string;
  pm25: number;
  pm10: number;
  no2: number;
  so2: number;
  co: number;
  o3: number;
  temperature: number;
  humidity: number;
  hoursBack: number;
}

export interface SeedRecommendation {
  aqi_category: AQICategory;
  min_aqi: number;
  max_aqi: number;
  headline: string;
  outdoor_activity: string;
  mask_guidance: string;
  ventilation_advice: string;
  sensitive_groups_advice: string;
  environmental_action: string;
  disclaimer: string;
}

export const DEFAULT_SETTINGS = {
  city_name: 'Bengaluru Metropolitan Network',
  alert_aqi_threshold: 150,
  hotspot_aqi_threshold: 150,
  simulation_interval_sec: 6,
};

export const SEED_RECOMMENDATIONS: SeedRecommendation[] = [
  {
    aqi_category: 'GOOD',
    min_aqi: 0,
    max_aqi: 50,
    headline: 'Clean Air — Safe for Outdoor Activities',
    outdoor_activity:
      'Outdoor walking, cycling, sports, and school athletics are safe across all locations.',
    mask_guidance: 'No respiratory mask needed for general outdoor travel.',
    ventilation_advice: 'Keep windows open to encourage fresh cross-ventilation indoors.',
    sensitive_groups_advice:
      'Minimal risk for children, elderly residents, and people with asthma.',
    environmental_action:
      'Continue green-belt upkeep, routine sensor calibration, and public transit promotion.',
    disclaimer:
      'General informational advice based on CPCB air quality guidelines; consult a healthcare professional for medical conditions.',
  },
  {
    aqi_category: 'SATISFACTORY',
    min_aqi: 51,
    max_aqi: 100,
    headline: 'Acceptable Air Quality — Minor Sensitivity Possible',
    outdoor_activity:
      'Normal outdoor activity is safe for almost everyone; avoid lingering next to congested junctions.',
    mask_guidance:
      'Optional lightweight mask only for highly sensitive commuters along arterial roads.',
    ventilation_advice: 'Natural ventilation is suitable during morning and evening hours.',
    sensitive_groups_advice:
      'Individuals with severe asthma or COPD should monitor for mild airway irritation.',
    environmental_action:
      'Encourage carpooling, electric buses, and no-idling enforcement at major signals.',
    disclaimer:
      'General informational advice based on CPCB air quality guidelines; consult a healthcare professional for medical conditions.',
  },
  {
    aqi_category: 'MODERATE',
    min_aqi: 101,
    max_aqi: 200,
    headline: 'Moderate Pollution — Caution Near High-Traffic Corridors',
    outdoor_activity:
      'Limit prolonged strenuous outdoor exercise near main roads during peak rush hours.',
    mask_guidance:
      'Consider wearing a fitted N95/FFP2 mask when commuting through congested corridors.',
    ventilation_advice:
      'Close roadside-facing windows during rush hour; ventilate during cleaner midday periods.',
    sensitive_groups_advice:
      'Children, older adults, and people with heart or lung disease should reduce prolonged outdoor exertion.',
    environmental_action:
      'Deploy anti-smog water misting near construction zones and manage signal congestion.',
    disclaimer:
      'General informational advice based on CPCB air quality guidelines; consult a healthcare professional for medical conditions.',
  },
  {
    aqi_category: 'POOR',
    min_aqi: 201,
    max_aqi: 300,
    headline: 'Poor Air Quality — Reduce Outdoor Exercise',
    outdoor_activity:
      'Avoid prolonged outdoor workouts; shift athletic training and outdoor events indoors.',
    mask_guidance: 'Wear a well-fitted N95 or N99 respirator when stepping outdoors.',
    ventilation_advice:
      'Keep doors and windows closed; operate HEPA air purifiers indoors if available.',
    sensitive_groups_advice:
      'Sensitive groups should remain indoors and keep prescribed rescue medication accessible.',
    environmental_action:
      'Restrict heavy diesel goods entry, enforce construction dust covers, and inspect industrial vents.',
    disclaimer:
      'General informational advice based on CPCB air quality guidelines; consult a healthcare professional for medical conditions.',
  },
  {
    aqi_category: 'VERY_POOR',
    min_aqi: 301,
    max_aqi: 400,
    headline: 'Very Poor Air Quality — Health Advisory Active',
    outdoor_activity:
      'Avoid outdoor exercise and unnecessary outdoor exposure across affected city zones.',
    mask_guidance:
      'N95/N99 masks strongly recommended for all outdoor travel and outdoor workers.',
    ventilation_advice:
      'Seal windows and doors; use recirculated indoor air with HEPA filtration.',
    sensitive_groups_advice:
      'High risk of respiratory aggravation; children, seniors, and cardiopulmonary patients must stay indoors.',
    environmental_action:
      'Issue municipal pollution alert, pause dust-generating roadwork, and restrict backup diesel generators.',
    disclaimer:
      'General informational advice based on CPCB air quality guidelines; consult a healthcare professional for medical conditions.',
  },
  {
    aqi_category: 'SEVERE',
    min_aqi: 401,
    max_aqi: 500,
    headline: 'Severe Air Pollution Emergency — Stay Indoors',
    outdoor_activity:
      'Suspend all outdoor physical activity, sports, and open-air gatherings immediately.',
    mask_guidance:
      'Wear certified N95/N99 respirators whenever stepping outside is unavoidable.',
    ventilation_advice:
      'Keep all exterior windows tightly closed and run continuous indoor air filtration.',
    sensitive_groups_advice:
      'Serious health impact for healthy individuals and acute danger for vulnerable populations; seek medical care for breathing distress.',
    environmental_action:
      'Activate emergency graded response plan, halt construction and high-emission industrial operations.',
    disclaimer:
      'General informational advice based on CPCB air quality guidelines; consult a healthcare professional for medical conditions.',
  },
];

export const SEED_STATIONS: SeedStation[] = [
  {
    code: 'BLR-SLK-01',
    name: 'Silk Board Junction CAAQMS',
    area: 'HSR / BTM Flyover',
    zone: 'Traffic Corridor',
    lat: 12.917657,
    lng: 77.623322,
    status: 'ONLINE',
    installed: '2024-02-14',
    desc: 'High-density Outer Ring Road and Hosur Road junction monitoring vehicular PM2.5 and NO2 peaks.',
  },
  {
    code: 'BLR-PNY-02',
    name: 'Peenya Industrial Estate',
    area: 'Peenya 2nd Stage',
    zone: 'Industrial Zone',
    lat: 13.028513,
    lng: 77.519676,
    status: 'ONLINE',
    installed: '2024-03-05',
    desc: 'Industrial cluster station tracking particulate dust, SO2, and combustion emissions.',
  },
  {
    code: 'BLR-WFD-03',
    name: 'Whitefield ITPL Main Road',
    area: 'Whitefield',
    zone: 'IT & Commercial',
    lat: 12.985492,
    lng: 77.736211,
    status: 'ONLINE',
    installed: '2024-04-18',
    desc: 'Eastern tech corridor station capturing commuter traffic and construction dust.',
  },
  {
    code: 'BLR-HBL-04',
    name: 'Hebbal Outer Ring Road',
    area: 'Hebbal Flyover',
    zone: 'Transit Hub',
    lat: 13.035869,
    lng: 77.597022,
    status: 'ONLINE',
    installed: '2024-05-22',
    desc: 'Northern airport expressway gateway measuring roadside NO2, CO, and coarse PM10.',
  },
  {
    code: 'BLR-JYN-05',
    name: 'Jayanagar 4th Block',
    area: 'Jayanagar',
    zone: 'Residential Zone',
    lat: 12.929869,
    lng: 77.583828,
    status: 'ONLINE',
    installed: '2024-06-10',
    desc: 'Established residential neighborhood benchmark station with moderate urban canopy.',
  },
  {
    code: 'BLR-CBP-06',
    name: 'Cubbon Park Ecological Zone',
    area: 'Kasturba Road',
    zone: 'Green Belt',
    lat: 12.976347,
    lng: 77.592928,
    status: 'MAINTENANCE',
    installed: '2024-01-20',
    desc: 'Central urban forest baseline monitoring station for clean-air reference comparisons.',
  },
];

export const SEED_SENSORS: SeedSensor[] = [
  {
    stationCode: 'BLR-SLK-01',
    sensorCode: 'SNS-SLK-PM',
    serialNumber: 'SN-BAM1020-8812',
    modelName: 'Met One BAM-1020 PM',
    sensorType: 'PARTICULATE',
    measuredPollutant: 'PM2_5',
    unit: 'ug/m3',
    status: 'ONLINE',
    batteryLevel: 94,
    installed: '2024-02-14',
  },
  {
    stationCode: 'BLR-SLK-01',
    sensorCode: 'SNS-SLK-GAS',
    serialNumber: 'SN-ALPHA-9021',
    modelName: 'Alphasense NO2-B43F',
    sensorType: 'GAS',
    measuredPollutant: 'NO2',
    unit: 'ug/m3',
    status: 'ONLINE',
    batteryLevel: 88,
    installed: '2024-02-14',
  },
  {
    stationCode: 'BLR-PNY-02',
    sensorCode: 'SNS-PNY-PM',
    serialNumber: 'SN-SPS30-4410',
    modelName: 'Sensirion SPS30 Industrial',
    sensorType: 'PARTICULATE',
    measuredPollutant: 'PM10',
    unit: 'ug/m3',
    status: 'ONLINE',
    batteryLevel: 91,
    installed: '2024-03-05',
  },
  {
    stationCode: 'BLR-PNY-02',
    sensorCode: 'SNS-PNY-SO2',
    serialNumber: 'SN-SO2B4-5521',
    modelName: 'Alphasense SO2-B4',
    sensorType: 'GAS',
    measuredPollutant: 'SO2',
    unit: 'ug/m3',
    status: 'ONLINE',
    batteryLevel: 82,
    installed: '2024-03-05',
  },
  {
    stationCode: 'BLR-WFD-03',
    sensorCode: 'SNS-WFD-MULTI',
    serialNumber: 'SN-AQM65-3319',
    modelName: 'Aeroqual AQM-65 Pod',
    sensorType: 'MULTI_POLLUTANT',
    measuredPollutant: 'ALL',
    unit: 'ug/m3',
    status: 'ONLINE',
    batteryLevel: 97,
    installed: '2024-04-18',
  },
  {
    stationCode: 'BLR-WFD-03',
    sensorCode: 'SNS-WFD-O3',
    serialNumber: 'SN-O3HEAD-7102',
    modelName: 'Aeroqual O3-Head',
    sensorType: 'GAS',
    measuredPollutant: 'O3',
    unit: 'ug/m3',
    status: 'ONLINE',
    batteryLevel: 79,
    installed: '2024-04-18',
  },
  {
    stationCode: 'BLR-HBL-04',
    sensorCode: 'SNS-HBL-PM',
    serialNumber: 'SN-PMS50-6190',
    modelName: 'Plantower PMS5003 Pro',
    sensorType: 'PARTICULATE',
    measuredPollutant: 'PM2_5',
    unit: 'ug/m3',
    status: 'ONLINE',
    batteryLevel: 86,
    installed: '2024-05-22',
  },
  {
    stationCode: 'BLR-HBL-04',
    sensorCode: 'SNS-HBL-CO',
    serialNumber: 'SN-TGS50-2204',
    modelName: 'Figaro TGS5042 CO',
    sensorType: 'GAS',
    measuredPollutant: 'CO',
    unit: 'mg/m3',
    status: 'ONLINE',
    batteryLevel: 90,
    installed: '2024-05-22',
  },
  {
    stationCode: 'BLR-JYN-05',
    sensorCode: 'SNS-JYN-MULTI',
    serialNumber: 'SN-CLIM-1042',
    modelName: 'Clarity Node-S',
    sensorType: 'MULTI_POLLUTANT',
    measuredPollutant: 'ALL',
    unit: 'ug/m3',
    status: 'ONLINE',
    batteryLevel: 95,
    installed: '2024-06-10',
  },
  {
    stationCode: 'BLR-CBP-06',
    sensorCode: 'SNS-CBP-PM',
    serialNumber: 'SN-SDS01-1180',
    modelName: 'Nova SDS011 Laser PM',
    sensorType: 'PARTICULATE',
    measuredPollutant: 'PM2_5',
    unit: 'ug/m3',
    status: 'CALIBRATING',
    batteryLevel: 64,
    installed: '2024-01-20',
  },
];

export const SEED_READING_SAMPLES: SeedReadingSample[] = [
  // Silk Board Junction (high traffic corridor)
  { stationCode: 'BLR-SLK-01', pm25: 78, pm10: 168, no2: 114, so2: 24, co: 3.1, o3: 61, temperature: 29.4, humidity: 58, hoursBack: 144 },
  { stationCode: 'BLR-SLK-01', pm25: 96, pm10: 198, no2: 138, so2: 29, co: 4.2, o3: 68, temperature: 30.1, humidity: 54, hoursBack: 120 },
  { stationCode: 'BLR-SLK-01', pm25: 112, pm10: 232, no2: 156, so2: 33, co: 4.8, o3: 74, temperature: 31.2, humidity: 51, hoursBack: 96 },
  { stationCode: 'BLR-SLK-01', pm25: 88, pm10: 184, no2: 126, so2: 26, co: 3.6, o3: 65, temperature: 29.8, humidity: 56, hoursBack: 72 },
  { stationCode: 'BLR-SLK-01', pm25: 124, pm10: 256, no2: 164, so2: 35, co: 5.1, o3: 79, temperature: 31.5, humidity: 49, hoursBack: 48 },
  { stationCode: 'BLR-SLK-01', pm25: 102, pm10: 214, no2: 144, so2: 31, co: 4.4, o3: 72, temperature: 30.6, humidity: 52, hoursBack: 24 },
  { stationCode: 'BLR-SLK-01', pm25: 118, pm10: 246, no2: 158, so2: 34, co: 4.9, o3: 76, temperature: 30.9, humidity: 50, hoursBack: 2 },

  // Peenya Industrial Estate (industrial emissions + SO2/PM10)
  { stationCode: 'BLR-PNY-02', pm25: 82, pm10: 174, no2: 98, so2: 186, co: 3.5, o3: 66, temperature: 30.2, humidity: 52, hoursBack: 140 },
  { stationCode: 'BLR-PNY-02', pm25: 94, pm10: 212, no2: 118, so2: 248, co: 4.1, o3: 72, temperature: 30.8, humidity: 49, hoursBack: 92 },
  { stationCode: 'BLR-PNY-02', pm25: 136, pm10: 288, no2: 146, so2: 365, co: 5.6, o3: 84, temperature: 31.7, humidity: 46, hoursBack: 44 },
  { stationCode: 'BLR-PNY-02', pm25: 104, pm10: 224, no2: 124, so2: 290, co: 4.6, o3: 78, temperature: 31.0, humidity: 48, hoursBack: 3 },

  // Whitefield ITPL Main Road (commuter + construction dust)
  { stationCode: 'BLR-WFD-03', pm25: 56, pm10: 122, no2: 68, so2: 18, co: 2.0, o3: 58, temperature: 28.6, humidity: 60, hoursBack: 136 },
  { stationCode: 'BLR-WFD-03', pm25: 68, pm10: 148, no2: 82, so2: 22, co: 2.5, o3: 64, temperature: 29.2, humidity: 57, hoursBack: 88 },
  { stationCode: 'BLR-WFD-03', pm25: 74, pm10: 164, no2: 92, so2: 24, co: 2.9, o3: 69, temperature: 29.9, humidity: 55, hoursBack: 40 },
  { stationCode: 'BLR-WFD-03', pm25: 64, pm10: 142, no2: 78, so2: 21, co: 2.4, o3: 62, temperature: 29.4, humidity: 58, hoursBack: 2 },

  // Hebbal Outer Ring Road (airport expressway transit hub)
  { stationCode: 'BLR-HBL-04', pm25: 62, pm10: 138, no2: 86, so2: 20, co: 2.6, o3: 54, temperature: 28.9, humidity: 59, hoursBack: 132 },
  { stationCode: 'BLR-HBL-04', pm25: 76, pm10: 166, no2: 108, so2: 25, co: 3.3, o3: 62, temperature: 29.6, humidity: 56, hoursBack: 84 },
  { stationCode: 'BLR-HBL-04', pm25: 84, pm10: 182, no2: 116, so2: 27, co: 3.7, o3: 66, temperature: 30.2, humidity: 54, hoursBack: 36 },
  { stationCode: 'BLR-HBL-04', pm25: 79, pm10: 170, no2: 110, so2: 24, co: 3.4, o3: 63, temperature: 29.8, humidity: 55, hoursBack: 4 },

  // Jayanagar 4th Block (residential moderate)
  { stationCode: 'BLR-JYN-05', pm25: 38, pm10: 74, no2: 42, so2: 13, co: 1.1, o3: 48, temperature: 27.4, humidity: 64, hoursBack: 128 },
  { stationCode: 'BLR-JYN-05', pm25: 44, pm10: 86, no2: 48, so2: 15, co: 1.3, o3: 52, temperature: 27.9, humidity: 62, hoursBack: 80 },
  { stationCode: 'BLR-JYN-05', pm25: 48, pm10: 92, no2: 51, so2: 16, co: 1.4, o3: 56, temperature: 28.2, humidity: 61, hoursBack: 32 },
  { stationCode: 'BLR-JYN-05', pm25: 42, pm10: 82, no2: 46, so2: 14, co: 1.2, o3: 51, temperature: 27.8, humidity: 63, hoursBack: 3 },

  // Cubbon Park Ecological Zone (clean baseline)
  { stationCode: 'BLR-CBP-06', pm25: 18, pm10: 34, no2: 19, so2: 7, co: 0.5, o3: 34, temperature: 25.8, humidity: 70, hoursBack: 124 },
  { stationCode: 'BLR-CBP-06', pm25: 22, pm10: 40, no2: 22, so2: 8, co: 0.6, o3: 38, temperature: 26.2, humidity: 68, hoursBack: 76 },
  { stationCode: 'BLR-CBP-06', pm25: 24, pm10: 44, no2: 23, so2: 9, co: 0.6, o3: 40, temperature: 26.5, humidity: 67, hoursBack: 28 },
  { stationCode: 'BLR-CBP-06', pm25: 21, pm10: 38, no2: 21, so2: 8, co: 0.5, o3: 36, temperature: 26.1, humidity: 69, hoursBack: 1 },
];

export function observedValueForPollutant(
  sample: { pm25: number; pm10: number; no2: number; so2: number; co: number; o3: number },
  pollutant: PollutantType
): number {
  switch (pollutant) {
    case 'PM2_5':
      return sample.pm25;
    case 'PM10':
      return sample.pm10;
    case 'NO2':
      return sample.no2;
    case 'SO2':
      return sample.so2;
    case 'CO':
      return sample.co;
    case 'O3':
      return sample.o3;
  }
}

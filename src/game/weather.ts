import { WeatherKind, WeatherToggleId } from './types';

export interface WeatherAtmosphere {
  kind: WeatherKind;
  label: string;
  fogDensity: number;
  fogColorHex: number;
  rainIntensity: number; // 0..1
  windX: number;
  windZ: number;
  groundRoughness: number;
  groundMetalness: number;
  wetnessWashRate: number; // opacity/sec blood wash rate in rain
  lightningEnabled: boolean;
  durationSec: number;
  rainColorHex?: number;
  ambientLightHex?: number;
  ambientIntensityMult?: number;
}

export const WEATHER_CYCLE: WeatherKind[] = ['clear', 'mist', 'rain', 'storm'];

export interface SelectableWeatherSpec {
  id: WeatherToggleId;
  label: string;
  accentHex: string;
}

export const SELECTABLE_WEATHER_ORDER: WeatherToggleId[] = [
  'auto',
  'clear',
  'acid_rain',
  'crimson_dust',
  'midnight_eclipse',
  'rain',
  'storm',
];

export const SELECTABLE_WEATHER_SPECS: Record<
  WeatherToggleId,
  SelectableWeatherSpec
> = {
  auto: { id: 'auto', label: 'Dynamic Cycle', accentHex: '#38BDF8' },
  clear: { id: 'clear', label: 'Clear Night', accentHex: '#94A3B8' },
  mist: { id: 'mist', label: 'Night Mist', accentHex: '#64748B' },
  rain: { id: 'rain', label: 'Heavy Rain', accentHex: '#38BDF8' },
  storm: { id: 'storm', label: 'Thunderstorm', accentHex: '#818CF8' },
  acid_rain: { id: 'acid_rain', label: 'Acid Rain', accentHex: '#22C55E' },
  crimson_dust: { id: 'crimson_dust', label: 'Crimson Dust', accentHex: '#EF4444' },
  midnight_eclipse: {
    id: 'midnight_eclipse',
    label: 'Midnight Eclipse',
    accentHex: '#A855F7',
  },
};

export const WEATHER_PRESETS: Record<WeatherKind, WeatherAtmosphere> = {
  clear: {
    kind: 'clear',
    label: 'Clear',
    fogDensity: 0.0145,
    fogColorHex: 0x070a10,
    rainIntensity: 0,
    windX: 0.35,
    windZ: 0.2,
    groundRoughness: 0.84,
    groundMetalness: 0.08,
    wetnessWashRate: 0,
    lightningEnabled: false,
    durationSec: 22,
    rainColorHex: 0x93c5fd,
    ambientLightHex: 0x5c7aa6,
    ambientIntensityMult: 1.0,
  },
  mist: {
    kind: 'mist',
    label: 'Mist',
    fogDensity: 0.0245,
    fogColorHex: 0x0e1826,
    rainIntensity: 0.14,
    windX: 1.2,
    windZ: 0.7,
    groundRoughness: 0.68,
    groundMetalness: 0.11,
    wetnessWashRate: 0.004,
    lightningEnabled: false,
    durationSec: 20,
    rainColorHex: 0x93c5fd,
    ambientLightHex: 0x6485b5,
    ambientIntensityMult: 0.96,
  },
  rain: {
    kind: 'rain',
    label: 'Rain',
    fogDensity: 0.021,
    fogColorHex: 0x091320,
    rainIntensity: 0.72,
    windX: -2.4,
    windZ: 1.4,
    groundRoughness: 0.36,
    groundMetalness: 0.18,
    wetnessWashRate: 0.018,
    lightningEnabled: false,
    durationSec: 26,
    rainColorHex: 0x93c5fd,
    ambientLightHex: 0x547aa8,
    ambientIntensityMult: 0.9,
  },
  storm: {
    kind: 'storm',
    label: 'Storm',
    fogDensity: 0.0275,
    fogColorHex: 0x080f1d,
    rainIntensity: 1.0,
    windX: -4.4,
    windZ: 2.3,
    groundRoughness: 0.22,
    groundMetalness: 0.24,
    wetnessWashRate: 0.03,
    lightningEnabled: true,
    durationSec: 24,
    rainColorHex: 0xbae6fd,
    ambientLightHex: 0x4b6b99,
    ambientIntensityMult: 0.85,
  },
  acid_rain: {
    kind: 'acid_rain',
    label: 'Acid Rain',
    fogDensity: 0.0245,
    fogColorHex: 0x061b12,
    rainIntensity: 0.86,
    windX: -2.8,
    windZ: 1.6,
    groundRoughness: 0.3,
    groundMetalness: 0.2,
    wetnessWashRate: 0.022,
    lightningEnabled: false,
    durationSec: 30,
    rainColorHex: 0x4ade80,
    ambientLightHex: 0x22c55e,
    ambientIntensityMult: 0.92,
  },
  crimson_dust: {
    kind: 'crimson_dust',
    label: 'Crimson Dust',
    fogDensity: 0.0265,
    fogColorHex: 0x21090c,
    rainIntensity: 0.42,
    windX: 4.2,
    windZ: -1.8,
    groundRoughness: 0.88,
    groundMetalness: 0.08,
    wetnessWashRate: 0,
    lightningEnabled: false,
    durationSec: 30,
    rainColorHex: 0xf97316,
    ambientLightHex: 0xea580c,
    ambientIntensityMult: 0.95,
  },
  midnight_eclipse: {
    kind: 'midnight_eclipse',
    label: 'Eclipse',
    fogDensity: 0.032,
    fogColorHex: 0x04040a,
    rainIntensity: 0.08,
    windX: 0.8,
    windZ: 0.4,
    groundRoughness: 0.78,
    groundMetalness: 0.14,
    wetnessWashRate: 0,
    lightningEnabled: true,
    durationSec: 30,
    rainColorHex: 0xa855f7,
    ambientLightHex: 0x312e81,
    ambientIntensityMult: 0.48,
  },
};

export function getNextWeatherKind(
  current: WeatherKind,
  wave: number,
): WeatherKind {
  if (wave > 0 && wave % 5 === 0) {
    return 'storm';
  }
  const idx = WEATHER_CYCLE.indexOf(current);
  if (idx === -1) return WEATHER_CYCLE[0];
  return WEATHER_CYCLE[(idx + 1) % WEATHER_CYCLE.length];
}

export function getWeatherForWaveStart(wave: number): WeatherKind {
  if (wave > 0 && wave % 5 === 0) return 'storm';
  if (wave <= 1) return 'clear';
  return WEATHER_CYCLE[(wave - 1) % WEATHER_CYCLE.length];
}

export function sanitizeWeatherToggle(raw: unknown): WeatherToggleId {
  if (
    typeof raw === 'string' &&
    (SELECTABLE_WEATHER_ORDER.includes(raw as WeatherToggleId) || raw === 'mist')
  ) {
    return raw as WeatherToggleId;
  }
  return 'auto';
}

export function parseWeatherParam(raw: string | null): WeatherKind | null {
  if (!raw) return null;
  const norm = raw.trim().toLowerCase();
  if (
    norm === 'clear' ||
    norm === 'mist' ||
    norm === 'rain' ||
    norm === 'storm' ||
    norm === 'acid_rain' ||
    norm === 'crimson_dust' ||
    norm === 'midnight_eclipse'
  ) {
    return norm;
  }
  return null;
}

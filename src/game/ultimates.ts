import { SurvivorClassId } from './types';

export interface UltimateSpec {
  classId: SurvivorClassId;
  name: string;
  shortLabel: string;
  description: string;
  durationSec: number;
  accentHex: string;
}

export interface ClassTacticalSpec {
  classId: SurvivorClassId;
  name: string;
  shortLabel: string;
  description: string;
  cooldownSec: number;
  durationSec: number;
  accentHex: string;
}

export const ULTIMATE_MAX_CHARGE = 100;

export const ULTIMATE_SPECS: Record<SurvivorClassId, UltimateSpec> = {
  demolitionist: {
    classId: 'demolitionist',
    name: 'Orbital Airstrike',
    shortLabel: 'AIRSTRIKE',
    description:
      'Carpet-bombs the courtyard in 8 red-telegraphed heavy ordnance blasts.',
    durationSec: 2.6,
    accentHex: '#F97316',
  },
  recon: {
    classId: 'recon',
    name: 'Bullet-Time Overclock',
    shortLabel: 'BULLET-TIME',
    description:
      'Slows infected by 65% for 6s with unlimited ammo & zero reloads.',
    durationSec: 6.0,
    accentHex: '#A855F7',
  },
  vanguard: {
    classId: 'vanguard',
    name: 'Nano-Shield Dome',
    shortLabel: 'NANO-SHIELD',
    description:
      '360-degree kinetic dome blocking all damage & regenerating 45% Max HP over 5s.',
    durationSec: 5.0,
    accentHex: '#38BDF8',
  },
  engineer: {
    classId: 'engineer',
    name: 'Minigun Overdrive',
    shortLabel: 'OVERDRIVE',
    description:
      'Dual-barrel hyper-fire overdrive + supercharged sentry turrets for 7s.',
    durationSec: 7.0,
    accentHex: '#22C55E',
  },
  chrono_strider: {
    classId: 'chrono_strider',
    name: 'Stasis Singularity',
    shortLabel: 'STASIS',
    description:
      'Freezes enemies solid for 5s; stored bullet damage erupts in a massive temporal detonation when Stasis ends.',
    durationSec: 5.0,
    accentHex: '#22D3EE',
  },
  pyro_chemist: {
    classId: 'pyro_chemist',
    name: 'Meltdown Nova',
    shortLabel: 'MELTDOWN',
    description:
      'Releases twin expanding thermite shockwave rings igniting and shattering nearby hordes.',
    durationSec: 2.0,
    accentHex: '#F97316',
  },
  cyber_necro: {
    classId: 'cyber_necro',
    name: 'Undead Legion',
    shortLabel: 'LEGION',
    description:
      'Raises 6 friendly Neon Cyber-Thralls and deploys 2 autonomous orbital laser drones for 10s.',
    durationSec: 10.0,
    accentHex: '#C084FC',
  },
  valkyrie_vanguard: {
    classId: 'valkyrie_vanguard',
    name: 'Orbital Rail-Beam',
    shortLabel: 'RAIL-BEAM',
    description:
      'Calls down a continuous skyward rail-laser that locks onto and sears high-threat targets for 6s.',
    durationSec: 6.0,
    accentHex: '#FBBF24',
  },
};

export const CLASS_TACTICAL_SPECS: Partial<
  Record<SurvivorClassId, ClassTacticalSpec>
> = {
  chrono_strider: {
    classId: 'chrono_strider',
    name: 'Temporal Rewind',
    shortLabel: 'REWIND',
    description:
      'Rewind 3s back in time, restoring previous HP, Overshield, magazine ammo, and position.',
    cooldownSec: 14,
    durationSec: 0.6,
    accentHex: '#22D3EE',
  },
  pyro_chemist: {
    classId: 'pyro_chemist',
    name: 'Thermite Wall',
    shortLabel: 'THERMITE',
    description:
      'Projects a 6.5m blazing flame barricade for 6.5s that scorches and slows infected.',
    cooldownSec: 12,
    durationSec: 6.5,
    accentHex: '#F97316',
  },
  cyber_necro: {
    classId: 'cyber_necro',
    name: 'Overload Thralls',
    shortLabel: 'OVERLOAD',
    description:
      'Supercharges active Cyber-Thralls and triggers an EMP shockwave stunning nearby infected.',
    cooldownSec: 11,
    durationSec: 4.5,
    accentHex: '#C084FC',
  },
  valkyrie_vanguard: {
    classId: 'valkyrie_vanguard',
    name: 'Jet-Slam',
    shortLabel: 'JET-SLAM',
    description:
      'Boosts forward into an armored kinetic slam that shatters Juggernaut/Breacher shields.',
    cooldownSec: 10,
    durationSec: 0.4,
    accentHex: '#FBBF24',
  },
};

export function hasClassTactical(classId: SurvivorClassId): boolean {
  return Boolean(CLASS_TACTICAL_SPECS[classId]);
}

export function getClassTacticalSpec(
  classId: SurvivorClassId,
): ClassTacticalSpec | null {
  return CLASS_TACTICAL_SPECS[classId] ?? null;
}

export function gainUltimateCharge(
  currentCharge: number,
  damageDealt: number,
  isKill: boolean,
): number {
  const safeCurrent = Math.max(0, Math.min(ULTIMATE_MAX_CHARGE, currentCharge));
  const dmgGain = Math.max(0, damageDealt) * 0.025;
  const killGain = isKill ? 3.5 : 0;
  return Math.min(ULTIMATE_MAX_CHARGE, safeCurrent + dmgGain + killGain);
}

export function isUltimateReady(charge: number): boolean {
  return charge >= ULTIMATE_MAX_CHARGE - 1e-4;
}

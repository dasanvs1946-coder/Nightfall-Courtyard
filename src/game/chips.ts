import { TacticalChipId } from './types';

export interface TacticalChipSpec {
  id: TacticalChipId;
  name: string;
  slotTag: string;
  description: string;
  scrapCost: number;
  accentHex: string;
}

export const MAX_EQUIPPED_CHIPS = 3;

export const CHIP_ORDER: TacticalChipId[] = [
  'vampire_fang',
  'boss_hunter',
  'greed_protocol',
  'rapid_venting',
  'cryo_catalyst',
  'shield_capacitor',
];

export const CHIP_SPECS: Record<TacticalChipId, TacticalChipSpec> = {
  vampire_fang: {
    id: 'vampire_fang',
    name: 'Vampire Fang',
    slotTag: 'SUSTAIN',
    description: 'Restore +3 HP on every infected elimination.',
    scrapCost: 60,
    accentHex: '#F43F5E',
  },
  boss_hunter: {
    id: 'boss_hunter',
    name: 'Boss Hunter',
    slotTag: 'HEAVY',
    description: '+25% weapon & explosive damage vs Bosses and Elites.',
    scrapCost: 80,
    accentHex: '#F59E0B',
  },
  greed_protocol: {
    id: 'greed_protocol',
    name: 'Greed Protocol',
    slotTag: 'SALVAGE',
    description: '+30% in-run & end-of-run Scrap earned.',
    scrapCost: 70,
    accentHex: '#22C55E',
  },
  rapid_venting: {
    id: 'rapid_venting',
    name: 'Rapid Venting',
    slotTag: 'COOLDOWN',
    description: '-20% cooldown on Class Tacticals [E], Gadgets [F], and Gear [G].',
    scrapCost: 65,
    accentHex: '#38BDF8',
  },
  cryo_catalyst: {
    id: 'cryo_catalyst',
    name: 'Cryo Catalyst',
    slotTag: 'FROST',
    description: '25% chance to chill targets on hit · +20% damage to chilled infected.',
    scrapCost: 75,
    accentHex: '#22D3EE',
  },
  shield_capacitor: {
    id: 'shield_capacitor',
    name: 'Shield Capacitor',
    slotTag: 'BARRIER',
    description: 'Start every wave with +35 Cyan Overshield & +15% barrier cap.',
    scrapCost: 85,
    accentHex: '#818CF8',
  },
};

export interface ComputedChipModifiers {
  healOnKillBonus: number;
  bossEliteDamageMult: number;
  scrapMultBonus: number;
  abilityCooldownMult: number;
  chillOnHitChance: number;
  chilledDamageMult: number;
  waveStartOvershield: number;
  overshieldCapMult: number;
}

export function computeChipModifiers(
  equippedChips: readonly TacticalChipId[] = [],
): ComputedChipModifiers {
  const unique = new Set(equippedChips.slice(0, MAX_EQUIPPED_CHIPS));
  return {
    healOnKillBonus: unique.has('vampire_fang') ? 3 : 0,
    bossEliteDamageMult: unique.has('boss_hunter') ? 1.25 : 1.0,
    scrapMultBonus: unique.has('greed_protocol') ? 0.3 : 0,
    abilityCooldownMult: unique.has('rapid_venting') ? 0.8 : 1.0,
    chillOnHitChance: unique.has('cryo_catalyst') ? 0.25 : 0,
    chilledDamageMult: unique.has('cryo_catalyst') ? 1.2 : 1.0,
    waveStartOvershield: unique.has('shield_capacitor') ? 35 : 0,
    overshieldCapMult: unique.has('shield_capacitor') ? 1.15 : 1.0,
  };
}

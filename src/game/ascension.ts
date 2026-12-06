import { BlackMarketOffer, BlackMarketOfferId, CareerStats } from './types';

export const MIN_THREAT_LEVEL = 1;
export const MAX_THREAT_LEVEL = 10;
export const THREAT_UNLOCK_WAVE = 20;
export const BLACK_MARKET_DURATION_SEC = 15;

export interface ThreatTierModifiers {
  tier: number;
  label: string;
  scrapMultiplier: number;
  scoreMultiplier: number;
  enemyHpMultiplier: number;
  enemySpeedMultiplier: number;
  enemyDamageMultiplier: number;
  eliteChanceBonus: number;
  bossAggressionMult: number;
}

export function clampThreatLevel(tier: number): number {
  if (!Number.isFinite(tier)) return MIN_THREAT_LEVEL;
  return Math.max(
    MIN_THREAT_LEVEL,
    Math.min(MAX_THREAT_LEVEL, Math.floor(tier)),
  );
}

export function getThreatModifiers(tier: number): ThreatTierModifiers {
  const t = clampThreatLevel(tier);
  const steps = t - 1;
  return {
    tier: t,
    label: `THREAT T${t}`,
    scrapMultiplier: 1 + steps * 0.25,
    scoreMultiplier: 1 + steps * 0.25,
    enemyHpMultiplier: 1 + steps * 0.18,
    enemySpeedMultiplier: 1 + steps * 0.04,
    enemyDamageMultiplier: 1 + steps * 0.09,
    eliteChanceBonus: steps * 0.04,
    bossAggressionMult: 1 + steps * 0.05,
  };
}

export function evaluateThreatUnlock(
  career: CareerStats,
  waveReached: number,
  playedThreatLevel: number = career.selectedThreatLevel,
): { unlockedNewTier: boolean; newMaxTier: number } {
  const currentMax = clampThreatLevel(career.maxThreatUnlocked);
  const played = clampThreatLevel(playedThreatLevel);
  if (
    waveReached >= THREAT_UNLOCK_WAVE &&
    played >= currentMax &&
    currentMax < MAX_THREAT_LEVEL
  ) {
    const nextTier = currentMax + 1;
    career.maxThreatUnlocked = nextTier;
    return { unlockedNewTier: true, newMaxTier: nextTier };
  }
  return { unlockedNewTier: false, newMaxTier: currentMax };
}

export function buildBlackMarketOffers(
  overclockStacks = 0,
  purchasedIds: readonly BlackMarketOfferId[] = [],
): BlackMarketOffer[] {
  const stacks = Math.max(0, Math.floor(overclockStacks));
  return [
    {
      id: 'weapon_overclock',
      name: 'Weapon Overclock',
      description: '+15% Damage & Fire Rate for this run',
      cost: 25 + stacks * 10,
      accentHex: '#F59E0B',
      purchased: purchasedIds.includes('weapon_overclock'),
    },
    {
      id: 'shield_overcharge',
      name: 'Shield Overcharge',
      description: 'Restore 45% HP + grant +50 Cyan Overshield',
      cost: 20,
      accentHex: '#22D3EE',
      purchased: purchasedIds.includes('shield_overcharge'),
    },
    {
      id: 'mystery_perk',
      name: 'Black Market Perk',
      description: 'Unlock 1 random unowned Perk (or +2 UP)',
      cost: 35,
      accentHex: '#C084FC',
      purchased: purchasedIds.includes('mystery_perk'),
    },
  ];
}

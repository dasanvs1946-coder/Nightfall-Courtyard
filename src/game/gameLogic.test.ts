import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canStartReload,
  completeReload,
  consumeAmmoOnFire,
  createInitialWeapons,
  getEffectiveFireInterval,
  getNextUnlockedWeapon,
  getPrevUnlockedWeapon,
  grantAmmoCrate,
  PHASE1_ARMORY_WEAPONS,
  rollWeaponSupplyDraftChoices,
  unlockWeaponsForWave,
  WAVE_WEAPON_ORDER,
  WEAPON_ORDER,
  WEAPON_SPECS,
} from './weapons';
import {
  ARENA_HALF_SIZE,
  COURTYARD_OBSTACLES,
  raycastCircleDistance,
  raycastObstaclesAndWalls,
  resolveArenaCollisions,
} from './collision';
import {
  buildWavePlan,
  computeZombieHitDamage,
  getBossCycleHpMultiplier,
  getBossRangedCooldown,
  getBossTitle,
  getLateGameArmorRatio,
  getLateGameProjectileSpeedMult,
  getOverdriveTier,
  isBossWaveNumber,
  isPointInFlashlightCone,
  rollCrateDrop,
  ZOMBIE_SPECS,
} from './waves';
import {
  canApplyHardCc,
  computeFlankingVector,
  ELITE_AFFIX_ORDER,
  getBossPhaseForHp,
  isJuggernautShatterWeapon,
  isRooftopEdgeDrop,
  MID_WAVE_EVENT_ORDER,
  rollEliteAffixes,
  rollMidWaveEvent,
} from './elitesAndEvents';
import {
  clearRunProgress,
  loadHighScore,
  loadRunProgress,
  saveHighScore,
  saveRunProgress,
  StorageLike,
} from './storage';
import {
  BOSS_KILL_UP_BONUS,
  canPurchaseUpgrade,
  createInitialUpgradeLevels,
  getDamageMultiplier,
  getDamageTakenMultiplier,
  getDashCooldownMultiplier,
  getEffectiveMagSize,
  getFireRateMultiplier,
  getMaxHpForLevel,
  getMoveSpeedMultiplier,
  getReloadDurationMultiplier,
  getUpgradeCost,
  KILLS_PER_UPGRADE_POINT,
  MAX_UPGRADE_LEVEL,
  purchaseUpgrade,
  WAVE_CLEAR_UP_BOSS,
  WAVE_CLEAR_UP_REGULAR,
} from './upgrades';
import {
  getNextWeatherKind,
  getWeatherForWaveStart,
  parseWeatherParam,
  WEATHER_PRESETS,
} from './weather';
import { getMinimapObstacles, worldToMinimap } from './minimap';
import {
  getNextTacticalGear,
  TACTICAL_GEAR_ORDER,
  TACTICAL_GEAR_SPECS,
} from './tacticalGear';
import {
  computeReviveShockwavePush,
  getReviveRestoreHp,
  isAcidPoolClearedByRevive,
  REVIVE_INVULN_SEC,
  shouldFlashInvulnMesh,
} from './revive';
import { APP_VERSION } from './version';
import {
  formatCompactWeaponAmmo,
  HUD_TOAST_DURATION_MS,
  selectActiveHudNotification,
} from './hudToast';
import { compareSemVer, isRemoteVersionNewer, parseSemVer } from './semver';
import {
  DEFAULT_GAME_SETTINGS,
  getEffectivePixelRatio,
  getRainQualityScale,
  loadSettings,
  saveSettings,
  shouldEnableBloom,
  shouldEnableShadows,
} from './settings';
import {
  BESTIARY_ENTRIES,
  CLASS_ORDER,
  computeRunScrapReward,
  createDefaultCareerStats,
  evaluateSkinUnlocks,
  getBestiaryMasteryBonusPct,
  getBestiaryMasteryMultiplier,
  getPermanentBaseHpBonus,
  getPermanentDashCooldownMultiplier,
  getPermanentReloadMultiplier,
  getPermanentStartingUpBonus,
  getSkinProgress,
  isClassUnlocked,
  loadCareerStats,
  purchasePermanentUpgrade,
  saveCareerStats,
  SKIN_ORDER,
} from './career';
import {
  CURSED_PERK_ORDER,
  evaluateWeaponEvolutions,
  getEvolvedWeaponDisplay,
  getWeaponEvolutionHint,
  PERK_ORDER,
  rollCursedPerkChoice,
  rollPerkDraftChoices,
} from './perks';
import { GADGET_ORDER, GADGET_SPECS, getNextGadget } from './gadgets';
import { ARENA_ORDER, ARENA_SPECS, GAME_MODE_ORDER, GAME_MODE_SPECS } from './arenas';
import { createSeededRng, getDailyChallengeConfig } from './dailyChallenge';
import {
  computeNextRival,
  isValidCallsign,
  isValidClanTag,
  loadClanTag,
  sanitizeCallsign,
  sanitizeClanTag,
  saveClanTag,
} from './storage';
import {
  createInitialWeaponMastery,
  getWeaponMasteryCost,
  getWeaponMasteryDamageMult,
  MAX_WEAPON_MASTERY_LEVEL,
  purchaseWeaponMastery,
} from './upgrades';
import {
  gainUltimateCharge,
  isUltimateReady,
  ULTIMATE_MAX_CHARGE,
  ULTIMATE_SPECS,
} from './ultimates';
import { evaluateActiveSynergies, SYNERGY_ORDER } from './synergies';
import { DRONE_ORDER, DRONE_SPECS } from './drones';
import { unlockArmoryWeapon, unlockOrEquipDrone } from './career';
import {
  claimCareerDailyContract,
  equipWeaponCamo,
  purchaseTechLabUpgrade,
} from './career';
import {
  COMBO_DECAY_SEC,
  createInitialComboState,
  getComboCallout,
  getComboMultiplier,
  registerComboKill,
  tickComboState,
} from './combo';
import {
  createDefaultDailyContractsState,
  createDefaultTechLabLevels,
  EXTRACTION_HOLD_SEC,
  getClaimableDailyContractsCount,
  getDailyContractsForDate,
  getExtractionMultiplier,
  getTechLabBonuses,
  getTechLabUpgradeCost,
  getUnlockedWeaponCamos,
  getWeaponCamoDamageMultiplier,
  getWeeklyTrialConfig,
  isExtractionWave,
  recordContractEvent,
  refreshDailyContractsForDate,
  TECH_LAB_MAX_TIER,
  TECH_LAB_ORDER,
  WEAPON_CAMO_ORDER,
  WEEKLY_MUTATOR_ORDER,
} from './phase3Meta';
import { canExecuteDashTarget, computeExecutionRewards } from './revive';
import {
  buildBlackMarketOffers,
  clampThreatLevel,
  evaluateThreatUnlock,
  getThreatModifiers,
  MAX_THREAT_LEVEL,
} from './ascension';
import {
  CHIP_ORDER,
  computeChipModifiers,
  MAX_EQUIPPED_CHIPS,
} from './chips';
import {
  applyThreatRunProgress,
  setCareerThreatLevel,
  setCareerWeatherPreset,
  unlockOrToggleTacticalChip,
} from './career';
import { CLASS_TACTICAL_SPECS, hasClassTactical } from './ultimates';
import {
  sanitizeWeatherToggle,
  SELECTABLE_WEATHER_ORDER,
} from './weather';

test('weapon progression has 12 wave weapons + 7 armory weapons with next/prev cycling', () => {
  assert.equal(WAVE_WEAPON_ORDER.length, 12);
  assert.equal(PHASE1_ARMORY_WEAPONS.length, 7);
  assert.equal(WEAPON_ORDER.length, 19);
  const weapons = createInitialWeapons();
  assert.equal(weapons.length, 19);

  const pistol = weapons.find((w) => w.id === 'pistol')!;
  const smg = weapons.find((w) => w.id === 'smg')!;
  const shotgun = weapons.find((w) => w.id === 'shotgun')!;
  const railgun = weapons.find((w) => w.id === 'railgun')!;
  const twin9 = weapons.find((w) => w.id === 'twin9')!;

  assert.equal(pistol.unlocked, true);
  assert.equal(pistol.mag, 12);
  assert.equal(smg.unlocked, false);
  assert.equal(shotgun.unlocked, false);
  assert.equal(railgun.unlocked, false);
  assert.equal(twin9.unlocked, false);

  // Fire pistol and reload infinitely
  assert.equal(consumeAmmoOnFire(pistol), true);
  assert.equal(pistol.mag, 11);
  assert.equal(canStartReload(pistol), true);
  assert.equal(completeReload(pistol), 1);
  assert.equal(pistol.mag, 12);

  // Extended mag size override supports capacity upgrades
  assert.equal(canStartReload(pistol, 15), true);
  assert.equal(completeReload(pistol, 15), 3);
  assert.equal(pistol.mag, 15);

  // Wave 2 unlocks SMG, Wave 3 unlocks Shotgun
  assert.deepEqual(unlockWeaponsForWave(weapons, 2), ['smg']);
  assert.equal(getNextUnlockedWeapon(weapons, 'pistol'), 'smg');
  assert.equal(getPrevUnlockedWeapon(weapons, 'pistol'), 'smg');

  assert.deepEqual(unlockWeaponsForWave(weapons, 3), ['shotgun']);
  assert.equal(getNextUnlockedWeapon(weapons, 'smg'), 'shotgun');
  assert.equal(getPrevUnlockedWeapon(weapons, 'pistol'), 'shotgun');

  // Wave 20 unlocks all 12 wave weapons; armory weapons unlock via Scrap or supply drops
  unlockWeaponsForWave(weapons, 20);
  assert.equal(weapons.filter((w) => w.unlocked).length, 12);
  assert.equal(railgun.unlocked, true);
  assert.equal(twin9.unlocked, false);
  assert.equal(WEAPON_SPECS.railgun.pierceCount, 4);
  assert.equal(getNextUnlockedWeapon(weapons, 'railgun'), 'pistol');
  assert.equal(getPrevUnlockedWeapon(weapons, 'pistol'), 'railgun');

  // Career-unlocked armory weapon starts unlocked on Wave 1
  const withArmory = createInitialWeapons(['cryo_carbine']);
  assert.equal(withArmory.find((w) => w.id === 'cryo_carbine')?.unlocked, true);
});

test('finite reserve weapons consume reserve on reload and gain ammo from crates', () => {
  const weapons = createInitialWeapons();
  unlockWeaponsForWave(weapons, 4);
  const rifle = weapons.find((w) => w.id === 'rifle')!;

  rifle.mag = 10;
  rifle.reserve = 50;
  const loaded = completeReload(rifle);
  assert.equal(loaded, 20);
  assert.equal(rifle.mag, 30);
  assert.equal(rifle.reserve, 30);

  const granted = grantAmmoCrate(weapons);
  assert.ok(granted.length > 0);
  assert.equal(rifle.reserve, 30 + WEAPON_SPECS.rifle.ammoCrateAmount);
});

test('rapid fire reduces effective fire interval', () => {
  const normal = getEffectiveFireInterval('pistol', 0);
  const boosted = getEffectiveFireInterval('pistol', 5);
  assert.ok(boosted < normal);
});

test('spawn position (0,0) is completely clear of obstacles and collisions push out of cover', () => {
  const spawn = resolveArenaCollisions(0, 0, 0.5);
  assert.equal(spawn.x, 0);
  assert.equal(spawn.z, 0);

  const car = COURTYARD_OBSTACLES.find((o) => o.kind === 'car')!;
  const resolved = resolveArenaCollisions(car.x, car.z, 0.5);
  const dist = Math.hypot(resolved.x - car.x, resolved.z - car.z);
  assert.ok(dist >= Math.min(car.halfW, car.halfD));

  const wallResolved = resolveArenaCollisions(100, -100, 0.5);
  assert.ok(wallResolved.x <= ARENA_HALF_SIZE - 0.5 + 1e-6);
  assert.ok(wallResolved.z >= -ARENA_HALF_SIZE + 0.5 - 1e-6);
});

test('raycast stops at cover obstacles and detects zombie circle hits', () => {
  const crateN = COURTYARD_OBSTACLES.find((o) => o.id === 'crate-n')!;
  const hitDist = raycastObstaclesAndWalls(crateN.x, 0, 0, -1, 30);
  assert.ok(hitDist < 12, `Expected ray to stop at crate-n, got ${hitDist}`);

  const circleHit = raycastCircleDistance(0, 0, 0, -1, 20, 0, -5, 0.5);
  assert.ok(circleHit !== null && Math.abs(circleHit - 4.5) < 1e-5);
});

test('v1.1.0 waves introduce 6 regular archetypes and flatten post-Wave 14 scaling so Waves 15-50 stay fair', () => {
  const w1 = buildWavePlan(1, () => 0.5);
  const w2 = buildWavePlan(2, () => 0.5);
  const w3 = buildWavePlan(3, () => 0.15);
  const w4 = buildWavePlan(4, () => 0.5);
  const w5 = buildWavePlan(5, () => 0.5);
  const w6 = buildWavePlan(6, () => 0.5);
  const w7 = buildWavePlan(7, () => 0.5);
  const w10 = buildWavePlan(10, () => 0.5);
  const w14 = buildWavePlan(14, () => 0.5);
  const w25 = buildWavePlan(25, () => 0.5);
  const w50 = buildWavePlan(50, () => 0.5);

  // Early rounds keep +2.5% HP / +0.5% damage ramp, mid-game ramps gently, post-14 flattens cleanly
  assert.ok(Math.abs(w1.hpMultiplier - 1) < 1e-9);
  assert.ok(Math.abs(w2.hpMultiplier - 1.025) < 1e-9);
  assert.ok(Math.abs(w3.hpMultiplier - Math.pow(1.025, 2)) < 1e-9);
  assert.ok(Math.abs(w1.damageMultiplier - 1) < 1e-9);
  assert.ok(Math.abs(w2.damageMultiplier - 1.005) < 1e-9);
  assert.ok(w6.hpMultiplier > Math.pow(1.025, 5));
  assert.ok(w14.hpMultiplier < 2.0);
  assert.ok(w25.hpMultiplier > w14.hpMultiplier && w25.hpMultiplier < 3.2);
  assert.ok(w50.hpMultiplier > w25.hpMultiplier && w50.hpMultiplier < 5.2);
  assert.ok(w25.damageMultiplier < 1.45);
  assert.ok(w50.damageMultiplier < 1.75);
  assert.ok(w50.speedMultiplier <= 1.35);
  assert.ok(w25.queue.length >= 45);
  assert.ok(w50.spawnInterval >= 0.35 && w50.spawnInterval <= 0.45);

  // New regular enemy archetypes debut on Waves 4, 7, and 10
  assert.equal(w4.queue.includes('spitter'), true);
  assert.equal(w7.queue.includes('stalker'), true);
  assert.equal(w10.queue.includes('breacher'), true);

  assert.ok(ZOMBIE_SPECS.runner.speed > ZOMBIE_SPECS.walker.speed);
  assert.ok(ZOMBIE_SPECS.runner.speed < 5.0);
  assert.ok(ZOMBIE_SPECS.stalker.speed > ZOMBIE_SPECS.walker.speed);
  assert.ok(ZOMBIE_SPECS.breacher.maxHp > ZOMBIE_SPECS.brute.maxHp);
  assert.ok(ZOMBIE_SPECS.boss.maxHp >= 1500);

  // Boss cycle scaling & faster ranged barrage recovery
  assert.ok(getBossCycleHpMultiplier(10) > getBossCycleHpMultiplier(5));
  assert.ok(getBossRangedCooldown(25) < getBossRangedCooldown(5));

  assert.equal(isBossWaveNumber(1), false);
  assert.equal(isBossWaveNumber(4), false);
  assert.equal(isBossWaveNumber(5), true);
  assert.equal(isBossWaveNumber(10), true);

  assert.equal(w4.isBossWave, false);
  assert.equal(w4.queue.includes('boss'), false);
  assert.equal(w5.isBossWave, true);
  assert.equal(w5.queue.filter((k) => k === 'boss').length, 1);
  assert.equal(w6.queue.includes('boss'), false);
  assert.equal(w10.isBossWave, true);
  assert.equal(w10.queue.filter((k) => k === 'boss').length, 1);
  assert.ok(getBossTitle(5).includes('W5'));

  const drop = rollCrateDrop('brute', 0.3, () => 0.1);
  assert.equal(drop, 'health');
});

test('Riot Breacher front shield reduces frontal bullet damage by 65%, while flanking or bypass deals full damage', () => {
  // Breacher facing south (+Z: x=0, z=1)
  // Shot fired north (-Z: x=0, z=-1) hits front shield -> 35% of 100 = 35
  const frontal = computeZombieHitDamage(100, 'breacher', 0, -1, 0, 1, false);
  assert.equal(frontal.blockedByArmor, true);
  assert.equal(frontal.finalDamage, 35);

  // Shot from flank (+X: x=1, z=0) -> full 100 damage
  const flank = computeZombieHitDamage(100, 'breacher', 1, 0, 0, 1, false);
  assert.equal(flank.blockedByArmor, false);
  assert.equal(flank.finalDamage, 100);

  // Shot from behind (+Z: x=0, z=1) -> full 100 damage
  const rear = computeZombieHitDamage(100, 'breacher', 0, 1, 0, 1, false);
  assert.equal(rear.blockedByArmor, false);
  assert.equal(rear.finalDamage, 100);

  // Explosive / armor-bypass hit front -> full 100 damage
  const bypass = computeZombieHitDamage(100, 'breacher', 0, -1, 0, 1, true);
  assert.equal(bypass.blockedByArmor, false);
  assert.equal(bypass.finalDamage, 100);
});

test('Flashlight cone check accurately reveals Shadow Stalkers inside beam and hides those outside', () => {
  // Player at (0,0) aiming straight north (angle = 0 -> fwd = (0, -1))
  assert.equal(isPointInFlashlightCone(0, 0, 0, 0, -7), true);
  assert.equal(isPointInFlashlightCone(0, 0, 0, 1.5, -7), true);
  // Behind player -> false
  assert.equal(isPointInFlashlightCone(0, 0, 0, 0, 6), false);
  // Out of flashlight range -> false
  assert.equal(isPointInFlashlightCone(0, 0, 0, 0, -18), false);
});

test('tighter UP economy and steeper upgrade costs scale cleanly up to Level 50', () => {
  assert.equal(MAX_UPGRADE_LEVEL, 50);
  assert.equal(KILLS_PER_UPGRADE_POINT, 8);
  assert.equal(WAVE_CLEAR_UP_REGULAR, 1);
  assert.equal(WAVE_CLEAR_UP_BOSS, 2);
  assert.equal(BOSS_KILL_UP_BONUS, 2);

  const levels = createInitialUpgradeLevels();
  let points = 12;

  assert.equal(getUpgradeCost(0), 1);
  assert.equal(getUpgradeCost(2), 1);
  assert.equal(getUpgradeCost(3), 2);
  assert.equal(getUpgradeCost(12), 6);
  assert.equal(getUpgradeCost(25), 11);
  assert.equal(getUpgradeCost(49), 21);

  for (let i = 0; i < 6; i++) {
    const res = purchaseUpgrade(levels, points, 'damage');
    assert.equal(res.purchased, true);
    points = res.nextPoints;
  }
  assert.equal(levels.damage, 6);
  assert.equal(points, 3); // 3 * 1 UP + 3 * 2 UP = 9 UP spent
  assert.ok(Math.abs(getDamageMultiplier(levels) - 1.48) < 1e-9);

  // Vitality, handling, mobility, and capacity scaling
  levels.vitality = 10;
  levels.handling = 10;
  levels.mobility = 10;
  levels.capacity = 5;
  assert.equal(getMaxHpForLevel(levels), 220);
  assert.ok(getDamageTakenMultiplier(levels) < 0.9);
  assert.ok(getFireRateMultiplier(levels) < 0.75);
  assert.ok(getReloadDurationMultiplier(levels) < 0.7);
  assert.ok(getMoveSpeedMultiplier(levels) > 1.15);
  assert.ok(getDashCooldownMultiplier(levels) < 0.9);
  assert.equal(getEffectiveMagSize('pistol', levels), Math.round(12 * 1.5));

  // Level 49 -> 50 costs 21 UP, then 50+ caps
  levels.damage = 49;
  assert.equal(canPurchaseUpgrade(levels, 20, 'damage'), false);
  assert.equal(canPurchaseUpgrade(levels, 21, 'damage'), true);
  const maxRes = purchaseUpgrade(levels, 25, 'damage');
  assert.equal(maxRes.purchased, true);
  assert.equal(maxRes.newLevel, 50);
  assert.equal(canPurchaseUpgrade(levels, 999, 'damage'), false);
});

test('high score and run progress (including equipped tactical gear) persist cleanly', () => {
  const map = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };

  assert.equal(loadHighScore(mockStorage), 0);
  assert.equal(saveHighScore(1250, mockStorage), 1250);
  assert.equal(loadHighScore(mockStorage), 1250);
  assert.equal(saveHighScore(800, mockStorage), 1250);
  assert.equal(saveHighScore(2400, mockStorage), 2400);
  assert.equal(loadHighScore(mockStorage), 2400);

  const savedWeapons = createInitialWeapons();
  savedWeapons[1].unlocked = true;
  savedWeapons[1].mag = 22;
  savedWeapons[1].reserve = 95;

  assert.equal(loadRunProgress(mockStorage), null);
  saveRunProgress(
    {
      lastWave: 14,
      score: 6850,
      kills: 192,
      upgradePoints: 11,
      upgradeLevels: {
        damage: 18,
        handling: 12,
        vitality: 55, // Should clamp cleanly to 50
        mobility: 6,
        capacity: 9,
      },
      activeWeapon: 'dual',
      equippedGear: 'turret',
      weapons: savedWeapons,
      hasUsedRevive: true,
      mode: 'survival',
      activeInterrupted: true,
    },
    mockStorage,
  );

  const loaded = loadRunProgress(mockStorage);
  assert.ok(loaded !== null);
  assert.equal(loaded.lastWave, 14);
  assert.equal(loaded.score, 6850);
  assert.equal(loaded.kills, 192);
  assert.equal(loaded.upgradePoints, 11);
  assert.equal(loaded.upgradeLevels.damage, 18);
  assert.equal(loaded.upgradeLevels.vitality, 50);
  assert.equal(loaded.activeWeapon, 'dual');
  assert.equal(loaded.equippedGear, 'turret');
  assert.equal(loaded.hasUsedRevive, true);
  assert.equal(loaded.mode, 'survival');
  assert.equal(loaded.activeInterrupted, true);
  assert.equal(loaded.weapons?.[1].unlocked, true);
  assert.equal(loaded.weapons?.[1].mag, 22);
  assert.equal(loaded.weapons?.[1].reserve, 95);

  clearRunProgress(mockStorage);
  assert.equal(loadRunProgress(mockStorage), null);
});

test('free revive restores 75% HP, flashes 3s invulnerability, pushes zombies, and clears nearby acid pools', () => {
  assert.equal(REVIVE_INVULN_SEC, 3.0);
  assert.equal(getReviveRestoreHp(100), 75);
  assert.equal(getReviveRestoreHp(220), 165);

  // Brief grace stays visible; 3s revive shield toggles visibly
  assert.equal(shouldFlashInvulnMesh(0.4), true);
  const flashStates = new Set<boolean>();
  for (let t = 0.6; t <= 2.9; t += 0.05) {
    flashStates.add(shouldFlashInvulnMesh(t));
  }
  assert.equal(flashStates.has(true), true);
  assert.equal(flashStates.has(false), true);

  // Shockwave knocks back nearby zombies and leaves far zombies untouched
  const near = computeReviveShockwavePush(0, 0, 2.5, 0, 0.5);
  assert.equal(near.inRange, true);
  assert.ok(near.dirX > 0.99);
  assert.ok(near.pushForce > 9);

  const far = computeReviveShockwavePush(0, 0, 14, 0, 0.5);
  assert.equal(far.inRange, false);

  // Acid pools within blast radius are cleared
  assert.equal(isAcidPoolClearedByRevive(0, 0, 4, 4, 1.5), true);
  assert.equal(isAcidPoolClearedByRevive(0, 0, 15, 0, 1.5), false);
});

test('tactical gear specs and cycling cover mine, turret, and flashbang with long cooldowns', () => {
  assert.deepEqual(TACTICAL_GEAR_ORDER, ['mine', 'turret', 'flashbang']);
  assert.ok(TACTICAL_GEAR_SPECS.mine.cooldownSec >= 12);
  assert.ok(TACTICAL_GEAR_SPECS.turret.cooldownSec >= 15);
  assert.ok(TACTICAL_GEAR_SPECS.flashbang.cooldownSec >= 12);
  assert.equal(getNextTacticalGear('mine'), 'turret');
  assert.equal(getNextTacticalGear('turret'), 'flashbang');
  assert.equal(getNextTacticalGear('flashbang'), 'mine');
});

test('app version matches 3.1.2 release', () => {
  assert.equal(APP_VERSION, '3.1.2');
});

test('dynamic weather cycles across states, escalates to storm on boss waves, and parses query overrides', () => {
  assert.equal(getWeatherForWaveStart(1), 'clear');
  assert.equal(getWeatherForWaveStart(5), 'storm');
  assert.equal(getNextWeatherKind('clear', 1), 'mist');
  assert.equal(getNextWeatherKind('mist', 2), 'rain');
  assert.equal(getNextWeatherKind('rain', 3), 'storm');
  assert.equal(getNextWeatherKind('storm', 4), 'clear');
  assert.equal(getNextWeatherKind('clear', 5), 'storm');

  assert.equal(parseWeatherParam('STORM'), 'storm');
  assert.equal(parseWeatherParam('invalid'), null);
  assert.ok(WEATHER_PRESETS.storm.rainIntensity > WEATHER_PRESETS.rain.rainIntensity);
  assert.ok(WEATHER_PRESETS.storm.groundRoughness < WEATHER_PRESETS.clear.groundRoughness);
  assert.equal(WEATHER_PRESETS.storm.lightningEnabled, true);
});

test('minimap projects world coordinates, clamps out-of-bounds points, and includes courtyard obstacles', () => {
  const center = worldToMinimap(0, 0, 100);
  assert.equal(center.x, 50);
  assert.equal(center.y, 50);

  const nw = worldToMinimap(-ARENA_HALF_SIZE, -ARENA_HALF_SIZE, 100);
  const se = worldToMinimap(ARENA_HALF_SIZE, ARENA_HALF_SIZE, 100);
  assert.equal(nw.x, 6);
  assert.equal(nw.y, 6);
  assert.equal(se.x, 94);
  assert.equal(se.y, 94);

  const clamped = worldToMinimap(999, -999, 100);
  assert.equal(clamped.x, 94);
  assert.equal(clamped.y, 6);

  const shapes = getMinimapObstacles(100);
  assert.equal(shapes.length, COURTYARD_OBSTACLES.length);
  assert.ok(shapes.some((s) => s.kind === 'lamp'));
  assert.ok(shapes.some((s) => s.kind === 'car'));
});

test('strict numeric SemVer comparison handles v prefixes and multi-digit segments accurately', () => {
  assert.deepEqual(parseSemVer('v1.2.0'), [1, 2, 0]);
  assert.deepEqual(parseSemVer('1.2.10'), [1, 2, 10]);
  assert.deepEqual(parseSemVer('invalid'), [0, 0, 0]);

  assert.equal(compareSemVer('v1.2.10', 'v1.2.2'), 1);
  assert.equal(compareSemVer('1.2.0', 'v1.2.0'), 0);
  assert.equal(compareSemVer('v1.1.9', 'v1.2.0'), -1);

  assert.equal(isRemoteVersionNewer('1.2.1', 'v1.2.0'), true);
  assert.equal(isRemoteVersionNewer('v2.0.0', 'v1.9.9'), true);
  assert.equal(isRemoteVersionNewer('v1.2.0', 'v1.2.0'), false);
  assert.equal(isRemoteVersionNewer('v1.1.5', 'v1.2.0'), false);
  assert.equal(isRemoteVersionNewer('0.0.0', 'v1.2.0'), false);
});

test('game settings persist and clamp mobile pixelRatio to 1.5 max', () => {
  const map = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };

  assert.deepEqual(loadSettings(mockStorage), DEFAULT_GAME_SETTINGS);
  saveSettings(
    {
      ...DEFAULT_GAME_SETTINGS,
      graphicsQuality: 'medium',
      fpsCap: 30,
      hapticsEnabled: false,
      autoFire: true,
      showFps: true,
      masterVolume: 0.6,
      musicVolume: 0.4,
      sfxVolume: 0.9,
      touchHud: {
        ...DEFAULT_GAME_SETTINGS.touchHud,
        joystickScale: 1.25,
        buttonOpacity: 0.75,
        dashOffset: { x: -24, y: 12 },
      },
    },
    mockStorage,
  );
  const loaded = loadSettings(mockStorage);
  assert.equal(loaded.graphicsQuality, 'medium');
  assert.equal(loaded.fpsCap, 30);
  assert.equal(loaded.hapticsEnabled, false);
  assert.equal(loaded.autoFire, true);
  assert.equal(loaded.showFps, true);
  assert.equal(loaded.masterVolume, 0.6);
  assert.equal(loaded.musicVolume, 0.4);
  assert.equal(loaded.sfxVolume, 0.9);
  assert.equal(loaded.touchHud.joystickScale, 1.25);
  assert.equal(loaded.touchHud.buttonOpacity, 0.75);
  assert.deepEqual(loaded.touchHud.dashOffset, { x: -24, y: 12 });

  // Mobile DPR 3.0 clamps strictly to <= 1.5, Low quality uses 0.75x scale
  assert.equal(getEffectivePixelRatio('high', 3.0, true, false), 1.5);
  assert.equal(getEffectivePixelRatio('medium', 3.0, true, false), 1.25);
  assert.equal(getEffectivePixelRatio('low', 3.0, false, false), 0.75);
  assert.equal(getEffectivePixelRatio('high', 3.0, false, true), 1);
  assert.equal(getEffectivePixelRatio('high', 2.0, false, false), 2);
  assert.equal(shouldEnableShadows('low', false), false);
  assert.equal(shouldEnableShadows('high', false), true);
  assert.equal(shouldEnableShadows('high', true), false);
  assert.equal(shouldEnableBloom('low', false), false);
  assert.equal(shouldEnableBloom('medium', false), false);
  assert.equal(shouldEnableBloom('high', false), true);
  assert.equal(shouldEnableBloom('high', true), false);
  assert.equal(getRainQualityScale('low'), 0);
  assert.equal(getRainQualityScale('high'), 1);
});

test('career stats, 12 skin thresholds, 8 classes, permanent scrap upgrades, and bestiary mastery work end-to-end', () => {
  assert.equal(SKIN_ORDER.length, 12);
  assert.equal(CLASS_ORDER.length, 8);

  const map = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };

  const career = createDefaultCareerStats();
  assert.deepEqual(career.unlockedSkins, ['nightwatch']);
  assert.equal(isClassUnlocked('vanguard', career), true);
  assert.equal(isClassUnlocked('engineer', career), false);
  assert.equal(isClassUnlocked('recon', career), false);
  assert.equal(isClassUnlocked('demolitionist', career), false);

  // Cross wave 8 + 500 kills + 5 bosses + 25,000 score
  career.totalKills = 500;
  career.bestWave = 10;
  career.bestScore = 26000;
  career.bossesKilled = 5;
  const newlyUnlocked = evaluateSkinUnlocks(career);
  assert.deepEqual(newlyUnlocked, [
    'crimson_recon',
    'hazmat_breacher',
    'cyber_ronin',
    'storm_phantom',
  ]);
  assert.equal(isClassUnlocked('engineer', career), true);
  assert.equal(isClassUnlocked('recon', career), true);
  assert.equal(isClassUnlocked('demolitionist', career), true);

  // Golden Sovereign still locked until 1500 kills or 50000 score
  const goldProg = getSkinProgress('golden_sovereign', career);
  assert.equal(goldProg.unlocked, false);

  // Scrap reward & permanent upgrades
  career.scrap = computeRunScrapReward({
    wave: 10,
    kills: 150,
    bossesKilledInRun: 2,
  });
  assert.ok(career.scrap > 100);
  const buyHp = purchasePermanentUpgrade(career, 'baseHp');
  assert.equal(buyHp.purchased, true);
  assert.equal(getPermanentBaseHpBonus(buyHp.career.permanentUpgrades), 10);
  assert.ok(getPermanentReloadMultiplier({ ...buyHp.career.permanentUpgrades, reloadSpeed: 5 }) < 0.85);
  assert.equal(getPermanentStartingUpBonus({ ...buyHp.career.permanentUpgrades, startingUp: 3 }), 3);
  assert.ok(getPermanentDashCooldownMultiplier({ ...buyHp.career.permanentUpgrades, dashCooldown: 4 }) < 0.9);

  // Save and reload career
  buyHp.career.killsByEnemyType.walker = 210;
  saveCareerStats(buyHp.career, mockStorage);
  const reloaded = loadCareerStats(mockStorage);
  assert.equal(reloaded.totalKills, 500);
  assert.equal(reloaded.killsByEnemyType.walker, 210);
  assert.equal(getBestiaryMasteryBonusPct(210), 10);
  assert.ok(Math.abs(getBestiaryMasteryMultiplier('walker', reloaded.killsByEnemyType) - 1.1) < 1e-9);
  assert.equal(getBestiaryMasteryMultiplier('runner', reloaded.killsByEnemyType), 1);
});

test('perks, weapon mastery, and weapon evolutions unlock deterministically without duplicates', () => {
  assert.equal(PERK_ORDER.length, 11);
  const owned = ['cryo_rounds', 'vampiric_rounds'] as const;
  const draft = rollPerkDraftChoices([...owned], createSeededRng('perk-seed-1'));
  assert.equal(draft.length, 3);
  assert.equal(new Set(draft).size, 3);
  assert.equal(draft.includes('cryo_rounds'), false);

  const mastery = createInitialWeaponMastery();
  assert.equal(MAX_WEAPON_MASTERY_LEVEL, 5);
  assert.equal(getWeaponMasteryCost(0), 1);
  assert.equal(getWeaponMasteryCost(2), 2);
  assert.equal(getWeaponMasteryCost(4), 3);

  let up = 20;
  for (let i = 0; i < 5; i++) {
    const res = purchaseWeaponMastery(mastery, up, 'shotgun');
    assert.equal(res.purchased, true);
    up = res.nextPoints;
  }
  assert.equal(mastery.shotgun, 5);
  assert.equal(purchaseWeaponMastery(mastery, up, 'shotgun').purchased, false);
  assert.ok(Math.abs(getWeaponMasteryDamageMult(5) - 1.5) < 1e-9);

  mastery.smg = 5;
  const upgrades = createInitialUpgradeLevels();
  upgrades.handling = 5;

  const unlocked = evaluateWeaponEvolutions(
    mastery,
    upgrades,
    ['incendiary', 'piercing_core', 'shockwave_coil'],
    [],
  );
  assert.deepEqual(unlocked, ['dragons_breath', 'rail_smg', 'tesla_coil']);

  // Already evolved entries are not returned twice
  const repeat = evaluateWeaponEvolutions(
    mastery,
    upgrades,
    ['incendiary', 'piercing_core', 'shockwave_coil'],
    unlocked,
  );
  assert.deepEqual(repeat, []);
});

test('dedicated tactical gadgets, 3 arenas, 5 modes, 9-enemy bestiary, daily seed, and callsign validation work cleanly', () => {
  assert.deepEqual(GADGET_ORDER, ['tripmine', 'decoy', 'wire', 'mortar']);
  assert.equal(getNextGadget('tripmine'), 'decoy');
  assert.equal(getNextGadget('mortar'), 'tripmine');
  assert.ok(GADGET_SPECS.mortar.damage > 400);

  assert.deepEqual(ARENA_ORDER, [
    'courtyard',
    'parking_deck',
    'helipad',
    'subway',
    'biolab',
    'rooftop',
  ]);
  for (const arenaId of ARENA_ORDER) {
    const spec = ARENA_SPECS[arenaId];
    assert.ok(spec.barrelCoords.length >= 4);
    assert.ok(spec.cryoCanisterCoords.length >= 2);
    assert.equal(spec.tacticalPads.length, 2);
    assert.equal(spec.generatorCoords.length, 2);
    assert.equal(spec.supplyDropCoords.length, 4);
    const minimapObs = getMinimapObstacles(100, spec.obstacles, spec.halfSize);
    assert.equal(minimapObs.length, spec.obstacles.length);
  }
  assert.ok(ARENA_SPECS.helipad.spawnIntervalMultiplier < 1.0);
  assert.equal(ARENA_SPECS.subway.hasTrainHazard, true);
  assert.ok((ARENA_SPECS.biolab.toxicVents?.length ?? 0) >= 4);
  assert.equal(ARENA_SPECS.rooftop.hasOpenDropEdges, true);

  assert.deepEqual(GAME_MODE_ORDER, [
    'normal',
    'storm',
    'blackout',
    'boss_rush',
    'extraction',
    'siege',
    'weekly',
    'sandbox',
    'daily',
  ]);
  assert.equal(GAME_MODE_SPECS.blackout.rewardMultiplier, 2);
  assert.equal(GAME_MODE_SPECS.sandbox.rewardMultiplier, 0);
  assert.equal(isBossWaveNumber(1, 'boss_rush'), true);
  assert.equal(isBossWaveNumber(1, 'normal'), false);

  const w3 = buildWavePlan(3, () => 0.5);
  const w6 = buildWavePlan(6, () => 0.5);
  assert.equal(w3.queue.includes('bomber'), true);
  assert.equal(w6.queue.includes('howler'), true);
  assert.equal(BESTIARY_ENTRIES.length, 15);

  // Daily challenge deterministic for same UTC key
  const d1 = getDailyChallengeConfig('2026-11-22');
  const d2 = getDailyChallengeConfig('2026-11-22');
  assert.deepEqual(d1, d2);

  // Callsign / Player Name sanitization & validation (3-15 chars, letters/numbers/spaces)
  assert.equal(sanitizeCallsign('ghost_99!@#'), 'ghost 99');
  assert.equal(sanitizeCallsign('Night Wolf 777799'), 'Night Wolf 7777');
  assert.equal(isValidCallsign('NIGHT WOLF 7'), true);
  assert.equal(isValidCallsign('   '), false);
  assert.equal(isValidCallsign('AB'), false);
  assert.equal(isValidCallsign('1234567890123456'), false);

  // v2.0.0 run snapshot persistence
  const map = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
  saveRunProgress(
    {
      lastWave: 6,
      score: 4200,
      kills: 88,
      upgradePoints: 4,
      upgradeLevels: createInitialUpgradeLevels(),
      weaponMastery: { ...createInitialWeaponMastery(), shotgun: 5 },
      activeWeapon: 'shotgun',
      equippedGear: 'turret',
      equippedGadget: 'mortar',
      arena: 'parking_deck',
      mode: 'blackout',
      ownedPerks: ['incendiary', 'uv_overdrive'],
      evolvedWeapons: ['dragons_breath'],
      activeInterrupted: true,
    },
    mockStorage,
  );
  const restored = loadRunProgress(mockStorage)!;
  assert.equal(restored.arena, 'parking_deck');
  assert.equal(restored.mode, 'blackout');
  assert.equal(restored.equippedGadget, 'mortar');
  assert.equal(restored.weaponMastery?.shotgun, 5);
  assert.deepEqual(restored.ownedPerks, ['incendiary', 'uv_overdrive']);
  assert.deepEqual(restored.evolvedWeapons, ['dragons_breath']);
});

test('v3.0.0 Phase 1 weapons, evolutions, ultimates, cursed perks, synergies, drones, combo & execution dash work cleanly', () => {
  // Weapon supply draft returns 3 unique armory weapons & vulcan spin-up accelerates fire rate
  const weapons = createInitialWeapons();
  const draft = rollWeaponSupplyDraftChoices(weapons, createSeededRng('wep-draft-1'));
  assert.equal(draft.length, 3);
  assert.equal(new Set(draft).size, 3);
  for (const wId of draft) {
    assert.equal(PHASE1_ARMORY_WEAPONS.includes(wId), true);
  }
  const vulcanCold = getEffectiveFireInterval('vulcan_minigun', 0, 0);
  const vulcanSpun = getEffectiveFireInterval('vulcan_minigun', 0, 1);
  assert.ok(vulcanSpun < vulcanCold * 0.5);

  // All 10 weapon/turret Tier-2 evolutions unlock and update display labels
  const mastery = createInitialWeaponMastery();
  for (const k of Object.keys(mastery) as Array<keyof typeof mastery>) {
    mastery[k] = 5;
  }
  const upgrades = createInitialUpgradeLevels();
  upgrades.handling = 5;
  const allEvos = evaluateWeaponEvolutions(
    mastery,
    upgrades,
    [
      'incendiary',
      'piercing_core',
      'shockwave_coil',
      'cryo_rounds',
      'dash_shockwave',
      'extended_drums',
      'critical_optics',
    ],
    [],
  );
  assert.equal(allEvos.length, 10);
  assert.equal(getEvolvedWeaponDisplay('cryo_carbine', 'Cryo-Carbine', allEvos).name, 'Absolute Zero Beam');
  assert.equal(getEvolvedWeaponDisplay('pulse_katana', 'Pulse Katana', allEvos).isEvolved, true);
  assert.ok(getWeaponEvolutionHint('gauss_carbine')?.includes('Singularity Railgun'));

  // Class ultimates
  for (const c of CLASS_ORDER) {
    assert.ok(ULTIMATE_SPECS[c].name.length > 0);
  }
  let ultCharge = 0;
  ultCharge = gainUltimateCharge(ultCharge, 400, true);
  assert.ok(ultCharge > 10 && ultCharge < ULTIMATE_MAX_CHARGE);
  assert.equal(isUltimateReady(ultCharge), false);
  ultCharge = gainUltimateCharge(99, 100, false);
  assert.equal(ultCharge, ULTIMATE_MAX_CHARGE);
  assert.equal(isUltimateReady(ultCharge), true);

  // Cursed perks
  assert.equal(CURSED_PERK_ORDER.length, 3);
  const pickedCursed = rollCursedPerkChoice([], () => 0.1, 0.25);
  assert.ok(pickedCursed !== null);
  assert.equal(rollCursedPerkChoice([], () => 0.9, 0.25), null);
  assert.equal(rollCursedPerkChoice([...CURSED_PERK_ORDER], () => 0.0, 1.0), null);

  // Gadget-Perk synergies
  assert.equal(SYNERGY_ORDER.length, 4);
  const syn = evaluateActiveSynergies(['cryo_rounds', 'incendiary'], 'mortar');
  assert.equal(syn.includes('frost_mortar'), true);
  assert.equal(syn.includes('nuke_decoy'), true);

  // Scrap Armory weapons & Autonomous Drones
  assert.equal(DRONE_ORDER.length, 4);
  const career = createDefaultCareerStats();
  career.scrap = 300;
  const droneBuy = unlockOrEquipDrone(career, 'scrap_magnet');
  assert.equal(droneBuy.purchased, true);
  assert.equal(droneBuy.career.equippedDrone, 'scrap_magnet');
  assert.ok(droneBuy.career.scrap < 300);
  // Toggling equipped drone un-equips cleanly
  const droneOff = unlockOrEquipDrone(droneBuy.career, 'scrap_magnet');
  assert.equal(droneOff.purchased, false);
  assert.equal(droneOff.career.equippedDrone, 'none');

  const wepBuy = unlockArmoryWeapon(droneOff.career, 'pulse_katana');
  assert.equal(wepBuy.unlocked, true);
  assert.equal(wepBuy.career.unlockedWeapons.includes('pulse_katana'), true);
  assert.equal(DRONE_SPECS.laser_scout.scrapCost, 50);

  // Killstreak Combo System
  let combo = createInitialComboState();
  const k1 = registerComboKill(combo);
  combo = k1.next;
  assert.equal(combo.count, 1);
  assert.equal(k1.multiplier, 1.0);
  const k2 = registerComboKill(combo);
  combo = k2.next;
  assert.equal(k2.newCallout, 'DOUBLE KILL');
  assert.ok(k2.multiplier > 1.0);
  assert.equal(getComboCallout(8), 'RAMPAGE');
  assert.equal(getComboMultiplier(50), 5.0);
  combo = tickComboState(combo, COMBO_DECAY_SEC + 0.1);
  assert.equal(combo.count, 0);

  // Execution Dash
  assert.equal(canExecuteDashTarget(20, 100), true);
  assert.equal(canExecuteDashTarget(30, 100), false);
  const execRewards = computeExecutionRewards(100, 30);
  assert.equal(execRewards.hpRestore, 10);
  assert.equal(execRewards.ammoRestore, 3);

  // Run snapshot persistence with Phase 1 fields
  const map = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
  saveRunProgress(
    {
      lastWave: 9,
      score: 12000,
      kills: 210,
      upgradePoints: 3,
      upgradeLevels: createInitialUpgradeLevels(),
      activeWeapon: 'pulse_katana',
      equippedDrone: 'cryo_drone',
      ownedCursedPerks: ['cursed_glass_cannon'],
      ultimateCharge: 72,
      weaponDraftPending: true,
      activeInterrupted: true,
    },
    mockStorage,
  );
  const restoredP1 = loadRunProgress(mockStorage)!;
  assert.equal(restoredP1.activeWeapon, 'pulse_katana');
  assert.equal(restoredP1.equippedDrone, 'cryo_drone');
  assert.deepEqual(restoredP1.ownedCursedPerks, ['cursed_glass_cannon']);
  assert.equal(restoredP1.ultimateCharge, 72);
  assert.equal(restoredP1.weaponDraftPending, true);
});

test('v3.0.0 Phase 2 elite affixes, Hard-CC DR, mid-wave events, 3-phase boss, Overdrive scaling & flanking work cleanly', () => {
  // Elites only start naturally at Wave 6+, and Wave 12+ can roll double affixes
  assert.equal(ELITE_AFFIX_ORDER.length, 5);
  assert.deepEqual(rollEliteAffixes(5, () => 0.0), []);
  const w6Elite = rollEliteAffixes(6, () => 0.01);
  assert.equal(w6Elite.length, 1);
  const w12Double = rollEliteAffixes(12, () => 0.01);
  assert.equal(w12Double.length, 2);
  assert.notEqual(w12Double[0], w12Double[1]);

  // Hard-CC immunity window & cryo_proof affix
  assert.equal(canApplyHardCc(0, []), true);
  assert.equal(canApplyHardCc(1.5, []), false);
  assert.equal(canApplyHardCc(0, ['cryo_proof']), false);

  // Mid-wave events start Wave 3+
  assert.equal(MID_WAVE_EVENT_ORDER.length, 3);
  assert.equal(rollMidWaveEvent(2, () => 0.0), null);
  const ev = rollMidWaveEvent(3, () => 0.01);
  assert.ok(ev !== null && MID_WAVE_EVENT_ORDER.includes(ev));

  // 3-Phase Boss HP thresholds (>65% P1, 65%..30% P2, <=30% P3)
  assert.equal(getBossPhaseForHp(1000, 1000), 1);
  assert.equal(getBossPhaseForHp(660, 1000), 1);
  assert.equal(getBossPhaseForHp(650, 1000), 2);
  assert.equal(getBossPhaseForHp(310, 1000), 2);
  assert.equal(getBossPhaseForHp(300, 1000), 3);

  // Overdrive late-game scaling & new Phase 2 zombie specs
  assert.equal(getOverdriveTier(9), 0);
  assert.equal(getOverdriveTier(10), 1);
  assert.equal(getOverdriveTier(15), 2);
  assert.equal(getOverdriveTier(20), 3);
  assert.equal(getLateGameArmorRatio(9), 0);
  assert.ok(getLateGameArmorRatio(12) > 0);
  assert.ok(getLateGameProjectileSpeedMult(15) > 1.2);
  const w9 = buildWavePlan(9, () => 0.5);
  assert.equal(w9.queue.includes('juggernaut'), true);
  assert.equal(w9.queue.includes('necromancer'), true);
  assert.equal(w9.queue.includes('matriarch'), true);

  // Flanking & Neon Rooftop drop checks
  const flankL = computeFlankingVector(0, 0, 10, 0, 1);
  const flankR = computeFlankingVector(0, 0, 10, 0, -1);
  assert.ok(Math.abs(flankL.dirZ + flankR.dirZ) < 1e-6);
  assert.ok(Math.abs(flankL.dirZ) > 0.2);
  assert.equal(isRooftopEdgeDrop(21.7, 0, 22, 0.35), true);
  assert.equal(isRooftopEdgeDrop(10, 10, 22, 0.35), false);

  // Juggernaut armor-shatter weapon check
  assert.equal(isJuggernautShatterWeapon('gauss_carbine'), true);
  assert.equal(isJuggernautShatterWeapon('pulse_katana'), true);
  assert.equal(isJuggernautShatterWeapon('pistol'), false);

  // In-run Scrap persistence
  const map = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
  saveRunProgress(
    {
      lastWave: 8,
      score: 9400,
      kills: 150,
      upgradePoints: 2,
      upgradeLevels: createInitialUpgradeLevels(),
      activeWeapon: 'pistol',
      arena: 'subway',
      inRunScrap: 45,
      activeInterrupted: true,
    },
    mockStorage,
  );
  const restoredP2 = loadRunProgress(mockStorage)!;
  assert.equal(restoredP2.arena, 'subway');
  assert.equal(restoredP2.inRunScrap, 45);
});

test('v3.0.0 Phase 3 new modes, Weekly Mutator rotation, Extraction scaling, Tech Lab, Weapon Camos & Daily Contracts work cleanly', () => {
  // Extraction waves & multipliers
  assert.equal(EXTRACTION_HOLD_SEC, 20);
  assert.equal(isExtractionWave(4), false);
  assert.equal(isExtractionWave(5), true);
  assert.equal(isExtractionWave(10), true);
  assert.equal(getExtractionMultiplier(5), 3);
  assert.equal(getExtractionMultiplier(10), 4);
  assert.equal(getExtractionMultiplier(15), 5);

  // Weekly mutator deterministic rotation
  assert.equal(WEEKLY_MUTATOR_ORDER.length, 5);
  const w1 = getWeeklyTrialConfig('2026-W47');
  const w2 = getWeeklyTrialConfig('2026-W47');
  assert.deepEqual(w1, w2);
  assert.ok(WEEKLY_MUTATOR_ORDER.includes(w1.mutator));

  // Tech Lab 5-tier skill tree & bonuses
  assert.equal(TECH_LAB_ORDER.length, 5);
  assert.equal(TECH_LAB_MAX_TIER, 5);
  const defaultTech = createDefaultTechLabLevels();
  const baseBonuses = getTechLabBonuses(defaultTech);
  assert.equal(baseBonuses.maxHpBonus, 0);
  assert.equal(baseBonuses.bonusGadgetCharges, 0);
  assert.equal(baseBonuses.startingPerkRerolls, 0);

  let career = createDefaultCareerStats();
  career.scrap = 5000;
  for (let tier = 0; tier < 5; tier++) {
    const cost = getTechLabUpgradeCost('tactical_rig', tier);
    assert.ok(cost > 0);
    const res = purchaseTechLabUpgrade(career, 'tactical_rig');
    assert.equal(res.purchased, true);
    assert.equal(res.newTier, tier + 1);
    career = res.career;
  }
  assert.equal(purchaseTechLabUpgrade(career, 'tactical_rig').purchased, false);
  for (let i = 0; i < 3; i++) {
    career = purchaseTechLabUpgrade(career, 'salvage_protocol').career;
    career = purchaseTechLabUpgrade(career, 'reinforced_plating').career;
  }
  const upgradedBonuses = getTechLabBonuses(career.techLab);
  assert.equal(upgradedBonuses.bonusGadgetCharges, 3);
  assert.equal(upgradedBonuses.startingPerkRerolls, 2);
  assert.equal(upgradedBonuses.maxHpBonus, 60);
  assert.ok(Math.abs(upgradedBonuses.armorDrBonus - 0.12) < 1e-9);
  assert.ok(upgradedBonuses.scrapMult > 1.3);

  // Weapon Mastery Camos & passive kill bonuses
  assert.equal(WEAPON_CAMO_ORDER.length, 4);
  assert.deepEqual(getUnlockedWeaponCamos(0), ['none']);
  assert.deepEqual(getUnlockedWeaponCamos(100), ['none', 'carbon_fiber']);
  assert.deepEqual(getUnlockedWeaponCamos(500), [
    'none',
    'carbon_fiber',
    'tactical_gold',
  ]);
  assert.deepEqual(getUnlockedWeaponCamos(1500), [
    'none',
    'carbon_fiber',
    'tactical_gold',
    'reactive_neon',
  ]);
  assert.equal(getWeaponCamoDamageMultiplier(0), 1);
  assert.ok(Math.abs(getWeaponCamoDamageMultiplier(100) - 1.05) < 1e-9);
  assert.ok(Math.abs(getWeaponCamoDamageMultiplier(500) - 1.1) < 1e-9);
  assert.ok(Math.abs(getWeaponCamoDamageMultiplier(1500) - 1.15) < 1e-9);

  career.killsByWeapon.rifle = 520;
  assert.equal(equipWeaponCamo(career, 'rifle', 'reactive_neon').changed, false);
  const goldEquip = equipWeaponCamo(career, 'rifle', 'tactical_gold');
  assert.equal(goldEquip.changed, true);
  assert.equal(goldEquip.career.equippedCamos.rifle, 'tactical_gold');

  // 3 Deterministic Rotating Daily Contracts + Claim Scrap
  const dateKey = '2026-11-24';
  const contractsA = getDailyContractsForDate(dateKey);
  const contractsB = getDailyContractsForDate(dateKey);
  assert.equal(contractsA.length, 3);
  assert.deepEqual(contractsA, contractsB);

  let cState = createDefaultDailyContractsState(dateKey);
  const targetSpec = contractsA[0];
  const evtRes = recordContractEvent(
    cState,
    targetSpec.eventType,
    targetSpec.target,
    dateKey,
  );
  cState = evtRes.state;
  assert.equal(evtRes.newlyCompleted.length, 1);
  assert.equal(getClaimableDailyContractsCount(cState, dateKey), 1);

  career.dailyContracts = cState;
  const scrapBefore = career.scrap;
  const claimRes = claimCareerDailyContract(career, targetSpec.id, dateKey);
  assert.equal(claimRes.claimed, true);
  assert.equal(claimRes.reward, targetSpec.scrapReward);
  assert.equal(claimRes.career.scrap, scrapBefore + targetSpec.scrapReward);
  assert.equal(getClaimableDailyContractsCount(claimRes.career.dailyContracts, dateKey), 0);
  // Repeating claim fails cleanly & date rollover resets contracts
  assert.equal(
    claimCareerDailyContract(claimRes.career, targetSpec.id, dateKey).claimed,
    false,
  );
  const nextDay = refreshDailyContractsForDate(claimRes.career.dailyContracts, '2026-11-25');
  assert.equal(nextDay.dateKey, '2026-11-25');
  assert.deepEqual(nextDay.claimedIds, []);
});

test('Phase 4 clan tags and Live Next Rival calculation track overtakes accurately', () => {
  assert.equal(sanitizeClanTag(' drg!9 '), 'DRG9');
  assert.equal(isValidClanTag(''), true);
  assert.equal(isValidClanTag('DR'), false);
  assert.equal(isValidClanTag('DRG'), true);
  assert.equal(isValidClanTag('APEX'), true);

  const map = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
  assert.equal(saveClanTag('drg!', mockStorage), 'DRG');
  assert.equal(loadClanTag(mockStorage), 'DRG');
  assert.equal(saveClanTag('', mockStorage), '');
  assert.equal(loadClanTag(mockStorage), '');

  const rivals = [
    { uid: 'u1', callsign: 'TGROHITH', clanTag: 'DRG', score: 10000 },
    { uid: 'u2', callsign: 'NIGHTFALL', clanTag: '', score: 5000 },
    { uid: 'u-self', callsign: 'ME', clanTag: 'DRG', score: 3000 },
    { uid: 'u3', callsign: 'ROOKIE', clanTag: 'FOX', score: 1500 },
  ];

  // At 500 pts, closest rival above us is #4 ROOKIE (1500)
  const r0 = computeNextRival(500, rivals, 'u-self');
  assert.ok(r0);
  assert.equal(r0.rank, 4);
  assert.equal(r0.callsign, 'ROOKIE');
  assert.equal(r0.scoreToOvertake, 1000);

  // At 3500 pts, skips our own cached row 'u-self' (#3) and targets #2 NIGHTFALL (5000)
  const r1 = computeNextRival(3500, rivals, 'u-self');
  assert.ok(r1);
  assert.equal(r1.rank, 2);
  assert.equal(r1.callsign, 'NIGHTFALL');
  assert.equal(r1.scoreToOvertake, 1500);

  // At 12000 pts, we hold #1 and no rivals remain above us
  assert.equal(computeNextRival(12000, rivals, 'u-self'), null);
});

test('v3.1.0 Legends & Ascension: 6 chips, 4 tacticals, T1-T10 Threat Ascension, Black Market & weather presets work cleanly', () => {
  // 4 new classes have Class Tactical [E] specs, original 4 do not
  assert.equal(hasClassTactical('vanguard'), false);
  assert.equal(hasClassTactical('chrono_strider'), true);
  assert.equal(hasClassTactical('pyro_chemist'), true);
  assert.equal(hasClassTactical('cyber_necro'), true);
  assert.equal(hasClassTactical('valkyrie_vanguard'), true);
  assert.ok((CLASS_TACTICAL_SPECS.chrono_strider?.cooldownSec ?? 0) >= 10);

  // 6 Tactical Chips & computeChipModifiers (max 3 equipped)
  assert.equal(CHIP_ORDER.length, 6);
  assert.equal(MAX_EQUIPPED_CHIPS, 3);
  const chipMods = computeChipModifiers([
    'vampire_fang',
    'boss_hunter',
    'shield_capacitor',
    'greed_protocol', // 4th ignored when computing cap
  ]);
  assert.equal(chipMods.healOnKillBonus, 3);
  assert.equal(chipMods.bossEliteDamageMult, 1.25);
  assert.equal(chipMods.waveStartOvershield, 35);
  assert.ok(Math.abs(chipMods.overshieldCapMult - 1.15) < 1e-9);
  assert.equal(chipMods.scrapMultBonus, 0);

  // Unlocking & equipping up to 3 chips rotates cleanly
  let career = createDefaultCareerStats();
  career.scrap = 500;
  for (const ch of ['vampire_fang', 'boss_hunter', 'greed_protocol', 'rapid_venting'] as const) {
    const res = unlockOrToggleTacticalChip(career, ch);
    assert.equal(res.changed, true);
    assert.equal(res.purchased, true);
    career = res.career;
  }
  assert.equal(career.unlockedChips.length, 4);
  assert.equal(career.equippedChips.length, 3);
  // Equipping 4th unlocked chip rotates out oldest
  const toggleOn = unlockOrToggleTacticalChip(career, 'rapid_venting');
  assert.equal(toggleOn.equipped, true);
  assert.deepEqual(toggleOn.career.equippedChips, [
    'boss_hunter',
    'greed_protocol',
    'rapid_venting',
  ]);
  // Toggling equipped chip off unequips it
  const toggleOff = unlockOrToggleTacticalChip(toggleOn.career, 'boss_hunter');
  assert.equal(toggleOff.equipped, false);
  assert.deepEqual(toggleOff.career.equippedChips, [
    'greed_protocol',
    'rapid_venting',
  ]);

  // Threat Ascension T1-T10 scaling & Wave 20 unlock progression
  assert.equal(clampThreatLevel(99), MAX_THREAT_LEVEL);
  const t1 = getThreatModifiers(1);
  const t5 = getThreatModifiers(5);
  assert.equal(t1.scrapMultiplier, 1);
  assert.equal(t5.scrapMultiplier, 2);
  assert.ok(t5.enemyHpMultiplier > 1.7);
  assert.ok(t5.eliteChanceBonus > 0.1);

  assert.equal(evaluateThreatUnlock(career, 19, 1).unlockedNewTier, false);
  const thrProg = applyThreatRunProgress(career, 20, 1);
  assert.equal(thrProg.unlockedNewTier, true);
  assert.equal(thrProg.newMaxTier, 2);
  const selectedT2 = setCareerThreatLevel(thrProg.career, 2);
  assert.equal(selectedT2.selectedThreatLevel, 2);
  const clampedT9 = setCareerThreatLevel(selectedT2, 9);
  assert.equal(clampedT9.selectedThreatLevel, 2);

  // Black Market offers & progressive overclock pricing
  const bm0 = buildBlackMarketOffers(0, []);
  const bm2 = buildBlackMarketOffers(2, ['shield_overcharge']);
  assert.equal(bm0.length, 3);
  assert.equal(bm0[0].cost, 25);
  assert.equal(bm2[0].cost, 45);
  assert.equal(bm2[1].purchased, true);

  // Weather presets & parseWeatherParam
  assert.equal(SELECTABLE_WEATHER_ORDER.includes('acid_rain'), true);
  assert.equal(SELECTABLE_WEATHER_ORDER.includes('crimson_dust'), true);
  assert.equal(SELECTABLE_WEATHER_ORDER.includes('midnight_eclipse'), true);
  assert.equal(parseWeatherParam('acid_rain'), 'acid_rain');
  assert.equal(parseWeatherParam('crimson_dust'), 'crimson_dust');
  assert.equal(parseWeatherParam('midnight_eclipse'), 'midnight_eclipse');
  assert.equal(sanitizeWeatherToggle('acid_rain'), 'acid_rain');
  assert.equal(sanitizeWeatherToggle('bad_value'), 'auto');
  const withWeather = setCareerWeatherPreset(clampedT9, 'midnight_eclipse');
  assert.equal(withWeather.selectedWeatherPreset, 'midnight_eclipse');
});

test('v3.1.2 decluttered HUD toast selection, 2.5s auto-fade timing & compact weapon formatting work cleanly', () => {
  assert.equal(HUD_TOAST_DURATION_MS, 2500);
  assert.equal(
    selectActiveHudNotification({
      phase: 'paused',
      rivalOvertakenBanner: 'RANK #3 OVERTAKEN',
      evolutionBanner: null,
      hazardWarningBanner: null,
      skinUnlockToast: null,
      pickupToast: 'RAPID FIRE · 8s',
      bossKillCamActive: false,
      waveBanner: null,
    }),
    null,
  );

  const eventToast = selectActiveHudNotification({
    phase: 'playing',
    rivalOvertakenBanner: null,
    evolutionBanner: null,
    hazardWarningBanner: 'SUDDEN EMP OUTAGE — FLIP BREAKER SWITCH!',
    skinUnlockToast: null,
    pickupToast: null,
    bossKillCamActive: false,
    waveBanner: 'WAVE 4',
  });
  assert.ok(eventToast);
  assert.equal(eventToast.tone, 'rose');
  assert.match(eventToast.text, /EMP OUTAGE/);

  const rivalToast = selectActiveHudNotification({
    phase: 'playing',
    rivalOvertakenBanner: 'RANK #3 OVERTAKEN — PASSED [DRG] TGGAMER!',
    evolutionBanner: null,
    hazardWarningBanner: 'SUDDEN EMP OUTAGE',
    skinUnlockToast: null,
    pickupToast: 'RAPID FIRE · 8s',
    bossKillCamActive: false,
    waveBanner: null,
  });
  assert.equal(rivalToast?.tone, 'emerald');

  assert.equal(
    formatCompactWeaponAmmo('Hellfire Gatling', 178, 392, {
      infiniteReserve: false,
      isReloading: false,
      minigunRemaining: 0,
    }),
    'HELLFIRE GATLING • 178/392',
  );
  assert.equal(
    formatCompactWeaponAmmo('M9 Tactical', 12, 0, {
      infiniteReserve: true,
      isReloading: false,
      minigunRemaining: 0,
    }),
    'M9 TACTICAL • 12/∞',
  );
  assert.equal(
    formatCompactWeaponAmmo('MP5', 0, 120, {
      infiniteReserve: false,
      isReloading: true,
      minigunRemaining: 0,
    }),
    'MP5 • RLD',
  );
});








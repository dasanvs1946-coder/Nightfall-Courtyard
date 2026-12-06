import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SoundEngine } from '../audio/soundEngine';
import {
  ARENA_HALF_SIZE,
  COURTYARD_OBSTACLES,
  raycastCircleDistance,
  raycastObstaclesAndWalls,
  resolveArenaCollisions,
} from '../game/collision';
import {
  CachedRivalEntry,
  clearRunProgress,
  computeNextRival,
  loadCachedTop20Rivals,
  loadCallsign,
  loadClanTag,
  loadHighScore,
  loadRunProgress,
  saveCachedTop20Rivals,
  saveCallsign,
  saveClanTag,
  saveHighScore,
  saveRunProgress,
} from '../game/storage';
import {
  computeReviveShockwavePush,
  canExecuteDashTarget,
  computeExecutionRewards,
  getReviveRestoreHp,
  isAcidPoolClearedByRevive,
  REVIVE_INVULN_SEC,
  REVIVE_SHOCKWAVE_RADIUS,
  shouldFlashInvulnMesh,
} from '../game/revive';
import {
  ActiveEventHudState,
  ArenaId,
  BlackMarketOffer,
  BlackMarketOfferId,
  CareerStats,
  CrateKind,
  CursedPerkId,
  DailyContractEventType,
  DailyMutatorId,
  DamageNumberKind,
  DroneId,
  EliteAffixId,
  EvolutionId,
  FloatingDamage,
  GadgetId,
  GameModeId,
  GamePhase,
  GameSettings,
  GeneratorHudStatus,
  HudSnapshot,
  MidWaveEventId,
  MinimapHazard,
  MinimapPickup,
  NextRivalInfo,
  ObstacleBox,
  PadPromptHudState,
  PerkId,
  PermanentUpgradeId,
  SavedRunProgress,
  SkinId,
  SurvivorClassId,
  SynergyId,
  TacticalChipId,
  TacticalGearId,
  TacticalPadKind,
  TechLabUpgradeId,
  UpgradeId,
  UpgradeLevels,
  WeaponCamoId,
  WeaponId,
  WeaponMasteryLevels,
  WeaponRuntimeState,
  WeatherKind,
  WeatherToggleId,
  WeeklyMutatorId,
  ZombieKind,
} from '../game/types';
import { ARENA_SPECS, GAME_MODE_SPECS } from '../game/arenas';
import {
  CC_IMMUNITY_DURATION_SEC,
  canApplyHardCc,
  computeFlankingVector,
  ELITE_AFFIX_SPECS,
  getBossPhaseForHp,
  isJuggernautShatterWeapon,
  isRooftopEdgeDrop,
  MID_WAVE_EVENT_SPECS,
  rollEliteAffixes,
  rollMidWaveEvent,
} from '../game/elitesAndEvents';
import {
  COMBO_DECAY_SEC,
  ComboState,
  createInitialComboState,
  getComboCallout,
  getComboMultiplier,
  registerComboKill,
  tickComboState,
} from '../game/combo';
import {
  createSeededRng,
  DAILY_MUTATOR_SPECS,
  getDailyChallengeConfig,
} from '../game/dailyChallenge';
import { DRONE_SPECS } from '../game/drones';
import { GADGET_SPECS, getNextGadget } from '../game/gadgets';
import {
  CURSED_PERK_SPECS,
  evaluateWeaponEvolutions,
  EVOLUTION_SPECS,
  PERK_ORDER,
  PERK_SPECS,
  rollCursedPerkChoice,
  rollPerkDraftChoices,
} from '../game/perks';
import { evaluateActiveSynergies } from '../game/synergies';
import {
  TACTICAL_GEAR_SPECS,
  getNextTacticalGear,
} from '../game/tacticalGear';
import {
  CLASS_TACTICAL_SPECS,
  gainUltimateCharge,
  getClassTacticalSpec,
  hasClassTactical,
  isUltimateReady,
  ULTIMATE_MAX_CHARGE,
  ULTIMATE_SPECS,
} from '../game/ultimates';
import {
  BLACK_MARKET_DURATION_SEC,
  buildBlackMarketOffers,
  clampThreatLevel,
  getThreatModifiers,
} from '../game/ascension';
import { CHIP_SPECS, computeChipModifiers } from '../game/chips';
import {
  BOSS_KILL_UP_BONUS,
  createInitialUpgradeLevels,
  createInitialWeaponMastery,
  getDamageMultiplier,
  getDamageTakenMultiplier,
  getDashCooldownMultiplier,
  getEffectiveMagSize,
  getFireRateMultiplier,
  getMaxHpForLevel,
  getMoveSpeedMultiplier,
  getReloadDurationMultiplier,
  getWeaponMasteryDamageMult,
  KILLS_PER_UPGRADE_POINT,
  purchaseUpgrade,
  purchaseWeaponMastery,
  UPGRADE_SPECS,
  WAVE_CLEAR_UP_BOSS,
  WAVE_CLEAR_UP_REGULAR,
} from '../game/upgrades';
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
  WavePlan,
  ZOMBIE_SPECS,
} from '../game/waves';
import {
  canFireWeapon,
  canStartReload,
  completeReload,
  consumeAmmoOnFire,
  createInitialWeapons,
  getEffectiveFireInterval,
  getNextUnlockedWeapon,
  getPrevUnlockedWeapon,
  grantAmmoCrate,
  rollWeaponSupplyDraftChoices,
  unlockWeaponsForWave,
  WEAPON_ORDER,
  WEAPON_SPECS,
} from '../game/weapons';
import {
  applyBossPhase2Glow,
  applyPlayerSkin,
  applyWeaponCamoToGroup,
  buildBarbedWireMesh,
  buildBiolabGlassPod,
  buildBlackMarketDroneRig,
  buildBossPowerPylon,
  buildBreakerSwitchMesh,
  buildCarMesh,
  buildCombatDroneRig,
  buildConcretePillar,
  buildCornerBrazier,
  buildCrateCluster,
  buildCryoCanister,
  buildDecoyFlare,
  buildDeployableTurretRig,
  buildDumpster,
  buildExplosiveBarrel,
  buildExtractionZoneRig,
  buildFloodlightGenerator,
  buildFriendlyThrallRig,
  buildHoloDecoyMesh,
  buildJerseyBarrier,
  buildLaserTripmine,
  buildMortarTargetRing,
  buildNanoShieldDomeMesh,
  buildOrbitalPodMesh,
  buildOrbitalRailBeamRig,
  buildPickupCrate,
  buildPlayerRig,
  buildProximityMineMesh,
  buildRiskSupplyCrate,
  buildSiegeReactorCoreMesh,
  buildSingularityVortexMesh,
  buildStreetLamp,
  buildSubwayTrainMesh,
  buildTacticalPadStation,
  buildTechPillarMesh,
  buildThermiteWallMesh,
  buildToxicVentMesh,
  buildZombieRig,
  CombatDroneRig,
  DeployableTurretRig,
  disposeObject3DTree,
  disposeSharedModelGeometries,
  ExplosiveBarrelRig,
  FloodlightGeneratorRig,
  PlayerRig,
  ProximityMineRig,
  StreetLampRig,
  updateDiegeticFootArcs,
  ZombieRig,
} from './models';
import {
  applyThreatRunProgress,
  claimCareerDailyContract,
  CLASS_SPECS,
  computeRunScrapReward,
  equipWeaponCamo,
  evaluateSkinUnlocks,
  getBestiaryMasteryMultiplier,
  getPermanentBaseHpBonus,
  getPermanentDashCooldownMultiplier,
  getPermanentReloadMultiplier,
  getPermanentStartingUpBonus,
  loadCareerStats,
  purchasePermanentUpgrade,
  purchaseTechLabUpgrade,
  saveCareerStats,
  setCareerThreatLevel,
  setCareerWeatherPreset,
  SKIN_SPECS,
  unlockArmoryWeapon,
  unlockOrEquipDrone,
  unlockOrToggleTacticalChip,
} from '../game/career';
import {
  EXTRACTION_HOLD_SEC,
  getExtractionMultiplier,
  getHighestUnlockedCamo,
  getTechLabBonuses,
  getWeaponCamoDamageMultiplier,
  getWeeklyTrialConfig,
  isExtractionWave,
  recordContractEvent,
  refreshDailyContractsForDate,
  WEAPON_CAMO_SPECS,
} from '../game/phase3Meta';
import {
  getEffectivePixelRatio,
  getRainQualityScale,
  isMobileDeviceViewport,
  loadSettings,
  saveSettings,
  shouldEnableBloom,
  shouldEnableShadows,
} from '../game/settings';

import {
  hapticDash,
  hapticExecution,
  hapticLowHpWarning,
  hapticMortarImpact,
  hapticPlayerDamage,
  hapticRecoil,
  hapticReviveShockwave,
  hapticShotgunBlast,
  hapticTurretDeploy,
  hapticUltimate,
  setHapticsEnabled,
} from '../services/haptics';
import {
  getNextWeatherKind,
  getWeatherForWaveStart,
  sanitizeWeatherToggle,
  WEATHER_PRESETS,
} from '../game/weather';
import {
  createAsphaltTextures,
  createBloodSplatTexture,
  createBrickWallTexture,
  createContactShadowTexture,
  createCrateTexture,
  createDirectionalSplatterTexture,
  createHazardChevronTexture,
  createLightPoolTexture,
  createPlazaEmblemTexture,
  createSidewalkTexture,
} from './textures';

interface ActiveZombie {
  id: number;
  kind: ZombieKind;
  rig: ZombieRig;
  x: number;
  z: number;
  vx: number;
  vz: number;
  knockVx: number;
  knockVz: number;
  facingYaw: number;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  damage: number;
  attackRange: number;
  attackWindup: number;
  attackCooldown: number;
  knockbackResist: number;
  scoreValue: number;
  weaveSeed: number;
  flankSide: number;
  hitFlashTimer: number;
  windupTimer: number;
  isWindingUp: boolean;
  cooldownTimer: number;
  rangedCooldown: number;
  stunTimer: number;
  revealTimer: number;
  wasRevealed: boolean;
  lungeTimer: number;
  chargeCooldown: number;
  chargeTimer: number;
  chargePending: boolean;
  chargeDirX: number;
  chargeDirZ: number;
  acidTargetX: number;
  acidTargetZ: number;
  dying: boolean;
  deathTimer: number;
  walkPhase: number;
  lastStepIndex: number;
  howlerBuffTimer: number;
  howlerCooldown: number;
  cryoTimer: number;
  cryoFreezeTimer: number;
  burnTimer: number;
  burnDps: number;
  phase2Triggered: boolean;
  bossSlamCooldown: number;
  affixes: EliteAffixId[];
  juggernautArmorIntact: boolean;
  ccImmunityTimer: number;
  overshieldHp: number;
  specialCooldown: number;
  fallingTimer: number;
  bossPhase: 1 | 2 | 3;
  p2Spawned: boolean;
  p3Spawned: boolean;
  sweepTimer: number;
  sweepAngle: number;
  lastHitWeaponId?: WeaponId;
}

interface ActiveBarrel {
  id: string;
  rig: ExplosiveBarrelRig;
  x: number;
  z: number;
  active: boolean;
  respawnTimer: number;
}

interface ActiveGenerator {
  id: string;
  rig: FloodlightGeneratorRig;
  x: number;
  z: number;
  powered: boolean;
  hp: number;
  maxHp: number;
  chargeProgress: number;
  activeRemaining: number;
  playerInside: boolean;
}

interface ActiveSupplyCrate {
  id: number;
  mesh: THREE.Group;
  x: number;
  z: number;
  age: number;
  life: number;
}

interface ActiveTripmine {
  root: THREE.Group;
  x: number;
  z: number;
  armTimer: number;
  life: number;
  charges: number;
}

interface ActiveDecoy {
  root: THREE.Group;
  x: number;
  z: number;
  life: number;
  maxLife: number;
}

interface ActiveWire {
  root: THREE.Group;
  x: number;
  z: number;
  life: number;
  tickTimer: number;
}

interface ActiveMortar {
  group: THREE.Group;
  fillMat: THREE.MeshBasicMaterial;
  x: number;
  z: number;
  age: number;
  duration: number;
}

interface ActiveHomingMissile {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  life: number;
  blastRadius: number;
  targetId: number | null;
}

interface ActiveCrescentWave {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  speed: number;
  damage: number;
  life: number;
  hitIds: Set<number>;
}

interface ActiveSingularityVortex {
  group: THREE.Group;
  x: number;
  z: number;
  life: number;
  tickTimer: number;
  damage: number;
}

interface ActiveOrbitalStrike {
  delay: number;
  ringGroup: THREE.Group | null;
  ringFillMat: THREE.MeshBasicMaterial | null;
  x: number;
  z: number;
  detonated: boolean;
  age: number;
  duration: number;
}

interface ActiveNapalmZone {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  x: number;
  z: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  damage: number;
}

interface BossProjectile {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  life: number;
}

interface AcidProjectile {
  mesh: THREE.Mesh;
  startX: number;
  startZ: number;
  targetX: number;
  targetZ: number;
  elapsed: number;
  duration: number;
  damage: number;
}

interface AcidPuddle {
  active: boolean;
  x: number;
  z: number;
  age: number;
  duration: number;
  tickTimer: number;
  damage: number;
}

interface ActiveMine {
  rig: ProximityMineRig;
  x: number;
  z: number;
  armTimer: number;
  life: number;
}

interface ActiveTurret {
  rig: DeployableTurretRig;
  x: number;
  z: number;
  life: number;
  fireTimer: number;
  flashTimer: number;
  hp: number;
  maxHp: number;
  isPadTurret?: boolean;
}

interface ActiveRuntimeObstacle extends ObstacleBox {
  hp: number;
  mesh?: THREE.Group;
}

interface ActiveCryoCanister {
  id: string;
  root: THREE.Group;
  x: number;
  z: number;
  active: boolean;
  respawnTimer: number;
}

interface ActiveTacticalPad {
  kind: TacticalPadKind;
  label: string;
  cost: number;
  x: number;
  z: number;
  root: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
  standProgress: number;
  playerInside: boolean;
  activeRemaining: number;
}

interface ActiveToxicVent {
  x: number;
  z: number;
  root: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
  tickTimer: number;
}

interface ActiveBossPylon {
  id: number;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  root: THREE.Group;
}

interface ActiveOrbitalPod {
  x: number;
  z: number;
  root: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
  progress: number;
}

interface ActiveBreakerSwitch {
  x: number;
  z: number;
  root: THREE.Group;
}

interface CorpseRecord {
  kind: ZombieKind;
  x: number;
  z: number;
  age: number;
}

interface ActiveBossMortar {
  group: THREE.Group;
  fillMat: THREE.MeshBasicMaterial;
  x: number;
  z: number;
  age: number;
  duration: number;
  damage: number;
}

interface FlashRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  maxRadius: number;
}

interface ActivePickup {
  id: number;
  kind: CrateKind;
  mesh: THREE.Group;
  x: number;
  z: number;
  age: number;
  life: number;
}

interface TracerSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  angle: number;
  length: number;
  r: number;
  g: number;
  b: number;
  life: number;
  maxLife: number;
}

interface CasingSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  life: number;
  maxLife: number;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  r: number;
  g: number;
  b: number;
  splatsOnLand: boolean;
}

interface BloodDecalSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  currentScaleX: number;
  currentScaleY: number;
  targetScaleX: number;
  targetScaleY: number;
  age: number;
  opacity: number;
}

interface RainDropSlot {
  x: number;
  y: number;
  z: number;
  speed: number;
  len: number;
}

interface ActiveHoloDecoy {
  x: number;
  z: number;
  life: number;
  mesh: THREE.Group;
}

interface ActiveThermiteWall {
  x: number;
  z: number;
  yaw: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  root: THREE.Group;
  coreMat: THREE.MeshBasicMaterial;
}

interface ActiveFriendlyThrall {
  id: number;
  x: number;
  z: number;
  life: number;
  attackCooldown: number;
  speed: number;
  damage: number;
  overloaded: boolean;
  rig: ReturnType<typeof buildFriendlyThrallRig>;
}

interface RewindSnapshot {
  time: number;
  x: number;
  z: number;
  hp: number;
  overshield: number;
  mag: number;
}

interface FloatingDamageInternal {
  id: number;
  wx: number;
  wy: number;
  wz: number;
  amount: number;
  isCrit: boolean;
  isWeakpoint?: boolean;
  blockedByArmor?: boolean;
  kind?: DamageNumberKind;
  label?: string;
  age: number;
  duration: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onFloatingDamageUpdate: (items: FloatingDamage[]) => void;
  onSavedProgressUpdate?: (saved: SavedRunProgress | null) => void;
  onCareerUpdate?: (career: CareerStats) => void;
  onSettingsUpdate?: (settings: GameSettings) => void;
}

const MAX_TRACERS = 48;
const MAX_CASINGS = 72;
const MAX_PARTICLES = 180;
const MAX_DECALS = 56;
const MAX_RAIN_DROPS = 180;
const MAX_ACID_POOLS = 16;
const MAX_ACID_IMPACT_RINGS = 12;
const ZOMBIE_LIGHT_POOL_SIZE = 5;
const PLAYER_RADIUS = 0.48;
const PLAYER_SPEED = 6.8;
const DASH_DURATION = 0.17;
const DASH_SPEED = 20.5;
const DASH_COOLDOWN = 2.4;

// Pre-allocated scratch math helpers (Zero GC in loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.94);
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private sound = new SoundEngine();

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private disposables: Array<{ dispose: () => void }> = [];

  private shadowTex!: THREE.CanvasTexture;
  private bloodSplatTex!: THREE.CanvasTexture;
  private bloodStreakTex!: THREE.CanvasTexture;
  private playerRig!: PlayerRig;
  private laserBeam!: THREE.Mesh;
  private laserDot!: THREE.Mesh;
  private moonLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private groundMat!: THREE.MeshStandardMaterial;
  private groundMesh!: THREE.Mesh;

  private tracerMesh!: THREE.InstancedMesh;
  private tracers: TracerSlot[] = [];
  private tracerCursor = 0;
  private casingMesh!: THREE.InstancedMesh;
  private casings: CasingSlot[] = [];
  private casingCursor = 0;
  private particleMesh!: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private decals: BloodDecalSlot[] = [];
  private decalCursor = 0;
  private ambientDust!: THREE.Points;
  private dustMat!: THREE.PointsMaterial;
  private rainMesh!: THREE.InstancedMesh;
  private rainMat!: THREE.MeshBasicMaterial;
  private rainDrops: RainDropSlot[] = [];
  private acidPoolDiscMesh!: THREE.InstancedMesh;
  private acidPoolRimMesh!: THREE.InstancedMesh;
  private acidImpactRingMesh!: THREE.InstancedMesh;
  private cornerEmbers: Array<{
    mesh: THREE.Mesh;
    light: THREE.PointLight | null;
    phase: number;
  }> = [];
  private streetLamps: Array<{
    rig: StreetLampRig;
    phase: number;
    glitchCooldown: number;
    glitchTimer: number;
  }> = [];
  private zombieLights: THREE.PointLight[] = [];
  private zombieLightCandidates: Array<{ z: ActiveZombie; score: number }> = [];

  private frameId = 0;
  private disposed = false;
  private lastTimestamp = 0;
  private lastFrameRenderMs = 0;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private bloomActive = false;
  private resizeObserver: ResizeObserver;
  private viewportW = 1;
  private viewportH = 1;

  // Settings, Career & FPS
  private settings: GameSettings = loadSettings();
  private career: CareerStats = loadCareerStats();
  private skinPreviewActive = false;
  private skinPreviewId: SkinId | null = null;
  private skinPreviewRotation = 0;
  private skinUnlockToast: string | null = null;
  private skinUnlockToastTimer = 0;
  private bossesKilledInRun = 0;
  private lastScrapEarned = 0;
  private fpsFrameCount = 0;
  private fpsElapsed = 0;
  private currentFps = 60;

  // Game State
  private phase: GamePhase = 'title';
  private playerX = 0;
  private playerZ = 0;
  private playerAimAngle = 0; // 0 = -Z (north)
  private playerWalkPhase = 0;
  private cachedMuzzleX = 0;
  private cachedMuzzleZ = -1;
  private hp = 100;
  private maxHp = 100;
  private ghostHp = 100;
  private score = 0;
  private highScore = loadHighScore();
  private isNewHighScore = false;
  private kills = 0;
  private damageTaken = 0;

  private weapons: WeaponRuntimeState[] = createInitialWeapons();
  private activeWeapon: WeaponId = 'pistol';
  private fireCooldown = 0;
  private isReloading = false;
  private reloadTimer = 0;
  private rapidFireRemaining = 0;
  private muzzleFlashTimer = 0;
  private recoilOffset = 0;

  private dashTimer = 0;
  private dashCooldownTimer = 0;
  private dashDirX = 0;
  private dashDirZ = -1;
  private invulnTimer = 0;
  private hasUsedRevive = false;
  private arenaGroup = new THREE.Group();
  private arena: ArenaId = loadRunProgress()?.arena ?? 'courtyard';
  private mode: GameModeId = (() => {
    const savedMode = loadRunProgress()?.mode;
    return savedMode && savedMode !== 'survival' ? savedMode : 'normal';
  })();
  private dailyDateKey: string | null = null;
  private dailyMutator: DailyMutatorId | undefined = undefined;
  private dailyMutatorLabel: string | null = null;
  private seededRng: (() => number) | null = null;
  private perkDraftSeedCursor = 0;
  private callsign = loadCallsign();
  private clanTag = loadClanTag();
  private selfUid: string | null = null;
  private cachedRivals: CachedRivalEntry[] = loadCachedTop20Rivals();
  private currentNextRival: NextRivalInfo | null = null;
  private rivalOvertakenBanner: string | null = null;
  private rivalOvertakenTimer = 0;

  private arenaResources!: {
    sidewalkTex: THREE.CanvasTexture;
    crateTex: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
    brickTex: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
    lightPoolTex: THREE.CanvasTexture;
    plazaEmblemTex: THREE.CanvasTexture;
    hazardTex: THREE.CanvasTexture;
  };

  // Tactical Gear & Dedicated Gadget State
  private equippedGear: TacticalGearId = loadRunProgress()?.equippedGear ?? 'mine';
  private gearCooldownTimer = 0;
  private activeMines: ActiveMine[] = [];
  private activeTurrets: ActiveTurret[] = [];
  private equippedGadget: GadgetId = loadRunProgress()?.equippedGadget ?? 'tripmine';
  private gadgetCooldownTimer = 0;
  private activeTripmines: ActiveTripmine[] = [];
  private activeDecoys: ActiveDecoy[] = [];
  private activeWires: ActiveWire[] = [];
  private activeMortars: ActiveMortar[] = [];
  private flashRings: FlashRing[] = [];
  private flashRingGeo = new THREE.RingGeometry(0.82, 1.0, 32);

  // Interactive Arena Mechanics & Phase 2 Map Hazards / Events
  private runtimeObstacles: ActiveRuntimeObstacle[] = [];
  private barrels: ActiveBarrel[] = [];
  private cryoCanisters: ActiveCryoCanister[] = [];
  private tacticalPads: ActiveTacticalPad[] = [];
  private toxicVents: ActiveToxicVent[] = [];
  private toxicVentCycleTimer = 9.0;
  private toxicVentState: 'idle' | 'warning' | 'active' = 'idle';
  private subwayTrainMesh: THREE.Group | null = null;
  private subwayTrainWarningMesh: THREE.Mesh | null = null;
  private subwayTrainWarningMat: THREE.MeshBasicMaterial | null = null;
  private subwayTrainActive = false;
  private subwayTrainX = -34;
  private subwayTrainCooldown = 14;
  private subwayTrainWarningTimer = 0;
  private subwayTrainHitIds = new Set<number>();
  private inRunScrap = 0;
  private overchargeTimer = 0;
  private hazardWarningBanner: string | null = null;
  private hazardWarningTimer = 0;
  private activeEventId: MidWaveEventId | null = null;
  private activeOrbitalPod: ActiveOrbitalPod | null = null;
  private activeBreakerSwitch: ActiveBreakerSwitch | null = null;
  private bloodMoonRemaining = 0;
  private empActive = false;
  private waveEventTriggerTimer = 6.5;
  private waveEventTriggeredThisWave = false;
  private bossPylons: ActiveBossPylon[] = [];
  private bossMortars: ActiveBossMortar[] = [];
  private recentCorpses: CorpseRecord[] = [];
  private wavesSincePropRespawn = 0;
  private empJammerDisableActive = false;
  private generators: ActiveGenerator[] = [];
  private supplyCrate: ActiveSupplyCrate | null = null;
  private supplyDropTimer = 18;
  private minigunRemaining = 0;

  // Perks, Evolutions, Cursed Pacts & Weapon Mastery
  private weaponMastery: WeaponMasteryLevels = createInitialWeaponMastery();
  private ownedPerks: PerkId[] = [];
  private ownedCursedPerks: CursedPerkId[] = [];
  private perkDraftChoices: PerkId[] | null = null;
  private cursedDraftChoice: CursedPerkId | null = null;
  private weaponDraftChoices: WeaponId[] | null = null;
  private weaponDraftSeedCursor = 0;
  private evolvedWeapons: EvolutionId[] = [];
  private evolutionBanner: string | null = null;
  private evolutionBannerTimer = 0;
  private vampiricKillCounter = 0;

  // Phase 3: Weekly Trials, Siege Reactor Core, Extraction Chopper, Multi-Charge Gadgets & Rerolls
  private weeklyMutator: WeeklyMutatorId | null = null;
  private weeklyMutatorName: string | null = null;
  private reactorCore: {
    x: number;
    z: number;
    radius: number;
    hp: number;
    maxHp: number;
    group: THREE.Group;
    coreMat: THREE.MeshStandardMaterial;
    crystal: THREE.Mesh;
  } | null = null;
  private extractionZone: {
    x: number;
    z: number;
    active: boolean;
    wavedOff: boolean;
    wave: number;
    holdProgress: number;
    root: THREE.Group;
    ringMat: THREE.MeshBasicMaterial;
    chopper: THREE.Group;
    rotor: THREE.Group;
  } | null = null;
  private extractedVictory = false;
  private customGameOverTitle: string | null = null;
  private gadgetCharges = 1;
  private gadgetMaxCharges = 1;
  private perkRerollsRemaining = 0;
  private extractionPressureTimer = 4.0;

  // Ultimates, Drones, Execution Dash, Killstreak Combo & Phase 1 Projectiles + v3.1.0 Ascension/Legends
  private ultimateCharge = 0;
  private ultimateActiveTimer = 0;
  private nanoShieldDome!: THREE.Group;
  private droneRig: CombatDroneRig | null = null;
  private droneOrbitAngle = 0;
  private droneActionTimer = 0.8;
  private comboState: ComboState = createInitialComboState();
  private vulcanSpinUp = 0;
  private lowHpHapticCooldown = 0;
  private executedDashIds = new Set<number>();

  private activeThreatLevel = clampThreatLevel(loadCareerStats().selectedThreatLevel);
  private overshield = 0;
  private overclockStacks = 0;
  private classTacticalCooldownTimer = 0;
  private classTacticalActiveTimer = 0;
  private stasisActiveTimer = 0;
  private stasisStoredDamage = 0;
  private rewindHistory: RewindSnapshot[] = [];
  private rewindRecordTimer = 0;
  private runElapsedSec = 0;
  private holoDecoys: ActiveHoloDecoy[] = [];
  private thermiteWalls: ActiveThermiteWall[] = [];
  private friendlyThralls: ActiveFriendlyThrall[] = [];
  private orbitalBeamRig: ReturnType<typeof buildOrbitalRailBeamRig> | null = null;
  private orbitalBeamRemaining = 0;
  private orbitalBeamTickTimer = 0;
  private bossKillCamTimer = 0;
  private bossKillCamX = 0;
  private bossKillCamZ = 0;
  private blackMarketDrone: {
    active: boolean;
    remaining: number;
    x: number;
    z: number;
    rig: ReturnType<typeof buildBlackMarketDroneRig>;
    purchasedIds: BlackMarketOfferId[];
  } | null = null;
  private blackMarketSpawnedWave = 0;
  private skinTrailStepTimer = 0;

  private homingMissiles: ActiveHomingMissile[] = [];
  private missileGeo = new THREE.ConeGeometry(0.14, 0.42, 6);
  private missileMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  private crescentWaves: ActiveCrescentWave[] = [];
  private crescentGeo = new THREE.TorusGeometry(0.9, 0.08, 6, 18, Math.PI * 0.85);
  private crescentMat = new THREE.MeshBasicMaterial({
    color: 0xc084fc,
    transparent: true,
    opacity: 0.9,
  });
  private singularityVortices: ActiveSingularityVortex[] = [];
  private orbitalStrikes: ActiveOrbitalStrike[] = [];
  private napalmZones: ActiveNapalmZone[] = [];
  private napalmGeo = new THREE.CircleGeometry(2.2, 24);

  // Wave & Entities
  private wave = 1;
  private wavePlan: WavePlan = buildWavePlan(1);
  private spawnTimer = 0.8;
  private wavePauseTimer = 0;
  private waveBanner: string | null = null;
  private waveBannerTimer = 0;
  private pickupToast: string | null = null;
  private pickupToastTimer = 0;

  private nextEntityId = 1;
  private zombies: ActiveZombie[] = [];
  private pickups: ActivePickup[] = [];
  private bossProjectiles: BossProjectile[] = [];
  private bossProjGeo = new THREE.SphereGeometry(0.24, 10, 8);
  private bossProjMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
  private acidProjectiles: AcidProjectile[] = [];
  private acidProjGeo = new THREE.SphereGeometry(0.22, 8, 6);
  private acidProjMat = new THREE.MeshBasicMaterial({ color: 0xa3e635 });
  private acidPuddles: AcidPuddle[] = [];
  private floatingDamages: FloatingDamageInternal[] = [];

  // Dynamic Weather & Blood Splatter State
  private weatherOverride: WeatherKind | null = null;
  private weatherKind: WeatherKind = 'clear';
  private weatherTimer = 22;
  private weatherRainStrength = 0;
  private weatherFogDensity = 0.0145;
  private weatherWindX = 0.35;
  private weatherWindZ = 0.2;
  private lightningTimer = 6.5;
  private lightningFlash = 0;
  private fogColorCurrent = new THREE.Color(0x070a10);
  private fogColorTarget = new THREE.Color(0x070a10);
  private lightningColor = new THREE.Color(0x60a5fa);
  private bloodSplatter = 0;
  private bloodSeed = 1;

  // Upgrades & Simulation Pause
  private upgradePoints = 1;
  private killsTowardNextUp = 0;
  private upgradeLevels: UpgradeLevels = createInitialUpgradeLevels();
  private uiSimulationPaused = false;
  private initialWave = 1;

  // Camera & Juice
  private camPos = new THREE.Vector3(0, 20, 12);
  private camLook = new THREE.Vector3(0, 0, 0);
  private camRecoilX = 0;
  private camRecoilZ = 0;
  private trauma = 0;
  private hitstopTimer = 0;
  private titleOrbitAngle = 0.4;
  private hudEmitTimer = 0;
  private lastEmittedPhase: GamePhase | null = null;

  // Input State
  private keys = new Set<string>();
  private mouseDown = false;
  private hasMouseAim = false;
  private mouseClientX = 0;
  private mouseClientY = 0;
  private moveStickX = 0;
  private moveStickY = 0;
  private aimStickX = 0;
  private aimStickY = 0;
  private aimStickActive = false;
  private gamepadMoveX = 0;
  private gamepadMoveY = 0;
  private gamepadAimX = 0;
  private gamepadAimY = 0;
  private gamepadAimActive = false;
  private gamepadFireHeld = false;
  private prevGamepadButtons: boolean[] = [];

  constructor(
    container: HTMLElement,
    callbacks: EngineCallbacks,
    autostart: boolean,
    startWave = 1,
    startWeather: WeatherKind | null = null,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.weatherOverride = startWeather;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      preserveDrawingBuffer: this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    this.container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070a10);
    this.scene.fog = new THREE.FogExp2(0x070a10, 0.0165);

    this.camera = new THREE.PerspectiveCamera(46, 1, 0.5, 160);

    // Procedural Studio Environment Map (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.disposables.push(envTex);
    pmrem.dispose();

    this.buildArenaScene();
    this.buildPools();

    this.updateSize();
    this.applyGraphicsSettings();
    applyPlayerSkin(this.playerRig, this.career.equippedSkinId);
    this.applyClassFlashlightVisuals();
    this.syncEquippedDroneVisuals();
    setHapticsEnabled(this.settings.hapticsEnabled);
    this.sound.setVolumes(
      this.settings.masterVolume,
      this.settings.musicVolume,
      this.settings.sfxVolume,
    );
    this.resizeObserver = new ResizeObserver(() => this.updateSize());
    this.resizeObserver.observe(this.container);

    this.attachEvents(canvas);

    this.initialWave = Math.max(1, Math.min(50, Math.floor(startWave)));
    if (this.weatherOverride) {
      this.applyWeatherImmediate(this.weatherOverride);
    } else if (
      this.career.selectedWeatherPreset &&
      this.career.selectedWeatherPreset !== 'auto'
    ) {
      this.applyWeatherImmediate(this.career.selectedWeatherPreset as WeatherKind);
    }
    this.missileGeo.rotateX(Math.PI / 2);
    this.crescentGeo.rotateX(-Math.PI / 2);
    this.napalmGeo.rotateX(-Math.PI / 2);
    this.disposables.push(
      this.bossProjGeo,
      this.bossProjMat,
      this.acidProjGeo,
      this.acidProjMat,
      this.flashRingGeo,
      this.missileGeo,
      this.missileMat,
      this.crescentGeo,
      this.crescentMat,
      this.napalmGeo,
    );

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    if (autostart) {
      this.startNewGame({ fromBeginning: true });
    } else {
      this.setPhase('title');
      this.updateTitleCamera(0);
      this.renderFrame();
      this.emitHudSnapshot(true);
    }

    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  private buildArenaScene(): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const asphalt = createAsphaltTextures(maxAniso);
    const sidewalkTex = createSidewalkTexture(maxAniso);
    const crateTex = createCrateTexture(maxAniso);
    const brickTex = createBrickWallTexture(maxAniso);
    this.shadowTex = createContactShadowTexture();
    this.bloodSplatTex = createBloodSplatTexture();
    this.bloodStreakTex = createDirectionalSplatterTexture();
    const lightPoolTex = createLightPoolTexture();
    const plazaEmblemTex = createPlazaEmblemTexture(maxAniso);
    const hazardTex = createHazardChevronTexture(maxAniso);
    this.arenaResources = {
      sidewalkTex,
      crateTex,
      brickTex,
      lightPoolTex,
      plazaEmblemTex,
      hazardTex,
    };
    this.disposables.push(
      ...[
        asphalt.map,
        asphalt.roughnessMap,
        asphalt.bumpMap,
        sidewalkTex,
        crateTex.map,
        crateTex.bumpMap,
        brickTex.map,
        brickTex.bumpMap,
        this.shadowTex,
        this.bloodSplatTex,
        this.bloodStreakTex,
        lightPoolTex,
        plazaEmblemTex,
        hazardTex,
      ].filter((item): item is NonNullable<typeof item> => Boolean(item)),
    );

    // 1. Lighting Rig: Cool moonlight key + silhouette rim light + Hemisphere fill
    this.hemiLight = new THREE.HemisphereLight(0x5275b5, 0x181310, 1.02);
    this.scene.add(this.hemiLight);

    this.moonLight = new THREE.DirectionalLight(0xa5c8ff, 1.42);
    this.moonLight.position.set(16, 28, 12);
    this.moonLight.castShadow = !this.isSoftwareGl;
    this.moonLight.shadow.mapSize.width = 1024;
    this.moonLight.shadow.mapSize.height = 1024;
    this.moonLight.shadow.camera.near = 2;
    this.moonLight.shadow.camera.far = 75;
    this.moonLight.shadow.camera.left = -25;
    this.moonLight.shadow.camera.right = 25;
    this.moonLight.shadow.camera.top = 25;
    this.moonLight.shadow.camera.bottom = -25;
    this.moonLight.shadow.bias = -0.0005;
    this.moonLight.shadow.normalBias = 0.02;
    this.scene.add(this.moonLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.58);
    rimLight.position.set(-18, 16, -20);
    this.scene.add(rimLight);

    // 2. Ground Asphalt Plane (140m x 140m extends past playable area)
    const groundGeo = new THREE.PlaneGeometry(140, 140);
    this.groundMat = new THREE.MeshStandardMaterial({
      map: asphalt.map,
      roughnessMap: asphalt.roughnessMap,
      bumpMap: asphalt.bumpMap,
      bumpScale: 0.035,
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.08,
    });
    const ground = new THREE.Mesh(groundGeo, this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.groundMesh = ground;
    this.scene.add(ground);

    this.scene.add(this.arenaGroup);
    this.rebuildArena();

    // 5. Player Rig + Red Laser Sight + Vanguard Nano-Shield Dome
    this.playerRig = buildPlayerRig(this.shadowTex, !this.isSoftwareGl);
    this.scene.add(this.playerRig.root);
    this.nanoShieldDome = buildNanoShieldDomeMesh();
    this.scene.add(this.nanoShieldDome);

    // Laser beam geometry pivoted at z = -0.5 scaled by length along -Z
    const laserGeo = new THREE.BoxGeometry(0.032, 0.032, 1);
    laserGeo.translate(0, 0, -0.5);
    const laserMat = new THREE.MeshBasicMaterial({
      color: 0xff2b2b,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    this.laserBeam = new THREE.Mesh(laserGeo, laserMat);
    this.laserBeam.position.set(0, 0.94, 0);
    this.scene.add(this.laserBeam);

    this.laserDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff4d4d }),
    );
    this.scene.add(this.laserDot);
  }

  private getObstacles() {
    return this.runtimeObstacles;
  }

  private getHalfSize(): number {
    return ARENA_SPECS[this.arena].halfSize;
  }

  private rebuildArena(): void {
    const {
      sidewalkTex,
      crateTex,
      brickTex,
      lightPoolTex,
      plazaEmblemTex,
      hazardTex,
    } = this.arenaResources;

    // Cleanly dispose previous arenaGroup geometry/materials while preserving shared geo/mat
    disposeObject3DTree(this.arenaGroup);
    while (this.arenaGroup.children.length > 0) {
      this.arenaGroup.remove(this.arenaGroup.children[0]);
    }
    this.streetLamps = [];
    this.cornerEmbers = [];
    this.barrels = [];
    this.cryoCanisters = [];
    this.tacticalPads = [];
    this.toxicVents = [];
    this.generators = [];
    this.subwayTrainMesh = null;
    this.subwayTrainWarningMesh = null;
    this.subwayTrainWarningMat = null;
    this.subwayTrainActive = false;
    this.subwayTrainWarningTimer = 0;

    const arenaSpec = ARENA_SPECS[this.arena];
    const halfSize = arenaSpec.halfSize;
    this.runtimeObstacles = arenaSpec.obstacles.map((o) => ({
      ...o,
      hp: o.maxHp ?? 100,
    }));

    if (this.groundMesh) {
      this.groundMesh.visible = !arenaSpec.hasOpenDropEdges;
    }

    if (arenaSpec.hasOpenDropEdges) {
      // Neon Rooftop suspended deck slab over distant lower skyline abyss
      const roofDeck = new THREE.Mesh(
        new THREE.BoxGeometry(halfSize * 2, 1.4, halfSize * 2),
        new THREE.MeshStandardMaterial({
          color: 0x0f1624,
          roughness: 0.2,
          metalness: 0.65,
        }),
      );
      roofDeck.position.set(0, -0.7, 0);
      roofDeck.receiveShadow = true;
      this.arenaGroup.add(roofDeck);

      const trimMat = new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.78,
      });
      const edgeSpan = halfSize * 2;
      const edgeBars: [number, number, number, number][] = [
        [0, -halfSize + 0.14, edgeSpan, 0.24],
        [0, halfSize - 0.14, edgeSpan, 0.24],
        [-halfSize + 0.14, 0, 0.24, edgeSpan],
        [halfSize - 0.14, 0, 0.24, edgeSpan],
      ];
      for (const [ex, ez, ew, ed] of edgeBars) {
        const edge = new THREE.Mesh(new THREE.BoxGeometry(ew, 0.08, ed), trimMat);
        edge.position.set(ex, 0.04, ez);
        this.arenaGroup.add(edge);
      }
      const gridMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.16,
      });
      for (let g = -16; g <= 16; g += 8) {
        const g1 = new THREE.Mesh(new THREE.PlaneGeometry(edgeSpan - 2, 0.12), gridMat);
        g1.rotation.x = -Math.PI / 2;
        g1.position.set(0, 0.02, g);
        const g2 = new THREE.Mesh(new THREE.PlaneGeometry(0.12, edgeSpan - 2), gridMat);
        g2.rotation.x = -Math.PI / 2;
        g2.position.set(g, 0.02, 0);
        this.arenaGroup.add(g1, g2);
      }

      // Lower skyscraper roofs surrounding the abyss
      const abyssMat = new THREE.MeshStandardMaterial({
        color: 0x090e1a,
        roughness: 0.7,
        metalness: 0.25,
      });
      const neonAccent = new THREE.MeshBasicMaterial({ color: 0xf97316 });
      const cyanAccent = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });
      const abyssTowers: [number, number, number, number, number][] = [
        [-34, -30, 12, 16, 12],
        [0, -37, 18, 12, 11],
        [34, -30, 13, 18, 12],
        [-37, 2, 12, 14, 18],
        [37, -2, 12, 15, 18],
        [-32, 34, 14, 14, 12],
        [2, 37, 20, 11, 11],
        [34, 32, 13, 17, 12],
      ];
      abyssTowers.forEach(([tx, tz, tw, th, td], idx) => {
        const tower = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), abyssMat);
        tower.position.set(tx, -th / 2 - 4.5, tz);
        const rim = new THREE.Mesh(
          new THREE.BoxGeometry(tw + 0.2, 0.24, td + 0.2),
          idx % 2 === 0 ? neonAccent : cyanAccent,
        );
        rim.position.set(tx, -4.45, tz);
        this.arenaGroup.add(tower, rim);
      });
    } else {
      // Concrete Perimeter Sidewalk & Curb Walkways
      const sidewalkMat = new THREE.MeshStandardMaterial({
        map: sidewalkTex,
        color:
          this.arena === 'parking_deck'
            ? 0xcbd5e1
            : this.arena === 'subway'
              ? 0x94a3b8
              : this.arena === 'biolab'
                ? 0xbaf7e0
                : 0xffffff,
        roughness: 0.88,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const swWidth = 2.4;
      const swSpan = halfSize * 2;
      const swOffset = halfSize - swWidth / 2;
      const swSegments: [number, number, number, number][] = [
        [0, -swOffset, swSpan, swWidth],
        [0, swOffset, swSpan, swWidth],
        [-swOffset, 0, swWidth, swSpan - swWidth * 2],
        [swOffset, 0, swWidth, swSpan - swWidth * 2],
      ];
      for (const [sx, sz, sw, sd] of swSegments) {
        const walk = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.08, sd), sidewalkMat);
        walk.position.set(sx, 0.04, sz);
        walk.receiveShadow = true;
        this.arenaGroup.add(walk);
      }

      // Arena-specific floor markings
      if (this.arena === 'courtyard') {
        const plazaEmblem = new THREE.Mesh(
          new THREE.PlaneGeometry(9.6, 9.6),
          new THREE.MeshBasicMaterial({
            map: plazaEmblemTex,
            transparent: true,
            opacity: 0.72,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
          }),
        );
        plazaEmblem.rotation.x = -Math.PI / 2;
        plazaEmblem.position.y = 0.024;
        this.arenaGroup.add(plazaEmblem);

        const stripeMat = new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        const dashGeo = new THREE.PlaneGeometry(0.28, 1.4);
        for (const d of [-14, -10.5, -7, 7, 10.5, 14]) {
          const dashNS = new THREE.Mesh(dashGeo, stripeMat);
          dashNS.rotation.x = -Math.PI / 2;
          dashNS.position.set(0, 0.022, d);
          this.arenaGroup.add(dashNS);

          const dashEW = new THREE.Mesh(dashGeo, stripeMat);
          dashEW.rotation.x = -Math.PI / 2;
          dashEW.rotation.z = Math.PI / 2;
          dashEW.position.set(d, 0.022, 0);
          this.arenaGroup.add(dashEW);
        }
      } else if (this.arena === 'parking_deck') {
        const bayMat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        const bayLineGeo = new THREE.PlaneGeometry(0.18, 4.4);
        for (let x = -14; x <= 14; x += 3.5) {
          if (Math.abs(x) < 1.5) continue;
          for (const zSign of [-1, 1]) {
            const line = new THREE.Mesh(bayLineGeo, bayMat);
            line.rotation.x = -Math.PI / 2;
            line.position.set(x, 0.023, zSign * 14.5);
            this.arenaGroup.add(line);
          }
        }
        const laneArrowMat = new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const centerLine = new THREE.Mesh(new THREE.PlaneGeometry(26, 0.22), laneArrowMat);
        centerLine.rotation.x = -Math.PI / 2;
        centerLine.position.y = 0.022;
        this.arenaGroup.add(centerLine);
      } else if (this.arena === 'subway') {
        // Subway rail track bed, steel rails, hazard warning strip, and armored train mesh
        const railBed = new THREE.Mesh(
          new THREE.PlaneGeometry(halfSize * 2, 4.7),
          new THREE.MeshStandardMaterial({
            color: 0x090d14,
            roughness: 0.92,
            metalness: 0.12,
          }),
        );
        railBed.rotation.x = -Math.PI / 2;
        railBed.position.y = 0.018;
        this.arenaGroup.add(railBed);

        const railMat = new THREE.MeshStandardMaterial({
          color: 0x94a3b8,
          roughness: 0.28,
          metalness: 0.9,
        });
        for (const rz of [-1.05, 1.05]) {
          const rail = new THREE.Mesh(
            new THREE.BoxGeometry(halfSize * 2, 0.08, 0.14),
            railMat,
          );
          rail.position.set(0, 0.04, rz);
          this.arenaGroup.add(rail);
        }
        const tieMat = new THREE.MeshStandardMaterial({
          color: 0x292524,
          roughness: 0.85,
        });
        for (let tx = -halfSize + 1; tx <= halfSize - 1; tx += 1.6) {
          const tie = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 2.7), tieMat);
          tie.position.set(tx, 0.02, 0);
          this.arenaGroup.add(tie);
        }
        const edgeYellow = new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          transparent: true,
          opacity: 0.65,
        });
        for (const ez of [-2.42, 2.42]) {
          const strip = new THREE.Mesh(new THREE.PlaneGeometry(halfSize * 2, 0.18), edgeYellow);
          strip.rotation.x = -Math.PI / 2;
          strip.position.set(0, 0.024, ez);
          this.arenaGroup.add(strip);
        }

        this.subwayTrainWarningMat = new THREE.MeshBasicMaterial({
          color: 0xef4444,
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        this.subwayTrainWarningMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(halfSize * 2, 4.7),
          this.subwayTrainWarningMat,
        );
        this.subwayTrainWarningMesh.rotation.x = -Math.PI / 2;
        this.subwayTrainWarningMesh.position.set(0, 0.032, 0);
        this.subwayTrainWarningMesh.visible = false;
        this.arenaGroup.add(this.subwayTrainWarningMesh);

        this.subwayTrainMesh = buildSubwayTrainMesh();
        this.subwayTrainMesh.position.set(-34, 0, 0);
        this.subwayTrainMesh.visible = false;
        this.arenaGroup.add(this.subwayTrainMesh);
      } else if (this.arena === 'biolab') {
        const bioLineMat = new THREE.MeshBasicMaterial({
          color: 0x22c55e,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const bioRing = new THREE.Mesh(new THREE.RingGeometry(5.8, 6.15, 42), bioLineMat);
        bioRing.rotation.x = -Math.PI / 2;
        bioRing.position.y = 0.023;
        this.arenaGroup.add(bioRing);

        if (arenaSpec.toxicVents) {
          for (const ventCoord of arenaSpec.toxicVents) {
            const ventRig = buildToxicVentMesh();
            ventRig.root.position.set(ventCoord.x, 0, ventCoord.z);
            this.arenaGroup.add(ventRig.root);
            this.toxicVents.push({
              x: ventCoord.x,
              z: ventCoord.z,
              root: ventRig.root,
              ringMat: ventRig.ringMat,
              tickTimer: 0,
            });
          }
        }
      } else {
        // Abandoned Helipad: giant ringed landing pad & 'H' markings
        const padRing = new THREE.Mesh(
          new THREE.RingGeometry(6.8, 7.35, 48),
          new THREE.MeshBasicMaterial({
            color: 0xf59e0b,
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        padRing.rotation.x = -Math.PI / 2;
        padRing.position.y = 0.025;
        this.arenaGroup.add(padRing);

        const hMat = new THREE.MeshBasicMaterial({
          color: 0xf8fafc,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const barGeo = new THREE.PlaneGeometry(0.85, 5.6);
        const hLeft = new THREE.Mesh(barGeo, hMat);
        hLeft.rotation.x = -Math.PI / 2;
        hLeft.position.set(-1.9, 0.026, 0);
        const hRight = new THREE.Mesh(barGeo, hMat);
        hRight.rotation.x = -Math.PI / 2;
        hRight.position.set(1.9, 0.026, 0);
        const hCross = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.85), hMat);
        hCross.rotation.x = -Math.PI / 2;
        hCross.position.set(0, 0.026, 0);
        this.arenaGroup.add(hLeft, hRight, hCross);
      }

      // Cast-iron manhole covers for street micro-detail
      const ironGrateMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.48,
        metalness: 0.72,
      });
      for (const [mx, mz] of [
        [-3.8, -4.6],
        [4.2, 5.1],
        [-11.5, 2.5],
        [11.2, -3.5],
      ]) {
        const manhole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.52, 0.55, 0.04, 16),
          ironGrateMat,
        );
        manhole.position.set(mx, 0.02, mz);
        manhole.receiveShadow = true;
        this.arenaGroup.add(manhole);
      }

      // Perimeter Walls, Pilasters, Wrought-Iron Fence & Open Gates
      const wallMat = new THREE.MeshStandardMaterial({
        ...(this.arena === 'courtyard'
          ? { map: brickTex.map, bumpMap: brickTex.bumpMap, bumpScale: 0.04 }
          : {}),
        color:
          this.arena === 'parking_deck'
            ? 0x1e293b
            : this.arena === 'helipad' || this.arena === 'subway'
              ? 0x334155
              : this.arena === 'biolab'
                ? 0x16302b
                : 0xffffff,
        roughness: 0.88,
        metalness: this.arena === 'courtyard' ? 0.05 : 0.25,
      });
      const wallCapMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.52,
        metalness: 0.35,
      });
      const ironFenceMat = new THREE.MeshStandardMaterial({
        color: 0x111827,
        roughness: 0.4,
        metalness: 0.82,
      });

      const span = halfSize * 2 + 1.2;
      const wallThickness = 1.1;
      const wallHeight = this.arena === 'helipad' ? 1.2 : 2.4;
      const wallOffset = halfSize + wallThickness * 0.5;

      const wallSpecs: [number, number, number, number][] = [
        [0, -wallOffset, span, wallThickness],
        [0, wallOffset, span, wallThickness],
        [-wallOffset, 0, wallThickness, span],
        [wallOffset, 0, wallThickness, span],
      ];
      for (const [wx, wz, ww, wd] of wallSpecs) {
        const wall = new THREE.Mesh(
          new THREE.BoxGeometry(ww, wallHeight, wd),
          wallMat,
        );
        wall.position.set(wx, wallHeight / 2, wz);
        wall.receiveShadow = true;
        wall.castShadow = true;
        this.arenaGroup.add(wall);

        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(ww + 0.16, 0.18, wd + 0.16),
          wallCapMat,
        );
        cap.position.set(wx, wallHeight + 0.09, wz);
        this.arenaGroup.add(cap);

        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(
            ww > wd ? ww : 0.1,
            0.1,
            wd > ww ? wd : 0.1,
          ),
          ironFenceMat,
        );
        rail.position.set(wx, wallHeight + 0.72, wz);
        this.arenaGroup.add(rail);
      }

      const pilasterGeo = new THREE.BoxGeometry(1.45, wallHeight + 0.9, 1.45);
      const gateArchGeo = new THREE.BoxGeometry(5.2, 0.32, 0.4);
      for (let p = -halfSize; p <= halfSize; p += 10.75) {
        for (const [px, pz] of [
          [p, -wallOffset],
          [p, wallOffset],
          [-wallOffset, p],
          [wallOffset, p],
        ]) {
          const pil = new THREE.Mesh(pilasterGeo, wallMat);
          pil.position.set(px, (wallHeight + 0.9) / 2, pz);
          pil.castShadow = true;
          this.arenaGroup.add(pil);
        }
      }
      if (this.arena !== 'helipad') {
        for (const [gx, gz, rot] of [
          [0, -wallOffset, 0],
          [0, wallOffset, 0],
          [-wallOffset, 0, Math.PI / 2],
          [wallOffset, 0, Math.PI / 2],
        ]) {
          const arch = new THREE.Mesh(gateArchGeo, ironFenceMat);
          arch.position.set(gx, 3.25, gz);
          arch.rotation.y = rot;
          this.arenaGroup.add(arch);
        }
      }

      // Perimeter Dumpsters, Corner Fire Braziers & Wall-Edge Jersey Barriers
      for (const [dx, dz, rot] of [
        [-16.8, -20.2, 0.05],
        [16.8, 20.2, -3.09],
      ]) {
        const dumpster = buildDumpster(this.shadowTex);
        dumpster.position.set(dx, 0, dz);
        dumpster.rotation.y = rot;
        this.arenaGroup.add(dumpster);
      }

      const brazierCoords: [number, number][] = [
        [-20.3, -20.3],
        [20.3, -20.3],
        [-20.3, 20.3],
        [20.3, 20.3],
      ];
      brazierCoords.forEach(([bx, bz], idx) => {
        const brazier = buildCornerBrazier(this.shadowTex, !this.isSoftwareGl);
        brazier.group.position.set(bx, 0, bz);
        this.arenaGroup.add(brazier.group);
        this.cornerEmbers.push({
          mesh: brazier.emberMesh,
          light: brazier.pointLight,
          phase: idx * 1.65,
        });
      });

      const barrierPlacements: [number, number, number][] = [
        [-4.6, -21.05, 0],
        [4.6, -21.05, 0],
        [-4.6, 21.05, 0],
        [4.6, 21.05, 0],
        [-21.05, -4.6, Math.PI / 2],
        [-21.05, 4.6, Math.PI / 2],
        [21.05, -4.6, Math.PI / 2],
        [21.05, 4.6, Math.PI / 2],
      ];
      for (const [jx, jz, rot] of barrierPlacements) {
        const barrier = buildJerseyBarrier(hazardTex);
        barrier.position.set(jx, 0, jz);
        barrier.rotation.y = rot;
        this.arenaGroup.add(barrier);
      }

      // Surrounding urban city block silhouettes
      const bldgMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.85,
        metalness: 0.15,
      });
      const winMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
      const neonRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const neonCyanMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });
      const outerCoords: [number, number, number, number, number][] = [
        [-32, -30, 12, 16, 10],
        [-14, -34, 16, 12, 11],
        [14, -33, 14, 18, 10],
        [33, -28, 12, 14, 12],
        [-34, 0, 12, 20, 16],
        [34, 2, 12, 15, 18],
        [-32, 31, 13, 13, 12],
        [0, 35, 22, 10, 10],
        [32, 32, 14, 17, 12],
      ];
      outerCoords.forEach(([bx, bz, bw, bh, bd], idx) => {
        const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bldgMat);
        bldg.position.set(bx, bh / 2, bz);
        this.arenaGroup.add(bldg);

        const hvac = new THREE.Mesh(
          new THREE.BoxGeometry(bw * 0.35, 1.4, bd * 0.35),
          wallCapMat,
        );
        hvac.position.set(bx + 1.2, bh + 0.7, bz);
        this.arenaGroup.add(hvac);

        for (let w = 0; w < 3; w++) {
          const win = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.3, 0.2), winMat);
          win.position.set(
            bx + (w - 1) * 3.1,
            bh * (0.55 + (w % 2) * 0.16),
            bz + (bz < 0 ? bd / 2 + 0.05 : -bd / 2 - 0.05),
          );
          this.arenaGroup.add(win);
        }

        if (idx === 1 || idx === 2 || idx === 4) {
          const sign = new THREE.Mesh(
            new THREE.BoxGeometry(3.8, 0.65, 0.22),
            idx === 1 ? neonRedMat : neonCyanMat,
          );
          sign.position.set(
            bx,
            5.2,
            bz + (bz < 0 ? bd / 2 + 0.15 : -bd / 2 - 0.15),
          );
          if (idx === 4) {
            sign.rotation.y = Math.PI / 2;
            sign.position.set(bx + bw / 2 + 0.15, 5.4, bz);
          }
          this.arenaGroup.add(sign);
        }
      });
    }

    // Arena Tactical Obstacles (Cars, Crates, Pillars, Pods, Tech Pillars, Streetlamps)
    let lampIdx = 0;
    for (const obs of this.runtimeObstacles) {
      let mesh: THREE.Group;
      if (obs.kind === 'car') {
        mesh = buildCarMesh(
          obs.colorVariant ?? 0,
          obs.halfW,
          obs.halfD,
          this.shadowTex,
        );
      } else if (obs.kind === 'crate') {
        mesh = buildCrateCluster(
          obs.halfW,
          obs.halfD,
          obs.height,
          crateTex,
          this.shadowTex,
          hazardTex,
        );
      } else if (obs.kind === 'pillar') {
        mesh = buildConcretePillar(
          obs.halfW,
          obs.halfD,
          obs.height,
          this.shadowTex,
          hazardTex,
        );
      } else if (obs.kind === 'pod') {
        mesh = buildBiolabGlassPod(
          obs.halfW,
          obs.halfD,
          obs.height,
          this.shadowTex,
        );
      } else if (obs.kind === 'pillar_tech') {
        mesh = buildTechPillarMesh(
          obs.halfW,
          obs.halfD,
          obs.height,
          this.shadowTex,
          this.arena === 'biolab' ? 0x22c55e : 0xf59e0b,
        );
      } else {
        const lampRig = buildStreetLamp(lightPoolTex, true);
        mesh = lampRig.group;
        mesh.rotation.y = Math.atan2(-obs.x, -obs.z);
        this.streetLamps.push({
          rig: lampRig,
          phase: lampIdx * 1.93,
          glitchCooldown: 2.2 + lampIdx * 1.4,
          glitchTimer: 0,
        });
        lampIdx += 1;
      }
      mesh.position.set(obs.x, 0, obs.z);
      if (obs.kind !== 'lamp') {
        mesh.rotation.y = obs.rotationY;
      }
      obs.mesh = mesh;
      this.arenaGroup.add(mesh);
    }

    // Explosive Barrels
    arenaSpec.barrelCoords.forEach((coord, idx) => {
      const rig = buildExplosiveBarrel(this.shadowTex, hazardTex);
      rig.root.position.set(coord.x, 0, coord.z);
      this.arenaGroup.add(rig.root);
      this.barrels.push({
        id: `barrel-${idx}`,
        rig,
        x: coord.x,
        z: coord.z,
        active: true,
        respawnTimer: 0,
      });
    });

    // Cryo Canisters
    arenaSpec.cryoCanisterCoords.forEach((coord, idx) => {
      const root = buildCryoCanister(this.shadowTex);
      root.position.set(coord.x, 0, coord.z);
      this.arenaGroup.add(root);
      this.cryoCanisters.push({
        id: `cryo-${idx}`,
        root,
        x: coord.x,
        z: coord.z,
        active: true,
        respawnTimer: 0,
      });
    });

    // Interactive In-Run Scrap Tactical Pads
    arenaSpec.tacticalPads.forEach((pad) => {
      const rig = buildTacticalPadStation(pad.kind, this.shadowTex);
      rig.root.position.set(pad.x, 0, pad.z);
      this.arenaGroup.add(rig.root);
      this.tacticalPads.push({
        kind: pad.kind,
        label: pad.label,
        cost: pad.scrapCost,
        x: pad.x,
        z: pad.z,
        root: rig.root,
        ringMat: rig.ringMat,
        standProgress: 0,
        playerInside: false,
        activeRemaining: 0,
      });
    });

    // Floodlight Generators
    arenaSpec.generatorCoords.forEach((coord, idx) => {
      const rig = buildFloodlightGenerator(
        this.shadowTex,
        lightPoolTex,
        !this.isSoftwareGl,
      );
      rig.root.position.set(coord.x, 0, coord.z);
      this.arenaGroup.add(rig.root);
      this.generators.push({
        id: idx === 0 ? 'GEN-W' : 'GEN-E',
        rig,
        x: coord.x,
        z: coord.z,
        powered: false,
        hp: 100,
        maxHp: 100,
        chargeProgress: 0,
        activeRemaining: 0,
        playerInside: false,
      });
    });
  }

  private buildPools(): void {
    // InstancedMesh Bullet Tracer Pool
    const tracerGeo = new THREE.BoxGeometry(0.068, 0.068, 1);
    tracerGeo.translate(0, 0, -0.5);
    const tracerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.tracerMesh = new THREE.InstancedMesh(tracerGeo, tracerMat, MAX_TRACERS);
    this.tracerMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.tracerMesh.frustumCulled = false;
    for (let i = 0; i < MAX_TRACERS; i++) {
      this.tracers.push({
        active: false,
        x: 0,
        y: -20,
        z: 0,
        angle: 0,
        length: 1,
        r: 1,
        g: 0.85,
        b: 0.4,
        life: 0,
        maxLife: 0.09,
      });
      _mat4.makeScale(0, 0, 0);
      this.tracerMesh.setMatrixAt(i, _mat4);
      _color.setRGB(1, 0.85, 0.4);
      this.tracerMesh.setColorAt(i, _color);
    }
    this.tracerMesh.instanceMatrix.needsUpdate = true;
    if (this.tracerMesh.instanceColor) {
      this.tracerMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.tracerMesh);

    // InstancedMesh Brass Shell Casings Pool
    const casingGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.12, 6);
    const casingMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.35,
      metalness: 0.88,
    });
    this.casingMesh = new THREE.InstancedMesh(casingGeo, casingMat, MAX_CASINGS);
    this.casingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.casingMesh.frustumCulled = false;
    for (let i = 0; i < MAX_CASINGS; i++) {
      this.casings.push({
        active: false,
        x: 0,
        y: -20,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        life: 0,
        maxLife: 0.9,
      });
      _mat4.makeScale(0, 0, 0);
      this.casingMesh.setMatrixAt(i, _mat4);
    }
    this.casingMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.casingMesh);

    // InstancedMesh Acid Pools (Disc + Outer Glow Rim)
    const acidDiscGeo = new THREE.CircleGeometry(1.85, 22);
    acidDiscGeo.rotateX(-Math.PI / 2);
    const acidDiscMat = new THREE.MeshBasicMaterial({
      color: 0x84cc16,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.acidPoolDiscMesh = new THREE.InstancedMesh(
      acidDiscGeo,
      acidDiscMat,
      MAX_ACID_POOLS,
    );
    this.acidPoolDiscMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.acidPoolDiscMesh.frustumCulled = false;

    const acidRimGeo = new THREE.RingGeometry(1.66, 1.88, 22);
    acidRimGeo.rotateX(-Math.PI / 2);
    const acidRimMat = new THREE.MeshBasicMaterial({
      color: 0xa3e635,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.acidPoolRimMesh = new THREE.InstancedMesh(
      acidRimGeo,
      acidRimMat,
      MAX_ACID_POOLS,
    );
    this.acidPoolRimMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.acidPoolRimMesh.frustumCulled = false;

    for (let i = 0; i < MAX_ACID_POOLS; i++) {
      this.acidPuddles.push({
        active: false,
        x: 0,
        z: 0,
        age: 0,
        duration: 5.5,
        tickTimer: 0,
        damage: 0,
      });
      _mat4.makeScale(0, 0, 0);
      this.acidPoolDiscMesh.setMatrixAt(i, _mat4);
      this.acidPoolRimMesh.setMatrixAt(i, _mat4);
    }
    this.acidPoolDiscMesh.instanceMatrix.needsUpdate = true;
    this.acidPoolRimMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.acidPoolDiscMesh);
    this.scene.add(this.acidPoolRimMesh);

    // InstancedMesh Red Ground Telegraph Rings for incoming Acid Spitter Globs
    const acidTargetGeo = new THREE.RingGeometry(1.05, 1.42, 24);
    acidTargetGeo.rotateX(-Math.PI / 2);
    const acidTargetMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.acidImpactRingMesh = new THREE.InstancedMesh(
      acidTargetGeo,
      acidTargetMat,
      MAX_ACID_IMPACT_RINGS,
    );
    this.acidImpactRingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.acidImpactRingMesh.frustumCulled = false;
    for (let i = 0; i < MAX_ACID_IMPACT_RINGS; i++) {
      _mat4.makeScale(0, 0, 0);
      this.acidImpactRingMesh.setMatrixAt(i, _mat4);
    }
    this.acidImpactRingMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.acidImpactRingMesh);

    // InstancedMesh particle ring buffer
    const pGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -20,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        size: 1,
        r: 1,
        g: 1,
        b: 1,
        splatsOnLand: false,
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      _color.setRGB(1, 1, 1);
      this.particleMesh.setColorAt(i, _color);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.particleMesh);

    // Ground Blood Splat & Directional Streak Decal Ring Buffer
    const decalGeo = new THREE.PlaneGeometry(1.5, 1.5);
    for (let i = 0; i < MAX_DECALS; i++) {
      const decalMat = new THREE.MeshBasicMaterial({
        map: this.bloodSplatTex,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const mesh = new THREE.Mesh(decalGeo, decalMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      this.decals.push({
        mesh,
        mat: decalMat,
        active: false,
        currentScaleX: 1,
        currentScaleY: 1,
        targetScaleX: 1,
        targetScaleY: 1,
        age: 0,
        opacity: 0.82,
      });
    }

    // Drifting Night Fog / Ash Motes
    const dustCount = 85;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() * 2 - 1) * ARENA_HALF_SIZE;
      dustPos[i * 3 + 1] = 0.6 + Math.random() * 4.5;
      dustPos[i * 3 + 2] = (Math.random() * 2 - 1) * ARENA_HALF_SIZE;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    this.dustMat = new THREE.PointsMaterial({
      color: 0xfde68a,
      size: 0.15,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.ambientDust = new THREE.Points(dustGeo, this.dustMat);
    this.scene.add(this.ambientDust);

    // Dynamic 3D Rain Streak InstancedMesh Pool
    const rainGeo = new THREE.BoxGeometry(0.032, 0.85, 0.032);
    const rainMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.rainMat = rainMat;
    this.rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, MAX_RAIN_DROPS);
    this.rainMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;
    for (let i = 0; i < MAX_RAIN_DROPS; i++) {
      this.rainDrops.push({
        x: (Math.random() * 2 - 1) * 20,
        y: Math.random() * 14,
        z: (Math.random() * 2 - 1) * 20,
        speed: 19 + Math.random() * 7,
        len: 0.75 + Math.random() * 0.6,
      });
      _mat4.makeScale(0, 0, 0);
      this.rainMesh.setMatrixAt(i, _mat4);
    }
    this.rainMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.rainMesh);

    // Pre-allocated dynamic PointLight pool that tracks active zombies
    for (let i = 0; i < ZOMBIE_LIGHT_POOL_SIZE; i++) {
      const zLight = new THREE.PointLight(0xff2e2e, 0, 6.2, 2);
      zLight.position.set(0, -10, 0);
      this.scene.add(zLight);
      this.zombieLights.push(zLight);
    }
  }

  private attachEvents(canvas: HTMLElement): void {
    const unlockAudio = () => this.sound.unlock();
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    canvas.addEventListener('pointerdown', this.handleCanvasPointerDown);
    canvas.addEventListener('wheel', this.handleCanvasWheel, { passive: true });
    window.addEventListener('pointermove', this.handleWindowPointerMove);
    window.addEventListener('pointerup', this.handleWindowPointerUp);
    canvas.addEventListener('contextmenu', this.preventContext);

    this.disposables.push({
      dispose: () => {
        window.removeEventListener('pointerdown', unlockAudio);
        window.removeEventListener('keydown', this.handleKeyDown);
        window.removeEventListener('keyup', this.handleKeyUp);
        window.removeEventListener('blur', this.handleWindowBlur);
        document.removeEventListener(
          'visibilitychange',
          this.handleVisibilityChange,
        );
        canvas.removeEventListener('pointerdown', this.handleCanvasPointerDown);
        canvas.removeEventListener('wheel', this.handleCanvasWheel);
        window.removeEventListener('pointermove', this.handleWindowPointerMove);
        window.removeEventListener('pointerup', this.handleWindowPointerUp);
        canvas.removeEventListener('contextmenu', this.preventContext);
      },
    });
  }

  private preventContext = (e: Event) => e.preventDefault();

  private handleWindowBlur = () => {
    this.clearHeldInputs();
  };

  private handleVisibilityChange = () => {
    if (document.hidden) {
      this.clearHeldInputs();
    }
  };

  private clearHeldInputs(): void {
    this.keys.clear();
    this.mouseDown = false;
    this.moveStickX = 0;
    this.moveStickY = 0;
    this.aimStickActive = false;
    this.aimStickX = 0;
    this.aimStickY = 0;
  }

  private handleCanvasWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing' || this.uiSimulationPaused) return;
    if (Math.abs(e.deltaY) < 4) return;
    if (e.deltaY > 0) {
      this.switchWeapon();
    } else {
      this.prevWeapon();
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    this.sound.unlock();
    const code = e.code;
    const activeTag = (e.target as HTMLElement | null)?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
      return;
    }

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        const saved = loadRunProgress();
        const canResume = Boolean(saved && saved.activeInterrupted !== false);
        this.startNewGame({
          fromBeginning: !canResume,
          resumeInterrupted: canResume,
        });
      }
      return;
    }

    if (code === 'KeyP' || code === 'Escape') {
      if (this.phase === 'playing' && !this.perkDraftChoices && !this.weaponDraftChoices) {
        this.pauseGame();
        return;
      } else if (this.phase === 'paused') {
        this.resumeGame();
        return;
      }
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase !== 'playing') return;

    if (this.weaponDraftChoices) {
      if (code === 'Digit1' && this.weaponDraftChoices[0]) {
        this.chooseWeaponDraft(this.weaponDraftChoices[0]);
      } else if (code === 'Digit2' && this.weaponDraftChoices[1]) {
        this.chooseWeaponDraft(this.weaponDraftChoices[1]);
      } else if (code === 'Digit3' && this.weaponDraftChoices[2]) {
        this.chooseWeaponDraft(this.weaponDraftChoices[2]);
      }
      return;
    }

    if (this.perkDraftChoices) {
      if (code === 'Digit1' && this.perkDraftChoices[0]) {
        this.choosePerk(this.perkDraftChoices[0]);
      } else if (code === 'Digit2' && this.perkDraftChoices[1]) {
        this.choosePerk(this.perkDraftChoices[1]);
      } else if (code === 'Digit3' && this.perkDraftChoices[2]) {
        this.choosePerk(this.perkDraftChoices[2]);
      } else if (code === 'Digit4' && this.cursedDraftChoice) {
        this.chooseCursedPerk(this.cursedDraftChoice);
      } else if (code === 'KeyR' && this.perkRerollsRemaining > 0) {
        this.rerollPerkDraft();
      }
      return;
    }

    if (this.blackMarketDrone?.active) {
      if (code === 'Digit1') {
        this.buyBlackMarketOffer('weapon_overclock');
        return;
      } else if (code === 'Digit2') {
        this.buyBlackMarketOffer('shield_overcharge');
        return;
      } else if (code === 'Digit3') {
        this.buyBlackMarketOffer('mystery_perk');
        return;
      } else if (code === 'KeyX') {
        this.dismissBlackMarket();
        return;
      }
    }

    this.keys.add(code);

    const weaponHotkeys = [
      'Digit1',
      'Digit2',
      'Digit3',
      'Digit4',
      'Digit5',
      'Digit6',
      'Digit7',
      'Digit8',
      'Digit9',
      'Digit0',
      'Minus',
      'Equal',
    ];
    const slotIdx = weaponHotkeys.indexOf(code);
    if (slotIdx !== -1 && slotIdx < WEAPON_ORDER.length) {
      const unlocked = this.weapons.filter((w) => w.unlocked);
      if (slotIdx < unlocked.length) {
        this.selectWeapon(unlocked[slotIdx].id);
      }
      return;
    }

    if (code === 'Space') {
      e.preventDefault();
      this.triggerDash();
    } else if (code === 'KeyR') {
      this.triggerReload();
    } else if (code === 'KeyG') {
      this.triggerGear();
    } else if (code === 'KeyE') {
      if (hasClassTactical(this.career.selectedClass)) {
        this.triggerClassTactical();
      } else {
        this.triggerGadget();
      }
    } else if (code === 'KeyF') {
      this.triggerGadget();
    } else if (code === 'KeyQ') {
      this.triggerUltimate();
    } else if (code === 'KeyX' && this.extractionZone?.active) {
      this.waveOffExtraction();
    } else if (code === 'Tab') {
      e.preventDefault();
      this.switchWeapon();
    } else if (code === 'BracketLeft') {
      this.prevWeapon();
    } else if (code === 'BracketRight') {
      this.switchWeapon();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handleCanvasPointerDown = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (e.button === 0) {
      this.mouseDown = true;
      this.hasMouseAim = true;
      this.mouseClientX = e.clientX;
      this.mouseClientY = e.clientY;
    }
  };

  private handleWindowPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    this.hasMouseAim = true;
    this.mouseClientX = e.clientX;
    this.mouseClientY = e.clientY;
  };

  private handleWindowPointerUp = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    if (e.button === 0) {
      this.mouseDown = false;
    }
  };

  // --- Public Controls for Touch & UI ---

  public setMoveStick(x: number, y: number): void {
    this.sound.unlock();
    this.moveStickX = THREE.MathUtils.clamp(x, -1, 1);
    this.moveStickY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public setAimStick(x: number, y: number, active: boolean): void {
    this.sound.unlock();
    this.aimStickX = THREE.MathUtils.clamp(x, -1, 1);
    this.aimStickY = THREE.MathUtils.clamp(y, -1, 1);
    this.aimStickActive = active;
    if (active) {
      this.hasMouseAim = false;
    }
  }

  private hasPerk(id: PerkId): boolean {
    return this.ownedPerks.includes(id);
  }

  private hasEvolution(id: EvolutionId): boolean {
    return this.evolvedWeapons.includes(id);
  }

  private rand(): number {
    return this.seededRng ? this.seededRng() : Math.random();
  }

  private hasCursedPerk(id: CursedPerkId): boolean {
    return this.ownedCursedPerks.includes(id);
  }

  private isSandbox(): boolean {
    return this.mode === 'sandbox';
  }

  private getEffectiveGadgetCooldown(): number {
    const tech = getTechLabBonuses(this.career.techLab);
    const chipMods = computeChipModifiers(this.career.equippedChips);
    const mutMult = this.dailyMutator === 'hyper_dash' ? 0.85 : 1;
    return (
      GADGET_SPECS[this.equippedGadget].cooldownSec *
      CLASS_SPECS[this.career.selectedClass].gearCooldownMult *
      tech.gadgetCooldownMult *
      chipMods.abilityCooldownMult *
      mutMult
    );
  }

  private getBlastDamageMultiplier(): number {
    return this.mode === 'weekly' && this.weeklyMutator === 'explosives_only'
      ? 2.2
      : 1;
  }

  private triggerContractEvent(
    eventType: DailyContractEventType,
    amount = 1,
    skipSave = false,
  ): void {
    if (this.isSandbox()) return;
    const res = recordContractEvent(
      this.career.dailyContracts,
      eventType,
      amount,
    );
    this.career.dailyContracts = res.state;
    if (res.newlyCompleted.length > 0) {
      const done = res.newlyCompleted[0];
      this.pickupToast = `CONTRACT DONE · ${done.title.toUpperCase()} (+${done.scrapReward} SCRAP)`;
      this.pickupToastTimer = 2.6;
      this.sound.playContractClaim();
    }
    if (!skipSave) {
      this.career = saveCareerStats(this.career);
      this.callbacks.onCareerUpdate?.(this.career);
    }
  }

  private resolveReactorCollision(
    x: number,
    z: number,
    entityRadius: number,
  ): { x: number; z: number } {
    if (!this.reactorCore) return { x, z };
    const dx = x - this.reactorCore.x;
    const dz = z - this.reactorCore.z;
    const minDist = this.reactorCore.radius + entityRadius;
    const dSq = dx * dx + dz * dz;
    if (dSq >= minDist * minDist) return { x, z };
    const d = Math.sqrt(dSq);
    if (d < 0.001) {
      return { x: this.reactorCore.x, z: this.reactorCore.z + minDist };
    }
    return {
      x: this.reactorCore.x + (dx / d) * minDist,
      z: this.reactorCore.z + (dz / d) * minDist,
    };
  }

  private getEffectiveDamageMultiplier(): number {
    return (
      getDamageMultiplier(this.upgradeLevels) *
      (this.hasCursedPerk('cursed_glass_cannon') ? 1.85 : 1) *
      (1 + this.overclockStacks * 0.15)
    );
  }

  private getMaxOvershield(): number {
    const chipMods = computeChipModifiers(this.career.equippedChips);
    return Math.round(80 * chipMods.overshieldCapMult);
  }

  private addOvershield(amount: number): void {
    const cap = this.getMaxOvershield();
    this.overshield = Math.min(cap, Math.max(0, Math.round(this.overshield + amount)));
  }

  private spawnSkinDashTrail(): void {
    const skin = SKIN_SPECS[this.career.equippedSkinId];
    const trailStyle = skin?.trailStyle ?? 'default';
    const trailColor = skin?.trailColor ?? 0x38bdf8;
    if (trailStyle === 'phase_ring') {
      this.spawnFlashRing(this.playerX, this.playerZ, 2.4, 0xc084fc, 0.34);
      this.spawnBurstParticles(this.playerX, 0.55, this.playerZ, 12, 0xc084fc, 4.8);
    } else if (trailStyle === 'ember') {
      this.spawnBurstParticles(this.playerX, 0.5, this.playerZ, 10, 0xef4444, 5.0);
      this.spawnBurstParticles(this.playerX, 0.65, this.playerZ, 6, 0xf97316, 3.8);
    } else if (trailStyle === 'toxic_mist') {
      this.spawnBurstParticles(this.playerX, 0.4, this.playerZ, 14, 0x22c55e, 3.6);
    } else if (trailStyle === 'gold_spark') {
      this.spawnFlashRing(this.playerX, this.playerZ, 2.2, 0xfbbf24, 0.3);
      this.spawnBurstParticles(this.playerX, 0.6, this.playerZ, 12, 0xfbbf24, 5.2);
    } else if (trailStyle === 'scrap_spark') {
      this.spawnBurstParticles(this.playerX, 0.75, this.playerZ, 12, 0xf97316, 5.6);
    } else if (trailStyle === 'cryo_vapor') {
      this.spawnBurstParticles(this.playerX, 0.45, this.playerZ, 14, 0x22d3ee, 4.0);
    } else {
      this.spawnBurstParticles(this.playerX, 0.5, this.playerZ, 10, trailColor, 4.5);
    }
  }

  private getEffectiveMaxHp(): number {
    const tech = getTechLabBonuses(this.career.techLab);
    const raw =
      getMaxHpForLevel(this.upgradeLevels) +
      getPermanentBaseHpBonus(this.career.permanentUpgrades) +
      tech.maxHpBonus;
    return this.hasCursedPerk('cursed_glass_cannon')
      ? Math.max(25, Math.round(raw * 0.6))
      : raw;
  }

  public triggerDash(): void {
    if (
      this.phase !== 'playing' ||
      this.uiSimulationPaused ||
      this.perkDraftChoices ||
      this.weaponDraftChoices
    ) {
      return;
    }
    if (this.dashCooldownTimer > 0 || this.dashTimer > 0) return;

    const moveVec = this.getDesiredMoveVector();
    if (moveVec.len > 0.1) {
      this.dashDirX = moveVec.x;
      this.dashDirZ = moveVec.z;
    } else {
      this.dashDirX = -Math.sin(this.playerAimAngle);
      this.dashDirZ = -Math.cos(this.playerAimAngle);
    }
    const dashMult = CLASS_SPECS[this.career.selectedClass].dashRangeMult ?? 1;
    this.dashTimer = DASH_DURATION * dashMult;
    this.dashCooldownTimer = this.getEffectiveDashCooldown();
    this.invulnTimer = Math.max(this.invulnTimer, this.dashTimer + 0.08);
    this.executedDashIds.clear();
    hapticDash();
    this.sound.playDash();
    this.spawnSkinDashTrail();

    if (this.career.selectedClass === 'chrono_strider') {
      if (this.holoDecoys.length >= 2) {
        const oldest = this.holoDecoys.shift();
        if (oldest) {
          this.scene.remove(oldest.mesh);
          disposeObject3DTree(oldest.mesh);
        }
      }
      const mesh = buildHoloDecoyMesh();
      mesh.position.set(this.playerX, 0, this.playerZ);
      mesh.rotation.y = this.playerAimAngle;
      this.scene.add(mesh);
      this.holoDecoys.push({
        x: this.playerX,
        z: this.playerZ,
        life: 4.0,
        mesh,
      });
    }

    if (this.hasPerk('dash_shockwave')) {
      const pulseR = 4.6;
      const dmg = Math.round(48 * this.getEffectiveDamageMultiplier());
      this.spawnFlashRing(this.playerX, this.playerZ, pulseR, 0x38bdf8, 0.34);
      for (let i = this.zombies.length - 1; i >= 0; i--) {
        const z = this.zombies[i];
        if (z.dying) continue;
        const dx = z.x - this.playerX;
        const dz = z.z - this.playerZ;
        const dist = Math.hypot(dx, dz) || 0.001;
        if (dist <= pulseR + z.radius) {
          z.stunTimer = Math.max(z.stunTimer, z.kind === 'boss' ? 0.4 : 0.9);
          this.damageZombie(z, dmg, false, dx / dist, dz / dist, 11.5, true);
        }
      }
      for (let i = 0; i < this.acidPuddles.length; i++) {
        const puddle = this.acidPuddles[i];
        if (
          puddle.active &&
          Math.hypot(puddle.x - this.playerX, puddle.z - this.playerZ) <= 4.2
        ) {
          puddle.active = false;
        }
      }
    }

    this.emitHudSnapshot(true);
  }

  public triggerReload(): void {
    if (this.phase !== 'playing' || this.uiSimulationPaused) return;
    if (this.isReloading) return;
    const state = this.getActiveWeaponState();
    const magSize = this.getWeaponMagSize(state.id);
    if (!canStartReload(state, magSize)) return;

    this.isReloading = true;
    this.reloadTimer = this.getEffectiveReloadDuration(state.id);
    this.sound.playReloadStart();
    this.emitHudSnapshot(true);
  }

  public equipGear(id: TacticalGearId): void {
    if (this.equippedGear === id) return;
    this.equippedGear = id;
    if (this.phase === 'playing' || this.phase === 'paused') {
      this.pickupToast = `GEAR · ${TACTICAL_GEAR_SPECS[id].name.toUpperCase()}`;
      this.pickupToastTimer = 1.6;
      this.persistCurrentProgress();
    }
    this.emitHudSnapshot(true);
  }

  public cycleGear(): void {
    this.equipGear(getNextTacticalGear(this.equippedGear));
  }

  public equipGadget(id: GadgetId): void {
    if (this.equippedGadget === id) return;
    this.equippedGadget = id;
    if (this.phase === 'playing' || this.phase === 'paused') {
      this.pickupToast = `GADGET · ${GADGET_SPECS[id].name.toUpperCase()}`;
      this.pickupToastTimer = 1.6;
      this.persistCurrentProgress();
    }
    this.emitHudSnapshot(true);
  }

  public cycleGadget(): void {
    this.equipGadget(getNextGadget(this.equippedGadget));
  }

  public triggerGadget(): void {
    if (
      this.phase !== 'playing' ||
      this.uiSimulationPaused ||
      this.perkDraftChoices ||
      this.weaponDraftChoices
    ) {
      return;
    }
    if (this.gadgetCharges <= 0) return;

    const gadgetId = this.equippedGadget;
    const spec = GADGET_SPECS[gadgetId];
    this.gadgetCharges = Math.max(0, this.gadgetCharges - 1);
    if (this.gadgetCooldownTimer <= 0) {
      this.gadgetCooldownTimer = this.getEffectiveGadgetCooldown();
    }
    this.triggerContractEvent('gadget_deploy', 1);

    const fwdX = -Math.sin(this.playerAimAngle);
    const fwdZ = -Math.cos(this.playerAimAngle);
    const obstacles = this.getObstacles();
    const halfSize = this.getHalfSize();

    if (gadgetId === 'tripmine') {
      const pos = resolveArenaCollisions(
        this.playerX + fwdX * 1.25,
        this.playerZ + fwdZ * 1.25,
        0.4,
        obstacles,
        halfSize,
      );
      if (this.activeTripmines.length >= spec.maxActive) {
        const oldest = this.activeTripmines.shift();
        if (oldest) this.scene.remove(oldest.root);
      }
      const root = buildLaserTripmine(this.shadowTex);
      root.position.set(pos.x, 0, pos.z);
      root.rotation.y = this.playerAimAngle;
      this.scene.add(root);
      this.activeTripmines.push({
        root,
        x: pos.x,
        z: pos.z,
        armTimer: 0.4,
        life: 55,
        charges: this.hasPerk('piercing_core') ? 2 : 1,
      });
      this.sound.playGadgetDeploy('tripmine');
      this.pickupToast = this.hasPerk('piercing_core')
        ? 'TWIN-CHARGE TRIPMINE SET'
        : 'LASER TRIPMINE SET';
      this.pickupToastTimer = 1.4;
    } else if (gadgetId === 'decoy') {
      const pos = resolveArenaCollisions(
        this.playerX + fwdX * 4.5,
        this.playerZ + fwdZ * 4.5,
        0.45,
        obstacles,
        halfSize,
      );
      if (this.activeDecoys.length >= spec.maxActive) {
        const oldest = this.activeDecoys.shift();
        if (oldest) this.scene.remove(oldest.root);
      }
      const root = buildDecoyFlare(this.shadowTex);
      root.position.set(pos.x, 0, pos.z);
      this.scene.add(root);
      const dur = spec.durationSec ?? 5.0;
      this.activeDecoys.push({
        root,
        x: pos.x,
        z: pos.z,
        life: dur,
        maxLife: dur,
      });
      this.sound.playGadgetDeploy('decoy');
      this.pickupToast = 'DECOY FLARE LIT · 5s LURE';
      this.pickupToastTimer = 1.6;
      this.spawnBurstParticles(pos.x, 0.3, pos.z, 12, 0xf59e0b, 4.2);
    } else if (gadgetId === 'wire') {
      const pos = resolveArenaCollisions(
        this.playerX + fwdX * 1.8,
        this.playerZ + fwdZ * 1.8,
        0.55,
        obstacles,
        halfSize,
      );
      if (this.activeWires.length >= spec.maxActive) {
        const oldest = this.activeWires.shift();
        if (oldest) this.scene.remove(oldest.root);
      }
      const root = buildBarbedWireMesh(this.shadowTex);
      root.position.set(pos.x, 0, pos.z);
      root.rotation.y = this.playerAimAngle;
      this.scene.add(root);
      this.activeWires.push({
        root,
        x: pos.x,
        z: pos.z,
        life: spec.durationSec ?? 14.0,
        tickTimer: 0,
      });
      this.sound.playGadgetDeploy('wire');
      this.pickupToast = 'BARBED WIRE DEPLOYED';
      this.pickupToastTimer = 1.5;
    } else {
      // Mortar Strike 7.5m along aim vector
      const pos = resolveArenaCollisions(
        this.playerX + fwdX * 7.5,
        this.playerZ + fwdZ * 7.5,
        0.8,
        obstacles,
        halfSize,
      );
      const ringRig = buildMortarTargetRing(spec.radius);
      ringRig.group.position.set(pos.x, 0, pos.z);
      this.scene.add(ringRig.group);
      this.activeMortars.push({
        group: ringRig.group,
        fillMat: ringRig.fillMat,
        x: pos.x,
        z: pos.z,
        age: 0,
        duration: spec.durationSec ?? 1.05,
      });
      this.sound.playGadgetDeploy('mortar');
      this.pickupToast = 'MORTAR STRIKE INBOUND';
      this.pickupToastTimer = 1.4;
    }

    this.emitHudSnapshot(true);
  }

  public triggerGear(): void {
    if (
      this.phase !== 'playing' ||
      this.uiSimulationPaused ||
      this.perkDraftChoices ||
      this.weaponDraftChoices
    ) {
      return;
    }
    if (this.gearCooldownTimer > 0) return;

    const gearId = this.equippedGear;
    const spec = TACTICAL_GEAR_SPECS[gearId];
    const classSpec = CLASS_SPECS[this.career.selectedClass];
    const chipMods = computeChipModifiers(this.career.equippedChips);
    this.gearCooldownTimer =
      spec.cooldownSec * classSpec.gearCooldownMult * chipMods.abilityCooldownMult;

    const fwdX = -Math.sin(this.playerAimAngle);
    const fwdZ = -Math.cos(this.playerAimAngle);
    const obstacles = this.getObstacles();
    const halfSize = this.getHalfSize();

    if (gearId === 'mine') {
      const pos = resolveArenaCollisions(
        this.playerX + fwdX * 1.15,
        this.playerZ + fwdZ * 1.15,
        0.4,
        obstacles,
        halfSize,
      );
      const maxMines = spec.maxActive + classSpec.bonusMineCap;
      if (this.activeMines.length >= maxMines) {
        const oldest = this.activeMines.shift();
        if (oldest) this.scene.remove(oldest.rig.root);
      }
      const rig = buildProximityMineMesh(this.shadowTex);
      rig.root.position.set(pos.x, 0, pos.z);
      this.scene.add(rig.root);
      this.activeMines.push({
        rig,
        x: pos.x,
        z: pos.z,
        armTimer: spec.armDelaySec ?? 0.45,
        life: 45,
      });
      this.sound.playGearDeploy('mine');
      this.pickupToast = 'PROXIMITY MINE ARMED';
      this.pickupToastTimer = 1.4;
      this.spawnBurstParticles(pos.x, 0.2, pos.z, 8, 0xf59e0b, 3.2);
    } else if (gearId === 'turret') {
      const pos = resolveArenaCollisions(
        this.playerX + fwdX * 1.3,
        this.playerZ + fwdZ * 1.3,
        0.55,
        obstacles,
        halfSize,
      );
      if (this.activeTurrets.length >= spec.maxActive) {
        const oldest = this.activeTurrets.shift();
        if (oldest) this.scene.remove(oldest.rig.root);
      }
      const rig = buildDeployableTurretRig(this.shadowTex);
      rig.root.position.set(pos.x, 0, pos.z);
      rig.headGroup.rotation.y = this.playerAimAngle;
      this.scene.add(rig.root);
      this.activeTurrets.push({
        rig,
        x: pos.x,
        z: pos.z,
        life: spec.durationSec ?? 14,
        fireTimer: 0.25,
        flashTimer: 0,
        hp: 100,
        maxHp: 100,
      });
      hapticTurretDeploy();
      this.sound.playGearDeploy('turret');
      this.pickupToast = this.hasEvolution('tesla_coil')
        ? 'TESLA COIL DEPLOYED'
        : 'SENTRY TURRET DEPLOYED';
      this.pickupToastTimer = 1.6;
      this.spawnBurstParticles(
        pos.x,
        0.5,
        pos.z,
        10,
        this.hasEvolution('tesla_coil') ? 0xf59e0b : 0x38bdf8,
        4.0,
      );
    } else {
      // Flashbang blast around player
      const blastR = spec.blastRadius * classSpec.blastRadiusMult;
      const dmg = Math.round(spec.damage * this.getEffectiveDamageMultiplier());
      this.sound.playFlashbang();
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.02);
      this.trauma = Math.min(0.95, this.trauma + 0.42);
      this.spawnFlashRing(this.playerX, this.playerZ, blastR, 0xe0f2fe, 0.34);
      this.spawnBurstParticles(this.playerX, 0.9, this.playerZ, 24, 0xf8fafc, 8.2);

      for (let i = this.zombies.length - 1; i >= 0; i--) {
        const z = this.zombies[i];
        if (z.dying) continue;
        const dx = z.x - this.playerX;
        const dz = z.z - this.playerZ;
        const dist = Math.hypot(dx, dz) || 0.001;
        if (dist <= blastR + z.radius) {
          z.stunTimer = Math.max(
            z.stunTimer,
            z.kind === 'boss'
              ? (spec.bossStunDurationSec ?? 1.8)
              : (spec.stunDurationSec ?? 4.0),
          );
          z.revealTimer = Math.max(z.revealTimer, 4.5);
          z.isWindingUp = false;
          z.chargePending = false;
          if (z.rig.telegraphRing) z.rig.telegraphRing.visible = false;
          if (z.rig.telegraphLine) z.rig.telegraphLine.visible = false;
          this.damageZombie(z, dmg, false, dx / dist, dz / dist, 7.5, true);
        }
      }
      this.pickupToast = 'FLASHBANG · ENEMIES STUNNED';
      this.pickupToastTimer = 1.6;
    }

    this.emitHudSnapshot(true);
  }

  public triggerUltimate(): void {
    if (
      this.phase !== 'playing' ||
      this.uiSimulationPaused ||
      this.perkDraftChoices ||
      this.weaponDraftChoices
    ) {
      return;
    }
    if (!isUltimateReady(this.ultimateCharge)) return;

    const classId = this.career.selectedClass;
    const spec = ULTIMATE_SPECS[classId];
    this.ultimateCharge = 0;
    this.ultimateActiveTimer = spec.durationSec;
    hapticUltimate();
    this.sound.playUltimateActivate();
    this.pickupToast = `ULTIMATE · ${spec.name.toUpperCase()}`;
    this.pickupToastTimer = 2.4;
    this.trauma = Math.min(1.0, this.trauma + 0.45);

    const halfBound = this.getHalfSize() - 2.2;
    if (classId === 'demolitionist') {
      const living = this.zombies.filter((z) => !z.dying);
      for (let i = 0; i < 8; i++) {
        let tx: number;
        let tz: number;
        if (living.length > 0 && i < living.length) {
          const z = living[(i * 3) % living.length];
          tx = THREE.MathUtils.clamp(
            z.x + (Math.random() * 2 - 1) * 1.4,
            -halfBound,
            halfBound,
          );
          tz = THREE.MathUtils.clamp(
            z.z + (Math.random() * 2 - 1) * 1.4,
            -halfBound,
            halfBound,
          );
        } else {
          const angle = (i / 8) * Math.PI * 2 + Math.random() * 0.4;
          const dist = 4 + Math.random() * 7;
          tx = THREE.MathUtils.clamp(
            this.playerX + Math.cos(angle) * dist,
            -halfBound,
            halfBound,
          );
          tz = THREE.MathUtils.clamp(
            this.playerZ + Math.sin(angle) * dist,
            -halfBound,
            halfBound,
          );
        }
        this.orbitalStrikes.push({
          delay: i * 0.28,
          ringGroup: null,
          ringFillMat: null,
          x: tx,
          z: tz,
          detonated: false,
          age: 0,
          duration: 0.65,
        });
      }
      this.spawnFlashRing(this.playerX, this.playerZ, 4.8, 0xf97316, 0.36);
    } else if (classId === 'recon') {
      this.isReloading = false;
      this.reloadTimer = 0;
      this.spawnFlashRing(this.playerX, this.playerZ, 5.5, 0x22d3ee, 0.4);
      this.spawnBurstParticles(this.playerX, 0.9, this.playerZ, 22, 0x22d3ee, 7.8);
    } else if (classId === 'vanguard') {
      if (this.nanoShieldDome) {
        this.nanoShieldDome.visible = true;
      }
      const pulseR = 7.5;
      this.spawnFlashRing(this.playerX, this.playerZ, pulseR, 0x22d3ee, 0.44);
      this.spawnBurstParticles(this.playerX, 0.9, this.playerZ, 26, 0x38bdf8, 8.6);
      const dmg = Math.round(95 * this.getEffectiveDamageMultiplier());
      for (let i = this.zombies.length - 1; i >= 0; i--) {
        const z = this.zombies[i];
        if (z.dying) continue;
        const dx = z.x - this.playerX;
        const dz = z.z - this.playerZ;
        const dist = Math.hypot(dx, dz) || 0.001;
        if (dist <= pulseR + z.radius) {
          z.stunTimer = Math.max(z.stunTimer, z.kind === 'boss' ? 0.6 : 1.3);
          this.damageZombie(z, dmg, false, dx / dist, dz / dist, 13, true, 'shield');
        }
      }
      for (let i = 0; i < this.acidPuddles.length; i++) {
        const puddle = this.acidPuddles[i];
        if (
          puddle.active &&
          Math.hypot(puddle.x - this.playerX, puddle.z - this.playerZ) <= pulseR
        ) {
          puddle.active = false;
        }
      }
    } else if (classId === 'engineer') {
      // Engineer: Minigun Overdrive + Supercharged Sentries
      this.minigunRemaining = Math.max(this.minigunRemaining, spec.durationSec);
      for (const turret of this.activeTurrets) {
        turret.life += 5.0;
      }
      this.spawnFlashRing(this.playerX, this.playerZ, 5.2, 0xf59e0b, 0.4);
      this.spawnBurstParticles(this.playerX, 0.9, this.playerZ, 20, 0xf59e0b, 7.6);
    } else if (classId === 'chrono_strider') {
      // Chrono-Strider: Stasis Singularity
      this.stasisActiveTimer = spec.durationSec;
      this.stasisStoredDamage = 0;
      this.sound.playStasisSingularity();
      this.spawnFlashRing(this.playerX, this.playerZ, 9.5, 0x22d3ee, 0.55);
      this.spawnBurstParticles(this.playerX, 1.0, this.playerZ, 26, 0x22d3ee, 8.2);
    } else if (classId === 'pyro_chemist') {
      // Pyro-Chemist: Meltdown Nova
      this.sound.playThermiteWall();
      this.sound.playBarrelExplosion();
      const pulseR = 10.5;
      this.spawnFlashRing(this.playerX, this.playerZ, pulseR, 0xf97316, 0.48);
      this.spawnFlashRing(this.playerX, this.playerZ, pulseR * 0.65, 0xfbbf24, 0.36);
      this.spawnBurstParticles(this.playerX, 0.9, this.playerZ, 30, 0xf97316, 9.4);
      const dmg = Math.round(280 * this.getEffectiveDamageMultiplier());
      for (let i = this.zombies.length - 1; i >= 0; i--) {
        const z = this.zombies[i];
        if (z.dying) continue;
        const dx = z.x - this.playerX;
        const dz = z.z - this.playerZ;
        const dist = Math.hypot(dx, dz) || 0.001;
        if (dist <= pulseR + z.radius) {
          z.burnTimer = Math.max(z.burnTimer, 5.0);
          z.burnDps = Math.max(z.burnDps, Math.round(52 * this.getEffectiveDamageMultiplier()));
          this.damageZombie(z, dmg, true, dx / dist, dz / dist, 11.5, true);
        }
      }
      for (let k = 0; k < 3; k++) {
        if (this.napalmZones.length >= 12) break;
        const a = (k / 3) * Math.PI * 2 + this.playerAimAngle;
        const nx = THREE.MathUtils.clamp(this.playerX + Math.cos(a) * 3.4, -halfBound, halfBound);
        const nz = THREE.MathUtils.clamp(this.playerZ + Math.sin(a) * 3.4, -halfBound, halfBound);
        const mat = new THREE.MeshBasicMaterial({
          color: 0xf97316,
          transparent: true,
          opacity: 0.52,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(this.napalmGeo, mat);
        mesh.position.set(nx, 0.035, nz);
        this.scene.add(mesh);
        this.napalmZones.push({
          mesh,
          mat,
          x: nx,
          z: nz,
          life: 5.0,
          maxLife: 5.0,
          tickTimer: 0.2,
          damage: Math.round(45 * this.getEffectiveDamageMultiplier()),
        });
      }
    } else if (classId === 'cyber_necro') {
      // Cyber-Necro: Undead Legion
      this.sound.playThrallSummon();
      this.spawnFlashRing(this.playerX, this.playerZ, 6.8, 0xc084fc, 0.44);
      this.spawnBurstParticles(this.playerX, 0.9, this.playerZ, 24, 0xc084fc, 8.2);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const tx = THREE.MathUtils.clamp(this.playerX + Math.cos(a) * 2.2, -halfBound, halfBound);
        const tz = THREE.MathUtils.clamp(this.playerZ + Math.sin(a) * 2.2, -halfBound, halfBound);
        this.spawnFriendlyThrall(tx, tz, true);
      }
      const dmg = Math.round(130 * this.getEffectiveDamageMultiplier());
      for (let i = this.zombies.length - 1; i >= 0; i--) {
        const z = this.zombies[i];
        if (z.dying) continue;
        const dx = z.x - this.playerX;
        const dz = z.z - this.playerZ;
        const dist = Math.hypot(dx, dz) || 0.001;
        if (dist <= 6.8 + z.radius) {
          this.damageZombie(z, dmg, false, dx / dist, dz / dist, 8.0, true);
        }
      }
    } else {
      // Valkyrie Vanguard: Orbital Rail-Beam + Overshield
      this.addOvershield(50);
      this.sound.playOrbitalBeam();
      if (!this.orbitalBeamRig) {
        this.orbitalBeamRig = buildOrbitalRailBeamRig();
        this.scene.add(this.orbitalBeamRig.root);
      }
      this.orbitalBeamRig.root.visible = true;
      this.orbitalBeamRemaining = spec.durationSec;
      this.orbitalBeamTickTimer = 0.05;
      this.spawnFlashRing(this.playerX, this.playerZ, 5.0, 0xfbbf24, 0.36);
    }

    this.emitHudSnapshot(true);
  }

  public triggerClassTactical(): void {
    if (
      this.phase !== 'playing' ||
      this.uiSimulationPaused ||
      this.perkDraftChoices ||
      this.weaponDraftChoices
    ) {
      return;
    }
    const spec = getClassTacticalSpec(this.career.selectedClass);
    if (!spec || this.classTacticalCooldownTimer > 0) return;

    const chipMods = computeChipModifiers(this.career.equippedChips);
    this.classTacticalCooldownTimer = spec.cooldownSec * chipMods.abilityCooldownMult;
    this.classTacticalActiveTimer = spec.durationSec;

    const classId = this.career.selectedClass;
    const obstacles = this.getObstacles();
    const halfSize = this.getHalfSize();

    if (classId === 'chrono_strider') {
      const targetTime = this.runElapsedSec - 3.0;
      let chosen = this.rewindHistory[0];
      for (let i = this.rewindHistory.length - 1; i >= 0; i--) {
        chosen = this.rewindHistory[i];
        if (chosen.time <= targetTime) break;
      }
      if (chosen) {
        const res = resolveArenaCollisions(chosen.x, chosen.z, PLAYER_RADIUS, obstacles, halfSize);
        this.playerX = res.x;
        this.playerZ = res.z;
        this.hp = Math.min(this.maxHp, Math.max(this.hp, chosen.hp));
        this.ghostHp = Math.max(this.ghostHp, this.hp);
        this.overshield = Math.max(this.overshield, chosen.overshield);
        const state = this.getActiveWeaponState();
        const magCap = this.getWeaponMagSize(state.id);
        state.mag = Math.min(magCap, Math.max(state.mag, chosen.mag));
      }
      this.invulnTimer = Math.max(this.invulnTimer, 0.7);
      this.sound.playTemporalRewind();
      this.spawnFlashRing(this.playerX, this.playerZ, 4.0, 0x22d3ee, 0.35);
      this.spawnBurstParticles(this.playerX, 0.9, this.playerZ, 18, 0x22d3ee, 6.8);
      this.pickupToast = 'TEMPORAL REWIND · VITALS RESTORED';
      this.pickupToastTimer = 1.6;
    } else if (classId === 'pyro_chemist') {
      const fwdX = -Math.sin(this.playerAimAngle);
      const fwdZ = -Math.cos(this.playerAimAngle);
      const pos = resolveArenaCollisions(
        this.playerX + fwdX * 2.4,
        this.playerZ + fwdZ * 2.4,
        0.55,
        obstacles,
        halfSize,
      );
      if (this.thermiteWalls.length >= 2) {
        const old = this.thermiteWalls.shift();
        if (old) {
          this.scene.remove(old.root);
          disposeObject3DTree(old.root);
        }
      }
      const wall = buildThermiteWallMesh();
      wall.root.position.set(pos.x, 0, pos.z);
      wall.root.rotation.y = this.playerAimAngle;
      this.scene.add(wall.root);
      this.thermiteWalls.push({
        x: pos.x,
        z: pos.z,
        yaw: this.playerAimAngle,
        life: spec.durationSec,
        maxLife: spec.durationSec,
        tickTimer: 0.15,
        root: wall.root,
        coreMat: wall.coreMat,
      });
      this.sound.playThermiteWall();
      this.spawnFlashRing(pos.x, pos.z, 3.6, 0xf97316, 0.32);
      this.spawnBurstParticles(pos.x, 0.7, pos.z, 16, 0xfbbf24, 6.0);
      this.pickupToast = 'THERMITE BARRICADE DEPLOYED';
      this.pickupToastTimer = 1.6;
    } else if (classId === 'cyber_necro') {
      if (this.friendlyThralls.length === 0) {
        this.spawnFriendlyThrall(this.playerX + 1.5, this.playerZ, true);
        this.spawnFriendlyThrall(this.playerX - 1.5, this.playerZ, true);
      }
      for (const thrall of this.friendlyThralls) {
        thrall.overloaded = true;
        thrall.life += 4.5;
        thrall.rig.auraMat.color.setHex(0x22d3ee);
      }
      const empR = 7.5;
      this.sound.playEmpOverload();
      this.spawnFlashRing(this.playerX, this.playerZ, empR, 0xc084fc, 0.4);
      this.spawnBurstParticles(this.playerX, 0.9, this.playerZ, 22, 0xc084fc, 7.6);
      const dmg = Math.round(115 * this.getEffectiveDamageMultiplier());
      for (let i = this.zombies.length - 1; i >= 0; i--) {
        const z = this.zombies[i];
        if (z.dying) continue;
        const dx = z.x - this.playerX;
        const dz = z.z - this.playerZ;
        const dist = Math.hypot(dx, dz) || 0.001;
        if (dist <= empR + z.radius) {
          if (canApplyHardCc(z.ccImmunityTimer, z.affixes)) {
            z.stunTimer = Math.max(z.stunTimer, z.kind === 'boss' ? 0.8 : 2.4);
          }
          this.damageZombie(z, dmg, false, dx / dist, dz / dist, 7.5, true);
        }
      }
      this.pickupToast = 'EMP OVERLOAD · THRALLS CHARGED';
      this.pickupToastTimer = 1.6;
    } else if (classId === 'valkyrie_vanguard') {
      const fwdX = -Math.sin(this.playerAimAngle);
      const fwdZ = -Math.cos(this.playerAimAngle);
      const slamPos = resolveArenaCollisions(
        this.playerX + fwdX * 5.2,
        this.playerZ + fwdZ * 5.2,
        PLAYER_RADIUS,
        obstacles,
        halfSize,
      );
      this.playerX = slamPos.x;
      this.playerZ = slamPos.z;
      this.invulnTimer = Math.max(this.invulnTimer, 0.55);
      this.addOvershield(28);
      const slamR = 5.4;
      this.sound.playJetSlam();
      this.trauma = Math.min(1.0, this.trauma + 0.45);
      this.spawnFlashRing(this.playerX, this.playerZ, slamR, 0xfbbf24, 0.38);
      this.spawnBurstParticles(this.playerX, 0.8, this.playerZ, 24, 0xfbbf24, 8.4);
      const dmg = Math.round(185 * this.getEffectiveDamageMultiplier());
      for (let i = this.zombies.length - 1; i >= 0; i--) {
        const z = this.zombies[i];
        if (z.dying) continue;
        const dx = z.x - this.playerX;
        const dz = z.z - this.playerZ;
        const dist = Math.hypot(dx, dz) || 0.001;
        if (dist <= slamR + z.radius) {
          if (z.kind === 'juggernaut' && z.juggernautArmorIntact) {
            z.juggernautArmorIntact = false;
            this.triggerContractEvent('juggernaut_shatter', 1);
          }
          if (canApplyHardCc(z.ccImmunityTimer, z.affixes)) {
            z.stunTimer = Math.max(z.stunTimer, z.kind === 'boss' ? 0.6 : 1.5);
          }
          this.damageZombie(z, dmg, true, dx / dist, dz / dist, 13.5, true, 'shield', 'SLAM');
        }
      }
      this.pickupToast = 'VALKYRIE JET-SLAM · +28 OVERSHIELD';
      this.pickupToastTimer = 1.6;
    }

    this.emitHudSnapshot(true);
  }

  private spawnFriendlyThrall(x: number, z: number, overloaded = false): void {
    if (this.friendlyThralls.length >= 8) {
      const oldest = this.friendlyThralls.shift();
      if (oldest) {
        this.scene.remove(oldest.rig.root);
        disposeObject3DTree(oldest.rig.root);
      }
    }
    const pos = resolveArenaCollisions(x, z, 0.42, this.getObstacles(), this.getHalfSize());
    const rig = buildFriendlyThrallRig(this.shadowTex);
    rig.root.position.set(pos.x, 0, pos.z);
    if (overloaded) rig.auraMat.color.setHex(0x22d3ee);
    this.scene.add(rig.root);
    this.friendlyThralls.push({
      id: this.nextEntityId++,
      x: pos.x,
      z: pos.z,
      life: 10.5,
      attackCooldown: 0.3,
      speed: overloaded ? 7.6 : 6.4,
      damage: Math.round((overloaded ? 48 : 34) * this.getEffectiveDamageMultiplier()),
      overloaded,
      rig,
    });
  }

  public switchWeapon(): void {
    if (this.phase !== 'playing') return;
    const next = getNextUnlockedWeapon(this.weapons, this.activeWeapon);
    if (next !== this.activeWeapon) {
      this.selectWeapon(next);
    }
  }

  public prevWeapon(): void {
    if (this.phase !== 'playing') return;
    const prev = getPrevUnlockedWeapon(this.weapons, this.activeWeapon);
    if (prev !== this.activeWeapon) {
      this.selectWeapon(prev);
    }
  }

  public selectWeapon(id: WeaponId): void {
    if (this.phase !== 'playing') return;
    const target = this.weapons.find((w) => w.id === id);
    if (!target || !target.unlocked || id === this.activeWeapon) return;
    this.activeWeapon = id;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.syncPlayerWeaponVisibility();
    this.sound.playReloadStart();
    this.persistCurrentProgress();
    this.emitHudSnapshot(true);
  }

  public setUpgradeDrawerOpen(open: boolean): void {
    if (this.phase !== 'playing') {
      this.uiSimulationPaused = false;
      return;
    }
    this.uiSimulationPaused =
      open || Boolean(this.perkDraftChoices) || Boolean(this.weaponDraftChoices);
    if (open) {
      this.clearHeldInputs();
    }
  }

  private evaluateEvolutions(): void {
    const newly = evaluateWeaponEvolutions(
      this.weaponMastery,
      this.upgradeLevels,
      this.ownedPerks,
      this.evolvedWeapons,
    );
    if (newly.length > 0) {
      for (const evoId of newly) {
        if (!this.evolvedWeapons.includes(evoId)) {
          this.evolvedWeapons.push(evoId);
        }
      }
      const last = newly[newly.length - 1];
      this.evolutionBanner = `WEAPON EVOLVED · ${EVOLUTION_SPECS[last].name.toUpperCase()}`;
      this.evolutionBannerTimer = 3.2;
      this.sound.playWeaponEvolution();
      this.spawnBurstParticles(this.playerX, 1.0, this.playerZ, 22, 0xf59e0b, 6.8);
    }
  }

  public buyUpgrade(id: UpgradeId): boolean {
    if (this.phase !== 'playing') return false;
    const prevMags: Partial<Record<WeaponId, number>> = {};
    for (const wId of WEAPON_ORDER) {
      prevMags[wId] = this.getWeaponMagSize(wId);
    }

    const result = purchaseUpgrade(this.upgradeLevels, this.upgradePoints, id);
    if (!result.purchased) return false;
    this.upgradePoints = result.nextPoints;

    if (id === 'vitality') {
      this.maxHp = this.getEffectiveMaxHp();
      this.hp = Math.min(this.maxHp, this.hp + 12);
      this.ghostHp = Math.max(this.ghostHp, this.hp);
    } else if (id === 'capacity') {
      for (const w of this.weapons) {
        const nextMag = this.getWeaponMagSize(w.id);
        const delta = Math.max(0, nextMag - (prevMags[w.id] ?? nextMag));
        if (delta > 0 && w.unlocked) {
          w.mag = Math.min(nextMag, w.mag + delta);
        }
      }
    }

    this.sound.playUpgrade();
    this.pickupToast = `UPGRADED · ${UPGRADE_SPECS[id].name.toUpperCase()} LV${result.newLevel}`;
    this.pickupToastTimer = 1.8;
    this.evaluateEvolutions();
    this.spawnBurstParticles(this.playerX, 0.9, this.playerZ, 12, 0x38bdf8, 4.5);
    this.persistCurrentProgress();
    this.emitHudSnapshot(true);
    return true;
  }

  public buyWeaponMastery(weaponId: WeaponId): boolean {
    if (this.phase !== 'playing') return false;
    const res = purchaseWeaponMastery(
      this.weaponMastery,
      this.upgradePoints,
      weaponId,
    );
    if (!res.purchased) return false;
    this.upgradePoints = res.nextPoints;
    this.sound.playUpgrade();
    this.pickupToast = `${WEAPON_SPECS[weaponId].shortCode} MASTERY LV${res.newLevel}`;
    this.pickupToastTimer = 1.8;
    this.evaluateEvolutions();
    this.spawnBurstParticles(this.playerX, 0.9, this.playerZ, 12, 0xf59e0b, 4.5);
    this.persistCurrentProgress();
    this.emitHudSnapshot(true);
    return true;
  }

  private openWeaponDraftIfEligible(): boolean {
    if (this.wave % 3 !== 0) return false;
    const draftRng =
      this.mode === 'daily' && this.dailyDateKey
        ? createSeededRng(
            `nightfall-daily-${this.dailyDateKey}-wep-${this.weaponDraftSeedCursor++}`,
          )
        : Math.random;
    const choices = rollWeaponSupplyDraftChoices(
      this.weapons,
      draftRng,
    );
    if (!choices || choices.length === 0) return false;
    this.weaponDraftChoices = choices;
    this.uiSimulationPaused = true;
    this.clearHeldInputs();
    this.persistCurrentProgress(false);
    this.emitHudSnapshot(true);
    return true;
  }

  public rerollPerkDraft(): void {
    if (
      this.phase !== 'playing' ||
      !this.perkDraftChoices ||
      this.perkRerollsRemaining <= 0
    ) {
      return;
    }
    this.perkRerollsRemaining -= 1;
    const draftRng =
      this.mode === 'daily' && this.dailyDateKey
        ? createSeededRng(
            `nightfall-daily-${this.dailyDateKey}-perk-rr-${this.perkDraftSeedCursor++}`,
          )
        : Math.random;
    this.perkDraftChoices = rollPerkDraftChoices(this.ownedPerks, draftRng);
    this.cursedDraftChoice = rollCursedPerkChoice(this.ownedCursedPerks, draftRng);
    this.sound.playReloadStart();
    this.pickupToast = `PERKS REROLLED (${this.perkRerollsRemaining} LEFT)`;
    this.pickupToastTimer = 1.6;
    this.persistCurrentProgress(true);
    this.emitHudSnapshot(true);
  }

  public choosePerk(perkId: PerkId): void {
    if (this.phase !== 'playing' || !this.perkDraftChoices) return;
    if (!this.perkDraftChoices.includes(perkId)) return;

    const prevMagSizes: Partial<Record<WeaponId, number>> = {};
    for (const wId of WEAPON_ORDER) {
      prevMagSizes[wId] = this.getWeaponMagSize(wId);
    }

    if (!this.ownedPerks.includes(perkId)) {
      this.ownedPerks.push(perkId);
    }
    this.perkDraftChoices = null;
    this.cursedDraftChoice = null;
    this.uiSimulationPaused = false;
    this.sound.playPerkSelect();
    this.pickupToast = `PERK · ${PERK_SPECS[perkId].name.toUpperCase()}`;
    this.pickupToastTimer = 2.1;

    if (perkId === 'extended_drums') {
      for (const w of this.weapons) {
        const nextMag = this.getWeaponMagSize(w.id);
        const delta = Math.max(0, nextMag - (prevMagSizes[w.id] ?? nextMag));
        if (delta > 0 && w.unlocked) {
          w.mag = Math.min(nextMag, w.mag + delta);
        }
      }
    } else if (perkId === 'uv_overdrive') {
      this.applyClassFlashlightVisuals();
    }

    this.evaluateEvolutions();
    if (this.openWeaponDraftIfEligible()) return;
    this.advanceToNextWave();
  }

  public chooseCursedPerk(cursedId: CursedPerkId): void {
    if (this.phase !== 'playing' || !this.perkDraftChoices) return;
    if (this.cursedDraftChoice !== cursedId) return;

    if (!this.ownedCursedPerks.includes(cursedId)) {
      this.ownedCursedPerks.push(cursedId);
    }
    this.perkDraftChoices = null;
    this.cursedDraftChoice = null;
    this.uiSimulationPaused = false;

    if (cursedId === 'cursed_glass_cannon') {
      this.maxHp = this.getEffectiveMaxHp();
      this.hp = Math.min(this.hp, this.maxHp);
      this.ghostHp = Math.min(this.ghostHp, this.maxHp);
    }

    this.sound.playCursedPerk();
    this.pickupToast = `CURSED PACT · ${CURSED_PERK_SPECS[cursedId].name.toUpperCase()}`;
    this.pickupToastTimer = 2.4;
    this.spawnFlashRing(this.playerX, this.playerZ, 4.2, 0xf43f5e, 0.34);
    this.spawnBurstParticles(this.playerX, 0.9, this.playerZ, 18, 0xf43f5e, 6.4);

    if (this.openWeaponDraftIfEligible()) return;
    this.advanceToNextWave();
  }

  public chooseWeaponDraft(weaponId: WeaponId): void {
    if (this.phase !== 'playing' || !this.weaponDraftChoices) return;
    if (!this.weaponDraftChoices.includes(weaponId)) return;

    const target = this.weapons.find((w) => w.id === weaponId);
    if (target) {
      const spec = WEAPON_SPECS[weaponId];
      if (!target.unlocked) {
        target.unlocked = true;
        target.mag = this.getWeaponMagSize(weaponId);
        target.reserve = spec.maxReserve;
        this.pickupToast = `ARSENAL DROP · ${spec.name.toUpperCase()}`;
      } else {
        this.weaponMastery[weaponId] = Math.min(5, (this.weaponMastery[weaponId] ?? 0) + 1);
        target.mag = this.getWeaponMagSize(weaponId);
        target.reserve = spec.maxReserve;
        this.pickupToast = `${spec.shortCode} MASTERY +1 & RESUPPLY`;
      }
      this.activeWeapon = weaponId;
      this.syncPlayerWeaponVisibility();
      this.isReloading = false;
      this.reloadTimer = 0;
    }

    this.weaponDraftChoices = null;
    this.uiSimulationPaused = false;
    this.sound.playPerkSelect();
    this.pickupToastTimer = 2.4;
    this.evaluateEvolutions();
    this.advanceToNextWave();
  }

  public setArena(arenaId: ArenaId): void {
    if (this.arena === arenaId) return;
    this.arena = arenaId;
    this.rebuildArena();
    this.emitHudSnapshot(true);
  }

  public setGameMode(modeId: GameModeId): void {
    this.mode = modeId;
    if (modeId !== 'daily') {
      this.dailyDateKey = null;
      this.dailyMutator = undefined;
      this.dailyMutatorLabel = null;
    }
    if (this.phase === 'title') {
      this.applyWeatherImmediate(
        modeId === 'storm' ? 'storm' : (this.weatherOverride ?? 'clear'),
      );
    }
    this.emitHudSnapshot(true);
  }

  public setCallsign(raw: string): string {
    this.callsign = saveCallsign(raw);
    this.emitHudSnapshot(true);
    return this.callsign;
  }

  public setClanTag(raw: string): string {
    this.clanTag = saveClanTag(raw);
    this.emitHudSnapshot(true);
    return this.clanTag;
  }

  public getClanTag(): string {
    return this.clanTag;
  }

  public setSelfUid(uid: string | null): void {
    this.selfUid = uid;
    this.updateNextRivalTracking(false);
    this.emitHudSnapshot(false);
  }

  public refreshCachedRivals(entries: CachedRivalEntry[]): void {
    saveCachedTop20Rivals(entries);
    this.cachedRivals = loadCachedTop20Rivals();
    this.updateNextRivalTracking(false);
    this.emitHudSnapshot(false);
  }

  public applyCloudSyncState(snapshot: {
    career: CareerStats;
    highScore: number;
    callsign: string;
    clanTag: string;
  }): void {
    this.career = saveCareerStats(snapshot.career);
    this.highScore = saveHighScore(snapshot.highScore);
    this.callsign = saveCallsign(snapshot.callsign);
    this.clanTag = saveClanTag(snapshot.clanTag);
    applyPlayerSkin(this.playerRig, this.career.equippedSkinId);
    this.applyClassFlashlightVisuals();
    this.syncEquippedDroneVisuals();
    this.callbacks.onCareerUpdate?.(this.career);
    this.emitHudSnapshot(true);
  }

  private updateNextRivalTracking(announceOvertake: boolean): void {
    const prev = this.currentNextRival;
    const next = computeNextRival(this.score, this.cachedRivals, this.selfUid);
    if (
      announceOvertake &&
      this.phase === 'playing' &&
      prev &&
      this.score >= prev.targetScore &&
      (!next || next.rank < prev.rank)
    ) {
      const tagPrefix = prev.clanTag ? `[${prev.clanTag}] ` : '';
      this.rivalOvertakenBanner = `RANK #${prev.rank} OVERTAKEN — PASSED ${tagPrefix}${prev.callsign}!`;
      this.rivalOvertakenTimer = 3.2;
      this.sound.playPickup('rapidfire');
    }
    this.currentNextRival = next;
  }

  public startDailyRun(): void {
    const cfg = getDailyChallengeConfig();
    this.mode = 'daily';
    this.arena = cfg.arena;
    this.dailyDateKey = cfg.dateKey;
    this.dailyMutator = cfg.mutator.id;
    this.dailyMutatorLabel = `${cfg.mutator.name} · ${cfg.mutator.summary}`;
    this.rebuildArena();
    this.startNewGame({ fromBeginning: true });
  }

  // --- Settings, Career, Skins, Classes & Live 3D Preview ---

  public getSettings(): GameSettings {
    return { ...this.settings };
  }

  public setSettings(next: GameSettings): GameSettings {
    this.settings = saveSettings(next);
    this.applyGraphicsSettings();
    setHapticsEnabled(this.settings.hapticsEnabled);
    this.sound.setVolumes(
      this.settings.masterVolume,
      this.settings.musicVolume,
      this.settings.sfxVolume,
    );
    this.callbacks.onSettingsUpdate?.({ ...this.settings });
    this.emitHudSnapshot(true);
    return { ...this.settings };
  }

  private applyGraphicsSettings(): void {
    const mobile = isMobileDeviceViewport(
      this.viewportW,
      typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0,
    );
    const dpr = getEffectivePixelRatio(
      this.settings.graphicsQuality,
      typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
      mobile,
      this.isSoftwareGl,
    );
    this.renderer.setPixelRatio(dpr);
    const shadows = shouldEnableShadows(
      this.settings.graphicsQuality,
      this.isSoftwareGl,
    );
    this.renderer.shadowMap.enabled = shadows;
    if (this.moonLight) {
      this.moonLight.castShadow = shadows;
    }
    this.renderer.shadowMap.needsUpdate = true;

    const enableBloom = shouldEnableBloom(
      this.settings.graphicsQuality,
      this.isSoftwareGl,
    );
    if (enableBloom) {
      try {
        if (!this.composer && this.scene && this.camera) {
          this.composer = new EffectComposer(this.renderer);
          this.composer.addPass(new RenderPass(this.scene, this.camera));
          this.bloomPass = new UnrealBloomPass(
            new THREE.Vector2(
              Math.max(1, this.viewportW),
              Math.max(1, this.viewportH),
            ),
            0.24,
            0.42,
            0.9,
          );
          this.composer.addPass(this.bloomPass);
          this.composer.addPass(new OutputPass());
        }
        if (this.composer) {
          this.composer.setPixelRatio(dpr);
          this.composer.setSize(
            Math.max(1, this.viewportW),
            Math.max(1, this.viewportH),
          );
          this.bloomActive = true;
        }
      } catch {
        this.bloomActive = false;
      }
    } else {
      this.bloomActive = false;
    }
  }

  private renderFrame(): void {
    if (!this.scene || !this.camera || this.disposed) return;
    if (this.bloomActive && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private applyClassFlashlightVisuals(): void {
    const uvMult = this.hasPerk('uv_overdrive') ? 1.32 : 1;
    const mult = CLASS_SPECS[this.career.selectedClass].flashlightConeMult * uvMult;
    this.playerRig.flashlightSpot.angle = Math.min(1.15, 0.56 * mult);
    this.playerRig.flashlightCone.scale.set(mult, 1, mult);
  }

  public getCareer(): CareerStats {
    return this.career;
  }

  public setSkinPreviewMode(active: boolean, skinId?: SkinId): void {
    this.skinPreviewActive = active;
    if (active) {
      const targetSkin: SkinId = skinId ?? this.career.equippedSkinId;
      this.skinPreviewId = targetSkin;
      applyPlayerSkin(this.playerRig, targetSkin);
    } else {
      this.skinPreviewId = null;
      this.skinPreviewRotation = 0;
      this.playerRig.root.rotation.y = 0;
      applyPlayerSkin(this.playerRig, this.career.equippedSkinId);
    }
  }

  public equipSkin(skinId: SkinId): CareerStats {
    if (!this.career.unlockedSkins.includes(skinId)) {
      return this.career;
    }
    this.career = saveCareerStats({
      ...this.career,
      equippedSkinId: skinId,
    });
    applyPlayerSkin(this.playerRig, skinId);
    if (this.skinPreviewActive) {
      this.skinPreviewId = skinId;
    }
    this.callbacks.onCareerUpdate?.(this.career);
    this.emitHudSnapshot(true);
    return this.career;
  }

  public selectClass(classId: SurvivorClassId): CareerStats {
    this.career = saveCareerStats({
      ...this.career,
      selectedClass: classId,
    });
    this.applyClassFlashlightVisuals();
    this.callbacks.onCareerUpdate?.(this.career);
    this.emitHudSnapshot(true);
    return this.career;
  }

  public buyPermanentUpgrade(
    id: PermanentUpgradeId,
  ): { purchased: boolean; career: CareerStats } {
    const res = purchasePermanentUpgrade(this.career, id);
    if (res.purchased) {
      this.career = saveCareerStats(res.career);
      this.sound.playUpgrade();
      this.callbacks.onCareerUpdate?.(this.career);
      this.emitHudSnapshot(true);
    }
    return { purchased: res.purchased, career: this.career };
  }

  public unlockArmoryWeaponWithScrap(
    weaponId: WeaponId,
  ): { unlocked: boolean; career: CareerStats } {
    const res = unlockArmoryWeapon(this.career, weaponId);
    if (res.unlocked) {
      this.career = saveCareerStats(res.career);
      this.sound.playUpgrade();
      this.callbacks.onCareerUpdate?.(this.career);
      this.emitHudSnapshot(true);
    }
    return { unlocked: res.unlocked, career: this.career };
  }

  public unlockOrEquipDroneWithScrap(
    droneId: DroneId,
  ): { changed: boolean; career: CareerStats } {
    const res = unlockOrEquipDrone(this.career, droneId);
    if (res.changed) {
      this.career = saveCareerStats(res.career);
      this.syncEquippedDroneVisuals();
      this.sound.playUpgrade();
      this.callbacks.onCareerUpdate?.(this.career);
      this.emitHudSnapshot(true);
    }
    return { changed: res.changed, career: this.career };
  }

  public buyTechLabUpgrade(
    id: TechLabUpgradeId,
  ): { purchased: boolean; career: CareerStats } {
    const res = purchaseTechLabUpgrade(this.career, id);
    if (res.purchased) {
      this.career = saveCareerStats(res.career);
      this.sound.playUpgrade();
      this.callbacks.onCareerUpdate?.(this.career);
      this.emitHudSnapshot(true);
    }
    return { purchased: res.purchased, career: this.career };
  }

  public setWeaponCamo(
    weaponId: WeaponId,
    camoId: WeaponCamoId,
  ): { equipped: boolean; career: CareerStats } {
    const res = equipWeaponCamo(this.career, weaponId, camoId);
    if (res.changed) {
      this.career = saveCareerStats(res.career);
      this.syncPlayerWeaponVisibility();
      this.sound.playUpgrade();
      this.callbacks.onCareerUpdate?.(this.career);
      this.emitHudSnapshot(true);
    }
    return { equipped: res.changed, career: this.career };
  }

  public claimDailyContractReward(
    contractId: string,
  ): { claimed: boolean; reward: number; career: CareerStats } {
    const res = claimCareerDailyContract(this.career, contractId);
    if (res.claimed) {
      this.career = saveCareerStats(res.career);
      this.sound.playContractClaim();
      this.callbacks.onCareerUpdate?.(this.career);
      this.emitHudSnapshot(true);
    }
    return { claimed: res.claimed, reward: res.reward, career: this.career };
  }

  public refreshCareerDailyContracts(): CareerStats {
    const refreshed = refreshDailyContractsForDate(this.career.dailyContracts);
    if (refreshed.dateKey !== this.career.dailyContracts.dateKey) {
      this.career = saveCareerStats({
        ...this.career,
        dailyContracts: refreshed,
      });
      this.callbacks.onCareerUpdate?.(this.career);
    }
    return this.career;
  }

  public unlockOrToggleChip(chipId: TacticalChipId): {
    changed: boolean;
    purchased: boolean;
    equipped: boolean;
    career: CareerStats;
  } {
    const res = unlockOrToggleTacticalChip(this.career, chipId);
    if (res.changed) {
      this.career = saveCareerStats(res.career);
      this.sound.playUpgrade();
      this.callbacks.onCareerUpdate?.(this.career);
      this.emitHudSnapshot(true);
    }
    return { ...res, career: this.career };
  }

  public selectThreatLevel(tier: number): CareerStats {
    this.career = saveCareerStats(setCareerThreatLevel(this.career, tier));
    this.activeThreatLevel = clampThreatLevel(this.career.selectedThreatLevel);
    this.sound.playReloadStart();
    this.callbacks.onCareerUpdate?.(this.career);
    this.emitHudSnapshot(true);
    return this.career;
  }

  public selectWeatherPreset(preset: WeatherToggleId): CareerStats {
    const clean = sanitizeWeatherToggle(preset);
    this.career = saveCareerStats(setCareerWeatherPreset(this.career, clean));
    if (!this.weatherOverride) {
      this.applyWeatherImmediate(
        clean === 'auto' ? 'clear' : (clean as WeatherKind),
      );
    }
    this.sound.playReloadStart();
    this.callbacks.onCareerUpdate?.(this.career);
    this.emitHudSnapshot(true);
    return this.career;
  }

  public buyBlackMarketOffer(id: BlackMarketOfferId): boolean {
    if (!this.blackMarketDrone || !this.blackMarketDrone.active) return false;
    const offers = buildBlackMarketOffers(
      this.overclockStacks,
      this.blackMarketDrone.purchasedIds,
    );
    const offer = offers.find((o) => o.id === id);
    if (!offer || offer.purchased || this.inRunScrap < offer.cost) return false;

    this.inRunScrap -= offer.cost;
    this.blackMarketDrone.purchasedIds.push(id);
    this.sound.playBlackMarketPurchase();

    if (id === 'weapon_overclock') {
      this.overclockStacks += 1;
      this.pickupToast = `BLACK MARKET · OVERCLOCK LV${this.overclockStacks} (+15% DMG & ROF)`;
      this.spawnBurstParticles(this.playerX, 1.0, this.playerZ, 18, 0xf59e0b, 6.4);
    } else if (id === 'shield_overcharge') {
      const heal = Math.round(this.maxHp * 0.45);
      this.hp = Math.min(this.maxHp, this.hp + heal);
      this.ghostHp = Math.max(this.ghostHp, this.hp);
      this.addOvershield(50);
      this.pickupToast = 'BLACK MARKET · +45% HP & +50 OVERSHIELD';
      this.spawnFlashRing(this.playerX, this.playerZ, 3.6, 0x22d3ee, 0.34);
    } else if (id === 'mystery_perk') {
      const unowned = PERK_ORDER.filter((p) => !this.ownedPerks.includes(p));
      if (unowned.length > 0) {
        const picked = unowned[Math.floor(this.rand() * unowned.length)];
        this.ownedPerks.push(picked);
        if (picked === 'uv_overdrive') this.applyClassFlashlightVisuals();
        if (picked === 'extended_drums') {
          for (const w of this.weapons) {
            if (w.unlocked) {
              const magCap = this.getWeaponMagSize(w.id);
              w.mag = Math.min(magCap, w.mag + Math.ceil(magCap * 0.25));
            }
          }
        }
        this.evaluateEvolutions();
        this.pickupToast = `BLACK MARKET PERK · ${PERK_SPECS[picked].name.toUpperCase()}`;
      } else {
        this.upgradePoints += 2;
        this.pickupToast = 'BLACK MARKET · ALL PERKS MAXED (+2 UP)';
      }
      this.spawnBurstParticles(this.playerX, 1.0, this.playerZ, 18, 0xc084fc, 6.4);
    }
    this.pickupToastTimer = 2.4;

    if (this.blackMarketDrone.purchasedIds.length >= 3) {
      this.dismissBlackMarket();
    } else {
      this.emitHudSnapshot(true);
    }
    return true;
  }

  public dismissBlackMarket(): void {
    if (!this.blackMarketDrone) return;
    this.scene.remove(this.blackMarketDrone.rig.root);
    disposeObject3DTree(this.blackMarketDrone.rig.root);
    this.blackMarketDrone = null;

    const shouldDraftPerk =
      this.wave % 2 === 0 ||
      this.wavePlan.isBossWave ||
      this.mode === 'boss_rush';
    if (shouldDraftPerk) {
      const draftRng =
        this.mode === 'daily' && this.dailyDateKey
          ? createSeededRng(
              `nightfall-daily-${this.dailyDateKey}-perk-${this.perkDraftSeedCursor++}`,
            )
          : Math.random;
      this.perkDraftChoices = rollPerkDraftChoices(this.ownedPerks, draftRng);
      this.cursedDraftChoice = rollCursedPerkChoice(this.ownedCursedPerks, draftRng);
      this.uiSimulationPaused = true;
      this.clearHeldInputs();
      this.persistCurrentProgress(true);
      this.emitHudSnapshot(true);
      return;
    }
    if (this.openWeaponDraftIfEligible()) return;
    this.advanceToNextWave();
  }

  // --- Phase 3 Extraction Wave-Off & Sandbox Command API ---

  public waveOffExtraction(): void {
    if (!this.extractionZone || !this.extractionZone.active) return;
    this.scene.remove(this.extractionZone.root);
    disposeObject3DTree(this.extractionZone.root);
    this.extractionZone = null;
    this.pickupToast = `EXTRACTION WAVED OFF · NEXT BONUS ${getExtractionMultiplier(this.wave + 5)}X!`;
    this.pickupToastTimer = 2.6;
    this.sound.playDash();

    const shouldDraftPerk = this.wave % 2 === 0 || this.wavePlan.isBossWave;
    if (shouldDraftPerk) {
      this.perkDraftChoices = rollPerkDraftChoices(this.ownedPerks, Math.random);
      this.cursedDraftChoice = rollCursedPerkChoice(this.ownedCursedPerks, Math.random);
      this.uiSimulationPaused = true;
      this.clearHeldInputs();
      this.persistCurrentProgress(true);
      this.emitHudSnapshot(true);
      return;
    }
    if (this.openWeaponDraftIfEligible()) return;
    this.advanceToNextWave();
  }

  public sandboxSpawnEnemy(
    kind: 'walker' | 'juggernaut' | 'elite_squad' | 'boss',
  ): void {
    if (!this.isSandbox() || this.phase !== 'playing') return;
    const angle = this.playerAimAngle + (Math.random() - 0.5) * 0.6;
    const dist = 7.5;
    const sx = THREE.MathUtils.clamp(
      this.playerX - Math.sin(angle) * dist,
      -(this.getHalfSize() - 2),
      this.getHalfSize() - 2,
    );
    const sz = THREE.MathUtils.clamp(
      this.playerZ - Math.cos(angle) * dist,
      -(this.getHalfSize() - 2),
      this.getHalfSize() - 2,
    );
    if (kind === 'elite_squad') {
      const kinds: ZombieKind[] = ['runner', 'breacher', 'spitter', 'stalker', 'ravager'];
      kinds.forEach((zk, idx) => {
        const a = (idx / kinds.length) * Math.PI * 2;
        this.spawnZombie(zk, { x: sx + Math.cos(a) * 2.2, z: sz + Math.sin(a) * 2.2 }, true);
      });
      this.pickupToast = 'SANDBOX · SPAWNED 5 ELITES';
    } else {
      this.spawnZombie(kind, { x: sx, z: sz }, kind === 'juggernaut');
      this.pickupToast = `SANDBOX · SPAWNED ${kind.toUpperCase()}`;
    }
    this.pickupToastTimer = 1.6;
    this.emitHudSnapshot(true);
  }

  public sandboxEquipWeapon(weaponId: WeaponId): void {
    if (!this.isSandbox() || this.phase !== 'playing') return;
    const target = this.weapons.find((w) => w.id === weaponId);
    if (!target) return;
    const spec = WEAPON_SPECS[weaponId];
    target.unlocked = true;
    target.mag = this.getWeaponMagSize(weaponId);
    target.reserve = spec.maxReserve;
    this.activeWeapon = weaponId;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.syncPlayerWeaponVisibility();
    this.pickupToast = `SANDBOX · EQUIPPED ${spec.shortCode}`;
    this.pickupToastTimer = 1.5;
    this.emitHudSnapshot(true);
  }

  public sandboxTriggerEvolution(): void {
    if (!this.isSandbox() || this.phase !== 'playing') return;
    const evoOrder: EvolutionId[] = [
      'dragons_breath',
      'rail_smg',
      'tesla_coil',
      'phantom_enforcers',
      'absolute_zero',
      'void_cleaver',
      'hellfire_gatling',
      'singularity_railgun',
      'swarm_barrage',
      'napalm_bioblaster',
    ];
    for (const evoId of evoOrder) {
      if (!this.evolvedWeapons.includes(evoId)) {
        this.evolvedWeapons.push(evoId);
      }
    }
    this.evolutionBanner = 'SANDBOX · ALL TIER-2 EVOLUTIONS ACTIVE';
    this.evolutionBannerTimer = 2.6;
    this.sound.playWeaponEvolution();
    this.spawnBurstParticles(this.playerX, 1.0, this.playerZ, 22, 0xf59e0b, 7.2);
    this.emitHudSnapshot(true);
  }

  public sandboxChargeUltimate(): void {
    if (!this.isSandbox() || this.phase !== 'playing') return;
    this.ultimateCharge = ULTIMATE_MAX_CHARGE;
    this.gadgetCharges = this.gadgetMaxCharges;
    this.gadgetCooldownTimer = 0;
    this.gearCooldownTimer = 0;
    this.dashCooldownTimer = 0;
    this.sound.playPickup('rapidfire');
    this.pickupToast = 'SANDBOX · ULTIMATE & GADGETS READY';
    this.pickupToastTimer = 1.6;
    this.emitHudSnapshot(true);
  }

  public sandboxRefill(): void {
    if (!this.isSandbox() || this.phase !== 'playing') return;
    this.hp = this.maxHp;
    this.ghostHp = this.maxHp;
    for (const w of this.weapons) {
      if (w.unlocked) {
        w.mag = this.getWeaponMagSize(w.id);
        w.reserve = WEAPON_SPECS[w.id].maxReserve;
      }
    }
    this.isReloading = false;
    this.reloadTimer = 0;
    this.sound.playPickup('ammo');
    this.pickupToast = 'SANDBOX · FULL HP & AMMO';
    this.pickupToastTimer = 1.5;
    this.emitHudSnapshot(true);
  }

  public sandboxClearEnemies(): void {
    if (!this.isSandbox() || this.phase !== 'playing') return;
    for (const z of this.zombies) {
      this.scene.remove(z.rig.root);
    }
    this.zombies = [];
    for (const p of this.bossPylons) {
      this.scene.remove(p.root);
      disposeObject3DTree(p.root);
    }
    this.bossPylons = [];
    this.pickupToast = 'SANDBOX · ARENA CLEARED';
    this.pickupToastTimer = 1.4;
    this.emitHudSnapshot(true);
  }

  private syncEquippedDroneVisuals(): void {
    if (this.droneRig) {
      this.scene.remove(this.droneRig.root);
      this.droneRig = null;
    }
    const id = this.career.equippedDrone;
    if (id && id !== 'none') {
      this.droneRig = buildCombatDroneRig(id);
      this.droneRig.root.position.set(this.playerX + 1.4, 2.0, this.playerZ - 0.6);
      this.scene.add(this.droneRig.root);
    }
  }

  private checkCareerSkinUnlocks(): void {
    const newly = evaluateSkinUnlocks(this.career);
    if (newly.length > 0) {
      const skinName = SKIN_SPECS[newly[newly.length - 1]].name;
      this.skinUnlockToast = `SKIN UNLOCKED: ${skinName.toUpperCase()}`;
      this.skinUnlockToastTimer = 3.2;
      this.sound.playUpgrade();
      this.callbacks.onCareerUpdate?.(this.career);
    }
  }

  private getEffectiveDashCooldown(): number {
    const tech = getTechLabBonuses(this.career.techLab);
    const dailyMult =
      this.dailyMutator === 'hyper_dash'
        ? DAILY_MUTATOR_SPECS.hyper_dash.dashCooldownMult
        : 1;
    const weeklyMult =
      this.mode === 'weekly' && this.weeklyMutator === 'hyper_speed_2x'
        ? 0.7
        : 1;
    const curseMult = this.hasCursedPerk('cursed_overclocked_legs') ? 0.65 : 1;
    return (
      DASH_COOLDOWN *
      getDashCooldownMultiplier(this.upgradeLevels) *
      getPermanentDashCooldownMultiplier(this.career.permanentUpgrades) *
      tech.dashCooldownMult *
      CLASS_SPECS[this.career.selectedClass].dashCooldownMult *
      dailyMult *
      weeklyMult *
      curseMult
    );
  }

  private getEffectiveMoveSpeed(): number {
    const tech = getTechLabBonuses(this.career.techLab);
    const weeklyMult =
      this.mode === 'weekly' && this.weeklyMutator === 'hyper_speed_2x'
        ? 1.35
        : 1;
    const curseMult = this.hasCursedPerk('cursed_overclocked_legs') ? 1.4 : 1;
    return (
      PLAYER_SPEED *
      getMoveSpeedMultiplier(this.upgradeLevels) *
      tech.moveSpeedMult *
      CLASS_SPECS[this.career.selectedClass].moveSpeedMult *
      weeklyMult *
      curseMult
    );
  }

  private getEffectiveReloadDuration(id: WeaponId): number {
    const perkMult = this.hasPerk('extended_drums') ? 0.85 : 1;
    return (
      WEAPON_SPECS[id].reloadDuration *
      getReloadDurationMultiplier(this.upgradeLevels) *
      getPermanentReloadMultiplier(this.career.permanentUpgrades) *
      perkMult
    );
  }

  private getWeaponMagSize(id: WeaponId): number {
    const base = getEffectiveMagSize(id, this.upgradeLevels);
    return this.hasPerk('extended_drums') ? Math.round(base * 1.25) : base;
  }

  private buildCurrentWavePlan(wave: number): WavePlan {
    if (this.mode === 'sandbox') {
      return {
        wave,
        queue: [],
        maxConcurrent: 0,
        spawnInterval: 99,
        hpMultiplier: 1,
        speedMultiplier: 1,
        damageMultiplier: 1,
        isBossWave: false,
      };
    }
    const rng =
      this.mode === 'daily' && this.dailyDateKey
        ? createSeededRng(`nightfall-daily-${this.dailyDateKey}-wave-${wave}`)
        : Math.random;
    return buildWavePlan(wave, rng, {
      mode: this.mode,
      arena: this.arena,
      mutator: this.dailyMutator,
      weeklyMutator: this.weeklyMutator ?? undefined,
      threatLevel: this.activeThreatLevel,
    });
  }

  private persistCurrentProgress(perkDraftPending = false): void {
    if (this.isSandbox()) return;
    saveRunProgress({
      lastWave: this.wave,
      score: this.score,
      kills: this.kills,
      upgradePoints: this.upgradePoints,
      upgradeLevels: { ...this.upgradeLevels },
      weaponMastery: { ...this.weaponMastery },
      activeWeapon: this.activeWeapon,
      equippedGear: this.equippedGear,
      equippedGadget: this.equippedGadget,
      equippedDrone: this.career.equippedDrone,
      weapons: this.weapons.map((w) => ({ ...w })),
      hasUsedRevive: this.hasUsedRevive,
      mode: this.mode,
      arena: this.arena,
      ownedPerks: [...this.ownedPerks],
      ownedCursedPerks: [...this.ownedCursedPerks],
      evolvedWeapons: [...this.evolvedWeapons],
      ultimateCharge: this.ultimateCharge,
      dailyDateKey: this.dailyDateKey ?? undefined,
      perkDraftPending,
      weaponDraftPending: Boolean(this.weaponDraftChoices),
      perkDraftSeedCursor: this.perkDraftSeedCursor,
      activeInterrupted: true,
      inRunScrap: this.inRunScrap,
    });
    this.callbacks.onSavedProgressUpdate?.(loadRunProgress());
  }

  public startNewGame(options?: {
    fromBeginning?: boolean;
    startWaveOverride?: number;
    resumeInterrupted?: boolean;
  }): void {
    this.sound.unlock();
    this.clearEntities();
    this.clearHeldInputs();
    this.uiSimulationPaused = false;

    const fromBeginning = options?.fromBeginning ?? true;
    const resumeInterrupted = options?.resumeInterrupted ?? !fromBeginning;
    const saved = !fromBeginning ? loadRunProgress() : null;
    const startingUpBonus = getPermanentStartingUpBonus(
      this.career.permanentUpgrades,
    );

    this.skinPreviewActive = false;
    this.skinPreviewId = null;
    this.skinUnlockToast = null;
    this.skinUnlockToastTimer = 0;
    this.evolutionBanner = null;
    this.evolutionBannerTimer = 0;
    this.perkDraftChoices = null;
    this.cursedDraftChoice = null;
    this.weaponDraftChoices = null;
    this.weaponDraftSeedCursor = 0;
    this.bossesKilledInRun = 0;
    this.lastScrapEarned = 0;
    this.extractedVictory = false;
    this.customGameOverTitle = null;
    this.weeklyMutator = null;
    this.weeklyMutatorName = null;
    this.extractionPressureTimer = 4.0;
    this.minigunRemaining = 0;
    this.vampiricKillCounter = 0;
    this.supplyDropTimer = 18;
    this.ultimateActiveTimer = 0;
    this.comboState = createInitialComboState();
    this.vulcanSpinUp = 0;
    this.lowHpHapticCooldown = 0;
    this.executedDashIds.clear();
    this.overchargeTimer = 0;
    this.hazardWarningBanner = null;
    this.hazardWarningTimer = 0;
    this.activeEventId = null;
    this.bloodMoonRemaining = 0;
    this.empActive = false;
    this.empJammerDisableActive = false;
    this.waveEventTriggerTimer = 6.5;
    this.waveEventTriggeredThisWave = false;
    this.wavesSincePropRespawn = 0;
    this.subwayTrainCooldown = 14;
    this.toxicVentCycleTimer = 9;
    this.toxicVentState = 'idle';
    if (this.nanoShieldDome) {
      this.nanoShieldDome.visible = false;
    }
    this.activeThreatLevel = clampThreatLevel(this.career.selectedThreatLevel);
    const chipMods = computeChipModifiers(this.career.equippedChips);
    this.overshield = chipMods.waveStartOvershield;
    this.overclockStacks = 0;
    this.classTacticalCooldownTimer = 0;
    this.classTacticalActiveTimer = 0;
    this.stasisActiveTimer = 0;
    this.stasisStoredDamage = 0;
    this.rewindHistory = [];
    this.rewindRecordTimer = 0;
    this.runElapsedSec = 0;
    this.orbitalBeamRemaining = 0;
    this.orbitalBeamTickTimer = 0;
    this.bossKillCamTimer = 0;
    this.blackMarketSpawnedWave = 0;
    this.skinTrailStepTimer = 0;

    // Refresh rotating Daily Contracts at run start
    this.refreshCareerDailyContracts();
    const techBonuses = getTechLabBonuses(this.career.techLab);
    this.gadgetMaxCharges = 1 + techBonuses.bonusGadgetCharges;
    this.gadgetCharges = this.gadgetMaxCharges;
    this.perkRerollsRemaining = techBonuses.startingPerkRerolls;

    if (saved) {
      this.wave = options?.startWaveOverride ?? saved.lastWave;
      this.upgradePoints = saved.upgradePoints;
      this.upgradeLevels = { ...saved.upgradeLevels };
      this.weaponMastery = saved.weaponMastery
        ? { ...saved.weaponMastery }
        : createInitialWeaponMastery();
      this.score = saved.score;
      this.kills = saved.kills;
      this.inRunScrap = saved.inRunScrap ?? 0;
      this.killsTowardNextUp = 0;
      this.hasUsedRevive = Boolean(saved.hasUsedRevive);
      if (saved.equippedGear) {
        this.equippedGear = saved.equippedGear;
      }
      if (saved.equippedGadget) {
        this.equippedGadget = saved.equippedGadget;
      }
      if (saved.arena && saved.arena !== this.arena) {
        this.arena = saved.arena;
      }
      if (saved.mode && saved.mode !== 'survival') {
        this.mode = saved.mode;
      }
      this.ownedPerks = saved.ownedPerks ? [...saved.ownedPerks] : [];
      this.ownedCursedPerks = saved.ownedCursedPerks
        ? [...saved.ownedCursedPerks]
        : [];
      this.evolvedWeapons = saved.evolvedWeapons
        ? [...saved.evolvedWeapons]
        : [];
      this.ultimateCharge = saved.ultimateCharge ?? 0;
      this.perkDraftSeedCursor = saved.perkDraftSeedCursor ?? 0;
      if (this.mode === 'daily') {
        const cfg = getDailyChallengeConfig(saved.dailyDateKey);
        this.dailyDateKey = cfg.dateKey;
        this.dailyMutator = cfg.mutator.id;
        this.dailyMutatorLabel = `${cfg.mutator.name} · ${cfg.mutator.summary}`;
        this.seededRng = createSeededRng(`nightfall-daily-${cfg.dateKey}-sim`);
      } else {
        this.dailyDateKey = null;
        this.dailyMutator = undefined;
        this.dailyMutatorLabel = null;
        this.seededRng = null;
      }
    } else {
      this.wave = options?.startWaveOverride ?? this.initialWave;
      this.upgradePoints = 1 + startingUpBonus;
      this.killsTowardNextUp = 0;
      this.inRunScrap = 0;
      this.upgradeLevels = createInitialUpgradeLevels();
      this.weaponMastery = createInitialWeaponMastery();
      this.ownedPerks = [];
      this.ownedCursedPerks = [];
      this.evolvedWeapons = [];
      this.ultimateCharge = 0;
      this.perkDraftSeedCursor = 0;
      this.score = 0;
      this.kills = 0;
      this.hasUsedRevive = false;
      if (this.mode === 'daily') {
        const cfg = getDailyChallengeConfig();
        this.arena = cfg.arena;
        this.dailyDateKey = cfg.dateKey;
        this.dailyMutator = cfg.mutator.id;
        this.dailyMutatorLabel = `${cfg.mutator.name} · ${cfg.mutator.summary}`;
        this.seededRng = createSeededRng(`nightfall-daily-${cfg.dateKey}-sim`);
      } else {
        this.dailyDateKey = null;
        this.dailyMutator = undefined;
        this.dailyMutatorLabel = null;
        this.seededRng = null;
      }
      clearRunProgress();
      this.callbacks.onSavedProgressUpdate?.(null);
    }

    if (this.mode === 'weekly') {
      const weeklyCfg = getWeeklyTrialConfig();
      this.weeklyMutator = weeklyCfg.mutator;
      this.weeklyMutatorName = `${weeklyCfg.spec.name} · ${weeklyCfg.spec.badge}`;
    }

    this.rebuildArena();
    applyPlayerSkin(this.playerRig, this.career.equippedSkinId);
    this.rivalOvertakenBanner = null;
    this.rivalOvertakenTimer = 0;
    this.updateNextRivalTracking(false);
    this.applyClassFlashlightVisuals();
    this.syncEquippedDroneVisuals();

    // Siege Mode spawns central Power Core & offsets player cleanly outside collider
    if (this.mode === 'siege') {
      const coreRig = buildSiegeReactorCoreMesh(this.shadowTex);
      coreRig.group.position.set(0, 0, 0);
      this.scene.add(coreRig.group);
      const coreMaxHp = 1400;
      this.reactorCore = {
        x: 0,
        z: 0,
        radius: 1.45,
        hp: coreMaxHp,
        maxHp: coreMaxHp,
        group: coreRig.group,
        coreMat: coreRig.coreMat,
        crystal: coreRig.crystal,
      };
      this.playerX = 0;
      this.playerZ = 3.4;
    } else {
      this.playerX = 0;
      this.playerZ = 0;
    }

    this.playerAimAngle = 0;
    this.playerWalkPhase = 0;
    this.maxHp = this.getEffectiveMaxHp();
    const isResumingInterrupted = Boolean(saved && resumeInterrupted);
    this.hp = isResumingInterrupted
      ? getReviveRestoreHp(this.maxHp)
      : this.maxHp;
    this.ghostHp = this.hp;
    this.isNewHighScore = false;
    this.damageTaken = 0;

    this.weapons = createInitialWeapons(this.career.unlockedWeapons);
    if (saved?.weapons) {
      const savedById = new Map(saved.weapons.map((w) => [w.id, w]));
      for (const w of this.weapons) {
        const prev = savedById.get(w.id);
        if (!prev) continue;
        w.unlocked =
          w.id === 'pistol' || this.career.unlockedWeapons.includes(w.id)
            ? true
            : prev.unlocked;
        w.mag = Math.min(this.getWeaponMagSize(w.id), Math.max(0, prev.mag));
        w.reserve = prev.reserve;
      }
    }
    unlockWeaponsForWave(this.weapons, this.wave, (id) =>
      this.getWeaponMagSize(id),
    );
    const preferredWeapon = saved?.activeWeapon ?? 'pistol';
    const isPreferredUnlocked =
      this.weapons.find((w) => w.id === preferredWeapon)?.unlocked ?? false;
    this.activeWeapon = isPreferredUnlocked ? preferredWeapon : 'pistol';
    this.syncPlayerWeaponVisibility();
    this.evaluateEvolutions();
    this.fireCooldown = 0;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.rapidFireRemaining = 0;
    this.dashTimer = 0;
    this.dashCooldownTimer = 0;
    this.gearCooldownTimer = 0;
    this.gadgetCooldownTimer = 0;
    this.invulnTimer = isResumingInterrupted ? REVIVE_INVULN_SEC : 0.5;
    this.camRecoilX = 0;
    this.camRecoilZ = 0;
    this.trauma = 0;
    this.hitstopTimer = 0;

    // Class Starting Tactical Perks on fresh runs
    const classSpec = CLASS_SPECS[this.career.selectedClass];
    const obstacles = this.getObstacles();
    const halfSize = this.getHalfSize();
    if (!saved) {
      if (classSpec.startsWithFreeTurret) {
        const turretPos = resolveArenaCollisions(
          this.playerX + 1.4,
          this.playerZ - 1.2,
          0.55,
          obstacles,
          halfSize,
        );
        const rig = buildDeployableTurretRig(this.shadowTex);
        rig.root.position.set(turretPos.x, 0, turretPos.z);
        this.scene.add(rig.root);
        this.activeTurrets.push({
          rig,
          x: turretPos.x,
          z: turretPos.z,
          life: TACTICAL_GEAR_SPECS.turret.durationSec ?? 14,
          fireTimer: 0.4,
          flashTimer: 0,
          hp: 100,
          maxHp: 100,
        });
      }
      if (classSpec.startsWithBonusMine) {
        const minePos = resolveArenaCollisions(
          this.playerX - 1.3,
          this.playerZ - 1.3,
          0.4,
          obstacles,
          halfSize,
        );
        const rig = buildProximityMineMesh(this.shadowTex);
        rig.root.position.set(minePos.x, 0, minePos.z);
        this.scene.add(rig.root);
        this.activeMines.push({
          rig,
          x: minePos.x,
          z: minePos.z,
          armTimer: 0.2,
          life: 45,
        });
      }
    }

    this.wavePlan = this.buildCurrentWavePlan(this.wave);
    this.spawnTimer = isBossWaveNumber(this.wave, this.mode) ? 0 : 0.2;
    this.wavePauseTimer = 0;
    this.bloodSplatter = 0;
    const startWeather: WeatherKind =
      this.weatherOverride ??
      (this.mode === 'storm' || this.dailyMutator === 'acid_rain'
        ? 'storm'
        : this.career.selectedWeatherPreset !== 'auto'
          ? (this.career.selectedWeatherPreset as WeatherKind)
          : this.mode === 'blackout' || this.dailyMutator === 'blackout_surge'
            ? 'mist'
            : getWeatherForWaveStart(this.wave));
    this.applyWeatherImmediate(startWeather);

    this.waveBanner =
      this.mode === 'sandbox'
        ? 'FIRING RANGE · SANDBOX TEST YARD'
        : this.mode === 'siege'
          ? `SIEGE DEFENSE · PROTECT THE POWER CORE`
          : this.mode === 'extraction'
            ? `EXTRACTION · SURVIVE TO WAVE 5 EXFIL`
            : this.mode === 'weekly' && this.weeklyMutatorName
              ? `WEEKLY TRIAL · ${this.weeklyMutatorName.toUpperCase()}`
              : isBossWaveNumber(this.wave, this.mode)
                ? `BOSS WAVE ${this.wave} · ${getBossTitle(this.wave)}`
                : isResumingInterrupted
                  ? `RESUMED WAVE ${this.wave} · 75% HP`
                  : this.mode === 'daily' && this.dailyDateKey
                    ? `DAILY SEED ${this.dailyDateKey} · WAVE ${this.wave}`
                    : this.wave > 1
                      ? `RESUMED WAVE ${this.wave} · SURVIVE THE NIGHT`
                      : `WAVE ${this.wave} · SURVIVE THE NIGHT`;
    this.waveBannerTimer = 2.6;
    this.pickupToast = isResumingInterrupted
      ? 'RUN RESTORED · 3S SHIELD'
      : this.dailyMutatorLabel
        ? `MUTATOR · ${DAILY_MUTATOR_SPECS[this.dailyMutator!].name.toUpperCase()}`
        : null;
    this.pickupToastTimer = isResumingInterrupted || this.dailyMutatorLabel ? 2.4 : 0;

    if (this.mode === 'sandbox') {
      this.spawnZombie('walker', { x: -4.2, z: -6.5 }, false);
      this.spawnZombie('walker', { x: 0, z: -7.5 }, false);
      this.spawnZombie('walker', { x: 4.2, z: -6.5 }, false);
    }

    this.playerRig.root.position.set(this.playerX, 0, this.playerZ);
    this.playerRig.root.rotation.y = 0;
    this.playerRig.root.visible = shouldFlashInvulnMesh(this.invulnTimer);
    updateDiegeticFootArcs(this.playerRig, false, 0, 1);

    const portrait = this.viewportW < 700;
    this.camPos.set(
      this.playerX,
      portrait ? 23.5 : 19.5,
      this.playerZ + (portrait ? 12.2 : 11.2),
    );
    this.camLook.set(this.playerX, 0.5, this.playerZ);

    this.setPhase('playing');
    if (saved?.perkDraftPending) {
      const draftRng =
        this.mode === 'daily' && this.dailyDateKey
          ? createSeededRng(
              `nightfall-daily-${this.dailyDateKey}-perk-${this.perkDraftSeedCursor}`,
            )
          : Math.random;
      this.perkDraftChoices = rollPerkDraftChoices(this.ownedPerks, draftRng);
      this.cursedDraftChoice = rollCursedPerkChoice(this.ownedCursedPerks, draftRng);
      this.uiSimulationPaused = true;
      this.persistCurrentProgress(true);
    } else if (saved?.weaponDraftPending) {
      const draftRng =
        this.mode === 'daily' && this.dailyDateKey
          ? createSeededRng(
              `nightfall-daily-${this.dailyDateKey}-wep-${this.weaponDraftSeedCursor}`,
            )
          : Math.random;
      this.weaponDraftChoices = rollWeaponSupplyDraftChoices(
        this.weapons,
        draftRng,
      );
      this.uiSimulationPaused = Boolean(this.weaponDraftChoices);
      this.persistCurrentProgress(false);
    } else {
      this.persistCurrentProgress(false);
    }
    this.emitHudSnapshot(true);
  }

  public triggerRevive(): void {
    if (this.phase !== 'revive' || this.hasUsedRevive) return;
    this.sound.unlock();
    this.hasUsedRevive = true;
    this.hp = getReviveRestoreHp(this.maxHp);
    this.ghostHp = this.hp;
    this.isReloading = false;
    this.reloadTimer = 0;

    const activeState = this.getActiveWeaponState();
    activeState.mag = this.getWeaponMagSize(activeState.id);

    this.invulnTimer = REVIVE_INVULN_SEC;
    this.playerRig.root.visible = shouldFlashInvulnMesh(this.invulnTimer);
    this.bloodSplatter = 0;

    const classSpec = CLASS_SPECS[this.career.selectedClass];
    const shockRadius =
      REVIVE_SHOCKWAVE_RADIUS * classSpec.reviveShockwaveRadiusMult;
    const reviveColor =
      SKIN_SPECS[this.career.equippedSkinId]?.reviveColor ?? 0x38bdf8;

    hapticReviveShockwave();
    this.sound.playRevive();
    this.trauma = Math.min(1.0, this.trauma + 0.55);
    this.spawnFlashRing(this.playerX, this.playerZ, shockRadius, reviveColor, 0.46);
    this.spawnBurstParticles(
      this.playerX,
      0.9,
      this.playerZ,
      28,
      reviveColor,
      9.5,
    );

    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.dying) continue;
      const dx = z.x - this.playerX;
      const dz = z.z - this.playerZ;
      const dist = Math.hypot(dx, dz) || 0.001;
      const push = computeReviveShockwavePush(
        this.playerX,
        this.playerZ,
        z.x,
        z.z,
        z.radius,
      );
      if (!push.inRange && dist > shockRadius + z.radius) continue;
      const dirX = push.inRange ? push.dirX : dx / dist;
      const dirZ = push.inRange ? push.dirZ : dz / dist;
      const pushForce =
        (push.inRange ? push.pushForce : 14) * classSpec.reviveShockwavePushMult;
      const resist =
        z.kind === 'boss' ? 0.35 : z.kind === 'breacher' ? 0.65 : 1.0;
      z.knockVx += dirX * pushForce * resist;
      z.knockVz += dirZ * pushForce * resist;
      z.stunTimer = Math.max(z.stunTimer, z.kind === 'boss' ? 0.9 : 1.5);
      z.isWindingUp = false;
      z.chargePending = false;
      if (z.rig.telegraphRing) z.rig.telegraphRing.visible = false;
      if (z.rig.telegraphLine) z.rig.telegraphLine.visible = false;
    }

    for (let i = 0; i < this.acidPuddles.length; i++) {
      const puddle = this.acidPuddles[i];
      if (!puddle.active) continue;
      if (
        isAcidPoolClearedByRevive(
          this.playerX,
          this.playerZ,
          puddle.x,
          puddle.z,
          1.85,
        )
      ) {
        puddle.active = false;
      }
    }
    for (let i = this.acidProjectiles.length - 1; i >= 0; i--) {
      const ap = this.acidProjectiles[i];
      if (
        Math.hypot(
          ap.mesh.position.x - this.playerX,
          ap.mesh.position.z - this.playerZ,
        ) <= shockRadius
      ) {
        this.scene.remove(ap.mesh);
        this.acidProjectiles.splice(i, 1);
      }
    }
    for (let i = this.bossProjectiles.length - 1; i >= 0; i--) {
      const bp = this.bossProjectiles[i];
      if (
        Math.hypot(bp.x - this.playerX, bp.z - this.playerZ) <= shockRadius
      ) {
        this.scene.remove(bp.mesh);
        this.bossProjectiles.splice(i, 1);
      }
    }

    this.pickupToast = 'SECOND CHANCE · 75% HP';
    this.pickupToastTimer = 2.0;
    this.clearHeldInputs();
    this.persistCurrentProgress();
    this.setPhase('playing');
    this.emitHudSnapshot(true);
  }

  public confirmEndRun(): void {
    if (this.phase !== 'revive') return;
    this.finalizeGameOver();
    this.emitHudSnapshot(true);
  }

  private damageReactorCore(amount: number): void {
    if (!this.reactorCore || this.phase !== 'playing') return;
    this.reactorCore.hp = Math.max(0, this.reactorCore.hp - Math.round(amount));
    this.sound.playReactorHit();
    this.trauma = Math.min(1.0, this.trauma + 0.16);
    this.spawnBurstParticles(0, 1.35, 0, 7, 0x38bdf8, 5.2);
    if (this.reactorCore.hp <= 0) {
      this.finalizeGameOver('POWER CORE DESTROYED', false);
      this.emitHudSnapshot(true);
    }
  }

  private completeExtraction(): void {
    if (this.phase !== 'playing' || !this.extractionZone) return;
    this.scene.remove(this.extractionZone.root);
    disposeObject3DTree(this.extractionZone.root);
    this.extractionZone = null;
    this.triggerContractEvent('extraction_complete', 1, true);
    this.finalizeGameOver('EXTRACTION COMPLETE', true);
    this.emitHudSnapshot(true);
  }

  private finalizeGameOver(
    customTitle?: string,
    fromExtraction = false,
  ): void {
    this.uiSimulationPaused = false;
    this.perkDraftChoices = null;
    this.cursedDraftChoice = null;
    this.weaponDraftChoices = null;
    this.ultimateActiveTimer = 0;
    if (this.nanoShieldDome) {
      this.nanoShieldDome.visible = false;
    }
    this.sound.setBossIntensity(false);
    this.customGameOverTitle = customTitle ?? null;
    this.extractedVictory = fromExtraction;

    if (this.isSandbox()) {
      this.lastScrapEarned = 0;
      this.sound.playGameOver();
      this.clearHeldInputs();
      this.playerRig.root.visible = true;
      this.setPhase('gameover');
      return;
    }

    const prevBest = this.highScore;
    this.highScore = saveHighScore(this.score);
    if (this.highScore > prevBest && this.score >= this.highScore) {
      this.isNewHighScore = true;
    }

    const techBonuses = getTechLabBonuses(this.career.techLab);
    const threatMods = getThreatModifiers(this.activeThreatLevel);
    const chipMods = computeChipModifiers(this.career.equippedChips);
    const extractMult = fromExtraction ? getExtractionMultiplier(this.wave) : 1;
    const baseScrap =
      computeRunScrapReward({
        wave: this.wave,
        kills: this.kills,
        bossesKilledInRun: this.bossesKilledInRun,
        rewardMultiplier:
          GAME_MODE_SPECS[this.mode].rewardMultiplier *
          extractMult *
          threatMods.scrapMultiplier *
          (1 + chipMods.scrapMultBonus),
      }) * techBonuses.scrapMult;
    const scrapReward = Math.round(
      this.career.equippedDrone === 'scrap_magnet'
        ? baseScrap * 1.25
        : baseScrap,
    );
    this.lastScrapEarned = scrapReward;
    this.career.bestWave = Math.max(this.career.bestWave, this.wave);
    this.career.bestScore = Math.max(
      this.career.bestScore,
      Math.round(this.score),
    );
    this.career.scrap += scrapReward;
    if (fromExtraction) {
      this.career.totalExtractions = (this.career.totalExtractions ?? 0) + 1;
    }
    const threatRes = applyThreatRunProgress(
      this.career,
      this.wave,
      this.activeThreatLevel,
    );
    this.career = threatRes.career;
    if (threatRes.unlockedNewTier) {
      this.pickupToast = `ASCENSION UNLOCKED · THREAT T${threatRes.newMaxTier}`;
      this.pickupToastTimer = 3.2;
    }
    this.checkCareerSkinUnlocks();
    this.career = saveCareerStats(this.career);
    this.callbacks.onCareerUpdate?.(this.career);

    clearRunProgress();
    this.callbacks.onSavedProgressUpdate?.(null);
    if (fromExtraction) {
      this.sound.playExtractionComplete();
    } else {
      this.sound.playGameOver();
    }
    this.clearHeldInputs();
    this.playerRig.root.visible = true;
    this.setPhase('gameover');
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.uiSimulationPaused = false;
    this.clearHeldInputs();
    this.persistCurrentProgress(Boolean(this.perkDraftChoices));
    this.setPhase('paused');
    this.emitHudSnapshot(true);
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.clearHeldInputs();
    this.setPhase('playing');
    this.emitHudSnapshot(true);
  }

  public returnToTitle(): void {
    this.uiSimulationPaused = false;
    this.sound.setBossIntensity(false);
    if (
      this.phase === 'playing' ||
      this.phase === 'paused' ||
      this.phase === 'revive'
    ) {
      this.persistCurrentProgress(Boolean(this.perkDraftChoices));
    }
    this.perkDraftChoices = null;
    this.cursedDraftChoice = null;
    this.weaponDraftChoices = null;
    this.ultimateActiveTimer = 0;
    if (this.nanoShieldDome) {
      this.nanoShieldDome.visible = false;
    }
    this.evolutionBanner = null;
    this.evolutionBannerTimer = 0;
    this.clearEntities();
    this.clearHeldInputs();
    this.bloodSplatter = 0;
    this.playerX = 0;
    this.playerZ = 0;
    this.playerAimAngle = 0;
    this.playerRig.root.position.set(0, 0, 0);
    this.playerRig.root.rotation.y = 0;
    this.playerRig.root.visible = true;
    updateDiegeticFootArcs(this.playerRig, false, 0, 1);
    applyPlayerSkin(this.playerRig, this.career.equippedSkinId);
    this.syncEquippedDroneVisuals();
    this.rebuildArena();
    this.applyWeatherImmediate(
      this.weatherOverride ??
        (this.mode === 'storm'
          ? 'storm'
          : this.career.selectedWeatherPreset !== 'auto'
            ? (this.career.selectedWeatherPreset as WeatherKind)
            : 'clear'),
    );
    this.setPhase('title');
    this.emitHudSnapshot(true);
  }

  public toggleMute(): void {
    this.sound.unlock();
    this.sound.toggleMute();
    this.emitHudSnapshot(true);
  }

  private setPhase(next: GamePhase): void {
    this.phase = next;
    document.body.dataset.state = next;
  }

  private clearEntities(): void {
    for (const z of this.zombies) {
      this.scene.remove(z.rig.root);
    }
    this.zombies = [];
    for (const p of this.pickups) {
      this.scene.remove(p.mesh);
    }
    this.pickups = [];
    for (const proj of this.bossProjectiles) {
      this.scene.remove(proj.mesh);
    }
    this.bossProjectiles = [];
    for (const ap of this.acidProjectiles) {
      this.scene.remove(ap.mesh);
    }
    this.acidProjectiles = [];
    for (let i = 0; i < this.acidPuddles.length; i++) {
      this.acidPuddles[i].active = false;
      _mat4.makeScale(0, 0, 0);
      this.acidPoolDiscMesh.setMatrixAt(i, _mat4);
      this.acidPoolRimMesh.setMatrixAt(i, _mat4);
    }
    this.acidPoolDiscMesh.instanceMatrix.needsUpdate = true;
    this.acidPoolRimMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < MAX_ACID_IMPACT_RINGS; i++) {
      _mat4.makeScale(0, 0, 0);
      this.acidImpactRingMesh.setMatrixAt(i, _mat4);
    }
    this.acidImpactRingMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.tracers.length; i++) {
      this.tracers[i].active = false;
      _mat4.makeScale(0, 0, 0);
      this.tracerMesh.setMatrixAt(i, _mat4);
    }
    this.tracerMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.casings.length; i++) {
      this.casings[i].active = false;
      _mat4.makeScale(0, 0, 0);
      this.casingMesh.setMatrixAt(i, _mat4);
    }
    this.casingMesh.instanceMatrix.needsUpdate = true;

    for (const mine of this.activeMines) {
      this.scene.remove(mine.rig.root);
    }
    this.activeMines = [];
    for (const turret of this.activeTurrets) {
      this.scene.remove(turret.rig.root);
    }
    this.activeTurrets = [];
    for (const tm of this.activeTripmines) {
      this.scene.remove(tm.root);
    }
    this.activeTripmines = [];
    for (const dec of this.activeDecoys) {
      this.scene.remove(dec.root);
    }
    this.activeDecoys = [];
    for (const wire of this.activeWires) {
      this.scene.remove(wire.root);
    }
    this.activeWires = [];
    for (const m of this.activeMortars) {
      this.scene.remove(m.group);
    }
    this.activeMortars = [];
    for (const hm of this.homingMissiles) {
      this.scene.remove(hm.mesh);
    }
    this.homingMissiles = [];
    for (const cw of this.crescentWaves) {
      this.scene.remove(cw.mesh);
    }
    this.crescentWaves = [];
    for (const sv of this.singularityVortices) {
      this.scene.remove(sv.group);
    }
    this.singularityVortices = [];
    for (const os of this.orbitalStrikes) {
      if (os.ringGroup) this.scene.remove(os.ringGroup);
    }
    this.orbitalStrikes = [];
    for (const nz of this.napalmZones) {
      this.scene.remove(nz.mesh);
      nz.mat.dispose();
    }
    this.napalmZones = [];
    if (this.supplyCrate) {
      this.scene.remove(this.supplyCrate.mesh);
      this.supplyCrate = null;
    }
    for (const ring of this.flashRings) {
      this.scene.remove(ring.mesh);
    }
    this.flashRings = [];
    for (const pylon of this.bossPylons) {
      this.scene.remove(pylon.root);
      disposeObject3DTree(pylon.root);
    }
    this.bossPylons = [];
    for (const bm of this.bossMortars) {
      this.scene.remove(bm.group);
    }
    this.bossMortars = [];
    if (this.activeOrbitalPod) {
      this.scene.remove(this.activeOrbitalPod.root);
      disposeObject3DTree(this.activeOrbitalPod.root);
      this.activeOrbitalPod = null;
    }
    if (this.activeBreakerSwitch) {
      this.scene.remove(this.activeBreakerSwitch.root);
      disposeObject3DTree(this.activeBreakerSwitch.root);
      this.activeBreakerSwitch = null;
    }
    if (this.reactorCore) {
      this.scene.remove(this.reactorCore.group);
      disposeObject3DTree(this.reactorCore.group);
      this.reactorCore = null;
    }
    if (this.extractionZone) {
      this.scene.remove(this.extractionZone.root);
      disposeObject3DTree(this.extractionZone.root);
      this.extractionZone = null;
    }
    this.activeEventId = null;
    this.bloodMoonRemaining = 0;
    this.empActive = false;
    this.overchargeTimer = 0;
    this.hazardWarningBanner = null;
    this.hazardWarningTimer = 0;
    this.recentCorpses = [];
    for (const hd of this.holoDecoys) {
      this.scene.remove(hd.mesh);
      disposeObject3DTree(hd.mesh);
    }
    this.holoDecoys = [];
    for (const tw of this.thermiteWalls) {
      this.scene.remove(tw.root);
      disposeObject3DTree(tw.root);
    }
    this.thermiteWalls = [];
    for (const ft of this.friendlyThralls) {
      this.scene.remove(ft.rig.root);
      disposeObject3DTree(ft.rig.root);
    }
    this.friendlyThralls = [];
    if (this.orbitalBeamRig) {
      this.scene.remove(this.orbitalBeamRig.root);
      disposeObject3DTree(this.orbitalBeamRig.root);
      this.orbitalBeamRig = null;
    }
    this.orbitalBeamRemaining = 0;
    this.stasisActiveTimer = 0;
    this.stasisStoredDamage = 0;
    this.bossKillCamTimer = 0;
    this.overclockStacks = 0;
    this.overshield = 0;
    this.rewindHistory = [];
    if (this.blackMarketDrone) {
      this.scene.remove(this.blackMarketDrone.rig.root);
      disposeObject3DTree(this.blackMarketDrone.rig.root);
      this.blackMarketDrone = null;
    }
    for (const d of this.decals) {
      d.active = false;
      d.mesh.visible = false;
    }
    this.floatingDamages = [];
    this.callbacks.onFloatingDamageUpdate([]);
  }

  private syncPlayerWeaponVisibility(): void {
    for (const id of WEAPON_ORDER) {
      const model = this.playerRig.weaponModels[id];
      model.visible = id === this.activeWeapon;
      if (model.visible) {
        applyWeaponCamoToGroup(model, this.career.equippedCamos?.[id] ?? 'none');
      }
    }
  }

  private getActiveWeaponState(): WeaponRuntimeState {
    return (
      this.weapons.find((w) => w.id === this.activeWeapon) ?? this.weapons[0]
    );
  }

  private updateSize(): void {
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    this.viewportW = w;
    this.viewportH = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.applyGraphicsSettings();
    this.renderFrame();
  }

  // --- Main Loop & Software WebGL Pacing ---

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;

    const now = performance.now();
    if (!this.isSoftwareGl && this.settings.fpsCap < 120 && this.lastFrameRenderMs > 0) {
      const minIntervalMs = 1000 / this.settings.fpsCap - 1.5;
      if (now - this.lastFrameRenderMs < minIntervalMs) {
        this.scheduleNextFrame();
        return;
      }
    }
    this.lastFrameRenderMs = now;

    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    // FPS tracking
    this.fpsFrameCount += 1;
    this.fpsElapsed += Math.max(0.001, rawDt);
    if (this.fpsElapsed >= 0.45) {
      this.currentFps = Math.min(
        240,
        Math.max(1, Math.round(this.fpsFrameCount / this.fpsElapsed)),
      );
      this.fpsFrameCount = 0;
      this.fpsElapsed = 0;
    }

    if (this.skinUnlockToastTimer > 0) {
      this.skinUnlockToastTimer -= dt;
      if (this.skinUnlockToastTimer <= 0) this.skinUnlockToast = null;
    }

    this.updateVisualEffects(dt);

    // Dynamic music boss/blood moon/low-HP intensity check
    let bossAlive = false;
    if (this.phase === 'playing') {
      for (let i = 0; i < this.zombies.length; i++) {
        if (!this.zombies[i].dying && this.zombies[i].kind === 'boss') {
          bossAlive = true;
          break;
        }
      }
    }
    this.sound.setBossIntensity(bossAlive);
    this.sound.updateDynamicMusic(dt, {
      activeGameplay: this.phase === 'playing' && !this.uiSimulationPaused,
      isBossWave: bossAlive,
      bloodMoonActive: this.bloodMoonRemaining > 0,
      hpRatio: this.hp / Math.max(1, this.maxHp),
    });

    if (this.phase === 'title') {
      this.updateTitleCamera(dt);
    } else if (this.phase === 'playing') {
      if (!this.uiSimulationPaused) {
        this.pollGamepad();
        if (this.bossKillCamTimer > 0) {
          this.bossKillCamTimer = Math.max(0, this.bossKillCamTimer - dt);
        }
        const simDt = this.bossKillCamTimer > 0 ? dt * 0.25 : dt;
        if (this.hitstopTimer > 0) {
          this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        } else {
          this.updatePlaying(simDt);
        }
      }
      this.updateGameplayCamera(dt);
      this.updateFloatingDamage(dt);
    }

    this.renderFrame();

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.095 || this.lastEmittedPhase !== this.phase) {
      this.hudEmitTimer = 0;
      this.emitHudSnapshot(false);
    }

    this.scheduleNextFrame();
  }

  private updateTitleCamera(dt: number): void {
    if (this.skinPreviewActive) {
      this.skinPreviewRotation += dt * 0.82;
      this.playerRig.root.position.set(0, 0, 0);
      this.playerRig.root.rotation.y = this.skinPreviewRotation;
      this.playerRig.root.visible = true;
      const portrait = this.viewportW < 700;
      this.camera.position.set(0, portrait ? 2.35 : 1.9, portrait ? 5.9 : 4.2);
      this.camera.lookAt(0, portrait ? 0.05 : -0.35, 0);
      this.laserBeam.visible = false;
      this.laserDot.visible = false;
      return;
    }
    this.titleOrbitAngle += dt * 0.16;
    const radius = 14.2;
    this.camera.position.set(
      Math.cos(this.titleOrbitAngle) * radius,
      10.2,
      Math.sin(this.titleOrbitAngle) * radius,
    );
    this.camera.lookAt(0, 0.8, 0);
    this.laserBeam.visible = false;
    this.laserDot.visible = false;
  }

  private updatePlaying(dt: number): void {
    // Timers
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.dashCooldownTimer > 0) {
      this.dashCooldownTimer = Math.max(0, this.dashCooldownTimer - dt);
    }
    if (this.gearCooldownTimer > 0) {
      this.gearCooldownTimer = Math.max(0, this.gearCooldownTimer - dt);
    }
    if (this.gadgetCharges < this.gadgetMaxCharges) {
      if (this.gadgetCooldownTimer > 0) {
        this.gadgetCooldownTimer = Math.max(0, this.gadgetCooldownTimer - dt);
      }
      if (this.gadgetCooldownTimer <= 0) {
        this.gadgetCharges = Math.min(
          this.gadgetMaxCharges,
          this.gadgetCharges + 1,
        );
        if (this.gadgetCharges < this.gadgetMaxCharges) {
          this.gadgetCooldownTimer = this.getEffectiveGadgetCooldown();
        }
      }
    } else {
      this.gadgetCooldownTimer = 0;
    }
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.rapidFireRemaining > 0) {
      this.rapidFireRemaining = Math.max(0, this.rapidFireRemaining - dt);
    }
    if (this.minigunRemaining > 0) {
      this.minigunRemaining = Math.max(0, this.minigunRemaining - dt);
    }
    if (this.bloodSplatter > 0) {
      this.bloodSplatter = Math.max(0, this.bloodSplatter - dt * 0.72);
    }
    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer -= dt;
      if (this.waveBannerTimer <= 0) this.waveBanner = null;
    }
    if (this.pickupToastTimer > 0) {
      this.pickupToastTimer -= dt;
      if (this.pickupToastTimer <= 0) this.pickupToast = null;
    }
    if (this.evolutionBannerTimer > 0) {
      this.evolutionBannerTimer -= dt;
      if (this.evolutionBannerTimer <= 0) this.evolutionBanner = null;
    }
    if (this.overchargeTimer > 0) {
      this.overchargeTimer = Math.max(0, this.overchargeTimer - dt);
    }
    if (this.bloodMoonRemaining > 0) {
      this.bloodMoonRemaining = Math.max(0, this.bloodMoonRemaining - dt);
    }
    if (this.hazardWarningTimer > 0) {
      this.hazardWarningTimer -= dt;
      if (this.hazardWarningTimer <= 0) this.hazardWarningBanner = null;
    }
    if (this.rivalOvertakenTimer > 0) {
      this.rivalOvertakenTimer -= dt;
      if (this.rivalOvertakenTimer <= 0) this.rivalOvertakenBanner = null;
    }

    // Dynamic Weather Progression
    const forcedWeather =
      this.weatherOverride ??
      (this.mode === 'storm' || this.dailyMutator === 'acid_rain'
        ? 'storm'
        : this.career.selectedWeatherPreset !== 'auto'
          ? (this.career.selectedWeatherPreset as WeatherKind)
          : null);
    if (!forcedWeather) {
      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) {
        this.setWeatherKind(getNextWeatherKind(this.weatherKind, this.wave));
      }
    }

    // v3.1.0 Rewind snapshot recorder & Class Tactical cooldowns
    this.runElapsedSec += dt;
    this.rewindRecordTimer -= dt;
    if (this.rewindRecordTimer <= 0) {
      this.rewindRecordTimer = 0.25;
      this.rewindHistory.push({
        time: this.runElapsedSec,
        x: this.playerX,
        z: this.playerZ,
        hp: this.hp,
        overshield: this.overshield,
        mag: this.getActiveWeaponState().mag,
      });
      if (this.rewindHistory.length > 16) {
        this.rewindHistory.shift();
      }
    }
    if (this.classTacticalCooldownTimer > 0) {
      this.classTacticalCooldownTimer = Math.max(0, this.classTacticalCooldownTimer - dt);
    }
    if (this.classTacticalActiveTimer > 0) {
      this.classTacticalActiveTimer = Math.max(0, this.classTacticalActiveTimer - dt);
    }
    if (this.stasisActiveTimer > 0) {
      this.stasisActiveTimer -= dt;
      if (this.stasisActiveTimer <= 0) {
        this.stasisActiveTimer = 0;
        if (this.stasisStoredDamage > 0) {
          const blastDmg = Math.max(90, Math.round(this.stasisStoredDamage));
          this.stasisStoredDamage = 0;
          this.sound.playCryoShatter();
          this.trauma = Math.min(1.0, this.trauma + 0.55);
          this.spawnFlashRing(this.playerX, this.playerZ, 12.5, 0x22d3ee, 0.45);
          for (let i = this.zombies.length - 1; i >= 0; i--) {
            const z = this.zombies[i];
            if (z.dying) continue;
            const dx = z.x - this.playerX;
            const dz = z.z - this.playerZ;
            const d = Math.hypot(dx, dz) || 0.001;
            if (d <= 16.5) {
              this.damageZombie(z, blastDmg, true, dx / d, dz / d, 8.5, true, 'cryo', 'STASIS');
            }
          }
          this.pickupToast = 'STASIS DETONATION!';
          this.pickupToastTimer = 1.6;
        }
      }
    }

    // Combo & Spin-Up & Ultimate Active Timers
    this.comboState = tickComboState(this.comboState, dt);
    if (this.activeWeapon !== 'vulcan_minigun' || this.fireCooldown <= 0) {
      this.vulcanSpinUp = Math.max(0, this.vulcanSpinUp - dt * 0.65);
    }
    if (this.ultimateActiveTimer > 0) {
      this.ultimateActiveTimer = Math.max(0, this.ultimateActiveTimer - dt);
      if (this.career.selectedClass === 'vanguard') {
        if (this.nanoShieldDome) {
          this.nanoShieldDome.visible = this.ultimateActiveTimer > 0;
          this.nanoShieldDome.position.set(this.playerX, 0, this.playerZ);
          this.nanoShieldDome.rotation.y += dt * 1.6;
        }
        const regen = (this.maxHp * 0.45 * dt) / (ULTIMATE_SPECS.vanguard.durationSec || 5);
        this.hp = Math.min(this.maxHp, this.hp + regen);
        this.ghostHp = Math.max(this.ghostHp, this.hp);
      } else if (this.nanoShieldDome) {
        this.nanoShieldDome.visible = false;
      }
    } else if (this.nanoShieldDome && this.nanoShieldDome.visible) {
      this.nanoShieldDome.visible = false;
    }

    if (this.lowHpHapticCooldown > 0) {
      this.lowHpHapticCooldown = Math.max(0, this.lowHpHapticCooldown - dt);
    }
    if (this.hp > 0 && this.hp / this.maxHp <= 0.25 && this.lowHpHapticCooldown <= 0) {
      this.lowHpHapticCooldown = 3.5;
      hapticLowHpWarning();
    }

    // Delayed ghost health bar
    if (this.ghostHp > this.hp) {
      this.ghostHp = Math.max(this.hp, this.ghostHp - 28 * dt);
    } else {
      this.ghostHp = this.hp;
    }

    // Reload progress
    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.isReloading = false;
        this.reloadTimer = 0;
        const state = this.getActiveWeaponState();
        completeReload(state, this.getWeaponMagSize(state.id));
        this.sound.playReloadComplete();
        this.emitHudSnapshot(true);
      }
    }

    // Player Movement (Dash or Stick/WASD)
    let moveMag = 0;
    const moveSpeed = this.getEffectiveMoveSpeed();
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.playerX += this.dashDirX * DASH_SPEED * dt;
      this.playerZ += this.dashDirZ * DASH_SPEED * dt;
      moveMag = 1;
    } else {
      const move = this.getDesiredMoveVector();
      moveMag = move.len;
      this.playerX += move.x * moveSpeed * move.len * dt;
      this.playerZ += move.z * moveSpeed * move.len * dt;
    }

    const resolved = resolveArenaCollisions(
      this.playerX,
      this.playerZ,
      PLAYER_RADIUS,
      this.getObstacles(),
      this.getHalfSize(),
    );
    const coreResolved = this.resolveReactorCollision(
      resolved.x,
      resolved.z,
      PLAYER_RADIUS,
    );
    this.playerX = coreResolved.x;
    this.playerZ = coreResolved.z;

    // Execution Dash: Finish non-boss enemies below 25% HP on dash pass-through
    if (this.dashTimer > 0) {
      const curState = this.getActiveWeaponState();
      const curSpec = WEAPON_SPECS[curState.id];
      const curMagCap = this.getWeaponMagSize(curState.id);
      for (let i = this.zombies.length - 1; i >= 0; i--) {
        const z = this.zombies[i];
        if (z.dying || z.kind === 'boss' || this.executedDashIds.has(z.id)) continue;
        if (
          Math.hypot(z.x - this.playerX, z.z - this.playerZ) <=
          PLAYER_RADIUS + z.radius + 0.75
        ) {
          if (canExecuteDashTarget(z.hp, z.maxHp)) {
            this.executedDashIds.add(z.id);
            this.damageZombie(
              z,
              Math.max(z.hp + 50, z.maxHp),
              true,
              this.dashDirX,
              this.dashDirZ,
              12,
              true,
              'execute',
              'EXEC',
            );
            const rewards = computeExecutionRewards(
              this.maxHp,
              curMagCap,
            );
            this.hp = Math.min(this.maxHp, this.hp + rewards.hpRestore);
            this.ghostHp = Math.max(this.ghostHp, this.hp);
            curState.mag = Math.min(curMagCap, curState.mag + rewards.ammoRestore);
            if (!curSpec.infiniteReserve) {
              curState.reserve = Math.min(
                curSpec.maxReserve,
                curState.reserve + rewards.ammoRestore,
              );
            }
            this.sound.playExecutionDash();
            hapticExecution();
            this.hitstopTimer = Math.max(this.hitstopTimer, 0.032);
            this.spawnFlashRing(z.x, z.z, 3.2, 0x22d3ee, 0.28);
            this.spawnBurstParticles(z.x, 0.9, z.z, 16, 0x22d3ee, 7.2);
            this.pickupToast = `EXECUTION DASH · +${rewards.hpRestore} HP`;
            this.pickupToastTimer = 1.4;
          }
        }
      }
    }

    // Player Aiming (Right Touch Stick > Bluetooth Right Stick > Mouse > Auto-Fire > Movement direction)
    let wantsToFire = false;
    if (this.aimStickActive) {
      const len = Math.hypot(this.aimStickX, this.aimStickY);
      if (len > 0.14) {
        // Local -Z is angle 0, so atan2(-dx, -dy) rotates toward (dx, dy)
        this.playerAimAngle = Math.atan2(-this.aimStickX, -this.aimStickY);
        wantsToFire = len > 0.25;
      }
    } else if (this.gamepadAimActive) {
      const len = Math.hypot(this.gamepadAimX, this.gamepadAimY);
      if (len > 0.2) {
        this.playerAimAngle = Math.atan2(-this.gamepadAimX, -this.gamepadAimY);
        wantsToFire = len > 0.3;
      }
    } else if (this.hasMouseAim) {
      this.updateMouseAim();
      wantsToFire = this.mouseDown;
    } else if (this.settings.autoFire) {
      const autoTarget = this.findAutoFireTarget();
      if (autoTarget) {
        const tdx = autoTarget.x - this.playerX;
        const tdz = autoTarget.z - this.playerZ;
        this.playerAimAngle = Math.atan2(-tdx, -tdz);
        wantsToFire = true;
      } else if (moveMag > 0.2) {
        const move = this.getDesiredMoveVector();
        this.playerAimAngle = Math.atan2(-move.x, -move.z);
      }
    } else if (moveMag > 0.2) {
      const move = this.getDesiredMoveVector();
      this.playerAimAngle = Math.atan2(-move.x, -move.z);
    }

    if ((this.mouseDown && !this.aimStickActive) || this.gamepadFireHeld) {
      wantsToFire = true;
    }

    // Animate player legs & recoil
    if (moveMag > 0.05) {
      this.playerWalkPhase += dt * 13 * moveMag;
      const swing = Math.sin(this.playerWalkPhase) * 0.45;
      this.playerRig.leftLeg.rotation.x = swing;
      this.playerRig.rightLeg.rotation.x = -swing;
    } else {
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftLeg.rotation.x,
        0,
        12,
        dt,
      );
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightLeg.rotation.x,
        0,
        12,
        dt,
      );
    }

    this.recoilOffset = THREE.MathUtils.damp(this.recoilOffset, 0, 18, dt);
    this.playerRig.bodyGroup.position.z = this.recoilOffset;
    this.playerRig.root.position.set(this.playerX, 0, this.playerZ);
    this.playerRig.root.rotation.y = this.playerAimAngle;
    this.playerRig.root.visible =
      this.invulnTimer > 0 ? shouldFlashInvulnMesh(this.invulnTimer) : true;

    // Slim circular diegetic reload & dash cooldown arc around survivor's feet
    const reloadDur = this.getEffectiveReloadDuration(this.activeWeapon);
    const reloadProg = this.isReloading
      ? 1 - Math.max(0, this.reloadTimer / reloadDur)
      : 0;
    const dashCd = this.getEffectiveDashCooldown();
    const dashProg =
      this.dashCooldownTimer > 0
        ? 1 - Math.min(1, this.dashCooldownTimer / dashCd)
        : 1;
    updateDiegeticFootArcs(this.playerRig, this.isReloading, reloadProg, dashProg);

    // Update visible red laser sight
    this.updateLaserSight();

    // Firing (Minigun overdrive & Recon Bullet-Time fire continuously)
    const reconOverclock =
      this.career.selectedClass === 'recon' && this.ultimateActiveTimer > 0;
    if (
      wantsToFire &&
      (this.minigunRemaining > 0 || reconOverclock || !this.isReloading) &&
      this.fireCooldown <= 0
    ) {
      this.tryFireWeapon();
    }

    // Skin passive ambient footstep trail particles
    if (moveMag > 0.2) {
      this.skinTrailStepTimer -= dt;
      if (this.skinTrailStepTimer <= 0) {
        this.skinTrailStepTimer = 0.22;
        const style = SKIN_SPECS[this.career.equippedSkinId]?.trailStyle ?? 'default';
        if (style === 'toxic_mist') {
          this.spawnBurstParticles(this.playerX, 0.25, this.playerZ, 3, 0x22c55e, 1.8);
        } else if (style === 'scrap_spark') {
          this.spawnBurstParticles(this.playerX, 1.15, this.playerZ, 2, 0xf97316, 2.4);
        } else if (style === 'cryo_vapor') {
          this.spawnBurstParticles(this.playerX, 0.28, this.playerZ, 3, 0x22d3ee, 1.8);
        } else if (style === 'gold_spark') {
          this.spawnBurstParticles(this.playerX, 0.65, this.playerZ, 2, 0xfbbf24, 2.0);
        } else if (style === 'ember') {
          this.spawnBurstParticles(this.playerX, 0.35, this.playerZ, 2, 0xef4444, 2.1);
        }
      }
    }

    // Wave spawning, extraction zone & progression
    this.updateWaveSpawning(dt);
    this.updateExtractionZone(dt);

    // Update Zombies
    this.updateZombies(dt);

    // Update Tactical Gear (Mines, Turrets, Gadgets, Barrels, Generators)
    this.updateTacticalGear(dt);

    // Update Autonomous Combat Drone & Phase 1 Combat Zones/Projectiles + v3.1.0 Ascension Entities
    this.updateCombatDrone(dt);
    this.updatePhase1CombatEffects(dt);
    this.updateV31AscensionEntities(dt);

    // Update Phase 2 Interactive Arena Hazards, Scrap Pads, Mid-Wave Events & Boss Pylons/Mortars
    this.updateArenaHazards(dt);
    this.updateTacticalPads(dt);
    this.updateMidWaveEvent(dt);
    this.updateBossMortarsAndPylons(dt);

    // Update Boss Plasma Projectiles & Acid Spitter Hazards
    this.updateBossProjectiles(dt);
    this.updateAcidHazards(dt);

    // Update Pickups
    this.updatePickups(dt);
  }

  private updateExtractionZone(dt: number): void {
    if (!this.extractionZone || !this.extractionZone.active) return;
    const ez = this.extractionZone;
    const dist = Math.hypot(this.playerX - ez.x, this.playerZ - ez.z);
    if (dist <= 3.35) {
      ez.holdProgress = Math.min(EXTRACTION_HOLD_SEC, ez.holdProgress + dt);
      ez.ringMat.color.setHex(0x34d399);
      ez.ringMat.opacity = 0.72 + 0.28 * Math.sin(this.lastTimestamp * 0.014);
      this.extractionPressureTimer -= dt;
      if (this.extractionPressureTimer <= 0) {
        this.extractionPressureTimer = 4.2;
        let aliveCount = 0;
        for (let i = 0; i < this.zombies.length; i++) {
          if (!this.zombies[i].dying) aliveCount++;
        }
        if (aliveCount < 8) {
          this.spawnZombie(this.rand() < 0.55 ? 'runner' : 'walker');
        }
      }
      if (ez.holdProgress >= EXTRACTION_HOLD_SEC) {
        this.completeExtraction();
      }
    } else {
      ez.holdProgress = Math.max(0, ez.holdProgress - dt * 0.25);
      ez.ringMat.color.setHex(0xf59e0b);
      ez.ringMat.opacity = 0.65;
    }
  }

  private pollGamepad(): void {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return;
    }
    const pads = navigator.getGamepads();
    let pad: Gamepad | null = null;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i]!.connected) {
        pad = pads[i];
        break;
      }
    }
    if (!pad) {
      this.gamepadMoveX = 0;
      this.gamepadMoveY = 0;
      this.gamepadAimX = 0;
      this.gamepadAimY = 0;
      this.gamepadAimActive = false;
      this.gamepadFireHeld = false;
      this.prevGamepadButtons = [];
      return;
    }

    const deadzone = 0.18;
    const lx = pad.axes[0] ?? 0;
    const ly = pad.axes[1] ?? 0;
    const lMag = Math.hypot(lx, ly);
    if (lMag > deadzone) {
      this.gamepadMoveX = THREE.MathUtils.clamp(lx, -1, 1);
      this.gamepadMoveY = THREE.MathUtils.clamp(ly, -1, 1);
      this.sound.unlock();
    } else {
      this.gamepadMoveX = 0;
      this.gamepadMoveY = 0;
    }

    const rx = pad.axes[2] ?? 0;
    const ry = pad.axes[3] ?? 0;
    const rMag = Math.hypot(rx, ry);
    if (rMag > 0.24) {
      this.gamepadAimX = THREE.MathUtils.clamp(rx, -1, 1);
      this.gamepadAimY = THREE.MathUtils.clamp(ry, -1, 1);
      this.gamepadAimActive = true;
      this.sound.unlock();
    } else {
      this.gamepadAimX = 0;
      this.gamepadAimY = 0;
      this.gamepadAimActive = false;
    }

    const r2Btn = pad.buttons[7];
    this.gamepadFireHeld = Boolean(r2Btn && (r2Btn.pressed || r2Btn.value > 0.35));
    if (this.gamepadFireHeld) {
      this.sound.unlock();
    }

    const isPressed = (idx: number): boolean => {
      const b = pad!.buttons[idx];
      return Boolean(b && (b.pressed || b.value > 0.55));
    };
    const justPressed = (idx: number): boolean =>
      isPressed(idx) && !this.prevGamepadButtons[idx];

    if (justPressed(6)) this.triggerDash(); // L2
    if (justPressed(4)) {
      if (hasClassTactical(this.career.selectedClass)) {
        this.triggerClassTactical();
      } else {
        this.triggerGadget();
      }
    } // L1
    if (justPressed(5)) this.triggerGear(); // R1
    if (justPressed(3)) this.triggerUltimate(); // Y / Triangle
    if (justPressed(2)) this.triggerReload(); // X / Square
    if (justPressed(1)) this.switchWeapon(); // B / Circle
    if (justPressed(9)) this.pauseGame(); // Start

    this.prevGamepadButtons = pad.buttons.map((b) =>
      Boolean(b && (b.pressed || b.value > 0.55)),
    );
  }

  private getDesiredMoveVector(): { x: number; z: number; len: number } {
    let kx = 0;
    let kz = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) kz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) kz += 1;

    const kLen = Math.hypot(kx, kz);
    if (kLen > 0) {
      return { x: kx / kLen, z: kz / kLen, len: 1 };
    }

    const gLen = Math.hypot(this.gamepadMoveX, this.gamepadMoveY);
    if (gLen > 0.18) {
      const clamped = Math.min(1, gLen);
      return {
        x: this.gamepadMoveX / gLen,
        z: this.gamepadMoveY / gLen,
        len: clamped,
      };
    }

    const sLen = Math.hypot(this.moveStickX, this.moveStickY);
    if (sLen > 0.08) {
      const clamped = Math.min(1, sLen);
      return {
        x: this.moveStickX / sLen,
        z: this.moveStickY / sLen,
        len: clamped,
      };
    }
    return { x: 0, z: 0, len: 0 };
  }

  private findAutoFireTarget(): ActiveZombie | null {
    const maxRange = WEAPON_SPECS[this.activeWeapon].range;
    const maxDistSq = maxRange * maxRange;
    const obstacles = this.getObstacles();
    const halfSize = this.getHalfSize();
    let best: ActiveZombie | null = null;
    let bestDistSq = maxDistSq;
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.dying) continue;
      const dx = z.x - this.playerX;
      const dz = z.z - this.playerZ;
      const dSq = dx * dx + dz * dz;
      if (dSq >= bestDistSq) continue;
      const d = Math.sqrt(dSq) || 1;
      const wallDist = raycastObstaclesAndWalls(
        this.playerX,
        this.playerZ,
        dx / d,
        dz / d,
        d,
        obstacles,
        halfSize,
      );
      if (wallDist >= d - z.radius * 0.5) {
        bestDistSq = dSq;
        best = z;
      }
    }
    return best;
  }

  private updateMouseAim(): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    _ndc.set(
      ((this.mouseClientX - rect.left) / rect.width) * 2 - 1,
      -((this.mouseClientY - rect.top) / rect.height) * 2 + 1,
    );
    _raycaster.setFromCamera(_ndc, this.camera);
    if (_raycaster.ray.intersectPlane(_aimPlane, _vec3A)) {
      const dx = _vec3A.x - this.playerX;
      const dz = _vec3A.z - this.playerZ;
      if (dx * dx + dz * dz > 0.04) {
        this.playerAimAngle = Math.atan2(-dx, -dz);
      }
    }
  }

  private updateLaserSight(): void {
    this.playerRig.root.updateMatrixWorld(true);
    this.playerRig.muzzlePoint.getWorldPosition(_vec3A);
    this.cachedMuzzleX = _vec3A.x;
    this.cachedMuzzleZ = _vec3A.z;
    const dirX = -Math.sin(this.playerAimAngle);
    const dirZ = -Math.cos(this.playerAimAngle);
    const maxRange = WEAPON_SPECS[this.activeWeapon].range;

    let dist = raycastObstaclesAndWalls(
      _vec3A.x,
      _vec3A.z,
      dirX,
      dirZ,
      maxRange,
      this.getObstacles(),
      this.getHalfSize(),
    );

    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.dying) continue;
      const hitD = raycastCircleDistance(
        _vec3A.x,
        _vec3A.z,
        dirX,
        dirZ,
        dist,
        z.x,
        z.z,
        z.radius,
      );
      if (hitD !== null && hitD < dist) {
        dist = hitD;
      }
    }

    this.laserBeam.visible = true;
    this.laserBeam.position.set(_vec3A.x, 0.94, _vec3A.z);
    this.laserBeam.rotation.y = this.playerAimAngle;
    this.laserBeam.scale.set(1, 1, Math.max(0.2, dist));

    this.laserDot.visible = true;
    this.laserDot.position.set(
      _vec3A.x + dirX * dist,
      0.94,
      _vec3A.z + dirZ * dist,
    );
  }

  private detonateBarrel(b: ActiveBarrel): void {
    if (!b.active) return;
    b.active = false;
    b.respawnTimer = 28;
    b.rig.root.visible = false;

    const blastR = 6.2;
    this.sound.playBarrelExplosion();
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.02);
    this.trauma = Math.min(1.0, this.trauma + 0.65);
    this.spawnFlashRing(b.x, b.z, blastR, 0xf97316, 0.34);
    this.spawnBurstParticles(b.x, 0.65, b.z, 28, 0xfbbf24, 9.5);

    const dmg = Math.round(
      360 * this.getEffectiveDamageMultiplier() * this.getBlastDamageMultiplier(),
    );
    for (let j = this.zombies.length - 1; j >= 0; j--) {
      const z = this.zombies[j];
      if (z.dying) continue;
      const dx = z.x - b.x;
      const dz = z.z - b.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      if (dist <= blastR + z.radius) {
        const falloff = Math.max(0.5, 1 - (dist / (blastR + 1)) * 0.5);
        z.burnTimer = Math.max(z.burnTimer, 2.5);
        z.burnDps = Math.max(z.burnDps, 24);
        if (
          this.hasPerk('shockwave_coil') &&
          canApplyHardCc(z.ccImmunityTimer, z.affixes)
        ) {
          z.stunTimer = Math.max(z.stunTimer, z.kind === 'boss' ? 0.5 : 1.0);
        }
        this.damageZombie(
          z,
          Math.round(dmg * falloff),
          true,
          dx / dist,
          dz / dist,
          10.5,
          true,
        );
      }
    }
  }

  private detonateCryoCanister(c: ActiveCryoCanister): void {
    if (!c.active) return;
    c.active = false;
    c.respawnTimer = 28;
    c.root.visible = false;

    const blastR = 6.5;
    this.sound.playCryoCanisterNova();
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.02);
    this.trauma = Math.min(1.0, this.trauma + 0.48);
    this.spawnFlashRing(c.x, c.z, blastR, 0x38bdf8, 0.36);
    this.spawnBurstParticles(c.x, 0.7, c.z, 28, 0xbae6fd, 8.8);

    const dmg = Math.round(180 * this.getEffectiveDamageMultiplier());
    for (let j = this.zombies.length - 1; j >= 0; j--) {
      const z = this.zombies[j];
      if (z.dying) continue;
      const dx = z.x - c.x;
      const dz = z.z - c.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      if (dist <= blastR + z.radius) {
        z.cryoTimer = Math.max(z.cryoTimer, 5.0);
        if (canApplyHardCc(z.ccImmunityTimer, z.affixes)) {
          z.cryoFreezeTimer = Math.max(
            z.cryoFreezeTimer,
            z.kind === 'boss' ? 1.2 : 3.4,
          );
        }
        const falloff = Math.max(0.55, 1 - (dist / (blastR + 1)) * 0.45);
        this.damageZombie(
          z,
          Math.round(dmg * falloff),
          true,
          dx / dist,
          dz / dist,
          5.5,
          true,
          'cryo',
        );
      }
    }
  }

  private damageDestructiblePod(
    obs: ActiveRuntimeObstacle,
    dmg: number,
  ): void {
    if (!obs.destructible || obs.hp <= 0) return;
    obs.hp -= dmg;
    this.spawnBurstParticles(obs.x, 1.35, obs.z, 6, 0x67e8f9, 4.8);
    if (obs.hp > 0) return;

    obs.hp = 0;
    if (obs.mesh) {
      this.arenaGroup.remove(obs.mesh);
      disposeObject3DTree(obs.mesh);
      obs.mesh = undefined;
    }
    const idx = this.runtimeObstacles.indexOf(obs);
    if (idx >= 0) this.runtimeObstacles.splice(idx, 1);

    this.sound.playPodShatter();
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.02);
    this.trauma = Math.min(1.0, this.trauma + 0.38);
    this.spawnFlashRing(obs.x, obs.z, 4.2, 0x22d3ee, 0.34);
    this.spawnBurstParticles(obs.x, 1.2, obs.z, 26, 0x67e8f9, 8.2);
    this.spawnAcidPuddle(obs.x, obs.z, 12);
    this.pickupToast = 'CONTAINMENT POD SHATTERED';
    this.pickupToastTimer = 1.8;

    for (let j = this.zombies.length - 1; j >= 0; j--) {
      const z = this.zombies[j];
      if (z.dying) continue;
      const dx = z.x - obs.x;
      const dz = z.z - obs.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      if (dist <= 4.4 + z.radius) {
        z.cryoTimer = Math.max(z.cryoTimer, 3.0);
        this.damageZombie(
          z,
          Math.round(95 * this.getEffectiveDamageMultiplier()),
          false,
          dx / dist,
          dz / dist,
          5.0,
          true,
          'cryo',
        );
      }
    }
  }

  private damageBossPylon(pylon: ActiveBossPylon, dmg: number): void {
    pylon.hp -= dmg;
    this.sound.playHit(false);
    this.spawnBurstParticles(pylon.x, 1.4, pylon.z, 6, 0x38bdf8, 5.2);
    this.floatingDamages.push({
      id: this.nextEntityId++,
      wx: pylon.x,
      wy: 2.1,
      wz: pylon.z,
      amount: Math.round(dmg),
      isCrit: false,
      kind: 'cryo',
      label: 'PYLON',
      age: 0,
      duration: 0.55,
    });

    if (pylon.hp > 0) return;
    this.scene.remove(pylon.root);
    disposeObject3DTree(pylon.root);
    const idx = this.bossPylons.indexOf(pylon);
    if (idx >= 0) this.bossPylons.splice(idx, 1);

    this.sound.playPylonBreak();
    this.trauma = Math.min(1.0, this.trauma + 0.35);
    this.spawnFlashRing(pylon.x, pylon.z, 4.0, 0x38bdf8, 0.34);
    this.spawnBurstParticles(pylon.x, 1.4, pylon.z, 22, 0xbae6fd, 8.2);

    if (this.bossPylons.length === 0) {
      this.sound.playBossShieldBreak();
      for (const z of this.zombies) {
        if (z.kind === 'boss' && z.rig.bossShieldSphere) {
          z.rig.bossShieldSphere.visible = false;
        }
      }
      this.pickupToast = 'BOSS SHIELD BROKEN!';
      this.pickupToastTimer = 2.4;
    }
    this.emitHudSnapshot(true);
  }

  private triggerChainLightning(
    originZombie: ActiveZombie,
    baseDmg: number,
    maxJumps: number,
    colorHex: number,
  ): void {
    let curr = originZombie;
    const hitIds = new Set<number>([curr.id]);
    for (let jump = 0; jump < maxJumps; jump++) {
      let nearest: ActiveZombie | null = null;
      let bestDistSq = 6.5 * 6.5;
      for (let i = 0; i < this.zombies.length; i++) {
        const z = this.zombies[i];
        if (z.dying || hitIds.has(z.id)) continue;
        const dx = z.x - curr.x;
        const dz = z.z - curr.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          nearest = z;
        }
      }
      if (!nearest) break;
      hitIds.add(nearest.id);
      const dx = nearest.x - curr.x;
      const dz = nearest.z - curr.z;
      const dist = Math.sqrt(bestDistSq) || 0.1;
      const arcAngle = Math.atan2(-dx, -dz);
      this.spawnTracer(curr.x, 1.0, curr.z, arcAngle, dist, colorHex);
      this.sound.playTeslaArc();
      const arcDmg = Math.max(6, Math.round(baseDmg * 0.6));
      this.damageZombie(nearest, arcDmg, false, dx / dist, dz / dist, 1.2, true);
      curr = nearest;
    }
  }

  private tryFireWeapon(): void {
    const isMinigun = this.minigunRemaining > 0;
    const reconOverclock =
      this.career.selectedClass === 'recon' && this.ultimateActiveTimer > 0;
    const zeroReloadMutator =
      this.mode === 'weekly' && this.weeklyMutator === 'zero_reload';
    const freeFire = isMinigun || reconOverclock || zeroReloadMutator;
    const state = this.getActiveWeaponState();
    const spec = WEAPON_SPECS[state.id];
    const magSize = this.getWeaponMagSize(state.id);

    if (!freeFire && !canFireWeapon(state)) {
      if (canStartReload(state, magSize)) {
        this.triggerReload();
      } else {
        this.fireCooldown = 0.25;
        this.sound.playEmptyClick();
        if (state.id !== 'pistol' && state.reserve <= 0) {
          this.selectWeapon('pistol');
        }
      }
      return;
    }

    if (!freeFire) {
      consumeAmmoOnFire(state);
    }

    const isDragonsBreath =
      !isMinigun && state.id === 'shotgun' && this.hasEvolution('dragons_breath');
    const isRailSmg =
      !isMinigun && state.id === 'smg' && this.hasEvolution('rail_smg');
    const isPhantomEnforcers =
      !isMinigun && state.id === 'twin9' && this.hasEvolution('phantom_enforcers');
    const isAbsoluteZero =
      !isMinigun && state.id === 'cryo_carbine' && this.hasEvolution('absolute_zero');
    const isVoidCleaver =
      !isMinigun && state.id === 'pulse_katana' && this.hasEvolution('void_cleaver');
    const isHellfireGatling =
      !isMinigun && state.id === 'vulcan_minigun' && this.hasEvolution('hellfire_gatling');
    const isSingularityRailgun =
      !isMinigun && state.id === 'gauss_carbine' && this.hasEvolution('singularity_railgun');
    const isSwarmBarrage =
      !isMinigun && state.id === 'micro_launcher' && this.hasEvolution('swarm_barrage');
    const isNapalmBioblaster =
      !isMinigun && state.id === 'chem_thrower' && this.hasEvolution('napalm_bioblaster');

    if (!isMinigun && state.id === 'vulcan_minigun') {
      this.vulcanSpinUp = Math.min(1, this.vulcanSpinUp + 0.14);
    }

    const overchargeMult = this.overchargeTimer > 0 ? 0.8 : 1;
    const overclockRateDiv = 1 + this.overclockStacks * 0.15;
    this.fireCooldown =
      ((isMinigun
        ? 0.075
        : getEffectiveFireInterval(state.id, this.rapidFireRemaining, this.vulcanSpinUp) *
          getFireRateMultiplier(this.upgradeLevels) *
          (reconOverclock ? 0.72 : 1)) *
        overchargeMult) /
      overclockRateDiv;
    this.recoilOffset = Math.min(0.18, this.recoilOffset + 0.085);
    const shake = isMinigun ? 0.08 : spec.screenShake;
    this.trauma = Math.min(0.85, this.trauma + shake);

    const kickMag = Math.min(0.55, shake * 1.15);
    this.camRecoilX = THREE.MathUtils.clamp(
      this.camRecoilX + Math.sin(this.playerAimAngle) * kickMag,
      -0.65,
      0.65,
    );
    this.camRecoilZ = THREE.MathUtils.clamp(
      this.camRecoilZ + Math.cos(this.playerAimAngle) * kickMag,
      -0.65,
      0.65,
    );

    if (!isMinigun && (state.id === 'shotgun' || state.id === 'autoshotgun')) {
      hapticShotgunBlast();
    } else if (
      !isMinigun &&
      (state.id === 'sniper' ||
        state.id === 'railgun' ||
        state.id === 'gauss_carbine' ||
        state.id === 'micro_launcher')
    ) {
      hapticRecoil(true);
    }

    const masteryMult = isMinigun
      ? 1
      : getWeaponMasteryDamageMult(this.weaponMastery[state.id] ?? 0);
    const camoMult = isMinigun
      ? 1
      : getWeaponCamoDamageMultiplier(this.career.killsByWeapon?.[state.id] ?? 0);
    let weeklyDmgMult = 1;
    if (this.mode === 'weekly') {
      if (this.weeklyMutator === 'one_hit_chaos') {
        weeklyDmgMult = 3.0;
      } else if (this.weeklyMutator === 'explosives_only') {
        const isExplosiveWeapon =
          !isMinigun &&
          (state.id === 'micro_launcher' ||
            state.id === 'flamethrower' ||
            state.id === 'chem_thrower' ||
            isHellfireGatling ||
            isNapalmBioblaster);
        weeklyDmgMult = isExplosiveWeapon ? 2.2 : 0.35;
      }
    }
    const damageMult =
      this.getEffectiveDamageMultiplier() *
      masteryMult *
      camoMult *
      weeklyDmgMult;
    const isEvolved =
      isDragonsBreath ||
      isRailSmg ||
      isPhantomEnforcers ||
      isAbsoluteZero ||
      isVoidCleaver ||
      isHellfireGatling ||
      isSingularityRailgun ||
      isSwarmBarrage ||
      isNapalmBioblaster;
    const baseDamage = isMinigun
      ? 36
      : isEvolved
        ? Math.round(spec.damage * 1.35)
        : spec.damage;

    const tracerColor = isMinigun
      ? 0xfbbf24
      : isDragonsBreath || isHellfireGatling || isNapalmBioblaster
        ? 0xf97316
        : isRailSmg || isPhantomEnforcers || isAbsoluteZero
          ? 0x22d3ee
          : isVoidCleaver || isSingularityRailgun
            ? 0xc084fc
            : spec.tracerColor;

    // Muzzle flash tinted by weapon
    this.muzzleFlashTimer = 0.055;
    this.playerRig.muzzleFlash.visible = true;
    this.playerRig.muzzleFlash.rotation.z = Math.random() * Math.PI;
    if (this.playerRig.flashLight) {
      this.playerRig.flashLight.color.setHex(tracerColor);
      this.playerRig.flashLight.intensity = 10;
    }

    this.sound.playShoot(isMinigun ? 'lmg' : state.id);

    const muzzleX = this.cachedMuzzleX;
    const muzzleZ = this.cachedMuzzleZ;
    const techBonuses = getTechLabBonuses(this.career.techLab);
    const critChance =
      0.16 +
      (this.hasPerk('critical_optics') ? 0.14 : 0) +
      techBonuses.critChanceBonus;
    const critMult =
      (this.hasPerk('critical_optics') ? 2.1 : 1.5) +
      techBonuses.critDamageBonus;

    // 1. Melee Pulse Katana / Void Cleaver cone cleave
    if (!isMinigun && state.id === 'pulse_katana') {
      const cleaveRange = isVoidCleaver ? spec.range + 1.1 : spec.range;
      const aimX = -Math.sin(this.playerAimAngle);
      const aimZ = -Math.cos(this.playerAimAngle);
      const minDot = Math.cos(spec.spreadRad);
      this.spawnFlashRing(
        this.playerX + aimX * 1.1,
        this.playerZ + aimZ * 1.1,
        cleaveRange * 0.72,
        tracerColor,
        0.22,
      );
      let killedAnyMelee = false;
      for (let i = this.zombies.length - 1; i >= 0; i--) {
        const z = this.zombies[i];
        if (z.dying) continue;
        const dx = z.x - this.playerX;
        const dz = z.z - this.playerZ;
        const dist = Math.hypot(dx, dz) || 0.001;
        if (dist > cleaveRange + z.radius) continue;
        const dot = (dx / dist) * aimX + (dz / dist) * aimZ;
        if (dot >= minDot || dist <= 1.25 + z.radius) {
          const isCrit = Math.random() < critChance;
          const chipMods = computeChipModifiers(this.career.equippedChips);
          const eliteBossMult =
            z.kind === 'boss' || z.affixes.length > 0 ? chipMods.bossEliteDamageMult : 1;
          const chilledMult =
            z.cryoTimer > 0 || z.cryoFreezeTimer > 0 ? chipMods.chilledDamageMult : 1;
          const dmg = Math.round(
            baseDamage * damageMult * (isCrit ? critMult : 1) * eliteBossMult * chilledMult,
          );
          if (
            this.hasPerk('cryo_rounds') ||
            (chipMods.chillOnHitChance > 0 && Math.random() < chipMods.chillOnHitChance)
          ) {
            z.cryoTimer = Math.max(z.cryoTimer, 2.8);
          }
          if (this.hasPerk('incendiary') || CLASS_SPECS[this.career.selectedClass].shotsApplyBurn) {
            z.burnTimer = Math.max(z.burnTimer, 2.5);
            z.burnDps = Math.max(z.burnDps, Math.round(dmg * 0.22));
          }
          if (
            isJuggernautShatterWeapon(state.id) &&
            z.kind === 'juggernaut' &&
            z.juggernautArmorIntact
          ) {
            z.juggernautArmorIntact = false;
            this.spawnBurstParticles(z.x, 1.2, z.z, 12, 0xf59e0b, 6.4);
            this.triggerContractEvent('juggernaut_shatter', 1);
          }
          z.lastHitWeaponId = state.id;
          const killed = this.damageZombie(
            z,
            dmg,
            isCrit,
            dx / dist,
            dz / dist,
            spec.knockback,
            true,
          );
          if (killed) killedAnyMelee = true;
          this.spawnDirectionalBloodBurst(z.x, 0.95, z.z, dx / dist, dz / dist, 9, 6.2, true);
        }
      }
      for (let b = 0; b < this.barrels.length; b++) {
        const barrel = this.barrels[b];
        if (!barrel.active) continue;
        const dx = barrel.x - this.playerX;
        const dz = barrel.z - this.playerZ;
        const dist = Math.hypot(dx, dz) || 0.001;
        if (dist <= cleaveRange + 0.6 && (dx / dist) * aimX + (dz / dist) * aimZ >= minDot) {
          this.detonateBarrel(barrel);
        }
      }
      for (let c = 0; c < this.cryoCanisters.length; c++) {
        const can = this.cryoCanisters[c];
        if (!can.active) continue;
        const dx = can.x - this.playerX;
        const dz = can.z - this.playerZ;
        const dist = Math.hypot(dx, dz) || 0.001;
        if (dist <= cleaveRange + 0.6 && (dx / dist) * aimX + (dz / dist) * aimZ >= minDot) {
          this.detonateCryoCanister(can);
        }
      }
      for (let p = this.bossPylons.length - 1; p >= 0; p--) {
        const pylon = this.bossPylons[p];
        const dx = pylon.x - this.playerX;
        const dz = pylon.z - this.playerZ;
        const dist = Math.hypot(dx, dz) || 0.001;
        if (dist <= cleaveRange + 0.85 && (dx / dist) * aimX + (dz / dist) * aimZ >= minDot) {
          this.damageBossPylon(pylon, Math.round(baseDamage * damageMult));
        }
      }
      for (let o = this.runtimeObstacles.length - 1; o >= 0; o--) {
        const obs = this.runtimeObstacles[o];
        if (!obs.destructible || obs.hp <= 0) continue;
        const dx = obs.x - this.playerX;
        const dz = obs.z - this.playerZ;
        const dist = Math.hypot(dx, dz) || 0.001;
        if (dist <= cleaveRange + obs.halfW + 0.45 && (dx / dist) * aimX + (dz / dist) * aimZ >= minDot) {
          this.damageDestructiblePod(obs, Math.round(baseDamage * damageMult));
        }
      }
      if (isVoidCleaver) {
        const mesh = new THREE.Mesh(this.crescentGeo, this.crescentMat);
        mesh.position.set(muzzleX, 0.95, muzzleZ);
        mesh.rotation.y = this.playerAimAngle;
        this.scene.add(mesh);
        this.crescentWaves.push({
          mesh,
          x: muzzleX,
          z: muzzleZ,
          dirX: aimX,
          dirZ: aimZ,
          speed: 24,
          damage: Math.round(baseDamage * damageMult * 0.85),
          life: 0.72,
          hitIds: new Set(),
        });
      }
      if (killedAnyMelee) {
        this.hitstopTimer = 0.025;
      }
      this.emitHudSnapshot(true);
      return;
    }

    // 2. Homing MML-4 Micro-Launcher / Swarm Barrage Pod
    if (!isMinigun && state.id === 'micro_launcher') {
      const count = isSwarmBarrage ? 6 : spec.pellets;
      for (let m = 0; m < count; m++) {
        const spread = (m - (count - 1) / 2) * 0.22;
        const angle = this.playerAimAngle + spread;
        const dirX = -Math.sin(angle);
        const dirZ = -Math.cos(angle);
        const mesh = new THREE.Mesh(this.missileGeo, this.missileMat);
        mesh.position.set(muzzleX, 1.05, muzzleZ);
        mesh.rotation.y = angle;
        this.scene.add(mesh);
        this.homingMissiles.push({
          mesh,
          x: muzzleX,
          y: 1.05,
          z: muzzleZ,
          vx: dirX * 15,
          vz: dirZ * 15,
          damage: Math.round(baseDamage * damageMult),
          life: 2.3,
          blastRadius: isSwarmBarrage ? 3.5 : 3.0,
          targetId: null,
        });
      }
      if (!freeFire && state.mag === 0 && canStartReload(state, magSize)) {
        this.triggerReload();
      }
      this.emitHudSnapshot(true);
      return;
    }

    // Standard hitscan / piercing / beam fire
    this.spawnShellCasing(muzzleX, muzzleZ, this.playerAimAngle);

    const pellets = isMinigun ? 1 : isDragonsBreath ? 10 : spec.pellets;
    const spreadRad = isMinigun ? 0.09 : isDragonsBreath ? 0.34 : spec.spreadRad;
    const range = isMinigun ? 24 : spec.range;

    let pierceLimit = isMinigun
      ? 1
      : isRailSmg
        ? 3
        : isSingularityRailgun
          ? 99
          : (spec.pierceCount ?? 1);
    if (this.hasPerk('piercing_core') && pierceLimit === 1) {
      pierceLimit = 2;
    }

    const armorBypass =
      (!isMinigun && (state.id === 'railgun' || state.id === 'gauss_carbine')) ||
      isRailSmg ||
      isSingularityRailgun;
    const obstacles = this.getObstacles();
    const halfSize = this.getHalfSize();

    let killedAny = false;
    let spawnedVortexThisShot = false;
    for (let p = 0; p < pellets; p++) {
      const spread = (Math.random() * 2 - 1) * spreadRad;
      const angle = this.playerAimAngle + spread;
      const dirX = -Math.sin(angle);
      const dirZ = -Math.cos(angle);

      const wallDist = raycastObstaclesAndWalls(
        muzzleX,
        muzzleZ,
        dirX,
        dirZ,
        range,
        obstacles,
        halfSize,
      );

      // Check explosive barrels, cryo canisters & boss power pylons along shot ray
      let hitBarrel: ActiveBarrel | null = null;
      let hitBarrelDist = wallDist;
      for (let b = 0; b < this.barrels.length; b++) {
        const barrel = this.barrels[b];
        if (!barrel.active) continue;
        const bd = raycastCircleDistance(
          muzzleX,
          muzzleZ,
          dirX,
          dirZ,
          hitBarrelDist,
          barrel.x,
          barrel.z,
          0.56,
        );
        if (bd !== null && bd < hitBarrelDist) {
          hitBarrelDist = bd;
          hitBarrel = barrel;
        }
      }

      let hitCryo: ActiveCryoCanister | null = null;
      let hitCryoDist = hitBarrelDist;
      for (let c = 0; c < this.cryoCanisters.length; c++) {
        const can = this.cryoCanisters[c];
        if (!can.active) continue;
        const cd = raycastCircleDistance(
          muzzleX,
          muzzleZ,
          dirX,
          dirZ,
          hitCryoDist,
          can.x,
          can.z,
          0.56,
        );
        if (cd !== null && cd < hitCryoDist) {
          hitCryoDist = cd;
          hitCryo = can;
        }
      }

      let hitPylon: ActiveBossPylon | null = null;
      let hitPylonDist = hitCryoDist;
      for (let p = 0; p < this.bossPylons.length; p++) {
        const pylon = this.bossPylons[p];
        const pd = raycastCircleDistance(
          muzzleX,
          muzzleZ,
          dirX,
          dirZ,
          hitPylonDist,
          pylon.x,
          pylon.z,
          0.78,
        );
        if (pd !== null && pd < hitPylonDist) {
          hitPylonDist = pd;
          hitPylon = pylon;
        }
      }

      const maxPropDist = Math.min(hitBarrelDist, hitCryoDist, hitPylonDist);
      const hits: Array<{ z: ActiveZombie; dist: number }> = [];
      for (let i = 0; i < this.zombies.length; i++) {
        const z = this.zombies[i];
        if (z.dying) continue;
        const d = raycastCircleDistance(
          muzzleX,
          muzzleZ,
          dirX,
          dirZ,
          maxPropDist,
          z.x,
          z.z,
          z.radius * 1.08,
        );
        if (d !== null && d < maxPropDist) {
          hits.push({ z, dist: d });
        }
      }

      if (hitPylon && (hits.length === 0 || hitPylonDist < hits[0].dist)) {
        this.spawnTracer(muzzleX, 0.94, muzzleZ, angle, hitPylonDist, tracerColor);
        this.damageBossPylon(hitPylon, Math.round(baseDamage * damageMult));
        continue;
      }

      if (hitCryo && (hits.length === 0 || hitCryoDist < hits[0].dist)) {
        this.spawnTracer(muzzleX, 0.94, muzzleZ, angle, hitCryoDist, tracerColor);
        this.detonateCryoCanister(hitCryo);
        continue;
      }

      if (hitBarrel && (hits.length === 0 || hitBarrelDist < hits[0].dist)) {
        this.spawnTracer(
          muzzleX,
          0.94,
          muzzleZ,
          angle,
          hitBarrelDist,
          tracerColor,
        );
        this.detonateBarrel(hitBarrel);
        continue;
      }

      hits.sort((a, b) => a.dist - b.dist);
      const targets = hits.slice(0, pierceLimit);
      const tracerDist =
        targets.length > 0 && pierceLimit === 1
          ? targets[0].dist
          : targets.length >= pierceLimit
            ? targets[targets.length - 1].dist
            : wallDist;

      const endX = muzzleX + dirX * tracerDist;
      const endZ = muzzleZ + dirZ * tracerDist;
      this.spawnTracer(muzzleX, 0.94, muzzleZ, angle, tracerDist, tracerColor);

      if (targets.length > 0) {
        for (const hit of targets) {
          const hitX = muzzleX + dirX * hit.dist;
          const hitZ = muzzleZ + dirZ * hit.dist;
          const isCrit = Math.random() < critChance;
          const chipMods = computeChipModifiers(this.career.equippedChips);
          const eliteBossMult =
            hit.z.kind === 'boss' || hit.z.affixes.length > 0
              ? chipMods.bossEliteDamageMult
              : 1;
          const chilledMult =
            hit.z.cryoTimer > 0 || hit.z.cryoFreezeTimer > 0
              ? chipMods.chilledDamageMult
              : 1;
          const dmg = Math.round(
            baseDamage * damageMult * (isCrit ? critMult : 1) * eliteBossMult * chilledMult,
          );

          if (
            this.hasPerk('cryo_rounds') ||
            state.id === 'cryo_carbine' ||
            (chipMods.chillOnHitChance > 0 && Math.random() < chipMods.chillOnHitChance)
          ) {
            hit.z.cryoTimer = Math.max(hit.z.cryoTimer, state.id === 'cryo_carbine' ? 3.2 : 2.8);
          }
          if (
            isAbsoluteZero &&
            canApplyHardCc(hit.z.ccImmunityTimer, hit.z.affixes)
          ) {
            hit.z.cryoFreezeTimer = Math.max(hit.z.cryoFreezeTimer, 1.8);
          }
          if (
            isDragonsBreath ||
            isHellfireGatling ||
            state.id === 'chem_thrower' ||
            this.hasPerk('incendiary') ||
            CLASS_SPECS[this.career.selectedClass].shotsApplyBurn
          ) {
            hit.z.burnTimer = Math.max(
              hit.z.burnTimer,
              isDragonsBreath || state.id === 'chem_thrower' ? 2.8 : 2.5,
            );
            hit.z.burnDps = Math.max(
              hit.z.burnDps,
              Math.round(dmg * (isDragonsBreath || state.id === 'chem_thrower' ? 0.3 : 0.2)),
            );
          }
          if (state.id === 'chem_thrower') {
            hit.z.cryoTimer = Math.max(hit.z.cryoTimer, 1.6);
          }
          let juggShatterLabel: string | undefined;
          if (
            !isMinigun &&
            isJuggernautShatterWeapon(state.id) &&
            hit.z.kind === 'juggernaut' &&
            hit.z.juggernautArmorIntact
          ) {
            hit.z.juggernautArmorIntact = false;
            juggShatterLabel = 'SHATTER';
            this.spawnBurstParticles(hitX, 1.15, hitZ, 12, 0xf59e0b, 6.2);
            this.triggerContractEvent('juggernaut_shatter', 1);
          }

          hit.z.lastHitWeaponId = isMinigun ? undefined : state.id;
          const killed = this.damageZombie(
            hit.z,
            dmg,
            isCrit,
            dirX,
            dirZ,
            isMinigun ? 2.8 : spec.knockback,
            armorBypass,
            undefined,
            juggShatterLabel,
          );
          if (killed) killedAny = true;

          if (isPhantomEnforcers && !hit.z.dying) {
            this.triggerChainLightning(hit.z, Math.round(dmg * 0.72), 3, 0x22d3ee);
          }

          if (isHellfireGatling) {
            const splashR = 2.6;
            this.spawnFlashRing(hitX, hitZ, splashR, 0xf97316, 0.22);
            const splashDmg = Math.round(dmg * 0.52 * this.getBlastDamageMultiplier());
            for (let j = this.zombies.length - 1; j >= 0; j--) {
              const other = this.zombies[j];
              if (other.dying || other.id === hit.z.id) continue;
              const odx = other.x - hitX;
              const odz = other.z - hitZ;
              const od = Math.hypot(odx, odz) || 0.001;
              if (od <= splashR + other.radius) {
                other.burnTimer = Math.max(other.burnTimer, 2.0);
                other.burnDps = Math.max(other.burnDps, 18);
                other.lastHitWeaponId = state.id;
                this.damageZombie(other, splashDmg, false, odx / od, odz / od, 3.5, true);
              }
            }
          }

          if (isSingularityRailgun && !spawnedVortexThisShot) {
            spawnedVortexThisShot = true;
            const group = buildSingularityVortexMesh();
            group.position.set(hitX, 0.05, hitZ);
            this.scene.add(group);
            this.singularityVortices.push({
              group,
              x: hitX,
              z: hitZ,
              life: 2.3,
              tickTimer: 0.3,
              damage: Math.round(dmg * 0.35),
            });
          }

          if (isNapalmBioblaster && this.napalmZones.length < 10) {
            const mat = new THREE.MeshBasicMaterial({
              color: 0xf97316,
              transparent: true,
              opacity: 0.5,
              depthWrite: false,
            });
            const mesh = new THREE.Mesh(this.napalmGeo, mat);
            mesh.position.set(hitX, 0.035, hitZ);
            this.scene.add(mesh);
            this.napalmZones.push({
              mesh,
              mat,
              x: hitX,
              z: hitZ,
              life: 4.5,
              maxLife: 4.5,
              tickTimer: 0.2,
              damage: Math.round(dmg * 0.45),
            });
          }

          if (!hit.z.dying && this.hasPerk('storm_conductor')) {
            const isWet =
              this.weatherKind === 'rain' ||
              this.weatherKind === 'storm' ||
              this.mode === 'storm';
            if (Math.random() < (isWet ? 0.45 : 0.22)) {
              this.triggerChainLightning(hit.z, dmg, 1, 0x60a5fa);
            }
          }

          this.spawnDirectionalBloodBurst(
            hitX,
            0.95,
            hitZ,
            dirX,
            dirZ,
            isCrit ? 10 : 6,
            isCrit ? 7.2 : 5.6,
            true,
          );
          if (
            isCrit ||
            killed ||
            isDragonsBreath ||
            isRailSmg ||
            state.id === 'shotgun' ||
            state.id === 'autoshotgun' ||
            state.id === 'sniper' ||
            state.id === 'railgun' ||
            state.id === 'gauss_carbine'
          ) {
            this.spawnDirectionalBloodStreak(
              hit.z.x + dirX * (hit.z.radius + 0.45),
              hit.z.z + dirZ * (hit.z.radius + 0.45),
              angle,
              killed ? 1.45 : isCrit ? 1.25 : 0.9,
            );
          }
        }
      } else if (wallDist < range - 0.1) {
        this.spawnBurstParticles(endX, 0.85, endZ, 4, 0xfbbf24, 4.0);
        for (let o = this.runtimeObstacles.length - 1; o >= 0; o--) {
          const obs = this.runtimeObstacles[o];
          if (!obs.destructible || obs.hp <= 0) continue;
          if (
            Math.abs(endX - obs.x) <= obs.halfW + 0.18 &&
            Math.abs(endZ - obs.z) <= obs.halfD + 0.18
          ) {
            this.damageDestructiblePod(obs, Math.round(baseDamage * damageMult));
            break;
          }
        }
      }
    }

    if (
      killedAny &&
      !isMinigun &&
      (state.id === 'shotgun' ||
        state.id === 'autoshotgun' ||
        state.id === 'sniper' ||
        state.id === 'railgun' ||
        state.id === 'gauss_carbine')
    ) {
      this.hitstopTimer = 0.028;
    }

    // Auto reload if magazine hits 0 and reserve allows
    if (!freeFire && state.mag === 0 && canStartReload(state, magSize)) {
      this.triggerReload();
    }

    this.emitHudSnapshot(true);
  }

  private damageZombie(
    z: ActiveZombie,
    amount: number,
    isCrit: boolean,
    dirX: number,
    dirZ: number,
    knockback: number,
    armorBypass = false,
    dmgKindOverride?: DamageNumberKind,
    labelOverride?: string,
  ): boolean {
    if (z.dying) return false;

    // Boss Phase 2 invulnerable shield while Power Pylons stand
    if (
      z.kind === 'boss' &&
      z.bossPhase === 2 &&
      this.bossPylons.length > 0
    ) {
      this.sound.playArmorClang();
      this.spawnBurstParticles(z.x, 1.5, z.z, 5, 0x38bdf8, 5.0);
      this.floatingDamages.push({
        id: this.nextEntityId++,
        wx: z.x + (Math.random() - 0.5) * 0.4,
        wy: 2.9,
        wz: z.z,
        amount: 0,
        isCrit: false,
        blockedByArmor: true,
        kind: 'shield',
        label: 'SHIELD',
        age: 0,
        duration: 0.55,
      });
      return false;
    }

    if (armorBypass && z.kind === 'juggernaut' && z.juggernautArmorIntact) {
      z.juggernautArmorIntact = false;
      labelOverride = labelOverride ?? 'SHATTER';
      this.spawnBurstParticles(z.x, 1.2, z.z, 10, 0xf59e0b, 5.8);
      this.triggerContractEvent('juggernaut_shatter', 1);
    }

    const facingX = -Math.sin(z.facingYaw);
    const facingZ = -Math.cos(z.facingYaw);
    const masteryMult = getBestiaryMasteryMultiplier(
      z.kind,
      this.career.killsByEnemyType,
    );
    const lateArmor =
      getLateGameArmorRatio(this.wave) +
      (this.bloodMoonRemaining > 0 ? 0.25 : 0);
    let { finalDamage, blockedByArmor } = computeZombieHitDamage(
      Math.round(amount * masteryMult),
      z.kind,
      dirX,
      dirZ,
      facingX,
      facingZ,
      armorBypass,
      z.juggernautArmorIntact,
      lateArmor,
    );

    if (blockedByArmor && this.hasPerk('piercing_core')) {
      finalDamage = Math.round(finalDamage * 1.12);
    }

    // Floodlight Generators weaken Shadow Stalkers inside light cone
    if (z.kind === 'stalker') {
      for (let g = 0; g < this.generators.length; g++) {
        const gen = this.generators[g];
        if (
          gen.powered &&
          Math.hypot(z.x - gen.x, z.z - gen.z) <= 12.5
        ) {
          finalDamage = Math.round(finalDamage * 1.25);
          break;
        }
      }
    }

    const hitRear = dirX * facingX + dirZ * facingZ > 0.25;
    const isWeakpoint =
      z.kind === 'boss' && !blockedByArmor && (hitRear || isCrit);
    if (isWeakpoint) {
      finalDamage = Math.round(finalDamage * 1.35);
    }

    if (z.overshieldHp > 0) {
      const absorbed = Math.min(z.overshieldHp, finalDamage);
      z.overshieldHp -= absorbed;
      finalDamage = Math.max(0, finalDamage - absorbed);
    }

    z.hp -= finalDamage;
    if (this.stasisActiveTimer > 0) {
      this.stasisStoredDamage += finalDamage * 0.55;
    }
    z.hitFlashTimer = 0.065;
    z.revealTimer = Math.max(z.revealTimer, 0.85);
    const kbForce = knockback * (1 - z.knockbackResist) * (blockedByArmor ? 0.45 : 1);
    z.knockVx += dirX * kbForce;
    z.knockVz += dirZ * kbForce;

    // Phase-Blinker elite affix teleports closer when struck from long range
    if (
      z.hp > 0 &&
      z.affixes.includes('phase_blinker') &&
      z.specialCooldown <= 0
    ) {
      const pDist = Math.hypot(this.playerX - z.x, this.playerZ - z.z);
      if (pDist > 10.5) {
        const bdx = (this.playerX - z.x) / (pDist || 1);
        const bdz = (this.playerZ - z.z) / (pDist || 1);
        const blinkPos = resolveArenaCollisions(
          z.x + bdx * 4.8,
          z.z + bdz * 4.8,
          z.radius,
          this.getObstacles(),
          this.getHalfSize(),
        );
        this.spawnBurstParticles(z.x, 1.0, z.z, 10, 0xc084fc, 5.2);
        z.x = blinkPos.x;
        z.z = blinkPos.z;
        z.rig.root.position.set(z.x, 0, z.z);
        z.specialCooldown = 5.5;
        this.spawnBurstParticles(z.x, 1.0, z.z, 10, 0xc084fc, 5.2);
      }
    }

    this.ultimateCharge = gainUltimateCharge(
      this.ultimateCharge,
      finalDamage,
      z.hp <= 0,
    );

    if (blockedByArmor) {
      this.sound.playArmorClang();
      this.spawnBurstParticles(
        z.x + facingX * 0.68,
        1.05,
        z.z + facingZ * 0.68,
        6,
        0x7dd3fc,
        5.0,
      );
    }

    const numKind: DamageNumberKind =
      dmgKindOverride ??
      (isWeakpoint
        ? 'weakpoint'
        : blockedByArmor
          ? 'shield'
          : isCrit
            ? 'crit'
            : z.cryoTimer > 0 || z.cryoFreezeTimer > 0
              ? 'cryo'
              : 'normal');

    this.floatingDamages.push({
      id: this.nextEntityId++,
      wx: z.x + (Math.random() - 0.5) * 0.4,
      wy:
        z.kind === 'boss'
          ? 2.8
          : z.kind === 'brute' || z.kind === 'breacher' || z.kind === 'juggernaut'
            ? 2.1
            : 1.55,
      wz: z.z,
      amount: finalDamage,
      isCrit: isCrit && !blockedByArmor && !isWeakpoint,
      isWeakpoint,
      blockedByArmor,
      kind: numKind,
      label: labelOverride,
      age: 0,
      duration: 0.65,
    });

    if (z.hp <= 0) {
      z.dying = true;
      z.deathTimer = z.kind === 'boss' ? 0.55 : 0.35;
      z.rig.hpBarGroup.visible = false;
      if (z.rig.telegraphRing) {
        z.rig.telegraphRing.visible = false;
      }
      if (z.rig.telegraphLine) {
        z.rig.telegraphLine.visible = false;
      }
      if (
        z.kind !== 'boss' &&
        z.kind !== 'crawler' &&
        z.kind !== 'necromancer'
      ) {
        this.recentCorpses.push({ kind: z.kind, x: z.x, z: z.z, age: 0 });
        if (this.recentCorpses.length > 18) this.recentCorpses.shift();
      }

      const baseScrapDrop =
        z.kind === 'boss'
          ? 12
          : z.affixes.length > 0
            ? 4
            : z.kind === 'crawler'
              ? 1
              : 2;
      const scrapMult =
        this.bloodMoonRemaining > 0 || this.mode === 'blackout' ? 2 : 1;
      const chipMods = computeChipModifiers(this.career.equippedChips);
      this.inRunScrap += Math.max(
        1,
        Math.round(baseScrapDrop * scrapMult * (1 + chipMods.scrapMultBonus)),
      );

      this.kills += 1;
      this.killsTowardNextUp += 1;
      if (this.killsTowardNextUp >= KILLS_PER_UPGRADE_POINT) {
        this.killsTowardNextUp -= KILLS_PER_UPGRADE_POINT;
        this.upgradePoints += 1;
      }

      const comboRes = registerComboKill(this.comboState);
      this.comboState = comboRes.next;
      if (comboRes.newCallout) {
        this.sound.playComboMilestone();
      }
      this.triggerContractEvent(
        'reach_combo',
        Math.round(getComboMultiplier(this.comboState.count) * 10),
        true,
      );

      if (this.hasCursedPerk('cursed_bloodthirst')) {
        this.hp = Math.min(this.maxHp, this.hp + 3);
      }
      if (chipMods.healOnKillBonus > 0) {
        this.hp = Math.min(this.maxHp, this.hp + chipMods.healOnKillBonus);
        this.ghostHp = Math.max(this.ghostHp, this.hp);
      }

      const activeClassSpec = CLASS_SPECS[this.career.selectedClass];
      if (
        activeClassSpec.closeKillOvershield &&
        (this.activeWeapon === 'pulse_katana' ||
          Math.hypot(z.x - this.playerX, z.z - this.playerZ) <= 4.6)
      ) {
        this.addOvershield(activeClassSpec.closeKillOvershield);
      }
      if (
        activeClassSpec.thrallSummonChance &&
        this.friendlyThralls.length < 8 &&
        Math.random() < activeClassSpec.thrallSummonChance
      ) {
        this.spawnFriendlyThrall(z.x, z.z, false);
        this.sound.playThrallSummon();
      }

      if (this.hasPerk('vampiric_rounds')) {
        this.vampiricKillCounter += 1;
        if (this.vampiricKillCounter >= 5) {
          this.vampiricKillCounter -= 5;
          const heal = Math.max(2, Math.round(this.maxHp * 0.02));
          this.hp = Math.min(this.maxHp, this.hp + heal);
          this.spawnBurstParticles(this.playerX, 0.9, this.playerZ, 8, 0x22c55e, 3.8);
        }
      }

      // Career, Weapon Mastery Camo & Bestiary kill tracking (excluded in Sandbox)
      if (!this.isSandbox()) {
        this.career.totalKills += 1;
        this.career.killsByEnemyType[z.kind] =
          (this.career.killsByEnemyType[z.kind] ?? 0) + 1;

        if (z.lastHitWeaponId) {
          const wid = z.lastHitWeaponId;
          const prevKills = this.career.killsByWeapon?.[wid] ?? 0;
          const prevCamo = getHighestUnlockedCamo(prevKills);
          const nextKills = prevKills + 1;
          this.career.killsByWeapon[wid] = nextKills;
          const nextCamo = getHighestUnlockedCamo(nextKills);
          if (nextCamo !== prevCamo) {
            this.career.equippedCamos = {
              ...this.career.equippedCamos,
              [wid]: nextCamo,
            };
            if (wid === this.activeWeapon) {
              this.syncPlayerWeaponVisibility();
            }
            this.pickupToast = `CAMO UNLOCKED · ${WEAPON_SPECS[wid].shortCode} ${WEAPON_CAMO_SPECS[nextCamo].name.toUpperCase()}`;
            this.pickupToastTimer = 2.8;
            this.sound.playContractClaim();
          }
          if (
            wid === 'smg' ||
            wid === 'rifle' ||
            wid === 'twin9' ||
            wid === 'cryo_carbine'
          ) {
            this.triggerContractEvent('rifle_smg_kill', 1, true);
          }
        }
        if (z.affixes.includes('emp_jammer')) {
          this.triggerContractEvent('emp_elite_kill', 1, true);
        }
      }

      if (z.kind === 'boss') {
        this.bossesKilledInRun += 1;
        if (!this.isSandbox()) {
          this.career.bossesKilled += 1;
          this.triggerContractEvent('boss_kill', 1, true);
        }
        this.upgradePoints += BOSS_KILL_UP_BONUS;
        this.trauma = Math.min(1.0, this.trauma + 0.7);
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.042);
        this.bossKillCamTimer = 1.55;
        this.bossKillCamX = z.x;
        this.bossKillCamZ = z.z;
        this.sound.playBossKillCam();
        this.spawnFlashRing(z.x, z.z, 8.5, 0xfbbf24, 0.55);
        this.pickupToast = `BOSS DEFEATED · +${BOSS_KILL_UP_BONUS} UP`;
        this.pickupToastTimer = 2.6;
        this.spawnDirectionalBloodBurst(z.x, 1.2, z.z, dirX, dirZ, 28, 8.6, true);
      } else {
        this.spawnDirectionalBloodBurst(
          z.x,
          0.9,
          z.z,
          dirX,
          dirZ,
          16,
          6.8,
          true,
        );
      }

      // Absolute Zero Beam frost shatter nova on frozen kill
      if (z.cryoFreezeTimer > 0 && this.hasEvolution('absolute_zero')) {
        const shatterR = 4.6;
        this.sound.playCryoShatter();
        this.spawnFlashRing(z.x, z.z, shatterR, 0x22d3ee, 0.34);
        this.spawnBurstParticles(z.x, 0.9, z.z, 20, 0x67e8f9, 8.0);
        const shatterDmg = Math.round(115 * this.getEffectiveDamageMultiplier());
        for (let j = this.zombies.length - 1; j >= 0; j--) {
          const other = this.zombies[j];
          if (other.dying || other.id === z.id) continue;
          const odx = other.x - z.x;
          const odz = other.z - z.z;
          const od = Math.hypot(odx, odz) || 0.001;
          if (od <= shatterR + other.radius) {
            other.cryoTimer = Math.max(other.cryoTimer, 3.0);
            this.damageZombie(
              other,
              shatterDmg,
              false,
              odx / od,
              odz / od,
              6.0,
              true,
              'cryo',
            );
          }
        }
      }

      // Volatile Bomber death blast damages surrounding enemies!
      if (z.kind === 'bomber') {
        const blastR = 4.4;
        this.sound.playBomberExplosion();
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.025);
        this.trauma = Math.min(1.0, this.trauma + 0.5);
        this.spawnFlashRing(z.x, z.z, blastR, 0xf97316, 0.34);
        this.spawnBurstParticles(z.x, 0.75, z.z, 22, 0xf97316, 8.5);
        const splashDmg = Math.round(145 * Math.max(1, this.wavePlan.hpMultiplier * 0.6));
        for (let j = this.zombies.length - 1; j >= 0; j--) {
          const other = this.zombies[j];
          if (other.dying || other.id === z.id) continue;
          const odx = other.x - z.x;
          const odz = other.z - z.z;
          const od = Math.hypot(odx, odz) || 0.001;
          if (od <= blastR + other.radius) {
            this.damageZombie(
              other,
              splashDmg,
              true,
              odx / od,
              odz / od,
              8.0,
              true,
            );
          }
        }
        const pdx = this.playerX - z.x;
        const pdz = this.playerZ - z.z;
        const pDist = Math.hypot(pdx, pdz) || 0.001;
        if (pDist <= 2.6 + PLAYER_RADIUS) {
          this.damagePlayer(z.damage * 0.85, pdx / pDist, pdz / pDist);
        }
      } else if (
        this.dailyMutator === 'volatile_horde' &&
        z.kind !== 'boss' &&
        this.rand() < 0.35
      ) {
        this.spawnAcidPuddle(z.x, z.z, 12);
      }

      const modeMult =
        (this.mode === 'blackout' ? 2 : this.dailyMutator === 'acid_rain' ? 1.25 : 1) *
        (this.bloodMoonRemaining > 0 ? 2 : 1);
      const comboMult = getComboMultiplier(this.comboState.count);
      const threatMods = getThreatModifiers(this.activeThreatLevel);
      this.score += Math.round(
        z.scoreValue * modeMult * comboMult * threatMods.scoreMultiplier,
      );
      this.updateNextRivalTracking(true);
      if (!this.isSandbox()) {
        this.career.bestScore = Math.max(
          this.career.bestScore,
          Math.round(this.score),
        );
        if (this.score > this.highScore) {
          this.highScore = saveHighScore(this.score);
          this.isNewHighScore = true;
        }
        this.checkCareerSkinUnlocks();
        this.career = saveCareerStats(this.career);
        this.callbacks.onCareerUpdate?.(this.career);
      }

      this.sound.playKill();
      this.spawnBloodDecal(
        z.x,
        z.z,
        z.kind === 'boss'
          ? 2.5
          : z.kind === 'brute' || z.kind === 'breacher'
            ? 1.65
            : 1.15,
      );

      const dropKind = rollCrateDrop(z.kind, this.hp / this.maxHp, () => this.rand());
      if (dropKind) {
        this.spawnPickup(dropKind, z.x, z.z);
      }
      return true;
    }

    z.rig.hpBarGroup.visible = true;
    z.rig.hpBarFill.scale.x = Math.max(0.04, z.hp / z.maxHp);

    if (!blockedByArmor) {
      this.sound.playHit(
        z.kind === 'brute' || z.kind === 'boss' || z.kind === 'breacher',
      );
    }
    return false;
  }

  private spawnPickup(kind: CrateKind, x: number, z: number): void {
    const resolved = resolveArenaCollisions(
      x,
      z,
      0.55,
      this.getObstacles(),
      this.getHalfSize(),
    );
    const mesh = buildPickupCrate(kind, this.shadowTex);
    mesh.position.set(resolved.x, 0, resolved.z);
    this.scene.add(mesh);
    this.pickups.push({
      id: this.nextEntityId++,
      kind,
      mesh,
      x: resolved.x,
      z: resolved.z,
      age: 0,
      life: 18,
    });
  }

  private advanceToNextWave(): void {
    this.wave += 1;
    if (!this.isSandbox()) {
      this.career.bestWave = Math.max(this.career.bestWave, this.wave);
      this.checkCareerSkinUnlocks();
      this.career = saveCareerStats(this.career);
      this.callbacks.onCareerUpdate?.(this.career);
    }

    const unlocked = unlockWeaponsForWave(this.weapons, this.wave, (id) =>
      this.getWeaponMagSize(id),
    );
    if (unlocked.length > 0) {
      const spec = WEAPON_SPECS[unlocked[0]];
      this.activeWeapon = unlocked[0];
      this.syncPlayerWeaponVisibility();
      this.isReloading = false;
      this.pickupToast = `UNLOCKED ${spec.name.toUpperCase()}`;
      this.pickupToastTimer = 2.6;
    }

    this.wavePlan = this.buildCurrentWavePlan(this.wave);
    const chipMods = computeChipModifiers(this.career.equippedChips);
    if (chipMods.waveStartOvershield > 0) {
      this.overshield = Math.min(
        this.getMaxOvershield(),
        Math.max(this.overshield, chipMods.waveStartOvershield),
      );
    }
    this.spawnTimer = 0.5;
    this.waveEventTriggeredThisWave = false;
    this.waveEventTriggerTimer = 5.5 + this.rand() * 3.5;

    // Respawn barrels & cryo canisters every 3 waves
    this.wavesSincePropRespawn += 1;
    if (this.wavesSincePropRespawn >= 3) {
      this.wavesSincePropRespawn = 0;
      for (const b of this.barrels) {
        if (!b.active && Math.hypot(this.playerX - b.x, this.playerZ - b.z) > 1.8) {
          b.active = true;
          b.respawnTimer = 0;
          b.rig.root.visible = true;
          this.spawnBurstParticles(b.x, 0.4, b.z, 8, 0xef4444, 3.6);
        }
      }
      for (const c of this.cryoCanisters) {
        if (!c.active && Math.hypot(this.playerX - c.x, this.playerZ - c.z) > 1.8) {
          c.active = true;
          c.respawnTimer = 0;
          c.root.visible = true;
          this.spawnBurstParticles(c.x, 0.4, c.z, 8, 0x38bdf8, 3.6);
        }
      }
    }

    const odTier = getOverdriveTier(this.wave);
    const odLabel = odTier > 0 ? ` · OVERDRIVE TIER ${odTier}` : '';
    this.waveBanner = isBossWaveNumber(this.wave, this.mode)
      ? `BOSS WAVE ${this.wave} · ${getBossTitle(this.wave)}`
      : `WAVE ${this.wave} INCOMING${odLabel}`;
    this.waveBannerTimer = 2.4;
    if (
      !this.weatherOverride &&
      this.career.selectedWeatherPreset === 'auto' &&
      isBossWaveNumber(this.wave, this.mode)
    ) {
      this.setWeatherKind('storm');
    }
    this.persistCurrentProgress(false);
    this.emitHudSnapshot(true);
  }

  private spawnBlackMarketDrone(): void {
    const pos = resolveArenaCollisions(
      0,
      -2.2,
      1.2,
      this.getObstacles(),
      this.getHalfSize(),
    );
    const rig = buildBlackMarketDroneRig(this.shadowTex);
    rig.root.position.set(pos.x, 0, pos.z);
    this.scene.add(rig.root);
    this.blackMarketDrone = {
      active: true,
      remaining: BLACK_MARKET_DURATION_SEC,
      x: pos.x,
      z: pos.z,
      rig,
      purchasedIds: [],
    };
    this.sound.playExtractionChopper();
    this.spawnFlashRing(pos.x, pos.z, 4.6, 0xf59e0b, 0.42);
    this.pickupToast = 'BLACK MARKET SUPPLY DRONE ON STATION (15s)';
    this.pickupToastTimer = 3.0;
    this.emitHudSnapshot(true);
  }

  private updateWaveSpawning(dt: number): void {
    if (this.isSandbox()) return;
    if (this.extractionZone && this.extractionZone.active) return;
    if (this.blackMarketDrone && this.blackMarketDrone.active) return;

    let aliveCount = 0;
    for (let i = 0; i < this.zombies.length; i++) {
      if (!this.zombies[i].dying) aliveCount++;
    }

    if (this.wavePlan.queue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && aliveCount < this.wavePlan.maxConcurrent) {
        const nextKind = this.wavePlan.queue.shift()!;
        this.spawnZombie(nextKind);
        this.spawnTimer = this.wavePlan.spawnInterval;
      }
      return;
    }

    // Check wave clear
    if (aliveCount === 0) {
      if (this.wavePauseTimer <= 0) {
        this.wavePauseTimer = 2.1;
        this.sound.playWaveClear();
        const waveUp = isBossWaveNumber(this.wave, this.mode)
          ? WAVE_CLEAR_UP_BOSS
          : WAVE_CLEAR_UP_REGULAR;
        this.upgradePoints += waveUp;

        if (this.mode === 'siege' && this.reactorCore) {
          const coreHeal = Math.round(this.reactorCore.maxHp * 0.15);
          this.reactorCore.hp = Math.min(
            this.reactorCore.maxHp,
            this.reactorCore.hp + coreHeal,
          );
          this.pickupToast = 'POWER CORE REPAIRED +15%';
          this.pickupToastTimer = 2.2;
        }
        if (this.mode === 'blackout' || this.mode === 'siege') {
          this.triggerContractEvent('blackout_siege_wave', 1);
        }

        const nextWave = this.wave + 1;
        const unlocked = unlockWeaponsForWave(this.weapons, nextWave, (id) =>
          this.getWeaponMagSize(id),
        );
        if (unlocked.length > 0) {
          const spec = WEAPON_SPECS[unlocked[0]];
          this.activeWeapon = unlocked[0];
          this.syncPlayerWeaponVisibility();
          this.isReloading = false;
          this.waveBanner = `WAVE ${this.wave} CLEARED · +${waveUp} UP · UNLOCKED ${spec.name.toUpperCase()}`;
        } else {
          this.waveBanner = `WAVE ${this.wave} CLEARED · +${waveUp} UP`;
        }
        if (!this.hasCursedPerk('cursed_bloodthirst') && this.hp < this.maxHp) {
          this.hp = Math.min(this.maxHp, this.hp + 8);
          this.ghostHp = Math.max(this.ghostHp, this.hp);
        }
        this.waveBannerTimer = 2.6;
        this.emitHudSnapshot(true);
      } else {
        this.wavePauseTimer -= dt;
        if (this.wavePauseTimer <= 0) {
          if (
            this.mode === 'extraction' &&
            isExtractionWave(this.wave) &&
            !this.extractionZone
          ) {
            const extPos = resolveArenaCollisions(
              0,
              0,
              1.0,
              this.getObstacles(),
              this.getHalfSize(),
            );
            const rig = buildExtractionZoneRig();
            rig.root.position.set(extPos.x, 0, extPos.z);
            this.scene.add(rig.root);
            this.extractionZone = {
              x: extPos.x,
              z: extPos.z,
              active: true,
              wavedOff: false,
              wave: this.wave,
              holdProgress: 0,
              root: rig.root,
              ringMat: rig.ringMat,
              chopper: rig.chopper,
              rotor: rig.rotor,
            };
            this.extractionPressureTimer = 3.5;
            this.sound.playExtractionChopper();
            this.waveBanner = `EXTRACTION CHOPPER ON STATION · HOLD PAD 20s (${getExtractionMultiplier(this.wave)}X SCRAP)`;
            this.waveBannerTimer = 3.2;
            this.emitHudSnapshot(true);
            return;
          }

          if (
            isBossWaveNumber(this.wave, this.mode) &&
            !this.isSandbox() &&
            this.blackMarketSpawnedWave !== this.wave
          ) {
            this.blackMarketSpawnedWave = this.wave;
            this.spawnBlackMarketDrone();
            return;
          }

          const shouldDraftPerk =
            this.wave % 2 === 0 ||
            this.wavePlan.isBossWave ||
            this.mode === 'boss_rush';
          if (shouldDraftPerk) {
            const draftRng =
              this.mode === 'daily' && this.dailyDateKey
                ? createSeededRng(
                    `nightfall-daily-${this.dailyDateKey}-perk-${this.perkDraftSeedCursor++}`,
                  )
                : Math.random;
            this.perkDraftChoices = rollPerkDraftChoices(
              this.ownedPerks,
              draftRng,
            );
            this.cursedDraftChoice = rollCursedPerkChoice(
              this.ownedCursedPerks,
              draftRng,
            );
            this.uiSimulationPaused = true;
            this.clearHeldInputs();
            this.persistCurrentProgress(true);
            this.emitHudSnapshot(true);
            return;
          }
          if (this.openWeaponDraftIfEligible()) {
            return;
          }
          this.advanceToNextWave();
        }
      }
    }
  }

  private spawnZombie(
    kind: ZombieKind,
    overridePos?: { x: number; z: number },
    forceElite = false,
  ): void {
    const spec = ZOMBIE_SPECS[kind];
    const rig = buildZombieRig(kind, this.shadowTex);
    const halfSize = this.getHalfSize();

    let sx = overridePos?.x ?? 0;
    let sz = overridePos?.z ?? 0;
    if (!overridePos) {
      for (let attempt = 0; attempt < 10; attempt++) {
        const edge = Math.floor(this.rand() * 4);
        const along = (this.rand() * 2 - 1) * (halfSize - 2.5);
        const bound = halfSize - 1.4;
        if (edge === 0) {
          sx = along;
          sz = -bound;
        } else if (edge === 1) {
          sx = along;
          sz = bound;
        } else if (edge === 2) {
          sx = -bound;
          sz = along;
        } else {
          sx = bound;
          sz = along;
        }
        if (this.arena === 'subway' && Math.abs(sz) < 3.2) continue;
        if (Math.hypot(sx - this.playerX, sz - this.playerZ) > 9.5) break;
      }
    }

    const pos = resolveArenaCollisions(
      sx,
      sz,
      spec.radius,
      this.getObstacles(),
      halfSize,
    );
    const initialYaw = Math.atan2(-(this.playerX - pos.x), -(this.playerZ - pos.z));
    rig.root.position.set(pos.x, 0, pos.z);
    rig.root.rotation.y = initialYaw;
    this.scene.add(rig.root);

    const forceEliteAll =
      forceElite ||
      (this.mode === 'weekly' && this.weeklyMutator === 'all_elite_nightmare');
    const threatMods = getThreatModifiers(this.activeThreatLevel);
    const affixes =
      kind !== 'boss' && kind !== 'crawler'
        ? rollEliteAffixes(
            this.wave,
            () => this.rand(),
            forceEliteAll,
            threatMods.eliteChanceBonus,
          )
        : [];
    const isElite = affixes.length > 0;
    if (isElite && rig.eliteRing && rig.eliteRingMat) {
      rig.eliteRing.visible = true;
      rig.eliteRingMat.color.setHex(ELITE_AFFIX_SPECS[affixes[0]].colorHex);
    }

    const bossCycleScale =
      kind === 'boss' ? getBossCycleHpMultiplier(this.wave) : 1;
    const eliteHpMult = isElite ? 1.55 : 1;
    const hp = Math.round(
      spec.maxHp * this.wavePlan.hpMultiplier * bossCycleScale * eliteHpMult,
    );
    this.zombies.push({
      id: this.nextEntityId++,
      kind,
      rig,
      x: pos.x,
      z: pos.z,
      vx: 0,
      vz: 0,
      knockVx: 0,
      knockVz: 0,
      facingYaw: initialYaw,
      hp,
      maxHp: hp,
      speed: spec.speed * this.wavePlan.speedMultiplier * (isElite ? 1.12 : 1),
      radius: spec.radius,
      damage: spec.damage * this.wavePlan.damageMultiplier * (isElite ? 1.18 : 1),
      attackRange: spec.attackRange,
      attackWindup: spec.attackWindup,
      attackCooldown: spec.attackCooldown,
      knockbackResist: spec.knockbackResist,
      scoreValue: Math.round(spec.scoreValue * (isElite ? 1.8 : 1)),
      weaveSeed: Math.random() * Math.PI * 2,
      flankSide: Math.random() < 0.5 ? -1 : 1,
      hitFlashTimer: 0,
      windupTimer: 0,
      isWindingUp: false,
      cooldownTimer: 0,
      rangedCooldown: kind === 'boss' ? getBossRangedCooldown(this.wave) : 0,
      stunTimer: 0,
      revealTimer: 0,
      wasRevealed: false,
      lungeTimer: 0,
      chargeCooldown:
        kind === 'breacher' || kind === 'juggernaut'
          ? 2.2 + Math.random() * 1.4
          : 0,
      chargeTimer: 0,
      chargePending: false,
      chargeDirX: 0,
      chargeDirZ: 0,
      acidTargetX: pos.x,
      acidTargetZ: pos.z,
      dying: false,
      deathTimer: 0,
      walkPhase: Math.random() * Math.PI * 2,
      lastStepIndex: 0,
      howlerBuffTimer: 0,
      howlerCooldown: kind === 'howler' ? 1.8 + Math.random() * 1.2 : 0,
      cryoTimer: 0,
      cryoFreezeTimer: 0,
      burnTimer: 0,
      burnDps: 0,
      phase2Triggered: false,
      bossSlamCooldown: kind === 'boss' ? 4.8 : 0,
      affixes,
      juggernautArmorIntact: true,
      ccImmunityTimer: 0,
      overshieldHp: 0,
      specialCooldown:
        kind === 'necromancer'
          ? 4.0
          : kind === 'matriarch'
            ? 4.8
            : kind === 'ravager'
              ? 3.0
              : 0,
      fallingTimer: 0,
      bossPhase: 1,
      p2Spawned: false,
      p3Spawned: false,
      sweepTimer: 0,
      sweepAngle: 0,
    });

    if (kind === 'boss') {
      this.sound.playBossSpawn();
      this.waveBanner = `BOSS INCOMING · ${getBossTitle(this.wave)}`;
      this.waveBannerTimer = 2.6;
      this.trauma = Math.min(1.0, this.trauma + 0.45);
      this.emitHudSnapshot(true);
    }
  }

  private updateZombies(dt: number): void {
    const obstacles = this.getObstacles();
    const halfSize = this.getHalfSize();
    const uvOverdrive = this.hasPerk('uv_overdrive');
    const reconSlow =
      this.career.selectedClass === 'recon' && this.ultimateActiveTimer > 0;
    const enemyOverclockMult = this.hasCursedPerk('cursed_overclocked_legs')
      ? 1.25
      : 1;
    const bloodMoonSpeedMult = this.bloodMoonRemaining > 0 ? 1.3 : 1;
    const openDropEdges = Boolean(ARENA_SPECS[this.arena].hasOpenDropEdges);
    const coneRange =
      14.5 *
      CLASS_SPECS[this.career.selectedClass].flashlightConeMult *
      (uvOverdrive ? 1.32 : 1);
    const coneHalf = (Math.PI / 4.8) * (uvOverdrive ? 1.25 : 1);

    // Age corpses for Necromancer raises
    for (let c = this.recentCorpses.length - 1; c >= 0; c--) {
      this.recentCorpses[c].age += dt;
      if (this.recentCorpses[c].age > 24) {
        this.recentCorpses.splice(c, 1);
      }
    }

    // Attack token pool: cap concurrent active windup attackers at 5
    let activeAttackers = 0;
    for (let i = 0; i < this.zombies.length; i++) {
      if (this.zombies[i].isWindingUp) activeAttackers++;
    }
    let empJammerActive = false;

    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];

      // Neon Rooftop open-edge abyss fall animation & instant kill reward
      if (z.fallingTimer > 0) {
        z.fallingTimer -= dt;
        z.rig.root.position.y -= dt * 16;
        z.rig.root.rotation.x += dt * 5.2;
        const s = Math.max(0.05, z.fallingTimer / 0.55);
        z.rig.root.scale.setScalar(s);
        if (z.fallingTimer <= 0) {
          this.kills += 1;
          this.killsTowardNextUp += 1;
          if (this.killsTowardNextUp >= KILLS_PER_UPGRADE_POINT) {
            this.killsTowardNextUp -= KILLS_PER_UPGRADE_POINT;
            this.upgradePoints += 1;
          }
          const comboRes = registerComboKill(this.comboState);
          this.comboState = comboRes.next;
          const modeMult =
            (this.mode === 'blackout'
              ? 2
              : this.dailyMutator === 'acid_rain'
                ? 1.25
                : 1) * (this.bloodMoonRemaining > 0 ? 2 : 1);
          const comboMult = getComboMultiplier(this.comboState.count);
          this.score += Math.round(z.scoreValue * 1.25 * modeMult * comboMult);
          this.updateNextRivalTracking(true);
          this.inRunScrap +=
            (z.affixes.length > 0 ? 5 : 3) *
            (this.bloodMoonRemaining > 0 || this.mode === 'blackout' ? 2 : 1);
          if (!this.isSandbox()) {
            this.career.totalKills += 1;
            this.career.killsByEnemyType[z.kind] =
              (this.career.killsByEnemyType[z.kind] ?? 0) + 1;
            this.career.bestScore = Math.max(
              this.career.bestScore,
              Math.round(this.score),
            );
            if (this.score > this.highScore) {
              this.highScore = saveHighScore(this.score);
              this.isNewHighScore = true;
            }
            this.career = saveCareerStats(this.career);
            this.callbacks.onCareerUpdate?.(this.career);
          }
          this.sound.playKill();
          this.scene.remove(z.rig.root);
          this.zombies.splice(i, 1);
        }
        continue;
      }

      const wasHardCc = z.stunTimer > 0 || z.cryoFreezeTimer > 0;
      if (z.stunTimer > 0) z.stunTimer = Math.max(0, z.stunTimer - dt);
      if (z.revealTimer > 0) z.revealTimer = Math.max(0, z.revealTimer - dt);
      if (z.lungeTimer > 0) z.lungeTimer = Math.max(0, z.lungeTimer - dt);
      if (z.howlerBuffTimer > 0) z.howlerBuffTimer = Math.max(0, z.howlerBuffTimer - dt);
      if (z.cryoTimer > 0) z.cryoTimer = Math.max(0, z.cryoTimer - dt);
      if (z.cryoFreezeTimer > 0) z.cryoFreezeTimer = Math.max(0, z.cryoFreezeTimer - dt);
      if (wasHardCc && z.stunTimer <= 0 && z.cryoFreezeTimer <= 0) {
        z.ccImmunityTimer = CC_IMMUNITY_DURATION_SEC;
      }
      if (z.ccImmunityTimer > 0) z.ccImmunityTimer = Math.max(0, z.ccImmunityTimer - dt);
      if (z.specialCooldown > 0) z.specialCooldown = Math.max(0, z.specialCooldown - dt);
      if (z.bossSlamCooldown > 0) z.bossSlamCooldown = Math.max(0, z.bossSlamCooldown - dt);
      if (z.chargeCooldown > 0) {
        z.chargeCooldown = Math.max(0, z.chargeCooldown - dt);
      }
      if (z.chargeTimer > 0) {
        z.chargeTimer = Math.max(0, z.chargeTimer - dt);
      }

      if (
        !z.dying &&
        z.affixes.includes('emp_jammer') &&
        Math.hypot(this.playerX - z.x, this.playerZ - z.z) <= 10.0
      ) {
        empJammerActive = true;
      }

      // Hit flash, stun, freeze, cryo, or incendiary burn visuals
      if (z.hitFlashTimer > 0) {
        z.hitFlashTimer -= dt;
        const flashOn = z.hitFlashTimer > 0;
        for (const mat of z.rig.hitFlashMaterials) {
          mat.emissive.setHex(flashOn ? 0xffffff : 0x000000);
          mat.emissiveIntensity = flashOn ? 0.85 : 0;
        }
      } else if (z.cryoFreezeTimer > 0) {
        for (const mat of z.rig.hitFlashMaterials) {
          mat.emissive.setHex(0x22d3ee);
          mat.emissiveIntensity = 0.65;
        }
      } else if (z.stunTimer > 0) {
        const pulse = 0.28 + 0.18 * Math.sin(this.lastTimestamp * 0.018);
        for (const mat of z.rig.hitFlashMaterials) {
          mat.emissive.setHex(0x7dd3fc);
          mat.emissiveIntensity = pulse;
        }
      } else if (z.burnTimer > 0) {
        for (const mat of z.rig.hitFlashMaterials) {
          mat.emissive.setHex(0xf97316);
          mat.emissiveIntensity = 0.35;
        }
      } else if (z.cryoTimer > 0) {
        for (const mat of z.rig.hitFlashMaterials) {
          mat.emissive.setHex(0x38bdf8);
          mat.emissiveIntensity = 0.25;
        }
      } else if (z.howlerBuffTimer > 0) {
        for (const mat of z.rig.hitFlashMaterials) {
          mat.emissive.setHex(0xfbbf24);
          mat.emissiveIntensity = 0.22;
        }
      }

      // KO topple transition
      if (z.dying) {
        z.deathTimer -= dt;
        const p = 1 - Math.max(0, z.deathTimer / 0.35);
        z.rig.bodyGroup.rotation.x = -p * (Math.PI / 2);
        z.rig.bodyGroup.position.y = -p * 0.28;
        const s = 1 - p * 0.35;
        z.rig.root.scale.set(s, s, s);
        if (z.deathTimer <= 0) {
          this.scene.remove(z.rig.root);
          this.zombies.splice(i, 1);
        }
        continue;
      }

      // Chrono-Strider Stasis Singularity holds living infected in place
      if (this.stasisActiveTimer > 0) {
        for (const mat of z.rig.hitFlashMaterials) {
          mat.emissive.setHex(0x22d3ee);
          mat.emissiveIntensity = 0.55;
        }
        continue;
      }

      // Incendiary / Dragon's Breath burn DoT ticks cleanly every 0.5s
      if (z.burnTimer > 0 && z.burnDps > 0) {
        const prevBucket = Math.floor(z.burnTimer / 0.5);
        z.burnTimer = Math.max(0, z.burnTimer - dt);
        const nextBucket = Math.floor(z.burnTimer / 0.5);
        if (nextBucket !== prevBucket) {
          const tickDmg = Math.max(2, Math.round(z.burnDps * 0.5));
          const killedByBurn = this.damageZombie(z, tickDmg, false, 0, 1, 0, true);
          if (killedByBurn) continue;
        }
      }

      if (z.cooldownTimer > 0) {
        const berserkerRate =
          z.affixes.includes('berserker') && z.hp <= z.maxHp * 0.35 ? 1.5 : 1;
        z.cooldownTimer = Math.max(0, z.cooldownTimer - dt * berserkerRate);
      }

      // 3-Phase Apex Boss Transitions (Phase 2 Shield + Pylons @65%, Phase 3 Enrage @30%)
      if (z.kind === 'boss') {
        const bossPhase = getBossPhaseForHp(z.hp, z.maxHp);
        if (bossPhase >= 2 && !z.p2Spawned) {
          z.p2Spawned = true;
          z.bossPhase = 2;
          z.phase2Triggered = true;
          applyBossPhase2Glow(z.rig);
          if (z.rig.bossShieldSphere) z.rig.bossShieldSphere.visible = true;
          this.sound.playBossPhase2Roar();
          this.trauma = Math.min(1.0, this.trauma + 0.55);
          this.waveBanner = `${getBossTitle(this.wave)} · PHASE 2 SHIELD PYLONS`;
          this.waveBannerTimer = 2.8;
          z.speed *= 1.18;
          z.rangedCooldown = Math.min(z.rangedCooldown, 0.7);
          this.spawnFlashRing(z.x, z.z, 6.2, 0x38bdf8, 0.42);
          this.spawnBurstParticles(z.x, 1.4, z.z, 26, 0x38bdf8, 8.8);

          // Spawn 2 destructible Boss Power Pylons
          for (const pxOffset of [-6.5, 6.5]) {
            const pPos = resolveArenaCollisions(
              z.x + pxOffset,
              Math.abs(z.z) > halfSize - 4 ? 0 : z.z,
              0.7,
              obstacles,
              halfSize,
            );
            const pylonRoot = buildBossPowerPylon(this.shadowTex);
            pylonRoot.position.set(pPos.x, 0, pPos.z);
            this.scene.add(pylonRoot);
            this.bossPylons.push({
              id: this.nextEntityId++,
              x: pPos.x,
              z: pPos.z,
              hp: Math.round(180 * this.wavePlan.hpMultiplier),
              maxHp: Math.round(180 * this.wavePlan.hpMultiplier),
              root: pylonRoot,
            });
          }
          // Spawn 2 forced-elite escorts
          this.spawnZombie('runner', { x: z.x + 2.2, z: z.z + 1.4 }, true);
          this.spawnZombie('ravager', { x: z.x - 2.2, z: z.z - 1.4 }, true);
          this.emitHudSnapshot(true);
        }
        if (bossPhase === 3 && !z.p3Spawned) {
          z.p3Spawned = true;
          z.bossPhase = 3;
          // Clear any surviving Phase 2 pylons & shield
          for (const pylon of this.bossPylons) {
            this.scene.remove(pylon.root);
            disposeObject3DTree(pylon.root);
          }
          this.bossPylons = [];
          if (z.rig.bossShieldSphere) z.rig.bossShieldSphere.visible = false;
          if (z.rig.bossCoreMat) {
            z.rig.bossCoreMat.color.setHex(0xef4444);
            z.rig.bossCoreMat.emissive.setHex(0xf43f5e);
            z.rig.bossCoreMat.emissiveIntensity = 3.2;
          }
          if (z.rig.bossAuraMat) {
            z.rig.bossAuraMat.color.setHex(0xef4444);
            z.rig.bossAuraMat.opacity = 0.85;
          }
          z.rig.bodyGroup.scale.set(1.16, 1.14, 1.16);
          z.speed *= 1.4;
          z.sweepTimer = 2.4;
          z.bossSlamCooldown = 1.6;
          this.sound.playBossPhase2Roar();
          this.trauma = Math.min(1.0, this.trauma + 0.72);
          this.waveBanner = `${getBossTitle(this.wave)} · PHASE 3 CRIMSON ENRAGE`;
          this.waveBannerTimer = 3.0;
          this.spawnFlashRing(z.x, z.z, 7.8, 0xef4444, 0.45);
          this.spawnBurstParticles(z.x, 1.5, z.z, 34, 0xef4444, 9.8);
          this.emitHudSnapshot(true);
        }
      }

      // Target selection: Decoy Flare, Chrono Holo-Decoy, Friendly Thralls, Siege Breaker trap priority, or Floodlight Generator
      let targetX = this.playerX;
      let targetZ = this.playerZ;
      let chasingDecoy = false;
      if (z.kind !== 'boss' && this.activeDecoys.length > 0) {
        const dec = this.activeDecoys[0];
        if (Math.hypot(dec.x - z.x, dec.z - z.z) <= GADGET_SPECS.decoy.radius) {
          targetX = dec.x;
          targetZ = dec.z;
          chasingDecoy = true;
        }
      }
      if (!chasingDecoy && z.kind !== 'boss' && this.holoDecoys.length > 0) {
        const hd = this.holoDecoys[0];
        if (Math.hypot(hd.x - z.x, hd.z - z.z) <= 8.5) {
          targetX = hd.x;
          targetZ = hd.z;
          chasingDecoy = true;
        }
      }
      if (!chasingDecoy && z.kind !== 'boss' && this.friendlyThralls.length > 0) {
        for (const th of this.friendlyThralls) {
          if (Math.hypot(th.x - z.x, th.z - z.z) <= 4.5) {
            targetX = th.x;
            targetZ = th.z;
            chasingDecoy = true;
            break;
          }
        }
      }

      let targetTurret: ActiveTurret | null = null;
      if (z.kind === 'siege_breaker' && !chasingDecoy) {
        let bestTDist = 14.5;
        for (const t of this.activeTurrets) {
          const td = Math.hypot(t.x - z.x, t.z - z.z);
          if (td < bestTDist) {
            bestTDist = td;
            targetTurret = t;
            targetX = t.x;
            targetZ = t.z;
          }
        }
        if (!targetTurret) {
          for (const tm of this.activeTripmines) {
            const td = Math.hypot(tm.x - z.x, tm.z - z.z);
            if (td < 12) {
              targetX = tm.x;
              targetZ = tm.z;
              break;
            }
          }
        }
      }

      let targetCore = false;
      if (
        this.mode === 'siege' &&
        this.reactorCore &&
        !chasingDecoy &&
        !targetTurret &&
        z.kind !== 'spitter' &&
        z.kind !== 'howler' &&
        z.kind !== 'necromancer'
      ) {
        const cDist = Math.hypot(
          this.reactorCore.x - z.x,
          this.reactorCore.z - z.z,
        );
        const pDist = Math.hypot(this.playerX - z.x, this.playerZ - z.z);
        if (
          z.kind === 'siege_breaker' ||
          z.kind === 'juggernaut' ||
          z.kind === 'walker' ||
          z.kind === 'brute' ||
          cDist <= pDist * 1.25
        ) {
          targetCore = true;
          targetX = this.reactorCore.x;
          targetZ = this.reactorCore.z;
        }
      }

      let targetGenerator: ActiveGenerator | null = null;
      if (
        !chasingDecoy &&
        !targetTurret &&
        !targetCore &&
        z.kind !== 'spitter' &&
        z.kind !== 'howler' &&
        z.kind !== 'necromancer'
      ) {
        const pDist = Math.hypot(this.playerX - z.x, this.playerZ - z.z);
        for (let g = 0; g < this.generators.length; g++) {
          const gen = this.generators[g];
          if (!gen.powered) continue;
          const gDist = Math.hypot(gen.x - z.x, gen.z - z.z);
          if (gDist < pDist * 0.8 && gDist < 7.5) {
            targetGenerator = gen;
            targetX = gen.x;
            targetZ = gen.z;
            break;
          }
        }
      }

      const dx = targetX - z.x;
      const dz = targetZ - z.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const toPlayerX = dx / dist;
      const toPlayerZ = dz / dist;

      // Shadow Stalker stealth reveal inside flashlight cone OR powered generator light + UV Overdrive burn
      if (z.kind === 'stalker' && z.rig.stalkerMaterials) {
        let inGenLight = false;
        if (!this.empActive) {
          for (let g = 0; g < this.generators.length; g++) {
            const gen = this.generators[g];
            if (gen.powered && Math.hypot(z.x - gen.x, z.z - gen.z) <= 12.5) {
              inGenLight = true;
              break;
            }
          }
        }
        const inFlashlightCone = isPointInFlashlightCone(
          this.playerX,
          this.playerZ,
          this.playerAimAngle,
          z.x,
          z.z,
          coneRange,
          coneHalf,
        );
        const inCone = z.revealTimer > 0 || z.stunTimer > 0 || inGenLight || inFlashlightCone;
        if (inCone && !z.wasRevealed) {
          this.sound.playStalkerHiss();
        }
        z.wasRevealed = inCone;
        const targetBodyAlpha = inCone ? 0.96 : 0.16;
        const targetEyeAlpha = inCone ? 1.0 : 0.42;
        const mats = z.rig.stalkerMaterials;
        for (let m = 0; m < mats.length; m++) {
          const mat = mats[m];
          const target = m === mats.length - 1 ? targetEyeAlpha : targetBodyAlpha;
          mat.opacity += (target - mat.opacity) * Math.min(1, dt * 10);
        }
        if (inFlashlightCone && uvOverdrive) {
          z.burnTimer = Math.max(z.burnTimer, 0.6);
          z.burnDps = Math.max(
            z.burnDps,
            Math.round(28 * this.getEffectiveDamageMultiplier()),
          );
        }
      }

      // Stunned or Frozen enemies hold position & decay knockback cleanly
      if (z.stunTimer > 0 || z.cryoFreezeTimer > 0) {
        z.x += z.knockVx * dt;
        z.z += z.knockVz * dt;
        z.knockVx *= Math.exp(-9.5 * dt);
        z.knockVz *= Math.exp(-9.5 * dt);
        const res = resolveArenaCollisions(z.x, z.z, z.radius, obstacles, halfSize);
        z.x = res.x;
        z.z = res.z;
        z.rig.root.position.set(z.x, 0, z.z);
        continue;
      }

      // Howler AoE speed-buff shriek
      if (z.kind === 'howler') {
        z.howlerCooldown -= dt;
        if (z.howlerCooldown <= 0 && dist < 16) {
          z.howlerCooldown = 5.4;
          this.sound.playHowlerScream();
          this.spawnFlashRing(z.x, z.z, 7.2, 0xfbbf24, 0.45);
          for (let j = 0; j < this.zombies.length; j++) {
            const other = this.zombies[j];
            if (other.dying || other.id === z.id) continue;
            if (Math.hypot(other.x - z.x, other.z - z.z) <= 7.2) {
              other.howlerBuffTimer = Math.max(other.howlerBuffTimer, 4.2);
            }
          }
        }
      }

      // Necromancer corpse resurrection & dark bolt volley
      if (z.kind === 'necromancer' && !z.isWindingUp) {
        if (z.specialCooldown <= 0 && this.zombies.length < 30 && this.recentCorpses.length > 0) {
          let raised = 0;
          for (let c = this.recentCorpses.length - 1; c >= 0 && raised < 2; c--) {
            const corpse = this.recentCorpses[c];
            if (Math.hypot(corpse.x - z.x, corpse.z - z.z) <= 9.5) {
              this.recentCorpses.splice(c, 1);
              this.spawnZombie(corpse.kind, { x: corpse.x, z: corpse.z });
              const raisedZ = this.zombies[this.zombies.length - 1];
              if (raisedZ) {
                raisedZ.hp = Math.max(25, Math.round(raisedZ.maxHp * 0.45));
                raisedZ.maxHp = Math.max(raisedZ.hp, raisedZ.maxHp);
                raisedZ.overshieldHp = 35;
                raisedZ.rig.hpBarGroup.visible = true;
                raisedZ.rig.hpBarFill.scale.x = Math.max(0.05, raisedZ.hp / raisedZ.maxHp);
              }
              this.spawnFlashRing(corpse.x, corpse.z, 2.4, 0xc084fc, 0.34);
              raised++;
            }
          }
          if (raised > 0) {
            this.sound.playNecroRevive();
            z.specialCooldown = 7.2;
          }
        }
        z.rangedCooldown -= dt;
        if (z.rangedCooldown <= 0 && dist > 4.2 && dist < 15.5) {
          z.rangedCooldown = 3.2;
          const a = Math.atan2(this.playerZ - z.z, this.playerX - z.x);
          const pSpeed = 10.5 * getLateGameProjectileSpeedMult(this.wave);
          const mesh = new THREE.Mesh(this.bossProjGeo, this.bossProjMat);
          mesh.position.set(z.x, 1.25, z.z);
          this.scene.add(mesh);
          this.bossProjectiles.push({
            mesh,
            x: z.x,
            z: z.z,
            vx: Math.cos(a) * pSpeed,
            vz: Math.sin(a) * pSpeed,
            damage: z.damage * 0.85,
            life: 2.0,
          });
        }
      }

      // Matriarch Brood Mother Crawler spawns
      if (z.kind === 'matriarch' && z.specialCooldown <= 0 && this.zombies.length < 28) {
        z.specialCooldown = 8.4;
        this.spawnFlashRing(z.x, z.z, 2.8, 0x10b981, 0.34);
        this.spawnBurstParticles(z.x, 0.7, z.z, 12, 0x34d399, 5.5);
        this.spawnZombie('crawler', { x: z.x + 1.1, z: z.z + 0.8 });
        this.spawnZombie('crawler', { x: z.x - 1.1, z: z.z - 0.8 });
      }

      // Movement policy per zombie archetype (with smart flanking)
      let desiredX = toPlayerX;
      let desiredZ = toPlayerZ;
      let moveSpeedMult = 1.0;

      if (z.kind === 'walker' || z.kind === 'crawler') {
        const perpX = -toPlayerZ;
        const perpZ = toPlayerX;
        const weave = Math.sin(z.walkPhase * 0.45 + z.weaveSeed) * 0.34;
        desiredX += perpX * weave;
        desiredZ += perpZ * weave;
      } else if (z.kind === 'runner' || z.kind === 'stalker' || z.kind === 'ravager') {
        const flank = computeFlankingVector(
          targetX,
          targetZ,
          z.x,
          z.z,
          z.flankSide,
          z.kind === 'ravager' ? 0.72 : 0.56,
        );
        desiredX = flank.dirX;
        desiredZ = flank.dirZ;
        if (z.kind === 'stalker') {
          if (dist <= 5.0 && z.lungeTimer <= 0 && z.cooldownTimer <= 0 && dist > 1.8) {
            z.lungeTimer = 0.45;
            this.sound.playStalkerLunge();
          }
          if (z.lungeTimer > 0) moveSpeedMult = 1.62;
        } else if (z.kind === 'ravager' && dist > 3.2 && dist < 12.0) {
          // Ravager dodges sideways when player aims directly at it
          const aimX = -Math.sin(this.playerAimAngle);
          const aimZ = -Math.cos(this.playerAimAngle);
          const alignDot = (-toPlayerX) * aimX + (-toPlayerZ) * aimZ;
          if (alignDot > 0.88 && z.specialCooldown <= 0) {
            z.specialCooldown = 2.6;
            z.flankSide = -z.flankSide;
            z.lungeTimer = 0.36;
          }
          if (z.lungeTimer > 0) moveSpeedMult = 1.52;
        }
      } else if (z.kind === 'spitter' || z.kind === 'howler' || z.kind === 'necromancer') {
        if (dist < 6.0) {
          desiredX = -toPlayerX;
          desiredZ = -toPlayerZ;
          moveSpeedMult = 0.75;
        } else if (dist < 10.5) {
          desiredX = -toPlayerZ * z.flankSide;
          desiredZ = toPlayerX * z.flankSide;
          moveSpeedMult = 0.68;
        }
      } else if ((z.kind === 'breacher' || z.kind === 'juggernaut') && z.chargeTimer > 0) {
        desiredX = z.chargeDirX;
        desiredZ = z.chargeDirZ;
        moveSpeedMult = z.kind === 'juggernaut' ? 2.1 : 2.3;
        // Juggernaut charge smashes mines/tripwires in its path
        if (z.kind === 'juggernaut') {
          for (let m = this.activeMines.length - 1; m >= 0; m--) {
            if (Math.hypot(this.activeMines[m].x - z.x, this.activeMines[m].z - z.z) < 1.5) {
              this.scene.remove(this.activeMines[m].rig.root);
              this.activeMines.splice(m, 1);
            }
          }
          for (let w = this.activeWires.length - 1; w >= 0; w--) {
            if (Math.hypot(this.activeWires[w].x - z.x, this.activeWires[w].z - z.z) < 1.8) {
              this.scene.remove(this.activeWires[w].root);
              this.activeWires.splice(w, 1);
            }
          }
        }
      }

      if (z.cryoTimer > 0) moveSpeedMult *= 0.7;
      if (z.howlerBuffTimer > 0) moveSpeedMult *= 1.35;
      if (reconSlow) moveSpeedMult *= 0.35;
      if (z.affixes.includes('berserker') && z.hp <= z.maxHp * 0.35) {
        moveSpeedMult *= 1.5;
      }
      moveSpeedMult *= enemyOverclockMult * bloodMoonSpeedMult;
      if (z.kind !== 'ravager') {
        for (let w = 0; w < this.activeWires.length; w++) {
          const wire = this.activeWires[w];
          if (Math.hypot(z.x - wire.x, z.z - wire.z) <= GADGET_SPECS.wire.radius) {
            moveSpeedMult *= 0.5;
            break;
          }
        }
      }

      const dLen = Math.hypot(desiredX, desiredZ) || 1;
      desiredX /= dLen;
      desiredZ /= dLen;

      // Boss ranged plasma barrage, Phase 2 shock slam & Phase 3 sweeping barrage / mortars
      if (z.kind === 'boss' && !z.isWindingUp) {
        z.rangedCooldown -= dt;
        const pDist = Math.hypot(this.playerX - z.x, this.playerZ - z.z);
        if (z.rangedCooldown <= 0 && pDist > 3.6 && pDist < 18.5) {
          this.fireBossBarrage(
            z.x,
            z.z,
            Math.atan2(this.playerZ - z.z, this.playerX - z.x),
          );
          z.rangedCooldown =
            getBossRangedCooldown(this.wave) *
            (z.bossPhase === 3 ? 0.62 : z.bossPhase === 2 ? 0.78 : 1);
        }
        if (z.bossPhase === 3) {
          z.sweepTimer -= dt;
          if (z.sweepTimer <= 0) {
            z.sweepTimer = 4.5;
            const aimA = Math.atan2(this.playerZ - z.z, this.playerX - z.x);
            const pSpeed = 13.5 * getLateGameProjectileSpeedMult(this.wave);
            this.sound.playBossBarrage();
            for (const off of [-0.5, -0.25, 0, 0.25, 0.5]) {
              const mesh = new THREE.Mesh(this.bossProjGeo, this.bossProjMat);
              mesh.position.set(z.x, 1.35, z.z);
              this.scene.add(mesh);
              this.bossProjectiles.push({
                mesh,
                x: z.x,
                z: z.z,
                vx: Math.cos(aimA + off) * pSpeed,
                vz: Math.sin(aimA + off) * pSpeed,
                damage: 22 * this.wavePlan.damageMultiplier,
                life: 2.3,
              });
            }
            const ringRig = buildMortarTargetRing(2.8);
            const mPos = resolveArenaCollisions(
              this.playerX + (this.rand() - 0.5) * 3.0,
              this.playerZ + (this.rand() - 0.5) * 3.0,
              0.5,
              obstacles,
              halfSize - 1,
            );
            ringRig.group.position.set(mPos.x, 0.04, mPos.z);
            this.scene.add(ringRig.group);
            this.bossMortars.push({
              group: ringRig.group,
              fillMat: ringRig.fillMat,
              x: mPos.x,
              z: mPos.z,
              age: 0,
              duration: 1.55,
              damage: 28 * this.wavePlan.damageMultiplier,
            });
          }
        }
        if (z.phase2Triggered && z.bossSlamCooldown <= 0 && pDist < 7.2) {
          z.bossSlamCooldown = z.bossPhase === 3 ? 4.2 : 5.4;
          this.spawnFlashRing(z.x, z.z, 5.2, 0xf43f5e, 0.36);
          this.spawnBurstParticles(z.x, 0.4, z.z, 18, 0xf97316, 7.6);
          this.trauma = Math.min(1.0, this.trauma + 0.4);
          this.sound.playBruteTelegraph();
          if (pDist <= 4.8) {
            const px = (this.playerX - z.x) / (pDist || 1);
            const pz = (this.playerZ - z.z) / (pDist || 1);
            this.damagePlayer(z.damage * 0.8, px, pz);
          }
          if (this.zombies.length < 16) {
            this.spawnZombie('runner', { x: z.x + 1.8, z: z.z - 1.4 });
          }
        }
      }

      // Attack windup & telegraph check (melee, Breacher/Juggernaut charge, or Acid Spitter ranged glob)
      if (z.isWindingUp) {
        z.windupTimer -= dt;
        const denom = z.chargePending ? 0.45 : z.attackWindup;
        const prog = 1 - Math.max(0, z.windupTimer / denom);
        if (z.kind === 'spitter') {
          const spitDx = z.acidTargetX - z.x;
          const spitDz = z.acidTargetZ - z.z;
          const spitDist = Math.max(1.2, Math.hypot(spitDx, spitDz));
          if (z.rig.telegraphRing) {
            z.rig.telegraphRing.visible = true;
            z.rig.telegraphRing.position.set(0, 0.045, -spitDist);
            z.rig.telegraphRing.scale.setScalar(0.65 + prog * 0.48);
            (z.rig.telegraphRing.material as THREE.MeshBasicMaterial).opacity =
              0.38 + prog * 0.52;
          }
          if (z.rig.telegraphLine) {
            z.rig.telegraphLine.visible = true;
            z.rig.telegraphLine.scale.set(1, 1, spitDist);
            (z.rig.telegraphLine.material as THREE.MeshBasicMaterial).opacity =
              0.42 + prog * 0.45;
          }
          if (z.windupTimer <= 0) {
            z.isWindingUp = false;
            z.cooldownTimer = z.attackCooldown;
            if (z.rig.telegraphRing) z.rig.telegraphRing.visible = false;
            if (z.rig.telegraphLine) z.rig.telegraphLine.visible = false;
            this.spawnAcidProjectile(
              z.x,
              z.z,
              z.acidTargetX,
              z.acidTargetZ,
              z.damage,
            );
          }
        } else {
          if (z.rig.telegraphRing) {
            z.rig.telegraphRing.visible = true;
            z.rig.telegraphRing.position.set(0, 0.045, 0);
            z.rig.telegraphRing.scale.setScalar(0.65 + prog * 0.42);
            (z.rig.telegraphRing.material as THREE.MeshBasicMaterial).opacity =
              0.35 + prog * 0.5;
          }
          if (z.windupTimer <= 0) {
            z.isWindingUp = false;
            if (z.rig.telegraphRing) z.rig.telegraphRing.visible = false;
            if (z.chargePending) {
              z.chargePending = false;
              z.chargeTimer = 0.44;
              z.chargeCooldown = 4.6;
              z.chargeDirX = toPlayerX;
              z.chargeDirZ = toPlayerZ;
            } else {
              z.cooldownTimer = z.attackCooldown;
              if (targetTurret && targetTurret.hp > 0) {
                targetTurret.hp = Math.max(0, targetTurret.hp - z.damage * 1.6);
                this.spawnBurstParticles(targetTurret.x, 0.8, targetTurret.z, 8, 0xf97316, 4.8);
                if (targetTurret.hp <= 0) {
                  this.sound.playGeneratorDisable();
                }
              } else if (targetGenerator && targetGenerator.powered) {
                targetGenerator.hp = Math.max(0, targetGenerator.hp - z.damage * 1.4);
                this.spawnBurstParticles(targetGenerator.x, 1.0, targetGenerator.z, 6, 0x38bdf8, 4.2);
                if (targetGenerator.hp <= 0) {
                  targetGenerator.powered = false;
                  targetGenerator.activeRemaining = 0;
                  targetGenerator.chargeProgress = 0;
                  this.sound.playGeneratorDisable();
                  this.pickupToast = `${targetGenerator.id} DISABLED — BLACKOUT`;
                  this.pickupToastTimer = 2.4;
                }
              } else if (targetCore && this.reactorCore) {
                const cDist = Math.hypot(
                  this.reactorCore.x - z.x,
                  this.reactorCore.z - z.z,
                );
                if (cDist <= z.attackRange + this.reactorCore.radius + 0.65) {
                  this.damageReactorCore(z.damage);
                }
              } else if (!chasingDecoy) {
                const pDist = Math.hypot(this.playerX - z.x, this.playerZ - z.z);
                const slamRadius =
                  z.kind === 'boss'
                    ? z.attackRange + 0.5
                    : z.attackRange + PLAYER_RADIUS + 0.35;
                if (pDist <= slamRadius) {
                  const pLen = pDist || 1;
                  this.damagePlayer(
                    z.damage,
                    (this.playerX - z.x) / pLen,
                    (this.playerZ - z.z) / pLen,
                  );
                  if (z.affixes.includes('vampiric')) {
                    for (const ally of this.zombies) {
                      if (ally.dying) continue;
                      if (Math.hypot(ally.x - z.x, ally.z - z.z) <= 6.2) {
                        ally.hp = Math.min(ally.maxHp, ally.hp + Math.round(ally.maxHp * 0.12));
                        ally.rig.hpBarFill.scale.x = Math.max(0.05, ally.hp / ally.maxHp);
                      }
                    }
                    this.spawnFlashRing(z.x, z.z, 4.2, 0xf43f5e, 0.28);
                  }
                }
              }
              if (z.kind === 'boss') {
                this.trauma = Math.min(1.0, this.trauma + 0.35);
                this.spawnBurstParticles(z.x, 0.25, z.z, 14, 0xf43f5e, 6.2);
              }
            }
          }
        }
      } else if (z.kind === 'spitter' && !chasingDecoy) {
        if (
          dist >= 3.2 &&
          dist <= z.attackRange &&
          z.cooldownTimer <= 0 &&
          activeAttackers < 5
        ) {
          z.isWindingUp = true;
          z.windupTimer = z.attackWindup;
          z.acidTargetX = this.playerX;
          z.acidTargetZ = this.playerZ;
          activeAttackers++;
        }
      } else if (
        (z.kind === 'breacher' || z.kind === 'juggernaut') &&
        !chasingDecoy &&
        !targetGenerator &&
        !targetTurret &&
        !targetCore &&
        dist >= 3.0 &&
        dist <= 7.6 &&
        z.chargeCooldown <= 0 &&
        z.chargeTimer <= 0 &&
        activeAttackers < 5
      ) {
        z.isWindingUp = true;
        z.chargePending = true;
        z.windupTimer = 0.45;
        activeAttackers++;
        this.sound.playBruteTelegraph();
      } else if (
        !chasingDecoy &&
        dist <=
          z.attackRange +
            (targetCore && this.reactorCore
              ? this.reactorCore.radius + 0.45
              : targetGenerator || targetTurret
                ? 0.95
                : PLAYER_RADIUS * 0.6) &&
        z.cooldownTimer <= 0 &&
        activeAttackers < 5
      ) {
        z.isWindingUp = true;
        z.chargePending = false;
        z.windupTimer = z.attackWindup;
        activeAttackers++;
        if (
          z.kind === 'brute' ||
          z.kind === 'boss' ||
          z.kind === 'breacher' ||
          z.kind === 'juggernaut' ||
          z.kind === 'siege_breaker'
        ) {
          this.sound.playBruteTelegraph();
        }
      }

      // Soft separation from neighboring zombies
      let sepX = 0;
      let sepZ = 0;
      for (let j = 0; j < this.zombies.length; j++) {
        if (i === j) continue;
        const other = this.zombies[j];
        if (other.dying) continue;
        const ox = z.x - other.x;
        const oz = z.z - other.z;
        const oDistSq = ox * ox + oz * oz;
        const minSep = z.radius + other.radius + 0.12;
        if (oDistSq > 1e-5 && oDistSq < minSep * minSep) {
          const oDist = Math.sqrt(oDistSq);
          const push = (minSep - oDist) / minSep;
          sepX += (ox / oDist) * push * 2.5;
          sepZ += (oz / oDist) * push * 2.5;
        }
      }

      const speedFactor = z.isWindingUp ? 0.12 : moveSpeedMult;
      z.x += (desiredX * z.speed * speedFactor + sepX + z.knockVx) * dt;
      z.z += (desiredZ * z.speed * speedFactor + sepZ + z.knockVz) * dt;

      // Exponential knockback damping
      z.knockVx *= Math.exp(-9.5 * dt);
      z.knockVz *= Math.exp(-9.5 * dt);

      // Neon Rooftop open edge drop check for heavy knockback kills
      if (
        openDropEdges &&
        z.kind !== 'boss' &&
        Math.hypot(z.knockVx, z.knockVz) > 2.2 &&
        isRooftopEdgeDrop(z.x, z.z, halfSize, 0.35)
      ) {
        z.fallingTimer = 0.55;
        this.sound.playRoofFall();
        this.floatingDamages.push({
          id: this.nextEntityId++,
          wx: z.x,
          wy: 1.6,
          wz: z.z,
          amount: 0,
          isCrit: true,
          kind: 'weakpoint',
          label: 'ROOF FALL!',
          age: 0,
          duration: 0.75,
        });
        continue;
      }

      const resolved = resolveArenaCollisions(
        z.x,
        z.z,
        z.radius,
        obstacles,
        halfSize,
      );
      const coreResolved = this.resolveReactorCollision(
        resolved.x,
        resolved.z,
        z.radius,
      );
      z.x = coreResolved.x;
      z.z = coreResolved.z;

      // Facing yaw (Riot Breachers & Juggernauts pivot slower so flanking & dashing behind is rewarded)
      const desiredYaw =
        z.kind === 'spitter' && z.isWindingUp
          ? Math.atan2(-(z.acidTargetX - z.x), -(z.acidTargetZ - z.z))
          : Math.atan2(-toPlayerX, -toPlayerZ);
      if (z.kind === 'breacher' || z.kind === 'juggernaut') {
        let diff = desiredYaw - z.facingYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const maxTurn = 2.4 * dt;
        z.facingYaw += Math.max(-maxTurn, Math.min(maxTurn, diff));
      } else {
        z.facingYaw = desiredYaw;
      }

      // Update mesh transform & gait
      z.walkPhase += dt * z.speed * 2.2;
      if (z.kind === 'boss') {
        const stepIdx = Math.floor(z.walkPhase / Math.PI);
        if (stepIdx !== z.lastStepIndex) {
          z.lastStepIndex = stepIdx;
          this.sound.playBossFootstep();
        }
      }
      z.rig.root.position.set(z.x, 0, z.z);
      z.rig.root.rotation.y = z.facingYaw;
      if (z.rig.hpBarGroup.visible) {
        z.rig.hpBarGroup.rotation.set(-0.85, -z.facingYaw, 0, 'YXZ');
      }
      const bob = Math.abs(Math.sin(z.walkPhase)) * 0.08;
      z.rig.bodyGroup.position.y = bob;
      z.rig.leftArm.rotation.x = Math.sin(z.walkPhase) * 0.25;
      z.rig.rightArm.rotation.x = -Math.sin(z.walkPhase) * 0.25;
    }
    this.empJammerDisableActive = empJammerActive;
  }

  private spawnAcidProjectile(
    sx: number,
    sz: number,
    tx: number,
    tz: number,
    damage: number,
  ): void {
    this.sound.playAcidSpit();
    const mesh = new THREE.Mesh(this.acidProjGeo, this.acidProjMat);
    mesh.position.set(sx, 1.0, sz);
    this.scene.add(mesh);
    const dist = Math.hypot(tx - sx, tz - sz);
    const duration = Math.max(0.32, Math.min(0.68, dist / 14));
    this.acidProjectiles.push({
      mesh,
      startX: sx,
      startZ: sz,
      targetX: tx,
      targetZ: tz,
      elapsed: 0,
      duration,
      damage,
    });
  }

  private spawnAcidPuddle(x: number, z: number, damage: number): void {
    const pos = resolveArenaCollisions(
      x,
      z,
      0.8,
      this.getObstacles(),
      this.getHalfSize(),
    );
    let slot = this.acidPuddles.find((p) => !p.active);
    if (!slot) {
      // Recycle oldest active acid pool from fixed pool
      slot = this.acidPuddles.reduce((oldest, curr) =>
        curr.age > oldest.age ? curr : oldest,
      );
    }
    slot.active = true;
    slot.x = pos.x;
    slot.z = pos.z;
    slot.age = 0;
    slot.duration = 5.5;
    slot.tickTimer = 0;
    slot.damage = damage;

    this.sound.playAcidSplat();
    this.spawnBurstParticles(pos.x, 0.2, pos.z, 10, 0x84cc16, 4.4);
  }

  private updateAcidHazards(dt: number): void {
    // Acid arcing globs + pooled red ground impact telegraph rings
    for (let i = this.acidProjectiles.length - 1; i >= 0; i--) {
      const p = this.acidProjectiles[i];
      p.elapsed += dt;
      const t = Math.min(1, p.elapsed / p.duration);
      const cx = p.startX + (p.targetX - p.startX) * t;
      const cz = p.startZ + (p.targetZ - p.startZ) * t;
      const cy = 0.95 * (1 - t) + Math.sin(t * Math.PI) * 2.2;
      p.mesh.position.set(cx, Math.max(0.15, cy), cz);

      if (t >= 1) {
        this.scene.remove(p.mesh);
        this.acidProjectiles.splice(i, 1);
        this.spawnAcidPuddle(cx, cz, p.damage);
        if (Math.hypot(this.playerX - cx, this.playerZ - cz) <= 1.35) {
          const dx = this.playerX - cx;
          const dz = this.playerZ - cz;
          const len = Math.hypot(dx, dz) || 1;
          this.damagePlayer(p.damage * 0.75, dx / len, dz / len);
        }
      }
    }

    _quat.identity();
    for (let i = 0; i < MAX_ACID_IMPACT_RINGS; i++) {
      if (i < this.acidProjectiles.length) {
        const p = this.acidProjectiles[i];
        const t = Math.min(1, p.elapsed / p.duration);
        const s = 0.7 + 0.55 * t;
        _vec3B.set(p.targetX, 0.048, p.targetZ);
        _scale.set(s, 1, s);
        _mat4.compose(_vec3B, _quat, _scale);
      } else {
        _mat4.makeScale(0, 0, 0);
      }
      this.acidImpactRingMesh.setMatrixAt(i, _mat4);
    }
    this.acidImpactRingMesh.instanceMatrix.needsUpdate = true;

    // Active acid puddles on courtyard floor (InstancedMesh pool)
    let anyPoolDirty = false;
    for (let i = 0; i < this.acidPuddles.length; i++) {
      const puddle = this.acidPuddles[i];
      if (!puddle.active) continue;
      anyPoolDirty = true;
      puddle.age += dt;
      if (puddle.age >= puddle.duration) {
        puddle.active = false;
        _mat4.makeScale(0, 0, 0);
        this.acidPoolDiscMesh.setMatrixAt(i, _mat4);
        this.acidPoolRimMesh.setMatrixAt(i, _mat4);
        continue;
      }
      const fade =
        puddle.age > puddle.duration - 1.1
          ? Math.max(0, (puddle.duration - puddle.age) / 1.1)
          : 1;
      const pulse = 0.94 + 0.06 * Math.sin(puddle.age * 7);
      const scaleXZ = fade * pulse;
      _vec3B.set(puddle.x, 0.025, puddle.z);
      _scale.set(scaleXZ, 1, scaleXZ);
      _mat4.compose(_vec3B, _quat, _scale);
      this.acidPoolDiscMesh.setMatrixAt(i, _mat4);
      _vec3B.y = 0.029;
      _mat4.compose(_vec3B, _quat, _scale);
      this.acidPoolRimMesh.setMatrixAt(i, _mat4);

      puddle.tickTimer = Math.max(0, puddle.tickTimer - dt);
      const distToPlayer = Math.hypot(
        this.playerX - puddle.x,
        this.playerZ - puddle.z,
      );
      if (
        distToPlayer <= 1.85 &&
        puddle.tickTimer <= 0 &&
        this.invulnTimer <= 0 &&
        !CLASS_SPECS[this.career.selectedClass].immuneToAcidAndGas
      ) {
        puddle.tickTimer = 0.48;
        const dx = this.playerX - puddle.x;
        const dz = this.playerZ - puddle.z;
        const len = Math.hypot(dx, dz) || 1;
        this.damagePlayer(puddle.damage * 0.68, dx / len, dz / len);
      }
    }
    if (anyPoolDirty) {
      this.acidPoolDiscMesh.instanceMatrix.needsUpdate = true;
      this.acidPoolRimMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private spawnFlashRing(
    x: number,
    z: number,
    maxRadius: number,
    colorHex: number,
    duration = 0.32,
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(this.flashRingGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.08, z);
    mesh.scale.setScalar(0.5);
    this.scene.add(mesh);
    this.flashRings.push({ mesh, mat, age: 0, duration, maxRadius });
  }

  private updateTacticalGear(dt: number): void {
    const mineSpec = TACTICAL_GEAR_SPECS.mine;
    const turretSpec = TACTICAL_GEAR_SPECS.turret;
    const obstacles = this.getObstacles();
    const halfSize = this.getHalfSize();
    const hasShockwaveCoil = this.hasPerk('shockwave_coil');
    const hasTwinTurrets = this.hasPerk('twin_turrets');
    const hasTeslaCoil = this.hasEvolution('tesla_coil');

    // Proximity Mines
    for (let i = this.activeMines.length - 1; i >= 0; i--) {
      const m = this.activeMines[i];
      m.life -= dt;
      if (m.armTimer > 0) m.armTimer -= dt;
      const armed = m.armTimer <= 0;
      const blink = armed ? (Math.sin(this.lastTimestamp * 0.015) > 0 ? 2.5 : 0.4) : 0.3;
      m.rig.ledMat.emissiveIntensity = blink;
      m.rig.ringMesh.visible = armed;

      let triggered = m.life <= 0;
      if (armed && !triggered) {
        const trigR = mineSpec.triggerRadius ?? 1.85;
        for (let j = 0; j < this.zombies.length; j++) {
          const z = this.zombies[j];
          if (z.dying) continue;
          const d = Math.hypot(z.x - m.x, z.z - m.z);
          if (d <= trigR + z.radius * 0.6) {
            triggered = true;
            break;
          }
        }
      }

      if (triggered) {
        this.scene.remove(m.rig.root);
        this.activeMines.splice(i, 1);
        if (m.life > 0) {
          const blastRadius =
            mineSpec.blastRadius *
            CLASS_SPECS[this.career.selectedClass].blastRadiusMult;
          this.sound.playGearExplosion();
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.02);
          this.trauma = Math.min(1.0, this.trauma + 0.58);
          this.spawnFlashRing(
            m.x,
            m.z,
            blastRadius,
            hasShockwaveCoil ? 0x38bdf8 : 0xf97316,
            0.3,
          );
          this.spawnBurstParticles(m.x, 0.45, m.z, 26, 0xfbbf24, 9.0);
          const dmg = Math.round(
            mineSpec.damage *
              this.getEffectiveDamageMultiplier() *
              this.getBlastDamageMultiplier(),
          );
          for (let j = this.zombies.length - 1; j >= 0; j--) {
            const z = this.zombies[j];
            if (z.dying) continue;
            const dx = z.x - m.x;
            const dz = z.z - m.z;
            const dist = Math.hypot(dx, dz) || 0.001;
            if (dist <= blastRadius + z.radius) {
              if (hasShockwaveCoil) {
                z.stunTimer = Math.max(z.stunTimer, z.kind === 'boss' ? 0.5 : 1.0);
              }
              const falloff = Math.max(0.55, 1 - (dist / (blastRadius + 1)) * 0.45);
              this.damageZombie(
                z,
                Math.round(dmg * falloff),
                true,
                dx / dist,
                dz / dist,
                10,
                true,
              );
            }
          }
        }
      }
    }

    // Deployable Sentry Turrets (Supports Twin-Barrel Turrets, Tesla Coil, EMP suppression & Overcharge)
    const turretRange = turretSpec.range ?? 13.5;
    const turretDmgMult = this.getEffectiveDamageMultiplier();
    const engineerOverdrive =
      this.career.selectedClass === 'engineer' && this.ultimateActiveTimer > 0;
    const turretRateMult =
      CLASS_SPECS[this.career.selectedClass].turretFireRateMult *
      (engineerOverdrive ? 2.0 : 1) *
      (this.overchargeTimer > 0 ? 1.2 : 1);
    for (let i = this.activeTurrets.length - 1; i >= 0; i--) {
      const t = this.activeTurrets[i];
      t.life -= dt;
      if (t.flashTimer > 0) {
        t.flashTimer -= dt;
        if (t.flashTimer <= 0) t.rig.muzzleFlash.visible = false;
      }
      if (t.life <= 0 || t.hp <= 0) {
        this.scene.remove(t.rig.root);
        this.activeTurrets.splice(i, 1);
        this.spawnBurstParticles(t.x, 0.5, t.z, 8, t.hp <= 0 ? 0xf97316 : 0x38bdf8, 3.8);
        continue;
      }

      if (t.life < 2.2) {
        t.rig.ringMat.opacity = 0.15 + 0.2 * Math.abs(Math.sin(t.life * 8));
      }

      let suppressedByEmp = this.empActive;
      if (!suppressedByEmp) {
        for (let j = 0; j < this.zombies.length; j++) {
          const z = this.zombies[j];
          if (!z.dying && z.affixes.includes('emp_jammer') && Math.hypot(z.x - t.x, z.z - t.z) <= 10.0) {
            suppressedByEmp = true;
            break;
          }
        }
      }
      if (suppressedByEmp) {
        t.rig.ringMat.color.setHex(0xef4444);
        continue;
      } else {
        t.rig.ringMat.color.setHex(0x38bdf8);
      }

      t.fireTimer -= dt;
      let bestTarget: ActiveZombie | null = null;
      let bestDistSq = turretRange * turretRange;
      for (let j = 0; j < this.zombies.length; j++) {
        const z = this.zombies[j];
        if (z.dying) continue;
        const dx = z.x - t.x;
        const dz = z.z - t.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          const d = Math.sqrt(dSq) || 1;
          const wallDist = raycastObstaclesAndWalls(
            t.x,
            t.z,
            dx / d,
            dz / d,
            d,
            obstacles,
            halfSize,
          );
          if (wallDist >= d - z.radius * 0.5) {
            bestDistSq = dSq;
            bestTarget = z;
          }
        }
      }

      if (bestTarget) {
        const dx = bestTarget.x - t.x;
        const dz = bestTarget.z - t.z;
        const targetYaw = Math.atan2(-dx, -dz);
        t.rig.headGroup.rotation.y = targetYaw;

        if (t.fireTimer <= 0) {
          t.fireTimer = (turretSpec.fireIntervalSec ?? 0.22) / turretRateMult;
          t.flashTimer = 0.045;
          t.rig.muzzleFlash.visible = true;
          t.rig.muzzleFlash.rotation.z = Math.random() * Math.PI;
          const dist = Math.sqrt(bestDistSq) || 1;
          const dirX = dx / dist;
          const dirZ = dz / dist;
          const mx = t.x + dirX * 0.72;
          const mz = t.z + dirZ * 0.72;
          const tracerColor = hasTeslaCoil ? 0xf59e0b : 0x38bdf8;
          this.spawnTracer(mx, 0.74, mz, targetYaw, dist, tracerColor);
          if (hasTeslaCoil) {
            this.sound.playTeslaArc();
          } else {
            this.sound.playShoot('smg');
          }
          const dmg = Math.round(
            turretSpec.damage *
              turretDmgMult *
              (hasTwinTurrets ? 1.35 : 1) *
              (hasTeslaCoil ? 1.2 : 1),
          );
          this.damageZombie(bestTarget, dmg, hasTeslaCoil, dirX, dirZ, 2.2, hasTeslaCoil);
          if (hasTeslaCoil && !bestTarget.dying) {
            this.triggerChainLightning(bestTarget, dmg, 2, 0xf59e0b);
          } else if (hasTwinTurrets && !bestTarget.dying) {
            this.spawnTracer(
              mx + 0.14 * dirZ,
              0.74,
              mz - 0.14 * dirX,
              targetYaw,
              dist,
              0x22c55e,
            );
          }
          this.spawnDirectionalBloodBurst(
            bestTarget.x,
            0.85,
            bestTarget.z,
            dirX,
            dirZ,
            4,
            4.5,
            true,
          );
        }
      } else {
        t.rig.headGroup.rotation.y += dt * 0.85;
      }
    }

    // Tactical Gadget: Laser Tripmines (Synergy: Twin-Charge Tripmine)
    for (let i = this.activeTripmines.length - 1; i >= 0; i--) {
      const tm = this.activeTripmines[i];
      tm.life -= dt;
      if (tm.armTimer > 0) tm.armTimer -= dt;
      let triggered = tm.life <= 0;
      if (tm.armTimer <= 0 && !triggered) {
        for (let j = 0; j < this.zombies.length; j++) {
          const z = this.zombies[j];
          if (z.dying) continue;
          if (Math.hypot(z.x - tm.x, z.z - tm.z) <= 1.7 + z.radius * 0.5) {
            triggered = true;
            break;
          }
        }
      }
      if (triggered) {
        const detonatedByEnemy = tm.life > 0;
        if (detonatedByEnemy) {
          const r =
            GADGET_SPECS.tripmine.radius *
            CLASS_SPECS[this.career.selectedClass].blastRadiusMult;
          this.sound.playGearExplosion();
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.02);
          this.trauma = Math.min(1.0, this.trauma + 0.55);
          this.spawnFlashRing(tm.x, tm.z, r, 0xef4444, 0.32);
          this.spawnBurstParticles(tm.x, 0.45, tm.z, 24, 0xef4444, 8.8);
          const dmg = Math.round(
            GADGET_SPECS.tripmine.damage *
              this.getEffectiveDamageMultiplier() *
              this.getBlastDamageMultiplier(),
          );
          for (let j = this.zombies.length - 1; j >= 0; j--) {
            const z = this.zombies[j];
            if (z.dying) continue;
            const dx = z.x - tm.x;
            const dz = z.z - tm.z;
            const dist = Math.hypot(dx, dz) || 0.001;
            if (dist <= r + z.radius) {
              if (hasShockwaveCoil) {
                z.stunTimer = Math.max(z.stunTimer, z.kind === 'boss' ? 0.5 : 1.0);
              }
              this.damageZombie(z, dmg, true, dx / dist, dz / dist, 10, true);
            }
          }
        }
        if (detonatedByEnemy && tm.charges > 1) {
          tm.charges -= 1;
          tm.armTimer = 1.1;
          this.pickupToast = 'TRIPMINE RE-ARMING (1 LEFT)';
          this.pickupToastTimer = 1.2;
        } else {
          this.scene.remove(tm.root);
          this.activeTripmines.splice(i, 1);
        }
      }
    }

    // Tactical Gadget: Decoy Flares (Synergy: Thermite Nuke Decoy)
    const hasNukeDecoy = this.hasPerk('incendiary');
    for (let i = this.activeDecoys.length - 1; i >= 0; i--) {
      const dec = this.activeDecoys[i];
      dec.life -= dt;
      dec.root.rotation.y += dt * 3.5;
      if (dec.life <= 0) {
        this.scene.remove(dec.root);
        this.activeDecoys.splice(i, 1);
        if (hasNukeDecoy) {
          const r = 5.5;
          this.sound.playGearExplosion();
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.025);
          this.trauma = Math.min(1.0, this.trauma + 0.55);
          this.spawnFlashRing(dec.x, dec.z, r, 0xf97316, 0.36);
          this.spawnBurstParticles(dec.x, 0.6, dec.z, 26, 0xf97316, 9.4);
          const dmg = Math.round(
            220 *
              this.getEffectiveDamageMultiplier() *
              this.getBlastDamageMultiplier(),
          );
          for (let j = this.zombies.length - 1; j >= 0; j--) {
            const z = this.zombies[j];
            if (z.dying) continue;
            const dx = z.x - dec.x;
            const dz = z.z - dec.z;
            const dist = Math.hypot(dx, dz) || 0.001;
            if (dist <= r + z.radius) {
              z.burnTimer = Math.max(z.burnTimer, 3.0);
              z.burnDps = Math.max(z.burnDps, 24);
              this.damageZombie(z, dmg, true, dx / dist, dz / dist, 10, true);
            }
          }
        }
      }
    }

    // Tactical Gadget: Barbed Wire Snares (Synergy: Arc Electric Fence)
    for (let i = this.activeWires.length - 1; i >= 0; i--) {
      const wire = this.activeWires[i];
      wire.life -= dt;
      if (wire.life <= 0) {
        this.scene.remove(wire.root);
        this.activeWires.splice(i, 1);
        continue;
      }
      wire.tickTimer -= dt;
      if (wire.tickTimer <= 0) {
        wire.tickTimer = 0.7;
        const dmg = Math.round(
          GADGET_SPECS.wire.damage *
            this.getEffectiveDamageMultiplier() *
            (hasShockwaveCoil ? 3.0 : 1),
        );
        let shockedAny = false;
        for (let j = this.zombies.length - 1; j >= 0; j--) {
          const z = this.zombies[j];
          if (z.dying) continue;
          if (Math.hypot(z.x - wire.x, z.z - wire.z) <= GADGET_SPECS.wire.radius) {
            if (hasShockwaveCoil) {
              z.stunTimer = Math.max(z.stunTimer, z.kind === 'boss' ? 0.15 : 0.35);
              shockedAny = true;
            }
            this.damageZombie(z, dmg, hasShockwaveCoil, 0, 1, 0, true);
          }
        }
        if (shockedAny) {
          this.spawnFlashRing(wire.x, wire.z, GADGET_SPECS.wire.radius, 0x22d3ee, 0.22);
        }
      }
    }

    // Tactical Gadget: Mortar Strikes (Synergy: Cryo Frost Mortar)
    const hasFrostMortar = this.hasPerk('cryo_rounds');
    for (let i = this.activeMortars.length - 1; i >= 0; i--) {
      const m = this.activeMortars[i];
      m.age += dt;
      const p = Math.min(1, m.age / m.duration);
      m.fillMat.opacity = 0.25 + p * 0.58;
      m.group.scale.setScalar(0.85 + p * 0.15);
      if (m.age >= m.duration) {
        this.scene.remove(m.group);
        this.activeMortars.splice(i, 1);
        const r =
          GADGET_SPECS.mortar.radius *
          CLASS_SPECS[this.career.selectedClass].blastRadiusMult;
        this.sound.playMortarImpact();
        hapticMortarImpact();
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.025);
        this.trauma = Math.min(1.0, this.trauma + 0.72);
        this.spawnFlashRing(m.x, m.z, r, hasFrostMortar ? 0x22d3ee : 0xf97316, 0.36);
        this.spawnBurstParticles(
          m.x,
          0.65,
          m.z,
          30,
          hasFrostMortar ? 0x67e8f9 : 0xfbbf24,
          10.5,
        );
        const dmg = Math.round(
          GADGET_SPECS.mortar.damage *
            this.getEffectiveDamageMultiplier() *
            this.getBlastDamageMultiplier(),
        );
        for (let j = this.zombies.length - 1; j >= 0; j--) {
          const z = this.zombies[j];
          if (z.dying) continue;
          const dx = z.x - m.x;
          const dz = z.z - m.z;
          const dist = Math.hypot(dx, dz) || 0.001;
          if (dist <= r + z.radius) {
            if (hasShockwaveCoil) {
              z.stunTimer = Math.max(z.stunTimer, z.kind === 'boss' ? 0.65 : 1.15);
            }
            if (hasFrostMortar) {
              z.cryoTimer = Math.max(z.cryoTimer, 4.0);
            }
            const falloff = Math.max(0.6, 1 - (dist / (r + 1)) * 0.4);
            this.damageZombie(
              z,
              Math.round(dmg * falloff),
              true,
              dx / dist,
              dz / dist,
              11.5,
              true,
              hasFrostMortar ? 'cryo' : undefined,
            );
          }
        }
      }
    }

    // Respawning Explosive Barrels & Cyan Cryo Canisters
    for (let i = 0; i < this.barrels.length; i++) {
      const b = this.barrels[i];
      if (b.active) continue;
      b.respawnTimer -= dt;
      if (b.respawnTimer <= 0) {
        if (Math.hypot(this.playerX - b.x, this.playerZ - b.z) > 1.8) {
          b.active = true;
          b.rig.root.visible = true;
          this.spawnBurstParticles(b.x, 0.4, b.z, 8, 0xef4444, 3.6);
        }
      }
    }
    for (let i = 0; i < this.cryoCanisters.length; i++) {
      const c = this.cryoCanisters[i];
      if (c.active) continue;
      c.respawnTimer -= dt;
      if (c.respawnTimer <= 0) {
        if (Math.hypot(this.playerX - c.x, this.playerZ - c.z) > 1.8) {
          c.active = true;
          c.root.visible = true;
          this.spawnBurstParticles(c.x, 0.4, c.z, 8, 0x38bdf8, 3.6);
        }
      }
    }

    // Floodlight Generators (4s capture ring -> 45s illumination, suppressed during EMP)
    for (let i = 0; i < this.generators.length; i++) {
      const gen = this.generators[i];
      const dist = Math.hypot(this.playerX - gen.x, this.playerZ - gen.z);
      gen.playerInside = dist <= 2.65;
      if (gen.powered) {
        gen.activeRemaining -= dt;
        if (gen.activeRemaining <= 0) {
          gen.powered = false;
          gen.activeRemaining = 0;
          gen.chargeProgress = 0;
          this.sound.playGeneratorDisable();
        }
      } else if (gen.playerInside && !this.empActive) {
        gen.chargeProgress = Math.min(1, gen.chargeProgress + dt / 4.0);
        if (gen.chargeProgress >= 1) {
          gen.powered = true;
          gen.activeRemaining = 45;
          gen.hp = gen.maxHp;
          this.sound.playGeneratorOnline();
          this.pickupToast = `${gen.id} FLOODLIGHT ONLINE (45s)`;
          this.pickupToastTimer = 2.4;
          this.spawnFlashRing(gen.x, gen.z, 4.2, 0x38bdf8, 0.35);
          this.emitHudSnapshot(true);
        }
      } else if (gen.chargeProgress > 0) {
        gen.chargeProgress = Math.max(0, gen.chargeProgress - dt * 0.25);
      }

      const lit = gen.powered && !this.empActive;
      gen.rig.beaconMat.emissive.setHex(lit ? 0xbae6fd : this.empActive ? 0xef4444 : 0x38bdf8);
      gen.rig.beaconMat.emissiveIntensity = lit
        ? 3.4
        : gen.playerInside && !this.empActive
          ? 1.9
          : 0.4;
      gen.rig.poolMat.opacity = lit ? 0.55 : 0;
      if (gen.rig.spotLight) {
        gen.rig.spotLight.intensity = lit ? 28 : 0;
      }
      gen.rig.ringMat.color.setHex(
        this.empActive ? 0xef4444 : lit ? 0x22c55e : gen.playerInside ? 0xfbbf24 : 0x38bdf8,
      );
      gen.rig.ringMat.opacity = lit ? 0.52 : gen.playerInside ? 0.78 : 0.38;
    }

    // Risk-Reward Corner Supply Crate Spawns & Pickups
    if (!this.supplyCrate) {
      this.supplyDropTimer -= dt;
      if (this.supplyDropTimer <= 0) {
        const coords = ARENA_SPECS[this.arena].supplyDropCoords;
        let chosen = coords[0];
        let bestDist = -1;
        for (const c of coords) {
          const d = Math.hypot(c.x - this.playerX, c.z - this.playerZ);
          if (d > bestDist && this.rand() > 0.2) {
            bestDist = d;
            chosen = c;
          }
        }
        const mesh = buildRiskSupplyCrate(this.shadowTex);
        mesh.position.set(chosen.x, 0, chosen.z);
        this.scene.add(mesh);
        this.supplyCrate = {
          id: this.nextEntityId++,
          mesh,
          x: chosen.x,
          z: chosen.z,
          age: 0,
          life: 24,
        };
        this.supplyDropTimer = 28;
        this.pickupToast = 'SUPPLY DROP IN CORNER CRATE';
        this.pickupToastTimer = 2.4;
        this.emitHudSnapshot(true);
      }
    } else {
      const sc = this.supplyCrate;
      sc.age += dt;
      sc.mesh.rotation.y += dt * 1.15;
      if (Math.hypot(this.playerX - sc.x, this.playerZ - sc.z) <= 1.35) {
        this.scene.remove(sc.mesh);
        this.supplyCrate = null;
        this.sound.playPickup('rapidfire');
        const roll = this.rand();
        if (roll < 0.36) {
          this.minigunRemaining = 15;
          this.pickupToast = 'SUPPLY CRATE · MINIGUN OVERDRIVE (15s)';
        } else if (roll < 0.7) {
          this.upgradePoints += 2;
          this.pickupToast = 'SUPPLY CRATE · +2 UPGRADE POINTS';
        } else {
          grantAmmoCrate(this.weapons, (id) => this.getWeaponMagSize(id));
          this.hp = Math.min(this.maxHp, this.hp + 30);
          this.pickupToast = 'SUPPLY CRATE · FULL AMMO + 30 HP';
        }
        this.pickupToastTimer = 2.6;
        this.spawnBurstParticles(this.playerX, 0.9, this.playerZ, 18, 0xf59e0b, 6.4);
        this.emitHudSnapshot(true);
      } else if (sc.age >= sc.life) {
        this.scene.remove(sc.mesh);
        this.supplyCrate = null;
      }
    }

    // Expanding shockwave / flash rings
    for (let i = this.flashRings.length - 1; i >= 0; i--) {
      const r = this.flashRings[i];
      r.age += dt;
      if (r.age >= r.duration) {
        this.scene.remove(r.mesh);
        r.mat.dispose();
        this.flashRings.splice(i, 1);
        continue;
      }
      const p = r.age / r.duration;
      r.mesh.scale.setScalar(0.5 + p * r.maxRadius);
      r.mat.opacity = 0.85 * (1 - p);
    }
  }

  private fireBossBarrage(bx: number, bz: number, baseAngle: number): void {
    this.sound.playBossBarrage();
    const projSpeed = 12.2 * getLateGameProjectileSpeedMult(this.wave);
    const offsets = [-0.26, 0, 0.26];
    for (const off of offsets) {
      const a = baseAngle + off;
      const vx = Math.cos(a) * projSpeed;
      const vz = Math.sin(a) * projSpeed;
      const mesh = new THREE.Mesh(this.bossProjGeo, this.bossProjMat);
      mesh.position.set(bx, 1.35, bz);
      this.scene.add(mesh);
      this.bossProjectiles.push({
        mesh,
        x: bx,
        z: bz,
        vx,
        vz,
        damage: 20 * this.wavePlan.damageMultiplier,
        life: 2.2,
      });
    }
  }

  private updateBossProjectiles(dt: number): void {
    for (let i = this.bossProjectiles.length - 1; i >= 0; i--) {
      const p = this.bossProjectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.bossProjectiles.splice(i, 1);
        continue;
      }
      const speed = Math.hypot(p.vx, p.vz) || 1;
      const step = speed * dt;
      const blockedDist = raycastObstaclesAndWalls(
        p.x,
        p.z,
        p.vx / speed,
        p.vz / speed,
        step + 0.15,
        this.getObstacles(),
        this.getHalfSize(),
      );
      if (blockedDist <= step + 0.05) {
        this.spawnBurstParticles(p.x, 1.0, p.z, 5, 0xf43f5e, 4.2);
        this.scene.remove(p.mesh);
        this.bossProjectiles.splice(i, 1);
        continue;
      }

      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, 1.25, p.z);

      const distToPlayer = Math.hypot(this.playerX - p.x, this.playerZ - p.z);
      if (distToPlayer <= PLAYER_RADIUS + 0.24) {
        this.damagePlayer(p.damage, p.vx / speed, p.vz / speed);
        this.scene.remove(p.mesh);
        this.bossProjectiles.splice(i, 1);
      }
    }
  }

  private updateArenaHazards(dt: number): void {
    const spec = ARENA_SPECS[this.arena];

    // 1. Subway Quarantine: Telegraphed High-Speed Armored Train along z=0
    if (spec.hasTrainHazard && this.subwayTrainMesh && this.subwayTrainWarningMesh && this.subwayTrainWarningMat) {
      if (this.subwayTrainActive) {
        this.subwayTrainX += dt * 44;
        this.subwayTrainMesh.position.set(this.subwayTrainX, 0, spec.trainLaneZ ?? 0);
        const laneHalfZ = spec.trainHalfWidth ?? 2.35;
        const trainMinX = this.subwayTrainX - 8.25;
        const trainMaxX = this.subwayTrainX + 8.25;

        if (
          this.playerX >= trainMinX &&
          this.playerX <= trainMaxX &&
          Math.abs(this.playerZ - (spec.trainLaneZ ?? 0)) <= laneHalfZ
        ) {
          const pushZ = this.playerZ >= 0 ? 1 : -1;
          this.damagePlayer(55, 0, pushZ);
          this.playerZ += pushZ * 2.1;
          this.trauma = Math.min(1.0, this.trauma + 0.6);
        }

        for (let i = this.zombies.length - 1; i >= 0; i--) {
          const z = this.zombies[i];
          if (z.dying || this.subwayTrainHitIds.has(z.id)) continue;
          if (
            z.x >= trainMinX - z.radius &&
            z.x <= trainMaxX + z.radius &&
            Math.abs(z.z - (spec.trainLaneZ ?? 0)) <= laneHalfZ + z.radius
          ) {
            this.subwayTrainHitIds.add(z.id);
            const hitDmg = z.kind === 'boss' ? Math.round(z.maxHp * 0.14) : z.hp + 9999;
            this.damageZombie(z, hitDmg, true, 1, 0, 14, true, 'weakpoint', 'TRAIN HIT!');
            this.spawnBurstParticles(z.x, 1.0, z.z, 12, 0xef4444, 8.2);
          }
        }

        if (this.subwayTrainX > 36) {
          this.subwayTrainActive = false;
          this.subwayTrainMesh.visible = false;
          this.subwayTrainWarningMesh.visible = false;
          this.subwayTrainCooldown = 14 + this.rand() * 5;
        }
      } else if (this.subwayTrainWarningTimer > 0) {
        this.subwayTrainWarningTimer -= dt;
        this.subwayTrainWarningMesh.visible = true;
        this.subwayTrainWarningMat.opacity =
          0.35 + 0.4 * Math.abs(Math.sin(this.lastTimestamp * 0.022));
        this.hazardWarningBanner = 'EXPRESS TRAIN INBOUND · CLEAR CENTER TRACK!';
        this.hazardWarningTimer = Math.max(this.hazardWarningTimer, 0.25);
        if (this.subwayTrainWarningTimer <= 0) {
          this.subwayTrainActive = true;
          this.subwayTrainX = -35;
          this.subwayTrainHitIds.clear();
          this.subwayTrainMesh.position.set(this.subwayTrainX, 0, spec.trainLaneZ ?? 0);
          this.subwayTrainMesh.visible = true;
          this.sound.playTrainWhoosh();
          this.trauma = Math.min(1.0, this.trauma + 0.45);
        }
      } else {
        this.subwayTrainCooldown -= dt;
        if (this.subwayTrainCooldown <= 0) {
          this.subwayTrainWarningTimer = 3.0;
          this.sound.playTrainHorn();
          this.hazardWarningBanner = 'EXPRESS TRAIN INBOUND · CLEAR CENTER TRACK!';
          this.hazardWarningTimer = 3.1;
          this.emitHudSnapshot(true);
        }
      }
    }

    // 2. Biolab Reactor: Timed Green Toxic Gas Vents
    if (this.toxicVents.length > 0) {
      this.toxicVentCycleTimer -= dt;
      if (this.toxicVentState === 'idle' && this.toxicVentCycleTimer <= 0) {
        this.toxicVentState = 'warning';
        this.toxicVentCycleTimer = 2.6;
        this.hazardWarningBanner = 'BIO-GAS VENTING SOON · AVOID FLOOR GRATES';
        this.hazardWarningTimer = 2.6;
        this.sound.playGasVentHiss();
      } else if (this.toxicVentState === 'warning' && this.toxicVentCycleTimer <= 0) {
        this.toxicVentState = 'active';
        this.toxicVentCycleTimer = 5.5;
        this.sound.playGasVentHiss();
        for (const v of this.toxicVents) {
          this.spawnFlashRing(v.x, v.z, 3.2, 0x22c55e, 0.35);
          this.spawnBurstParticles(v.x, 0.3, v.z, 12, 0x4ade80, 4.6);
        }
      } else if (this.toxicVentState === 'active' && this.toxicVentCycleTimer <= 0) {
        this.toxicVentState = 'idle';
        this.toxicVentCycleTimer = 11.0;
      }

      for (const v of this.toxicVents) {
        if (this.toxicVentState === 'idle') {
          v.ringMat.color.setHex(0x22c55e);
          v.ringMat.opacity = 0.2;
        } else if (this.toxicVentState === 'warning') {
          v.ringMat.color.setHex(0xf59e0b);
          v.ringMat.opacity = 0.4 + 0.35 * Math.abs(Math.sin(this.lastTimestamp * 0.02));
        } else {
          v.ringMat.color.setHex(0x4ade80);
          v.ringMat.opacity = 0.72;
          v.tickTimer -= dt;
          if (v.tickTimer <= 0) {
            v.tickTimer = 0.65;
            this.spawnBurstParticles(v.x, 0.35, v.z, 5, 0x4ade80, 3.4);
            if (
              Math.hypot(this.playerX - v.x, this.playerZ - v.z) <= 3.0 &&
              !CLASS_SPECS[this.career.selectedClass].immuneToAcidAndGas
            ) {
              this.damagePlayer(9, 0, 1);
            }
            for (let j = this.zombies.length - 1; j >= 0; j--) {
              const z = this.zombies[j];
              if (!z.dying && Math.hypot(z.x - v.x, z.z - v.z) <= 3.1 + z.radius) {
                this.damageZombie(z, 18, false, 0, 1, 0, true);
              }
            }
          }
        }
      }
    }
  }

  private updateTacticalPads(dt: number): void {
    for (const pad of this.tacticalPads) {
      if (pad.activeRemaining > 0) {
        pad.activeRemaining = Math.max(0, pad.activeRemaining - dt);
      }
      const dist = Math.hypot(this.playerX - pad.x, this.playerZ - pad.z);
      pad.playerInside = dist <= 2.3;
      const canPurchase =
        pad.activeRemaining <= 0 &&
        this.inRunScrap >= pad.cost &&
        !(pad.kind === 'auto_turret' && this.empActive);

      if (pad.playerInside && canPurchase) {
        pad.standProgress = Math.min(1, pad.standProgress + dt / 2.0);
        if (pad.standProgress >= 1) {
          pad.standProgress = 0;
          this.inRunScrap -= pad.cost;
          this.sound.playPadActivate();
          if (pad.kind === 'auto_turret') {
            pad.activeRemaining = 35;
            const rig = buildDeployableTurretRig(this.shadowTex);
            rig.root.position.set(pad.x, 0, pad.z);
            this.scene.add(rig.root);
            this.activeTurrets.push({
              rig,
              x: pad.x,
              z: pad.z,
              life: 35,
              fireTimer: 0.2,
              flashTimer: 0,
              hp: 160,
              maxHp: 160,
              isPadTurret: true,
            });
            this.pickupToast = 'AUTO-TURRET DEPLOYED (35s)';
          } else {
            pad.activeRemaining = 25;
            this.overchargeTimer = 25;
            this.empActive = false;
            if (this.activeEventId === 'emp_outage') {
              this.activeEventId = null;
              if (this.activeBreakerSwitch) {
                this.scene.remove(this.activeBreakerSwitch.root);
                disposeObject3DTree(this.activeBreakerSwitch.root);
                this.activeBreakerSwitch = null;
              }
            }
            this.pickupToast = 'OVERCHARGE GENERATOR ACTIVE (+20% FIRE RATE)';
          }
          this.pickupToastTimer = 2.6;
          this.spawnFlashRing(pad.x, pad.z, 3.8, 0xfbbf24, 0.35);
          this.emitHudSnapshot(true);
        }
      } else if (pad.standProgress > 0) {
        pad.standProgress = Math.max(0, pad.standProgress - dt * 0.5);
      }

      pad.ringMat.opacity =
        pad.activeRemaining > 0
          ? 0.25
          : pad.playerInside
            ? canPurchase
              ? 0.92
              : 0.45
            : 0.58;
    }
  }

  private updateMidWaveEvent(dt: number): void {
    // Trigger dynamic Mid-Wave Events on Wave 3+
    if (
      !this.activeEventId &&
      !this.waveEventTriggeredThisWave &&
      this.wave >= 3 &&
      this.wavePlan.queue.length > 0
    ) {
      this.waveEventTriggerTimer -= dt;
      if (this.waveEventTriggerTimer <= 0) {
        this.waveEventTriggeredThisWave = true;
        const rolled = rollMidWaveEvent(this.wave, () => this.rand());
        if (rolled) {
          this.activeEventId = rolled;
          const spec = MID_WAVE_EVENT_SPECS[rolled];
          this.hazardWarningBanner = spec.sirenBanner;
          this.hazardWarningTimer = 3.2;
          this.sound.playSirenEvent();

          if (rolled === 'orbital_supply') {
            const pPos = resolveArenaCollisions(
              (this.rand() - 0.5) * 10,
              (this.rand() - 0.5) * 10,
              0.9,
              this.getObstacles(),
              this.getHalfSize() - 2.5,
            );
            const pod = buildOrbitalPodMesh(this.shadowTex);
            pod.root.position.set(pPos.x, 0, pPos.z);
            this.scene.add(pod.root);
            this.activeOrbitalPod = {
              x: pPos.x,
              z: pPos.z,
              root: pod.root,
              ringMat: pod.ringMat,
              progress: 0,
            };
            this.spawnFlashRing(pPos.x, pPos.z, 4.5, 0x38bdf8, 0.4);
          } else if (rolled === 'blood_moon') {
            this.bloodMoonRemaining = 20.0;
          } else if (rolled === 'emp_outage') {
            this.empActive = true;
            this.sound.playEmpOutage();
            const bPos = resolveArenaCollisions(
              this.playerX > 0 ? -9.5 : 9.5,
              this.playerZ > 0 ? -9.5 : 9.5,
              0.7,
              this.getObstacles(),
              this.getHalfSize() - 2,
            );
            const sw = buildBreakerSwitchMesh(this.shadowTex);
            sw.position.set(bPos.x, 0, bPos.z);
            this.scene.add(sw);
            this.activeBreakerSwitch = { x: bPos.x, z: bPos.z, root: sw };
          }
          this.emitHudSnapshot(true);
        }
      }
    }

    if (this.activeEventId === 'orbital_supply' && this.activeOrbitalPod) {
      const pod = this.activeOrbitalPod;
      const inside = Math.hypot(this.playerX - pod.x, this.playerZ - pod.z) <= 2.9;
      if (inside) {
        pod.progress = Math.min(1, pod.progress + dt / 6.0);
        pod.ringMat.color.setHex(0xfbbf24);
        pod.ringMat.opacity = 0.88;
        if (pod.progress >= 1) {
          this.scene.remove(pod.root);
          disposeObject3DTree(pod.root);
          this.activeOrbitalPod = null;
          this.activeEventId = null;
          this.sound.playPickup('rapidfire');
          this.upgradePoints += 2;
          this.inRunScrap += 25;
          grantAmmoCrate(this.weapons, (id) => this.getWeaponMagSize(id));
          this.hp = Math.min(this.maxHp, this.hp + 35);
          this.pickupToast = 'ORBITAL SUPPLY CLAIMED · +2 UP +25 SCRAP!';
          this.pickupToastTimer = 2.8;
          this.spawnFlashRing(pod.x, pod.z, 5.2, 0x38bdf8, 0.38);
          this.openWeaponDraftIfEligible();
          this.emitHudSnapshot(true);
        }
      } else {
        pod.ringMat.color.setHex(0x38bdf8);
        pod.ringMat.opacity = 0.55;
      }
    } else if (this.activeEventId === 'blood_moon') {
      if (this.bloodMoonRemaining <= 0) {
        this.activeEventId = null;
        this.pickupToast = 'BLOOD MOON SUBSIDED';
        this.pickupToastTimer = 2.0;
        this.emitHudSnapshot(true);
      }
    } else if (this.activeEventId === 'emp_outage' && this.activeBreakerSwitch) {
      const sw = this.activeBreakerSwitch;
      sw.root.rotation.y += dt * 1.4;
      if (Math.hypot(this.playerX - sw.x, this.playerZ - sw.z) <= 2.15) {
        this.scene.remove(sw.root);
        disposeObject3DTree(sw.root);
        this.activeBreakerSwitch = null;
        this.empActive = false;
        this.activeEventId = null;
        this.inRunScrap += 15;
        this.sound.playBreakerFlip();
        this.pickupToast = 'GRID POWER RESTORED · +15 SCRAP!';
        this.pickupToastTimer = 2.4;
        this.spawnFlashRing(sw.x, sw.z, 4.5, 0x22c55e, 0.36);
        this.emitHudSnapshot(true);
      }
    }
  }

  private updateBossMortarsAndPylons(dt: number): void {
    for (const pylon of this.bossPylons) {
      pylon.root.rotation.y += dt * 1.6;
    }
    for (let i = this.bossMortars.length - 1; i >= 0; i--) {
      const bm = this.bossMortars[i];
      bm.age += dt;
      const p = Math.min(1, bm.age / bm.duration);
      bm.fillMat.opacity = 0.25 + p * 0.55;
      bm.group.scale.setScalar(0.85 + p * 0.15);
      if (bm.age >= bm.duration) {
        this.scene.remove(bm.group);
        this.bossMortars.splice(i, 1);
        this.sound.playMortarImpact();
        this.spawnFlashRing(bm.x, bm.z, 3.0, 0xef4444, 0.32);
        this.spawnBurstParticles(bm.x, 0.5, bm.z, 20, 0xef4444, 8.2);
        const dist = Math.hypot(this.playerX - bm.x, this.playerZ - bm.z);
        if (dist <= 2.9 + PLAYER_RADIUS) {
          const d = dist || 1;
          this.damagePlayer(bm.damage, (this.playerX - bm.x) / d, (this.playerZ - bm.z) / d);
        }
      }
    }
  }

  private updateCombatDrone(dt: number): void {
    const droneId = this.career.equippedDrone;
    if (!droneId || droneId === 'none' || !this.droneRig) return;

    this.droneOrbitAngle += dt * 1.9;
    const dx = this.playerX + Math.cos(this.droneOrbitAngle) * 1.45;
    const dz = this.playerZ + Math.sin(this.droneOrbitAngle) * 1.45;
    const bob = 1.95 + Math.sin(this.droneOrbitAngle * 2.2) * 0.14;
    this.droneRig.root.position.set(dx, bob, dz);
    this.droneRig.root.rotation.y = -this.droneOrbitAngle;

    if (droneId === 'scrap_magnet' || this.empActive || this.empJammerDisableActive) return;

    this.droneActionTimer -= dt;
    if (this.droneActionTimer > 0) return;

    const spec = DRONE_SPECS[droneId];
    this.droneActionTimer = spec.cooldownSec;

    if (droneId === 'medic_drone') {
      if (this.hp < this.maxHp) {
        const heal = Math.min(this.maxHp - this.hp, 6);
        this.hp += heal;
        this.ghostHp = Math.max(this.ghostHp, this.hp);
        this.sound.playDroneAction();
        this.spawnBurstParticles(this.playerX, 1.0, this.playerZ, 8, 0x22c55e, 3.6);
      }
      return;
    }

    if (droneId === 'cryo_drone') {
      let hitAny = false;
      const dmg = Math.round(18 * this.getEffectiveDamageMultiplier());
      for (let i = this.zombies.length - 1; i >= 0; i--) {
        const z = this.zombies[i];
        if (z.dying) continue;
        const zdx = z.x - this.playerX;
        const zdz = z.z - this.playerZ;
        const d = Math.hypot(zdx, zdz) || 0.001;
        if (d <= spec.range + z.radius) {
          hitAny = true;
          z.cryoTimer = Math.max(z.cryoTimer, 3.2);
          this.damageZombie(z, dmg, false, zdx / d, zdz / d, 2.0, true, 'cryo');
        }
      }
      if (hitAny) {
        this.sound.playDroneAction();
        this.spawnFlashRing(this.playerX, this.playerZ, spec.range, 0x22d3ee, 0.28);
      }
      return;
    }

    // Laser Scout targeting
    let best: ActiveZombie | null = null;
    let bestDistSq = spec.range * spec.range;
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.dying) continue;
      const zdx = z.x - dx;
      const zdz = z.z - dz;
      const dSq = zdx * zdx + zdz * zdz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = z;
      }
    }
    if (!best) return;

    const zdx = best.x - dx;
    const zdz = best.z - dz;
    const dist = Math.sqrt(bestDistSq) || 0.1;
    const yaw = Math.atan2(-zdx, -zdz);
    this.droneRig.root.rotation.y = yaw;
    this.spawnTracer(dx, bob - 0.1, dz, yaw, dist, 0x38bdf8);
    this.sound.playDroneAction();

    const dmg = Math.round(28 * this.getEffectiveDamageMultiplier());
    this.damageZombie(best, dmg, false, zdx / dist, zdz / dist, 1.4, true);
  }

  private updatePhase1CombatEffects(dt: number): void {
    const obstacles = this.getObstacles();
    const halfSize = this.getHalfSize();

    // 1. Homing Micro-Missiles (MML-4 / Swarm Barrage)
    for (let i = this.homingMissiles.length - 1; i >= 0; i--) {
      const hm = this.homingMissiles[i];
      hm.life -= dt;
      let target: ActiveZombie | undefined;
      if (hm.targetId !== null) {
        target = this.zombies.find((z) => z.id === hm.targetId && !z.dying);
      }
      if (!target) {
        let bestSq = 25 * 25;
        for (const z of this.zombies) {
          if (z.dying) continue;
          const dSq = (z.x - hm.x) ** 2 + (z.z - hm.z) ** 2;
          if (dSq < bestSq) {
            bestSq = dSq;
            target = z;
          }
        }
        if (target) hm.targetId = target.id;
      }

      if (target) {
        const dx = target.x - hm.x;
        const dz = target.z - hm.z;
        const d = Math.hypot(dx, dz) || 1;
        const desiredVx = (dx / d) * 18.5;
        const desiredVz = (dz / d) * 18.5;
        hm.vx += (desiredVx - hm.vx) * Math.min(1, dt * 8.5);
        hm.vz += (desiredVz - hm.vz) * Math.min(1, dt * 8.5);
      }

      hm.x += hm.vx * dt;
      hm.z += hm.vz * dt;
      hm.mesh.position.set(hm.x, hm.y, hm.z);
      hm.mesh.rotation.y = Math.atan2(-hm.vx, -hm.vz);

      let detonate = hm.life <= 0 || Math.abs(hm.x) >= halfSize || Math.abs(hm.z) >= halfSize;
      if (!detonate) {
        for (const z of this.zombies) {
          if (z.dying) continue;
          if (Math.hypot(z.x - hm.x, z.z - hm.z) <= z.radius + 0.65) {
            detonate = true;
            break;
          }
        }
      }
      if (!detonate) {
        for (const obs of obstacles) {
          if (
            obs.blocksBullets &&
            Math.abs(hm.x - obs.x) <= obs.halfW + 0.25 &&
            Math.abs(hm.z - obs.z) <= obs.halfD + 0.25
          ) {
            detonate = true;
            break;
          }
        }
      }

      if (detonate) {
        this.scene.remove(hm.mesh);
        this.homingMissiles.splice(i, 1);
        this.sound.playBomberExplosion();
        this.spawnFlashRing(hm.x, hm.z, hm.blastRadius, 0xf97316, 0.28);
        this.spawnBurstParticles(hm.x, 0.7, hm.z, 14, 0xfbbf24, 7.6);
        for (let j = this.zombies.length - 1; j >= 0; j--) {
          const z = this.zombies[j];
          if (z.dying) continue;
          const dx = z.x - hm.x;
          const dz = z.z - hm.z;
          const d = Math.hypot(dx, dz) || 0.001;
          if (d <= hm.blastRadius + z.radius) {
            const falloff = Math.max(0.55, 1 - (d / (hm.blastRadius + 1)) * 0.45);
            z.lastHitWeaponId = 'micro_launcher';
            this.damageZombie(
              z,
              Math.round(
                hm.damage * falloff * this.getBlastDamageMultiplier(),
              ),
              true,
              dx / d,
              dz / d,
              7.5,
              true,
            );
          }
        }
      }
    }

    // 2. Void Cleaver Crescent Energy Waves
    for (let i = this.crescentWaves.length - 1; i >= 0; i--) {
      const cw = this.crescentWaves[i];
      cw.life -= dt;
      cw.x += cw.dirX * cw.speed * dt;
      cw.z += cw.dirZ * cw.speed * dt;
      cw.mesh.position.set(cw.x, 0.95, cw.z);
      if (cw.life <= 0 || Math.abs(cw.x) > halfSize || Math.abs(cw.z) > halfSize) {
        this.scene.remove(cw.mesh);
        this.crescentWaves.splice(i, 1);
        continue;
      }
      for (let j = this.zombies.length - 1; j >= 0; j--) {
        const z = this.zombies[j];
        if (z.dying || cw.hitIds.has(z.id)) continue;
        if (Math.hypot(z.x - cw.x, z.z - cw.z) <= z.radius + 1.15) {
          cw.hitIds.add(z.id);
          this.damageZombie(z, cw.damage, true, cw.dirX, cw.dirZ, 6.0, true);
        }
      }
    }

    // 3. Singularity Railgun Gravity Pull Vortices
    for (let i = this.singularityVortices.length - 1; i >= 0; i--) {
      const sv = this.singularityVortices[i];
      sv.life -= dt;
      sv.group.rotation.y += dt * 4.5;
      sv.tickTimer -= dt;
      for (let j = this.zombies.length - 1; j >= 0; j--) {
        const z = this.zombies[j];
        if (z.dying || z.kind === 'boss' || z.affixes.includes('cryo_proof')) continue;
        const dx = sv.x - z.x;
        const dz = sv.z - z.z;
        const dist = Math.hypot(dx, dz) || 0.001;
        if (dist <= 6.2 && dist > 0.45) {
          const pull = (6.8 * dt) / dist;
          z.x += dx * pull;
          z.z += dz * pull;
        }
      }
      if (sv.tickTimer <= 0) {
        sv.tickTimer = 0.45;
        for (let j = this.zombies.length - 1; j >= 0; j--) {
          const z = this.zombies[j];
          if (z.dying) continue;
          if (Math.hypot(z.x - sv.x, z.z - sv.z) <= 4.0) {
            this.damageZombie(z, sv.damage, false, 0, 1, 0, true);
          }
        }
      }
      if (sv.life <= 0) {
        this.scene.remove(sv.group);
        this.singularityVortices.splice(i, 1);
      }
    }

    // 4. Demolitionist Orbital Airstrikes
    for (let i = this.orbitalStrikes.length - 1; i >= 0; i--) {
      const os = this.orbitalStrikes[i];
      if (os.delay > 0) {
        os.delay -= dt;
        if (os.delay <= 0 && !os.ringGroup) {
          const rig = buildMortarTargetRing(3.8);
          rig.group.position.set(os.x, 0.04, os.z);
          this.scene.add(rig.group);
          os.ringGroup = rig.group;
          os.ringFillMat = rig.fillMat;
        }
        continue;
      }
      os.age += dt;
      if (os.ringGroup && os.ringFillMat) {
        const p = Math.min(1, os.age / os.duration);
        os.ringFillMat.opacity = 0.25 + p * 0.65;
        os.ringGroup.scale.setScalar(0.85 + p * 0.15);
      }
      if (os.age >= os.duration) {
        if (os.ringGroup) {
          this.scene.remove(os.ringGroup);
        }
        this.orbitalStrikes.splice(i, 1);
        const r = 4.2;
        this.sound.playMortarImpact();
        hapticMortarImpact();
        this.trauma = Math.min(1.0, this.trauma + 0.35);
        this.spawnFlashRing(os.x, os.z, r, 0xf97316, 0.32);
        this.spawnBurstParticles(os.x, 0.7, os.z, 18, 0xfbbf24, 9.0);
        const dmg = Math.round(310 * this.getEffectiveDamageMultiplier());
        for (let j = this.zombies.length - 1; j >= 0; j--) {
          const z = this.zombies[j];
          if (z.dying) continue;
          const dx = z.x - os.x;
          const dz = z.z - os.z;
          const dist = Math.hypot(dx, dz) || 0.001;
          if (dist <= r + z.radius) {
            this.damageZombie(z, dmg, true, dx / dist, dz / dist, 9.5, true);
          }
        }
      }
    }

    // 5. Napalm Bio-Blaster Burning Floor Zones
    for (let i = this.napalmZones.length - 1; i >= 0; i--) {
      const nz = this.napalmZones[i];
      nz.life -= dt;
      nz.mat.opacity = Math.max(0.08, (nz.life / nz.maxLife) * 0.52);
      nz.tickTimer -= dt;
      if (nz.tickTimer <= 0) {
        nz.tickTimer = 0.45;
        for (let j = this.zombies.length - 1; j >= 0; j--) {
          const z = this.zombies[j];
          if (z.dying) continue;
          if (Math.hypot(z.x - nz.x, z.z - nz.z) <= 2.4 + z.radius) {
            z.burnTimer = Math.max(z.burnTimer, 2.0);
            z.burnDps = Math.max(z.burnDps, 22);
            this.damageZombie(z, nz.damage, false, 0, 1, 0, true);
          }
        }
      }
      if (nz.life <= 0) {
        this.scene.remove(nz.mesh);
        nz.mat.dispose();
        this.napalmZones.splice(i, 1);
      }
    }
  }

  private updateV31AscensionEntities(dt: number): void {
    // 1. Chrono-Strider Holo Decoys
    for (let i = this.holoDecoys.length - 1; i >= 0; i--) {
      const hd = this.holoDecoys[i];
      hd.life -= dt;
      hd.mesh.rotation.y += dt * 1.4;
      if (hd.life <= 0) {
        this.scene.remove(hd.mesh);
        disposeObject3DTree(hd.mesh);
        this.holoDecoys.splice(i, 1);
      }
    }

    // 2. Pyro-Chemist Thermite Walls
    for (let i = this.thermiteWalls.length - 1; i >= 0; i--) {
      const tw = this.thermiteWalls[i];
      tw.life -= dt;
      tw.coreMat.opacity = 0.45 + 0.25 * Math.abs(Math.sin(this.lastTimestamp * 0.014));
      tw.tickTimer -= dt;
      if (tw.tickTimer <= 0) {
        tw.tickTimer = 0.45;
        const tickDmg = Math.round(42 * this.getEffectiveDamageMultiplier());
        for (let j = this.zombies.length - 1; j >= 0; j--) {
          const z = this.zombies[j];
          if (z.dying) continue;
          if (Math.hypot(z.x - tw.x, z.z - tw.z) <= 3.5 + z.radius) {
            z.burnTimer = Math.max(z.burnTimer, 2.5);
            z.burnDps = Math.max(z.burnDps, 34);
            z.cryoTimer = Math.max(z.cryoTimer, 1.0);
            this.damageZombie(z, tickDmg, false, 0, 1, 2.5, true);
          }
        }
      }
      if (tw.life <= 0) {
        this.scene.remove(tw.root);
        disposeObject3DTree(tw.root);
        this.thermiteWalls.splice(i, 1);
      }
    }

    // 3. Cyber-Necro Friendly Cyber-Thralls
    const obstacles = this.getObstacles();
    const halfSize = this.getHalfSize();
    for (let i = this.friendlyThralls.length - 1; i >= 0; i--) {
      const ft = this.friendlyThralls[i];
      ft.life -= dt;
      if (ft.attackCooldown > 0) ft.attackCooldown -= dt;
      if (ft.life <= 0) {
        this.scene.remove(ft.rig.root);
        disposeObject3DTree(ft.rig.root);
        this.friendlyThralls.splice(i, 1);
        continue;
      }

      let nearest: ActiveZombie | null = null;
      let bestDistSq = 18 * 18;
      for (let j = 0; j < this.zombies.length; j++) {
        const z = this.zombies[j];
        if (z.dying) continue;
        const dSq = (z.x - ft.x) ** 2 + (z.z - ft.z) ** 2;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          nearest = z;
        }
      }
      if (nearest) {
        const dx = nearest.x - ft.x;
        const dz = nearest.z - ft.z;
        const d = Math.sqrt(bestDistSq) || 0.001;
        ft.rig.root.rotation.y = Math.atan2(-dx, -dz);
        if (d > nearest.radius + 0.75) {
          const next = resolveArenaCollisions(
            ft.x + (dx / d) * ft.speed * dt,
            ft.z + (dz / d) * ft.speed * dt,
            0.42,
            obstacles,
            halfSize,
          );
          ft.x = next.x;
          ft.z = next.z;
          ft.rig.root.position.set(ft.x, 0, ft.z);
        } else if (ft.attackCooldown <= 0) {
          ft.attackCooldown = ft.overloaded ? 0.45 : 0.75;
          this.spawnBurstParticles(nearest.x, 0.85, nearest.z, 6, 0xc084fc, 4.4);
          this.damageZombie(
            nearest,
            ft.damage,
            ft.overloaded,
            dx / d,
            dz / d,
            3.0,
            true,
          );
        }
      }
    }

    // 4. Valkyrie Vanguard Orbital Rail-Beam
    if (this.orbitalBeamRemaining > 0 && this.orbitalBeamRig) {
      this.orbitalBeamRemaining -= dt;
      let target: ActiveZombie | null = null;
      let bestHp = -1;
      for (const z of this.zombies) {
        if (z.dying) continue;
        if (z.hp > bestHp) {
          bestHp = z.hp;
          target = z;
        }
      }
      const bx = target
        ? target.x
        : this.playerX - Math.sin(this.playerAimAngle) * 5.0;
      const bz = target
        ? target.z
        : this.playerZ - Math.cos(this.playerAimAngle) * 5.0;
      this.orbitalBeamRig.root.position.set(bx, 0, bz);
      this.orbitalBeamRig.root.rotation.y += dt * 5.5;
      this.orbitalBeamTickTimer -= dt;
      if (this.orbitalBeamTickTimer <= 0) {
        this.orbitalBeamTickTimer = 0.2;
        this.spawnBurstParticles(bx, 0.4, bz, 5, 0xfbbf24, 5.2);
        const tickDmg = Math.round(72 * this.getEffectiveDamageMultiplier());
        for (let j = this.zombies.length - 1; j >= 0; j--) {
          const z = this.zombies[j];
          if (z.dying) continue;
          const dx = z.x - bx;
          const dz = z.z - bz;
          const d = Math.hypot(dx, dz) || 0.001;
          if (d <= 3.1 + z.radius) {
            this.damageZombie(z, tickDmg, true, dx / d, dz / d, 2.5, true);
          }
        }
      }
      if (this.orbitalBeamRemaining <= 0) {
        this.orbitalBeamRemaining = 0;
        this.orbitalBeamRig.root.visible = false;
      }
    }

    // 5. Black Market Supply Drone Countdown
    if (this.blackMarketDrone && this.blackMarketDrone.active) {
      this.blackMarketDrone.remaining -= dt;
      this.blackMarketDrone.rig.dronePod.rotation.y += dt * 1.8;
      this.blackMarketDrone.rig.dronePod.position.y =
        1.8 + Math.sin(this.lastTimestamp * 0.004) * 0.14;
      if (this.blackMarketDrone.remaining <= 0) {
        this.dismissBlackMarket();
      }
    }
  }

  private damagePlayer(amount: number, dirX: number, dirZ: number): void {
    if (this.invulnTimer > 0 || this.phase !== 'playing') return;

    if (this.career.selectedClass === 'vanguard' && this.ultimateActiveTimer > 0) {
      this.spawnFlashRing(this.playerX, this.playerZ, 2.2, 0x22d3ee, 0.24);
      this.floatingDamages.push({
        id: this.nextEntityId++,
        wx: this.playerX,
        wy: 1.9,
        wz: this.playerZ,
        amount: 0,
        isCrit: false,
        isWeakpoint: false,
        blockedByArmor: true,
        kind: 'shield',
        label: 'SHIELD',
        age: 0,
        duration: 0.55,
      });
      return;
    }

    const tech = getTechLabBonuses(this.career.techLab);
    let mitigated = Math.max(
      1,
      Math.round(
        amount *
          getDamageTakenMultiplier(this.upgradeLevels) *
          (1 - tech.armorDrBonus),
      ),
    );
    if (this.mode === 'weekly' && this.weeklyMutator === 'one_hit_chaos') {
      mitigated = Math.max(mitigated, Math.ceil(this.maxHp * 0.85));
    }
    if (this.overshield > 0) {
      const absorbed = Math.min(this.overshield, mitigated);
      this.overshield -= absorbed;
      mitigated -= absorbed;
      this.spawnFlashRing(this.playerX, this.playerZ, 1.9, 0x22d3ee, 0.24);
      this.floatingDamages.push({
        id: this.nextEntityId++,
        wx: this.playerX,
        wy: 1.9,
        wz: this.playerZ,
        amount: absorbed,
        isCrit: false,
        blockedByArmor: true,
        kind: 'shield',
        label: 'BARRIER',
        age: 0,
        duration: 0.5,
      });
      if (mitigated <= 0) {
        this.invulnTimer = 0.25;
        this.sound.playArmorClang();
        this.emitHudSnapshot(true);
        return;
      }
    }
    this.hp = this.isSandbox()
      ? Math.max(1, this.hp - mitigated)
      : Math.max(0, this.hp - mitigated);
    this.damageTaken += mitigated;
    this.invulnTimer = 0.45;
    this.bloodSplatter = 1.0;
    this.bloodSeed += 1;
    this.trauma = Math.min(1.0, this.trauma + 0.55);
    this.hitstopTimer = 0.04;
    hapticPlayerDamage();
    this.sound.playPlayerHurt();

    // Small knockback impulse away from attacker
    const resolved = resolveArenaCollisions(
      this.playerX + dirX * 0.55,
      this.playerZ + dirZ * 0.55,
      PLAYER_RADIUS,
      this.getObstacles(),
      this.getHalfSize(),
    );
    this.playerX = resolved.x;
    this.playerZ = resolved.z;

    this.spawnDirectionalBloodBurst(
      this.playerX,
      0.9,
      this.playerZ,
      dirX,
      dirZ,
      14,
      6.0,
      true,
    );
    this.spawnBloodDecal(this.playerX, this.playerZ, 0.72);

    if (this.hp <= 0) {
      if (!this.hasUsedRevive) {
        this.uiSimulationPaused = false;
        this.clearHeldInputs();
        this.playerRig.root.visible = true;
        this.setPhase('revive');
        this.emitHudSnapshot(true);
        return;
      }
      this.finalizeGameOver();
    }
    this.emitHudSnapshot(true);
  }

  private updatePickups(dt: number): void {
    const magnetActive = this.career.equippedDrone === 'scrap_magnet';
    if (magnetActive && this.supplyCrate) {
      const sdx = this.playerX - this.supplyCrate.x;
      const sdz = this.playerZ - this.supplyCrate.z;
      const sDist = Math.hypot(sdx, sdz) || 0.001;
      if (sDist <= 13 && sDist > 0.6) {
        this.supplyCrate.x += (sdx / sDist) * 6.5 * dt;
        this.supplyCrate.z += (sdz / sDist) * 6.5 * dt;
        this.supplyCrate.mesh.position.set(this.supplyCrate.x, 0, this.supplyCrate.z);
      }
    }

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.age += dt;
      const body = p.mesh.getObjectByName('pickup-body');
      if (body) {
        body.rotation.y += dt * 1.9;
        body.position.y = Math.sin(p.age * 4) * 0.1;
      }

      const pdx = this.playerX - p.x;
      const pdz = this.playerZ - p.z;
      const dist = Math.hypot(pdx, pdz);
      if (magnetActive && dist <= 13 && dist > 0.5) {
        p.x += (pdx / dist) * 9.5 * dt;
        p.z += (pdz / dist) * 9.5 * dt;
        p.mesh.position.set(p.x, 0, p.z);
      }
      if (dist <= PLAYER_RADIUS + 0.72) {
        this.applyPickup(p.kind);
        this.scene.remove(p.mesh);
        this.pickups.splice(i, 1);
        continue;
      }

      if (p.age >= p.life) {
        this.scene.remove(p.mesh);
        this.pickups.splice(i, 1);
      }
    }
  }

  private applyPickup(kind: CrateKind): void {
    this.sound.playPickup(kind);
    if (kind === 'health') {
      const healed = Math.min(this.maxHp - this.hp, 35);
      this.hp += healed;
      this.pickupToast = healed > 0 ? `+${healed} HEALTH` : 'HEALTH FULL';
      this.spawnBurstParticles(this.playerX, 0.8, this.playerZ, 10, 0x22c55e, 4.2);
    } else if (kind === 'ammo') {
      const granted = grantAmmoCrate(this.weapons, (id) =>
        this.getWeaponMagSize(id),
      );
      this.pickupToast = granted.length > 0 ? granted.join(' · ') : 'AMMO FULL';
      this.spawnBurstParticles(this.playerX, 0.8, this.playerZ, 10, 0xf59e0b, 4.2);
    } else {
      this.rapidFireRemaining = 8.0;
      this.pickupToast = 'RAPID FIRE · 8s';
      this.spawnBurstParticles(this.playerX, 0.8, this.playerZ, 12, 0xef4444, 5.0);
    }
    this.pickupToastTimer = 2.0;
    this.emitHudSnapshot(true);
  }

  private spawnTracer(
    x: number,
    y: number,
    z: number,
    angle: number,
    length: number,
    colorHex: number,
  ): void {
    const slot = this.tracers[this.tracerCursor];
    this.tracerCursor = (this.tracerCursor + 1) % MAX_TRACERS;
    _color.setHex(colorHex);
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.angle = angle;
    slot.length = Math.max(0.4, length);
    slot.r = _color.r;
    slot.g = _color.g;
    slot.b = _color.b;
    slot.life = slot.maxLife;
  }

  private spawnBurstParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
    speed: number,
  ): void {
    _color.setHex(colorHex);
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      const theta = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.75);
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = Math.cos(theta) * spd;
      slot.vy = 1.8 + Math.random() * 3.5;
      slot.vz = Math.sin(theta) * spd;
      slot.maxLife = 0.25 + Math.random() * 0.25;
      slot.life = slot.maxLife;
      slot.size = 0.7 + Math.random() * 0.7;
      slot.r = _color.r;
      slot.g = _color.g;
      slot.b = _color.b;
      slot.splatsOnLand = false;
    }
  }

  private spawnDirectionalBloodBurst(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
    count: number,
    speed: number,
    splatsOnLand: boolean,
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      const baseAngle = Math.atan2(dirZ, dirX);
      const sprayAngle = baseAngle + (Math.random() - 0.5) * 1.15;
      const spd = speed * (0.55 + Math.random() * 0.85);
      const shade = 0.65 + Math.random() * 0.35;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = Math.cos(sprayAngle) * spd;
      slot.vy = 1.5 + Math.random() * 3.2;
      slot.vz = Math.sin(sprayAngle) * spd;
      slot.maxLife = 0.28 + Math.random() * 0.24;
      slot.life = slot.maxLife;
      slot.size = 0.65 + Math.random() * 0.75;
      slot.r = 0.88 * shade;
      slot.g = 0.08 * shade;
      slot.b = 0.1 * shade;
      slot.splatsOnLand = splatsOnLand;
    }
  }

  private spawnRainSplash(x: number, z: number): void {
    const slot = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    const theta = Math.random() * Math.PI * 2;
    slot.active = true;
    slot.x = x;
    slot.y = 0.06;
    slot.z = z;
    slot.vx = Math.cos(theta) * 1.1;
    slot.vy = 1.6 + Math.random() * 0.9;
    slot.vz = Math.sin(theta) * 1.1;
    slot.maxLife = 0.15;
    slot.life = 0.15;
    slot.size = 0.26;
    slot.r = 0.72;
    slot.g = 0.88;
    slot.b = 0.98;
    slot.splatsOnLand = false;
  }

  private spawnShellCasing(x: number, z: number, aimAngle: number): void {
    const slot = this.casings[this.casingCursor];
    this.casingCursor = (this.casingCursor + 1) % MAX_CASINGS;
    // Eject to the right of the gun barrel
    const rightX = Math.cos(aimAngle);
    const rightZ = -Math.sin(aimAngle);
    const spd = 2.6 + Math.random() * 1.4;
    slot.active = true;
    slot.x = x;
    slot.y = 0.96;
    slot.z = z;
    slot.vx = rightX * spd + (Math.random() - 0.5) * 0.8;
    slot.vy = 2.8 + Math.random() * 1.2;
    slot.vz = rightZ * spd + (Math.random() - 0.5) * 0.8;
    slot.rx = Math.random() * Math.PI;
    slot.ry = aimAngle;
    slot.rz = Math.random() * Math.PI;
    slot.vrx = (Math.random() * 2 - 1) * 14;
    slot.vry = (Math.random() * 2 - 1) * 12;
    slot.maxLife = 0.85;
    slot.life = slot.maxLife;
  }

  private spawnBloodDecal(x: number, z: number, scale: number): void {
    const slot = this.decals[this.decalCursor];
    this.decalCursor = (this.decalCursor + 1) % MAX_DECALS;
    slot.active = true;
    slot.age = 0;
    slot.opacity = 0.86;
    slot.mat.map = this.bloodSplatTex;
    slot.mat.opacity = slot.opacity;
    slot.mesh.position.set(x, 0.018, z);
    slot.mesh.rotation.z = Math.random() * Math.PI * 2;
    const s = scale * (0.9 + Math.random() * 0.4);
    slot.targetScaleX = s;
    slot.targetScaleY = s;
    slot.currentScaleX = s * 0.35;
    slot.currentScaleY = s * 0.35;
    slot.mesh.scale.set(slot.currentScaleX, slot.currentScaleY, 1);
    slot.mesh.visible = true;
  }

  private spawnDirectionalBloodStreak(
    x: number,
    z: number,
    angle: number,
    scale: number,
  ): void {
    const slot = this.decals[this.decalCursor];
    this.decalCursor = (this.decalCursor + 1) % MAX_DECALS;
    slot.active = true;
    slot.age = 0;
    slot.opacity = 0.84;
    slot.mat.map = this.bloodStreakTex;
    slot.mat.opacity = slot.opacity;
    slot.mesh.position.set(x, 0.019, z);
    // Align canvas top (-Y in plane before X-rotation -> -Z world forward) with shot angle
    slot.mesh.rotation.z = angle + (Math.random() - 0.5) * 0.22;
    const sx = scale * (0.65 + Math.random() * 0.25);
    const sy = scale * (1.25 + Math.random() * 0.45);
    slot.targetScaleX = sx;
    slot.targetScaleY = sy;
    slot.currentScaleX = sx * 0.4;
    slot.currentScaleY = sy * 0.3;
    slot.mesh.scale.set(slot.currentScaleX, slot.currentScaleY, 1);
    slot.mesh.visible = true;
  }

  private setWeatherKind(next: WeatherKind): void {
    if (this.weatherKind === next) return;
    this.weatherKind = next;
    const preset = WEATHER_PRESETS[next];
    this.weatherTimer = preset.durationSec;
    if (next === 'storm') {
      this.lightningTimer = 1.6;
    }
    if (this.phase === 'playing' && !this.waveBanner) {
      this.pickupToast = `WEATHER · ${preset.label.toUpperCase()}`;
      this.pickupToastTimer = 2.0;
    }
    this.emitHudSnapshot(true);
  }

  private applyWeatherImmediate(kind: WeatherKind): void {
    this.weatherKind = kind;
    const preset = WEATHER_PRESETS[kind];
    this.weatherTimer = preset.durationSec;
    this.weatherRainStrength = preset.rainIntensity;
    this.weatherFogDensity = preset.fogDensity;
    this.weatherWindX = preset.windX;
    this.weatherWindZ = preset.windZ;
    this.fogColorCurrent.setHex(preset.fogColorHex);
    this.fogColorTarget.setHex(preset.fogColorHex);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = preset.fogDensity;
      this.scene.fog.color.copy(this.fogColorCurrent);
    }
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.fogColorCurrent);
    }
    if (this.groundMat) {
      this.groundMat.roughness = preset.groundRoughness;
      this.groundMat.metalness = preset.groundMetalness;
    }
    if (kind === 'storm') {
      this.lightningTimer = 1.4;
    }
  }

  private updateWeatherVisuals(dt: number): void {
    const preset = WEATHER_PRESETS[this.weatherKind];
    const k = 1 - Math.exp(-1.4 * dt);

    this.weatherRainStrength += (preset.rainIntensity - this.weatherRainStrength) * k;
    this.weatherFogDensity += (preset.fogDensity - this.weatherFogDensity) * k;
    this.weatherWindX += (preset.windX - this.weatherWindX) * k;
    this.weatherWindZ += (preset.windZ - this.weatherWindZ) * k;
    this.fogColorTarget.setHex(preset.fogColorHex);
    this.fogColorCurrent.lerp(this.fogColorTarget, k);

    if (this.groundMat) {
      this.groundMat.roughness += (preset.groundRoughness - this.groundMat.roughness) * k;
      this.groundMat.metalness += (preset.groundMetalness - this.groundMat.metalness) * k;
    }

    if (this.dustMat) {
      const mistOpacity =
        this.weatherKind === 'mist'
          ? 0.65
          : this.weatherKind === 'storm'
            ? 0.25
            : 0.4;
      this.dustMat.opacity += (mistOpacity - this.dustMat.opacity) * k;
    }

    // Lightning during storm
    if (preset.lightningEnabled) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningFlash = 1.0;
        this.lightningTimer = 5.5 + Math.random() * 5.5;
        this.sound.playThunder(0.9);
      }
    }
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.4);
    }
    const flashBoost = this.lightningFlash * this.lightningFlash;

    const isBlackoutLighting =
      this.empActive ||
      this.mode === 'blackout' ||
      this.dailyMutator === 'blackout_surge';
    const overchargeBoost = this.overchargeTimer > 0 ? 0.65 : 0;
    const bloodMoon = this.bloodMoonRemaining > 0;
    const baseMoon = (isBlackoutLighting ? 0.14 : 1.42) + overchargeBoost;
    const baseHemi = (isBlackoutLighting ? 0.16 : 1.02) + overchargeBoost * 0.6;
    const ambientMult = preset.ambientIntensityMult ?? 1;

    if (this.moonLight) {
      this.moonLight.intensity = baseMoon * ambientMult + flashBoost * 2.8;
      this.moonLight.color.setHex(bloodMoon ? 0xef4444 : 0xa5c8ff);
    }
    if (this.hemiLight) {
      this.hemiLight.color.setHex(preset.ambientLightHex ?? 0x5275b5);
      this.hemiLight.intensity = baseHemi * ambientMult + flashBoost * 1.15;
    }
    if (this.rainMat) {
      this.rainMat.color.setHex(preset.rainColorHex ?? 0xbae6fd);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = isBlackoutLighting
        ? Math.max(this.weatherFogDensity, 0.024)
        : this.weatherFogDensity;
      this.scene.fog.color
        .copy(this.fogColorCurrent)
        .lerp(bloodMoon ? _color.setHex(0x450a0a) : this.lightningColor, bloodMoon ? 0.45 : flashBoost * 0.45);
    }
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background
        .copy(this.fogColorCurrent)
        .lerp(bloodMoon ? _color.setHex(0x450a0a) : this.lightningColor, bloodMoon ? 0.45 : flashBoost * 0.45);
    }

    // Rain InstancedMesh animation (modulated by Graphics Quality setting)
    const rainQualityScale = getRainQualityScale(this.settings.graphicsQuality);
    const activeDrops = Math.floor(
      MAX_RAIN_DROPS * this.weatherRainStrength * rainQualityScale,
    );
    if (activeDrops <= 2) {
      this.rainMesh.visible = false;
    } else {
      this.rainMesh.visible = true;
      const tiltX = Math.atan2(this.weatherWindZ, 19);
      const tiltZ = -Math.atan2(this.weatherWindX, 19);
      _quat.setFromEuler(_euler.set(tiltX, 0, tiltZ));
      for (let i = 0; i < MAX_RAIN_DROPS; i++) {
        if (i >= activeDrops) {
          _mat4.makeScale(0, 0, 0);
          this.rainMesh.setMatrixAt(i, _mat4);
          continue;
        }
        const drop = this.rainDrops[i];
        drop.x += this.weatherWindX * dt;
        drop.z += this.weatherWindZ * dt;
        drop.y -= drop.speed * dt;
        if (drop.y <= 0.05) {
          if (Math.random() < 0.08 * this.weatherRainStrength) {
            this.spawnRainSplash(drop.x, drop.z);
          }
          drop.y = 12.5 + Math.random() * 3.5;
          drop.x = this.playerX + (Math.random() * 2 - 1) * 19;
          drop.z = this.playerZ + (Math.random() * 2 - 1) * 19;
        }
        _vec3B.set(drop.x, drop.y, drop.z);
        _scale.set(1, drop.len, 1);
        _mat4.compose(_vec3B, _quat, _scale);
        this.rainMesh.setMatrixAt(i, _mat4);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private updateVisualEffects(dt: number): void {
    this.updateWeatherVisuals(dt);

    if (this.reactorCore) {
      this.reactorCore.crystal.rotation.y += dt * 1.4;
      this.reactorCore.crystal.position.y =
        1.55 + Math.sin(this.lastTimestamp * 0.004) * 0.1;
      const ratio = this.reactorCore.hp / Math.max(1, this.reactorCore.maxHp);
      const col = ratio > 0.5 ? 0x38bdf8 : ratio > 0.25 ? 0xf59e0b : 0xef4444;
      this.reactorCore.coreMat.color.setHex(col);
      this.reactorCore.coreMat.emissive.setHex(col);
    }

    if (this.extractionZone && this.extractionZone.active) {
      this.extractionZone.rotor.rotation.y += dt * 22;
      this.extractionZone.chopper.position.y =
        7.1 + Math.sin(this.lastTimestamp * 0.004) * 0.24;
    }

    // Ambient drifting night dust motes
    if (this.ambientDust) {
      const half = this.getHalfSize();
      const attr = this.ambientDust.geometry.getAttribute(
        'position',
      ) as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] +=
          (Math.sin(this.lastTimestamp * 0.0005 + i) * 0.18 + this.weatherWindX * 0.35) *
          dt;
        arr[i + 1] += 0.12 * dt;
        arr[i + 2] += this.weatherWindZ * 0.25 * dt;
        if (arr[i] > half) arr[i] = -half;
        if (arr[i] < -half) arr[i] = half;
        if (arr[i + 2] > half) arr[i + 2] = -half;
        if (arr[i + 2] < -half) arr[i + 2] = half;
        if (arr[i + 1] > 5.2) arr[i + 1] = 0.4;
      }
      attr.needsUpdate = true;
    }

    // Dynamic blood decal spreading & rain washout
    const washRate = WEATHER_PRESETS[this.weatherKind].wetnessWashRate;
    const growK = 1 - Math.exp(-9.5 * dt);
    for (let i = 0; i < this.decals.length; i++) {
      const d = this.decals[i];
      if (!d.active) continue;
      d.age += dt;
      d.currentScaleX += (d.targetScaleX - d.currentScaleX) * growK;
      d.currentScaleY += (d.targetScaleY - d.currentScaleY) * growK;
      d.mesh.scale.set(d.currentScaleX, d.currentScaleY, 1);

      if (washRate > 0 && d.age > 2.2) {
        d.opacity = Math.max(0, d.opacity - washRate * dt);
        d.mat.opacity = d.opacity;
        if (d.opacity <= 0.02) {
          d.active = false;
          d.mesh.visible = false;
        }
      }
    }

    // Subtle burn-barrel firelight flicker & rising sparks
    for (let i = 0; i < this.cornerEmbers.length; i++) {
      const ember = this.cornerEmbers[i];
      const pulse =
        0.85 +
        0.22 * Math.sin(this.lastTimestamp * 0.008 + ember.phase) +
        0.12 * Math.cos(this.lastTimestamp * 0.019 + ember.phase * 2);
      const emberMat = ember.mesh.material as THREE.MeshStandardMaterial;
      emberMat.emissiveIntensity = 1.9 + pulse * 0.65;
      if (ember.light) {
        ember.light.intensity = 7.5 + pulse * 3.5;
      }
    }

    // Subtle organic sodium-vapor streetlamp flicker & rare brownout hum
    const timeSec = this.lastTimestamp * 0.001;
    for (let i = 0; i < this.streetLamps.length; i++) {
      const lamp = this.streetLamps[i];
      lamp.glitchCooldown -= dt;
      if (lamp.glitchCooldown <= 0) {
        lamp.glitchTimer = 0.16 + Math.random() * 0.16;
        lamp.glitchCooldown = 4.0 + Math.random() * 6.5;
      }
      let dip = 0;
      if (lamp.glitchTimer > 0) {
        lamp.glitchTimer = Math.max(0, lamp.glitchTimer - dt);
        dip = 0.24 * Math.abs(Math.sin(timeSec * 38 + lamp.phase));
      }
      const hum =
        0.95 +
        0.045 * Math.sin(timeSec * 2.3 + lamp.phase) +
        0.025 * Math.sin(timeSec * 11.4 + lamp.phase * 1.9);
      const flicker = Math.max(0.62, Math.min(1.06, hum - dip));
      if (lamp.rig.pointLight) {
        lamp.rig.pointLight.intensity = 18 * flicker;
      }
      lamp.rig.bulbMat.emissiveIntensity = 2.4 * flicker;
      lamp.rig.coneMat.opacity = 0.055 * (0.65 + 0.35 * flicker);
      lamp.rig.poolMat.opacity = 0.72 + 0.22 * flicker;
    }

    // Dynamic PointLight pool following highest-priority/nearest living zombies
    if (this.zombieLights.length > 0) {
      this.zombieLightCandidates.length = 0;
      for (let i = 0; i < this.zombies.length; i++) {
        const z = this.zombies[i];
        if (z.dying) continue;
        const dx = z.x - this.playerX;
        const dz = z.z - this.playerZ;
        const distSq = dx * dx + dz * dz;
        const score = z.kind === 'boss' ? -10000 + distSq : distSq;
        this.zombieLightCandidates.push({ z, score });
      }
      this.zombieLightCandidates.sort((a, b) => a.score - b.score);

      for (let i = 0; i < this.zombieLights.length; i++) {
        const zLight = this.zombieLights[i];
        if (i >= this.zombieLightCandidates.length) {
          zLight.intensity = 0;
          continue;
        }
        const z = this.zombieLightCandidates[i].z;
        const pulse = 0.88 + 0.12 * Math.sin(timeSec * 5.2 + z.weaveSeed);
        const yHeight =
          z.kind === 'boss'
            ? 1.85
            : z.kind === 'brute' ||
                z.kind === 'breacher' ||
                z.kind === 'juggernaut' ||
                z.kind === 'siege_breaker'
              ? 1.35
              : 1.05;
        zLight.position.set(z.x, yHeight, z.z);
        if (z.kind === 'boss') {
          zLight.color.setHex(0xf43f5e);
          zLight.distance = 8.5;
          zLight.intensity = 6.8 * pulse;
        } else if (z.kind === 'runner' || z.kind === 'ravager') {
          zLight.color.setHex(z.kind === 'ravager' ? 0xf43f5e : 0xff2e2e);
          zLight.distance = 6.2;
          zLight.intensity = 4.2 * pulse;
        } else if (z.kind === 'brute' || z.kind === 'juggernaut') {
          zLight.color.setHex(z.kind === 'juggernaut' ? 0xf59e0b : 0xff7b00);
          zLight.distance = 6.8;
          zLight.intensity = 4.8 * pulse;
        } else if (z.kind === 'spitter' || z.kind === 'matriarch' || z.kind === 'crawler') {
          zLight.color.setHex(z.kind === 'matriarch' ? 0x10b981 : z.kind === 'crawler' ? 0x34d399 : 0x84cc16);
          zLight.distance = 6.0;
          zLight.intensity = 4.4 * pulse;
        } else if (z.kind === 'stalker' || z.kind === 'necromancer') {
          zLight.color.setHex(z.kind === 'necromancer' ? 0xc084fc : 0xa855f7);
          zLight.distance = 5.4;
          zLight.intensity = (z.kind === 'necromancer' || z.revealTimer > 0 ? 4.0 : 1.5) * pulse;
        } else if (z.kind === 'breacher' || z.kind === 'siege_breaker') {
          zLight.color.setHex(z.kind === 'siege_breaker' ? 0xef4444 : 0x38bdf8);
          zLight.distance = 6.4;
          zLight.intensity = 4.2 * pulse;
        } else {
          zLight.color.setHex(0xa3e635);
          zLight.distance = 5.2;
          zLight.intensity = 3.1 * pulse;
        }
      }
    }

    // Muzzle flash fade
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) {
        this.playerRig.muzzleFlash.visible = false;
        if (this.playerRig.flashLight) this.playerRig.flashLight.intensity = 0;
      }
    }

    // InstancedMesh Bullet Tracers update
    let anyTracerUpdated = false;
    for (let i = 0; i < MAX_TRACERS; i++) {
      const t = this.tracers[i];
      if (!t.active) continue;
      anyTracerUpdated = true;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        _mat4.makeScale(0, 0, 0);
        this.tracerMesh.setMatrixAt(i, _mat4);
        continue;
      }
      const alpha = Math.max(0.05, t.life / t.maxLife);
      _quat.setFromEuler(_euler.set(0, t.angle, 0));
      _vec3B.set(t.x, t.y, t.z);
      _scale.set(alpha, alpha, t.length);
      _mat4.compose(_vec3B, _quat, _scale);
      this.tracerMesh.setMatrixAt(i, _mat4);
      _color.setRGB(t.r * alpha, t.g * alpha, t.b * alpha);
      this.tracerMesh.setColorAt(i, _color);
    }
    if (anyTracerUpdated) {
      this.tracerMesh.instanceMatrix.needsUpdate = true;
      if (this.tracerMesh.instanceColor) {
        this.tracerMesh.instanceColor.needsUpdate = true;
      }
    }

    // InstancedMesh Brass Shell Casings update
    let anyCasingUpdated = false;
    for (let i = 0; i < MAX_CASINGS; i++) {
      const c = this.casings[i];
      if (!c.active) continue;
      anyCasingUpdated = true;
      c.life -= dt;
      if (c.life <= 0) {
        c.active = false;
        _mat4.makeScale(0, 0, 0);
        this.casingMesh.setMatrixAt(i, _mat4);
        continue;
      }
      c.vy -= 16 * dt;
      c.x += c.vx * dt;
      c.z += c.vz * dt;
      c.y += c.vy * dt;
      if (c.y <= 0.04) {
        c.y = 0.04;
        if (c.vy < -0.6) {
          c.vy = -c.vy * 0.36;
        } else {
          c.vy = 0;
        }
        c.vx *= 0.82;
        c.vz *= 0.82;
        c.vrx *= 0.72;
        c.vry *= 0.72;
      }
      c.rx += c.vrx * dt;
      c.ry += c.vry * dt;
      const fade = c.life < 0.25 ? Math.max(0, c.life / 0.25) : 1;
      _quat.setFromEuler(_euler.set(c.rx, c.ry, c.rz));
      _vec3B.set(c.x, c.y, c.z);
      _scale.set(fade, fade, fade);
      _mat4.compose(_vec3B, _quat, _scale);
      this.casingMesh.setMatrixAt(i, _mat4);
    }
    if (anyCasingUpdated) {
      this.casingMesh.instanceMatrix.needsUpdate = true;
    }

    // Particles InstancedMesh update
    let anyParticleUpdated = false;
    _quat.identity();
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyParticleUpdated = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      const nextY = p.y + p.vy * dt;
      if (nextY <= 0.05 && p.vy < 0 && p.splatsOnLand) {
        p.splatsOnLand = false;
        if (Math.random() < 0.42) {
          this.spawnBloodDecal(p.x, p.z, 0.35 + Math.random() * 0.3);
        }
        p.vx *= 0.25;
        p.vz *= 0.25;
        p.vy = 0;
      }
      p.y = Math.max(0.05, nextY);
      p.z += p.vz * dt;
      const s = p.size * (p.life / p.maxLife);
      _vec3B.set(p.x, p.y, p.z);
      _scale.set(s, s, s);
      _mat4.compose(_vec3B, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      _color.setRGB(p.r, p.g, p.b);
      this.particleMesh.setColorAt(i, _color);
    }
    if (anyParticleUpdated) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private updateGameplayCamera(dt: number): void {
    const portrait = this.viewportW < 700;
    const isKillCam = this.bossKillCamTimer > 0;
    const height = (portrait ? 23.5 : 19.2) * (isKillCam ? 0.72 : 1);
    const backOffset = (portrait ? 12.2 : 10.8) * (isKillCam ? 0.72 : 1);

    // Slight aim lead toward player facing, or cinematic focus on dying boss
    const leadX = -Math.sin(this.playerAimAngle) * 1.4;
    const leadZ = -Math.cos(this.playerAimAngle) * 1.4;
    const focusX = isKillCam ? this.bossKillCamX : this.playerX + leadX;
    const focusZ = isKillCam ? this.bossKillCamZ : this.playerZ + leadZ * 0.55;

    const targetX = focusX;
    const targetZ = focusZ + backOffset;

    const k = 1 - Math.exp(-8.5 * dt);
    this.camPos.x += (targetX - this.camPos.x) * k;
    this.camPos.y += (height - this.camPos.y) * k;
    this.camPos.z += (targetZ - this.camPos.z) * k;

    this.camLook.x += ((isKillCam ? this.bossKillCamX : this.playerX + leadX * 0.65) - this.camLook.x) * k;
    this.camLook.y = isKillCam ? 1.1 : 0.6;
    this.camLook.z += ((isKillCam ? this.bossKillCamZ : this.playerZ + leadZ * 0.65) - this.camLook.z) * k;

    // Exponentially damped directional camera recoil + trauma shake
    this.camRecoilX = THREE.MathUtils.damp(this.camRecoilX, 0, 14, dt);
    this.camRecoilZ = THREE.MathUtils.damp(this.camRecoilZ, 0, 14, dt);

    // Decaying trauma * trauma camera shake
    this.trauma = Math.max(0, this.trauma - dt * 2.2);
    const shake = this.trauma * this.trauma;
    const sx = (Math.random() * 2 - 1) * shake * 0.65 + this.camRecoilX;
    const sy = (Math.random() * 2 - 1) * shake * 0.45;
    const sz = (Math.random() * 2 - 1) * shake * 0.65 + this.camRecoilZ;

    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z + sz);
    this.camera.lookAt(this.camLook.x, this.camLook.y, this.camLook.z);
  }

  private updateFloatingDamage(dt: number): void {
    if (this.floatingDamages.length === 0) return;
    const projected: FloatingDamage[] = [];
    for (let i = this.floatingDamages.length - 1; i >= 0; i--) {
      const f = this.floatingDamages[i];
      f.age += dt;
      f.wy += dt * 1.25;
      if (f.age >= f.duration) {
        this.floatingDamages.splice(i, 1);
        continue;
      }
      _vec3B.set(f.wx, f.wy, f.wz).project(this.camera);
      if (_vec3B.z >= -1 && _vec3B.z <= 1) {
        projected.push({
          id: f.id,
          x: (_vec3B.x * 0.5 + 0.5) * this.viewportW,
          y: (-_vec3B.y * 0.5 + 0.5) * this.viewportH,
          amount: f.amount,
          isCrit: f.isCrit,
          isWeakpoint: f.isWeakpoint,
          blockedByArmor: f.blockedByArmor,
          kind: f.kind,
          label: f.label,
          age: f.age,
          duration: f.duration,
        });
      }
    }
    this.callbacks.onFloatingDamageUpdate(projected);
  }

  private emitHudSnapshot(force: boolean): void {
    if (!force && this.disposed) return;
    this.lastEmittedPhase = this.phase;
    const reloadDur = this.getEffectiveReloadDuration(this.activeWeapon);
    const reloadProgress = this.isReloading
      ? 1 - Math.max(0, this.reloadTimer / reloadDur)
      : 0;
    const dashCd = this.getEffectiveDashCooldown();
    const dashCooldownProgress =
      this.dashCooldownTimer > 0
        ? 1 - Math.min(1, this.dashCooldownTimer / dashCd)
        : 1;
    const chipMods = computeChipModifiers(this.career.equippedChips);
    const gearCd =
      TACTICAL_GEAR_SPECS[this.equippedGear].cooldownSec *
      CLASS_SPECS[this.career.selectedClass].gearCooldownMult *
      chipMods.abilityCooldownMult;
    const gearCooldownProgress =
      this.gearCooldownTimer > 0
        ? 1 - Math.min(1, this.gearCooldownTimer / gearCd)
        : 1;
    const gearCooldownRemaining = Math.max(0, this.gearCooldownTimer);

    const gadgetCd = this.getEffectiveGadgetCooldown();
    const gadgetCooldownProgress =
      this.gadgetCharges >= this.gadgetMaxCharges
        ? 1
        : this.gadgetCooldownTimer > 0
          ? 1 - Math.min(1, this.gadgetCooldownTimer / gadgetCd)
          : 1;
    const gadgetCooldownRemaining =
      this.gadgetCharges >= this.gadgetMaxCharges
        ? 0
        : Math.max(0, this.gadgetCooldownTimer);

    const aliveEnemies: Array<{
      x: number;
      z: number;
      kind: ZombieKind;
      revealed?: boolean;
      isElite?: boolean;
    }> = [];
    let boss: ActiveZombie | undefined;
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.dying) continue;
      if (z.kind === 'boss') boss = z;
      aliveEnemies.push({
        x: z.x,
        z: z.z,
        kind: z.kind,
        revealed: z.kind === 'stalker' ? z.revealTimer > 0 : true,
        isElite: z.affixes.length > 0,
      });
    }
    const zombiesRemaining = this.wavePlan.queue.length + aliveEnemies.length;

    const hazards: MinimapHazard[] = [];
    for (let i = 0; i < this.acidPuddles.length; i++) {
      const p = this.acidPuddles[i];
      if (!p.active) continue;
      hazards.push({ x: p.x, z: p.z, kind: 'acid' });
    }
    for (let i = 0; i < this.activeMines.length; i++) {
      const m = this.activeMines[i];
      hazards.push({ x: m.x, z: m.z, kind: 'mine' });
    }
    for (let i = 0; i < this.activeTurrets.length; i++) {
      const t = this.activeTurrets[i];
      hazards.push({ x: t.x, z: t.z, kind: 'turret' });
    }
    for (let i = 0; i < this.activeTripmines.length; i++) {
      const tm = this.activeTripmines[i];
      hazards.push({ x: tm.x, z: tm.z, kind: 'tripmine' });
    }
    for (let i = 0; i < this.activeDecoys.length; i++) {
      const dec = this.activeDecoys[i];
      hazards.push({ x: dec.x, z: dec.z, kind: 'decoy' });
    }
    for (let i = 0; i < this.activeWires.length; i++) {
      const w = this.activeWires[i];
      hazards.push({ x: w.x, z: w.z, kind: 'wire' });
    }
    let barrelsReady = 0;
    for (let i = 0; i < this.barrels.length; i++) {
      const b = this.barrels[i];
      if (b.active) {
        barrelsReady++;
        hazards.push({ x: b.x, z: b.z, kind: 'barrel' });
      }
    }
    for (const c of this.cryoCanisters) {
      if (c.active) hazards.push({ x: c.x, z: c.z, kind: 'cryo_canister' });
    }
    for (const pylon of this.bossPylons) {
      hazards.push({ x: pylon.x, z: pylon.z, kind: 'pylon' });
    }
    if (ARENA_SPECS[this.arena].hasTrainHazard) {
      hazards.push({ x: 0, z: ARENA_SPECS[this.arena].trainLaneZ ?? 0, kind: 'train_lane' });
    }
    for (const tv of this.toxicVents) {
      hazards.push({ x: tv.x, z: tv.z, kind: 'toxic_vent' });
    }
    if (this.activeBreakerSwitch) {
      hazards.push({
        x: this.activeBreakerSwitch.x,
        z: this.activeBreakerSwitch.z,
        kind: 'breaker_switch',
      });
    }
    if (this.activeOrbitalPod) {
      hazards.push({
        x: this.activeOrbitalPod.x,
        z: this.activeOrbitalPod.z,
        kind: 'orbital_pod',
      });
    }
    let activePadPrompt: PadPromptHudState | null = null;
    for (const pad of this.tacticalPads) {
      hazards.push({
        x: pad.x,
        z: pad.z,
        kind: pad.kind === 'auto_turret' ? 'pad_turret' : 'pad_overcharge',
      });
      if (pad.playerInside) {
        activePadPrompt = {
          kind: pad.kind,
          label: pad.label,
          cost: pad.cost,
          progress: pad.standProgress,
          affordable: this.inRunScrap >= pad.cost,
          activeRemaining: pad.activeRemaining,
        };
      }
    }
    if (this.reactorCore) {
      hazards.push({
        x: this.reactorCore.x,
        z: this.reactorCore.z,
        kind: 'reactor_core',
      });
    }
    if (this.extractionZone && this.extractionZone.active) {
      hazards.push({
        x: this.extractionZone.x,
        z: this.extractionZone.z,
        kind: 'extraction_zone',
      });
    }
    if (this.blackMarketDrone && this.blackMarketDrone.active) {
      hazards.push({
        x: this.blackMarketDrone.x,
        z: this.blackMarketDrone.z,
        kind: 'black_market_drone',
      });
    }
    for (const tw of this.thermiteWalls) {
      hazards.push({ x: tw.x, z: tw.z, kind: 'thermite_wall' });
    }
    for (const ft of this.friendlyThralls) {
      hazards.push({ x: ft.x, z: ft.z, kind: 'thrall' });
    }
    for (const hd of this.holoDecoys) {
      hazards.push({ x: hd.x, z: hd.z, kind: 'holo_decoy' });
    }
    const generatorStatuses: GeneratorHudStatus[] = this.generators.map((g) => {
      hazards.push({
        x: g.x,
        z: g.z,
        kind: g.powered ? 'generator_on' : 'generator_off',
      });
      return {
        id: g.id,
        x: g.x,
        z: g.z,
        powered: g.powered,
        progress: g.powered ? Math.max(0, g.activeRemaining / 45) : g.chargeProgress,
        playerInside: g.playerInside,
      };
    });

    const minimapPickups: MinimapPickup[] = this.pickups.map((p) => ({
      x: p.x,
      z: p.z,
      kind: p.kind,
    }));
    if (this.supplyCrate) {
      minimapPickups.push({
        x: this.supplyCrate.x,
        z: this.supplyCrate.z,
        kind: 'supply',
      });
    }

    let activeEventHud: ActiveEventHudState | null = null;
    if (this.activeEventId) {
      const evSpec = MID_WAVE_EVENT_SPECS[this.activeEventId];
      activeEventHud = {
        id: this.activeEventId,
        title: evSpec.title,
        subtitle:
          this.activeEventId === 'orbital_supply' && this.activeOrbitalPod
            ? `Hold Pod Zone (${Math.round(this.activeOrbitalPod.progress * 100)}%)`
            : this.activeEventId === 'blood_moon'
              ? `2x Score & Scrap · ${Math.ceil(this.bloodMoonRemaining)}s`
              : 'Flip green Breaker Switch on minimap!',
        progress:
          this.activeEventId === 'orbital_supply'
            ? this.activeOrbitalPod?.progress
            : undefined,
        remainingSec:
          this.activeEventId === 'blood_moon'
            ? this.bloodMoonRemaining
            : undefined,
        accentHex: evSpec.accentHex,
      };
    }

    this.callbacks.onHudUpdate({
      phase: this.phase,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      ghostHp: Math.round(this.ghostHp),
      score: Math.round(this.score),
      highScore: Math.round(this.highScore),
      wave: this.wave,
      zombiesRemaining,
      activeWeapon: this.activeWeapon,
      weapons: this.weapons.map((w) => ({ ...w })),
      isReloading: this.isReloading,
      reloadProgress,
      dashCooldownProgress,
      equippedGear: this.equippedGear,
      gearCooldownProgress,
      gearCooldownRemaining,
      equippedGadget: this.equippedGadget,
      gadgetCooldownProgress,
      gadgetCooldownRemaining,
      rapidFireRemaining: this.rapidFireRemaining,
      minigunRemaining: this.minigunRemaining,
      muted: this.sound.isMuted(),
      waveBanner: this.waveBanner,
      pickupToast: this.pickupToast,
      skinUnlockToast: this.skinUnlockToast,
      evolutionBanner: this.evolutionBanner,
      kills: this.kills,
      damageTaken: Math.round(this.damageTaken),
      isNewHighScore: this.isNewHighScore,
      upgradePoints: this.upgradePoints,
      killsTowardNextUp: this.killsTowardNextUp,
      killsPerUp: KILLS_PER_UPGRADE_POINT,
      upgradeLevels: { ...this.upgradeLevels },
      weaponMastery: { ...this.weaponMastery },
      ownedPerks: [...this.ownedPerks],
      perkDraftChoices: this.perkDraftChoices ? [...this.perkDraftChoices] : null,
      evolvedWeapons: [...this.evolvedWeapons],
      arena: this.arena,
      mode: this.mode,
      dailyDateKey: this.dailyDateKey,
      dailyMutatorLabel: this.dailyMutatorLabel,
      generators: generatorStatuses,
      barrelsReady,
      inRunScrap: this.inRunScrap,
      activeEvent: activeEventHud,
      activePadPrompt,
      overchargeRemaining: this.overchargeTimer,
      hazardWarningBanner: this.hazardWarningBanner,
      bossPhase2Active: Boolean(boss && boss.bossPhase >= 2),
      bossesKilledInRun: this.bossesKilledInRun,
      callsign: this.callsign,
      clanTag: this.clanTag,
      nextRival: this.currentNextRival,
      rivalOvertakenBanner: this.rivalOvertakenBanner,
      activeBoss: boss
        ? {
            name: getBossTitle(this.wave),
            hp: Math.max(0, Math.ceil(boss.hp)),
            maxHp: boss.maxHp,
            wave: this.wave,
            phase2: boss.bossPhase >= 2,
            phase: boss.bossPhase,
            shielded: this.bossPylons.length > 0,
            pylonsRemaining: this.bossPylons.length,
          }
        : null,
      weather: this.weatherKind,
      bloodSplatter: Math.round(this.bloodSplatter * 20) / 20,
      bloodSeed: this.bloodSeed,
      hasUsedRevive: this.hasUsedRevive,
      fps: this.currentFps,
      showFps: this.settings.showFps,
      autoFire: this.settings.autoFire,
      equippedSkinId: this.career.equippedSkinId,
      selectedClass: this.career.selectedClass,
      equippedDrone: this.career.equippedDrone,
      ultimateCharge: Math.round(this.ultimateCharge),
      ultimateActiveRemaining: this.ultimateActiveTimer,
      ultimateName: ULTIMATE_SPECS[this.career.selectedClass].name,
      comboCount: this.comboState.count,
      comboMultiplier: getComboMultiplier(this.comboState.count),
      comboTimerRatio:
        this.comboState.count > 0
          ? Math.max(0, Math.min(1, this.comboState.timer / COMBO_DECAY_SEC))
          : 0,
      comboCallout: getComboCallout(this.comboState.count),
      ownedCursedPerks: [...this.ownedCursedPerks],
      cursedDraftChoice: this.cursedDraftChoice,
      weaponDraftChoices: this.weaponDraftChoices
        ? [...this.weaponDraftChoices]
        : null,
      activeSynergies: evaluateActiveSynergies(
        this.ownedPerks,
        this.equippedGadget,
      ),
      lastScrapEarned: this.lastScrapEarned,
      weeklyMutatorId: this.weeklyMutator,
      weeklyMutatorName: this.weeklyMutatorName,
      reactorCore: this.reactorCore
        ? {
            hp: Math.round(this.reactorCore.hp),
            maxHp: this.reactorCore.maxHp,
          }
        : null,
      extractionState: this.extractionZone
        ? {
            wave: this.extractionZone.wave,
            holdProgress: this.extractionZone.holdProgress,
            holdSecRequired: EXTRACTION_HOLD_SEC,
            multiplier: getExtractionMultiplier(this.extractionZone.wave),
            active: this.extractionZone.active,
            wavedOff: this.extractionZone.wavedOff,
          }
        : null,
      extractedVictory: this.extractedVictory,
      customGameOverTitle: this.customGameOverTitle,
      gadgetCharges: this.gadgetCharges,
      gadgetMaxCharges: this.gadgetMaxCharges,
      perkRerollsRemaining: this.perkRerollsRemaining,
      sandboxMode: this.isSandbox(),
      overshield: Math.round(this.overshield),
      maxOvershield: this.getMaxOvershield(),
      hasClassTactical: hasClassTactical(this.career.selectedClass),
      classTacticalName:
        getClassTacticalSpec(this.career.selectedClass)?.name ?? '',
      classTacticalCooldownProgress: (() => {
        const tacSpec = getClassTacticalSpec(this.career.selectedClass);
        if (!tacSpec) return 1;
        const tacCd = tacSpec.cooldownSec * chipMods.abilityCooldownMult;
        return this.classTacticalCooldownTimer > 0
          ? 1 - Math.min(1, this.classTacticalCooldownTimer / Math.max(0.1, tacCd))
          : 1;
      })(),
      classTacticalCooldownRemaining: Math.max(0, this.classTacticalCooldownTimer),
      classTacticalActiveRemaining: Math.max(0, this.classTacticalActiveTimer),
      selectedWeatherPreset: sanitizeWeatherToggle(this.career.selectedWeatherPreset),
      threatLevel: this.activeThreatLevel,
      bossKillCamActive: this.bossKillCamTimer > 0,
      blackMarketActive: Boolean(this.blackMarketDrone?.active),
      blackMarketRemaining: this.blackMarketDrone?.active
        ? Math.max(0, this.blackMarketDrone.remaining)
        : 0,
      blackMarketOffers: this.blackMarketDrone?.active
        ? buildBlackMarketOffers(
            this.overclockStacks,
            this.blackMarketDrone.purchasedIds,
          )
        : [],
      equippedChips: [...this.career.equippedChips],
      overclockStacks: this.overclockStacks,
      minimap: {
        playerX: this.playerX,
        playerZ: this.playerZ,
        playerAimAngle: this.playerAimAngle,
        enemies: aliveEnemies,
        pickups: minimapPickups,
        hazards,
      },
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    for (const d of this.disposables) {
      d.dispose();
    }
    this.flashRingGeo.dispose();
    this.acidProjGeo.dispose();
    this.acidProjMat.dispose();
    this.bossProjGeo.dispose();
    this.bossProjMat.dispose();
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        if (m.geometry && !m.geometry.userData?.shared) {
          m.geometry.dispose();
        }
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });
    disposeSharedModelGeometries();
    this.composer?.dispose();
    this.composer = null;
    this.bloomPass = null;
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

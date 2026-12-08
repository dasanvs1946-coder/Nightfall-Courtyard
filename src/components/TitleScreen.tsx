import React, { useEffect, useState } from 'react';
import { Calendar, Download, MapPin, RefreshCw, Sliders, Trophy } from 'lucide-react';
import {
  ARENA_ORDER,
  ARENA_SPECS,
  GAME_MODE_SPECS,
  SELECTABLE_TITLE_MODES,
} from '../game/arenas';
import {
  getThreatModifiers,
  MAX_THREAT_LEVEL,
  MIN_THREAT_LEVEL,
  THREAT_UNLOCK_WAVE,
} from '../game/ascension';
import { CLASS_SPECS, SKIN_SPECS } from '../game/career';
import { CHIP_SPECS, MAX_EQUIPPED_CHIPS } from '../game/chips';
import { getDailyChallengeConfig } from '../game/dailyChallenge';
import { GADGET_ORDER, GADGET_SPECS } from '../game/gadgets';
import {
  getClaimableDailyContractsCount,
  getWeeklyTrialConfig,
} from '../game/phase3Meta';
import { isValidCallsign, sanitizeCallsign } from '../game/storage';
import { TACTICAL_GEAR_ORDER, TACTICAL_GEAR_SPECS } from '../game/tacticalGear';
import {
  ArenaId,
  CareerStats,
  DroneId,
  GadgetId,
  GameModeId,
  PermanentUpgradeId,
  SavedRunProgress,
  SkinId,
  SurvivorClassId,
  TacticalChipId,
  TacticalGearId,
  TechLabUpgradeId,
  WeaponCamoId,
  WeaponId,
  WeatherToggleId,
} from '../game/types';
import { CLASS_TACTICAL_SPECS, hasClassTactical } from '../game/ultimates';
import { APP_VERSION } from '../game/version';
import {
  SELECTABLE_WEATHER_ORDER,
  SELECTABLE_WEATHER_SPECS,
} from '../game/weather';
import { AppUpdateInfo } from '../services/updateChecker';
import { BestiaryPanel } from './BestiaryPanel';
import { SkinsPanel } from './SkinsPanel';
import { WorkshopPanel } from './WorkshopPanel';

type TitleTab = 'play' | 'skins' | 'classes' | 'intel';

interface TitleScreenProps {
  highScore: number;
  savedProgress: SavedRunProgress | null;
  equippedGear: TacticalGearId;
  equippedGadget: GadgetId;
  arena: ArenaId;
  mode: GameModeId;
  callsign: string;
  clanTag: string;
  isOnline: boolean;
  career: CareerStats;
  appUpdate: AppUpdateInfo | null;
  onTriggerWebUpdate: () => void;
  onChangeCallsign: (raw: string) => void;
  onSelectArena: (id: ArenaId) => void;
  onSelectMode: (id: GameModeId) => void;
  onEquipGear: (id: TacticalGearId) => void;
  onEquipGadget: (id: GadgetId) => void;
  onOpenSettings: () => void;
  onOpenLeaderboard: () => void;
  onSkinPreviewChange: (active: boolean, skinId?: SkinId) => void;
  onEquipSkin: (skinId: SkinId) => void;
  onSelectClass: (classId: SurvivorClassId) => void;
  onBuyPermanentUpgrade: (id: PermanentUpgradeId) => void;
  onBuyTechLabUpgrade: (id: TechLabUpgradeId) => void;
  onClaimDailyContract: (contractId: string) => void;
  onEquipWeaponCamo: (weaponId: WeaponId, camoId: WeaponCamoId) => void;
  onUnlockArmoryWeapon: (weaponId: WeaponId) => void;
  onSelectOrUnlockDrone: (droneId: DroneId) => void;
  onToggleChip: (chipId: TacticalChipId) => void;
  onSelectThreatLevel: (tier: number) => void;
  onSelectWeatherPreset: (preset: WeatherToggleId) => void;
  onStartFromBeginning: () => void;
  onStartDailyRun: () => void;
  onResumeInterrupted: () => void;
}

const TAB_ITEMS: { id: TitleTab; label: string }[] = [
  { id: 'play', label: 'PLAY' },
  { id: 'skins', label: 'SKINS' },
  { id: 'classes', label: 'CLASSES' },
  { id: 'intel', label: 'INTEL' },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  highScore,
  savedProgress,
  equippedGear,
  equippedGadget,
  arena,
  mode,
  callsign,
  clanTag,
  isOnline,
  career,
  appUpdate,
  onTriggerWebUpdate,
  onChangeCallsign,
  onSelectArena,
  onSelectMode,
  onEquipGear,
  onEquipGadget,
  onOpenSettings,
  onOpenLeaderboard,
  onSkinPreviewChange,
  onEquipSkin,
  onSelectClass,
  onBuyPermanentUpgrade,
  onBuyTechLabUpgrade,
  onClaimDailyContract,
  onEquipWeaponCamo,
  onUnlockArmoryWeapon,
  onSelectOrUnlockDrone,
  onToggleChip,
  onSelectThreatLevel,
  onSelectWeatherPreset,
  onStartFromBeginning,
  onStartDailyRun,
  onResumeInterrupted,
}) => {
  const [tab, setTab] = useState<TitleTab>('play');
  const [previewSkinId, setPreviewSkinId] = useState<SkinId>(career.equippedSkinId);
  const [callsignDraft, setCallsignDraft] = useState(callsign);

  useEffect(() => {
    setCallsignDraft(callsign);
  }, [callsign]);

  useEffect(() => {
    setPreviewSkinId(career.equippedSkinId);
  }, [career.equippedSkinId]);

  useEffect(() => {
    if (tab === 'skins') {
      onSkinPreviewChange(true, previewSkinId);
    } else {
      onSkinPreviewChange(false);
    }
    return () => {
      onSkinPreviewChange(false);
    };
  }, [tab, previewSkinId, onSkinPreviewChange]);

  const canResume =
    savedProgress !== null && savedProgress.activeInterrupted !== false;
  const activeGearSpec = TACTICAL_GEAR_SPECS[equippedGear];
  const activeGadgetSpec = GADGET_SPECS[equippedGadget];
  const activeClassSpec = CLASS_SPECS[career.selectedClass];
  const activeClassTac = CLASS_TACTICAL_SPECS[career.selectedClass];
  const classHasTac = hasClassTactical(career.selectedClass);
  const activeSkinSpec = SKIN_SPECS[career.equippedSkinId];
  const activeArenaSpec = ARENA_SPECS[arena];
  const activeModeId: GameModeId = mode === 'daily' ? 'normal' : mode;
  const activeModeSpec = GAME_MODE_SPECS[activeModeId];
  const threatMods = getThreatModifiers(career.selectedThreatLevel);
  const dailyConfig = getDailyChallengeConfig();
  const weeklyTrial = getWeeklyTrialConfig();
  const claimableContracts = getClaimableDailyContractsCount(career.dailyContracts);
  const isSkinsTab = tab === 'skins';
  const callsignValid = isValidCallsign(callsignDraft);

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex h-[100dvh] max-h-[100dvh] flex-col overflow-hidden px-3 sm:px-7">
      {/* Subtle scrim for title readability (disabled in SKINS preview so 3D operative stays crystal clear) */}
      {!isSkinsTab && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10"
          style={{
            background:
              'radial-gradient(circle at 24% 34%, rgba(7, 10, 16, 0.8) 0%, rgba(7, 10, 16, 0.28) 55%, rgba(7, 10, 16, 0.72) 100%)',
          }}
        />
      )}

      {/* Top Bar: Version, Career Best/Scrap, Top 20, Navigation Tabs & Settings */}
      <div
        data-testid="title-top-bar"
        className="pointer-events-auto flex shrink-0 flex-col gap-1.5 pt-[max(12px,env(safe-area-inset-top))] pb-1.5 sm:gap-2 sm:pt-[max(20px,env(safe-area-inset-top))] sm:pb-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono-tabular hud-text-shadow text-xs font-semibold tracking-wider text-slate-300 uppercase">
            Nightfall Courtyard · v{APP_VERSION.replace(/^v/i, '')}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {highScore > 0 && (
              <div className="font-mono-tabular hud-text-shadow text-xs font-bold tracking-wider text-amber-400 uppercase">
                Best · {highScore.toLocaleString()}
              </div>
            )}
            <div
              data-testid="title-scrap-badge"
              className="font-mono-tabular rounded-lg border border-amber-500/40 bg-slate-950/85 px-2 py-1 text-[11px] font-bold text-amber-300"
            >
              {career.scrap} SCRAP
            </div>
            <button
              type="button"
              data-testid="open-leaderboard"
              aria-label="Open Top 20 Leaderboard"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenLeaderboard();
              }}
              className="flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl border border-amber-500/60 bg-amber-500/15 px-2.5 py-1 text-[11px] font-extrabold tracking-wider text-amber-300 uppercase hover:bg-amber-500/25"
            >
              <Trophy className="h-3.5 w-3.5 text-amber-400" />
              <span>Top 20</span>
            </button>
            <button
              type="button"
              data-testid="open-settings"
              aria-label="Open Settings"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              className="flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/90 px-2.5 py-1 text-[11px] font-bold tracking-wider text-slate-200 uppercase hover:border-slate-500 hover:text-white"
            >
              <Sliders className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden sm:inline">Settings</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs: PLAY | SKINS | CLASSES | INTEL */}
        <div
          role="tablist"
          aria-label="Armory and Mission Navigation"
          className="grid max-w-md grid-cols-4 gap-1.5 rounded-xl border border-slate-800/90 p-1"
          style={{ backgroundColor: 'rgba(9, 10, 15, 0.92)' }}
        >
          {TAB_ITEMS.map((item) => {
            const active = tab === item.id;
            const hasAlert = item.id === 'classes' && claimableContracts > 0;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`tab-${item.id}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setTab(item.id);
                }}
                className={`relative min-h-[34px] cursor-pointer rounded-lg px-2 py-1 text-[11px] font-extrabold tracking-wider uppercase transition-colors ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <span>{item.label}</span>
                {hasAlert && (
                  <span
                    data-testid="contracts-claimable-dot"
                    className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-amber-400 align-middle"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Android APK Update Banner or Non-Blocking Web Auto-Update Banner */}
        {appUpdate && appUpdate.platform === 'APK' && (
          <div
            data-testid="android-update-banner"
            className="flex max-w-lg flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/75 bg-amber-950/90 px-3.5 py-2 text-xs shadow-lg"
          >
            <div>
              <div className="font-extrabold tracking-wide text-amber-300 uppercase">
                Update Available ({appUpdate.latestVersion})
              </div>
              {appUpdate.changelog && (
                <div className="text-[11px] text-slate-200">
                  {appUpdate.changelog}
                </div>
              )}
            </div>
            <a
              href={appUpdate.downloadUrl}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-[36px] items-center gap-1 rounded-lg bg-amber-400 px-3 py-1 text-[11px] font-extrabold tracking-wider text-slate-950 uppercase hover:bg-amber-300"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download</span>
            </a>
          </div>
        )}

        {appUpdate && appUpdate.platform === 'WEB' && (
          <button
            type="button"
            data-testid="web-update-banner"
            onClick={(e) => {
              e.currentTarget.blur();
              onTriggerWebUpdate();
            }}
            className="flex max-w-lg cursor-pointer items-center justify-between gap-3 rounded-xl border border-cyan-400/75 bg-cyan-950/90 px-3.5 py-2 text-left text-xs shadow-lg transition-colors hover:border-cyan-300 hover:bg-cyan-900/90"
          >
            <div>
              <div className="font-extrabold tracking-wide text-cyan-200 uppercase">
                v{appUpdate.latestVersion.replace(/^v/i, '')} UPDATE LIVE — TAP TO RELOAD
              </div>
              {appUpdate.changelog && (
                <div className="text-[11px] text-slate-200">
                  {appUpdate.changelog}
                </div>
              )}
            </div>
            <span className="flex shrink-0 items-center gap-1 rounded-lg bg-cyan-400 px-2.5 py-1 text-[10px] font-extrabold tracking-wider text-slate-950 uppercase">
              <RefreshCw className="h-3 w-3" />
              <span>Reload</span>
            </span>
          </button>
        )}
      </div>

      {/* Scrollable Inner Lobby Content (PLAY | SKINS | CLASSES | INTEL) */}
      <div
        data-testid="lobby-scroll-content"
        className={`pointer-events-auto min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y py-1 ${
          isSkinsTab ? 'flex flex-col justify-end' : ''
        }`}
      >
        {tab === 'play' && (
          <div className="max-w-xl pb-2">
            <div className="mb-0.5 flex flex-wrap items-center gap-2">
              <svg
                viewBox="0 0 48 48"
                className="h-5 w-5 shrink-0 text-amber-400 sm:h-8 sm:w-8"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="24"
                  cy="24"
                  r="20"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeOpacity="0.85"
                />
                <circle cx="24" cy="24" r="11" stroke="#ef4444" strokeWidth="2" />
                <line x1="24" y1="2" x2="24" y2="11" stroke="currentColor" strokeWidth="2.5" />
                <line x1="24" y1="37" x2="24" y2="46" stroke="currentColor" strokeWidth="2.5" />
                <line x1="2" y1="24" x2="11" y2="24" stroke="currentColor" strokeWidth="2.5" />
                <line x1="37" y1="24" x2="46" y2="24" stroke="currentColor" strokeWidth="2.5" />
                <circle cx="24" cy="24" r="3" fill="#ef4444" />
              </svg>
              <span className="font-mono-tabular text-[11px] font-semibold tracking-widest text-amber-400/90 uppercase">
                {activeClassSpec.name} · {activeSkinSpec.name}
              </span>
            </div>

            <h1 className="font-display hud-text-shadow text-xl font-extrabold tracking-tight text-white uppercase sm:text-4xl">
              Nightfall Courtyard
            </h1>

            {/* Callsign + Arena & Mode Deployment Deck */}
            <div
              className="mt-1.5 flex flex-col gap-1.5 rounded-xl border border-slate-700/80 p-2.5 sm:mt-2 sm:gap-2 sm:p-3"
              style={{ backgroundColor: 'rgba(10, 15, 24, 0.88)' }}
            >
              {/* Player Name Input + Online Status */}
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5">
                  <label
                    htmlFor="callsign-input"
                    className="text-[10px] font-extrabold tracking-wider text-slate-400 uppercase"
                  >
                    Player Name (3-15)
                  </label>
                  {clanTag && (
                    <span
                      data-testid="title-clan-tag"
                      className="font-mono-tabular rounded border border-cyan-500/45 bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-cyan-300"
                    >
                      [{clanTag}]
                    </span>
                  )}
                  {isOnline && (
                    <span
                      data-testid="title-online-status"
                      className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider text-emerald-400 uppercase"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      <span>Online</span>
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="callsign-input"
                    data-testid="callsign-input"
                    type="text"
                    maxLength={15}
                    value={callsignDraft}
                    onChange={(e) => {
                      const sanitized = sanitizeCallsign(e.target.value);
                      setCallsignDraft(sanitized);
                      if (isValidCallsign(sanitized)) {
                        onChangeCallsign(sanitized.trim());
                      }
                    }}
                    onBlur={() => {
                      const trimmed = callsignDraft.trim();
                      if (!isValidCallsign(trimmed)) {
                        setCallsignDraft(callsign);
                      } else {
                        setCallsignDraft(trimmed);
                        onChangeCallsign(trimmed);
                      }
                    }}
                    className="font-mono-tabular h-7.5 w-38 rounded-lg border border-slate-700 bg-slate-950 px-2 text-xs font-bold tracking-wide text-amber-300 focus:border-amber-400 focus:outline-none sm:h-8 sm:w-40 sm:px-2.5"
                    placeholder="SURVIVOR 01"
                  />
                  {!callsignValid && (
                    <span className="text-[10px] font-bold text-rose-400">
                      Min 3 chars
                    </span>
                  )}
                </div>
              </div>

              {/* Arena Selection */}
              <div>
                <div className="mb-0.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] font-bold tracking-wider uppercase">
                  <span className="flex shrink-0 items-center gap-1 text-slate-400">
                    <MapPin className="h-3 w-3 text-amber-400" />
                    <span>Arena Zone</span>
                  </span>
                  <span className="truncate text-slate-300">{activeArenaSpec.subtitle}</span>
                </div>
                <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 sm:gap-1.5">
                  {ARENA_ORDER.map((id) => {
                    const spec = ARENA_SPECS[id];
                    const active = id === arena;
                    return (
                      <button
                        key={id}
                        type="button"
                        data-testid={`title-arena-${id}`}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSelectArena(id);
                        }}
                        className={`min-h-[31px] cursor-pointer rounded-lg border px-2 py-1 text-[10px] font-extrabold tracking-wide uppercase transition-colors sm:min-h-[34px] ${
                          active
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-slate-700/70 bg-slate-900/75 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {spec.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mode Selection */}
              <div>
                <div className="mb-0.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] font-bold tracking-wider uppercase">
                  <span className="shrink-0 text-slate-400">Combat Mode</span>
                  <span className="truncate" style={{ color: activeModeSpec.accentHex }}>
                    {activeModeSpec.description}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1 sm:grid-cols-4 sm:gap-1.5">
                  {SELECTABLE_TITLE_MODES.map((id) => {
                    const spec = GAME_MODE_SPECS[id];
                    const active = id === activeModeId;
                    return (
                      <button
                        key={id}
                        type="button"
                        data-testid={`title-mode-${id}`}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSelectMode(id);
                        }}
                        className={`min-h-[30px] cursor-pointer rounded-lg border px-2 py-0.5 text-[10px] font-extrabold tracking-wide uppercase transition-colors sm:min-h-[32px] sm:py-1 ${
                          active
                            ? 'border-sky-400 bg-sky-500/20 text-white'
                            : 'border-slate-700/70 bg-slate-900/75 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {spec.shortLabel}
                      </button>
                    );
                  })}
                </div>
                {activeModeId === 'weekly' && (
                  <div
                    data-testid="weekly-mutator-preview"
                    className="mt-1 flex flex-wrap items-center justify-between gap-1.5 rounded-lg border px-2 py-1 text-[10px]"
                    style={{
                      borderColor: `${weeklyTrial.spec.accentHex}88`,
                      backgroundColor: 'rgba(15, 23, 42, 0.85)',
                    }}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="rounded px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider uppercase"
                        style={{
                          backgroundColor: `${weeklyTrial.spec.accentHex}26`,
                          color: weeklyTrial.spec.accentHex,
                        }}
                      >
                        {weeklyTrial.weekKey} · {weeklyTrial.spec.badge}
                      </span>
                      <span className="font-extrabold text-white uppercase">
                        {weeklyTrial.spec.name}
                      </span>
                    </div>
                    <span className="text-slate-300">{weeklyTrial.spec.description}</span>
                  </div>
                )}
              </div>

              {/* Tactical Gear + Dedicated Gadget Loadout */}
              <div className="grid grid-cols-1 gap-1.5 border-t border-slate-800/80 pt-1.5 sm:grid-cols-2 sm:gap-2">
                <div>
                  <div className="mb-0.5 flex items-center justify-between text-[10px] font-bold tracking-wider uppercase">
                    <span className="text-slate-400">Gear [G]</span>
                    <span className="font-mono-tabular text-cyan-300">
                      {activeGearSpec.name}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {TACTICAL_GEAR_ORDER.map((id) => {
                      const spec = TACTICAL_GEAR_SPECS[id];
                      const active = id === equippedGear;
                      return (
                        <button
                          key={id}
                          type="button"
                          data-testid={`title-gear-${id}`}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onEquipGear(id);
                          }}
                          className={`min-h-[30px] cursor-pointer rounded-lg border px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase transition-colors ${
                            active
                              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                              : 'border-slate-700/70 bg-slate-900/70 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {spec.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-0.5 flex items-center justify-between text-[10px] font-bold tracking-wider uppercase">
                    <span className="text-slate-400">
                      Gadget [{classHasTac ? 'F' : 'E'}]
                    </span>
                    <span className="font-mono-tabular text-amber-300">
                      {activeGadgetSpec.name}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {GADGET_ORDER.map((id) => {
                      const spec = GADGET_SPECS[id];
                      const active = id === equippedGadget;
                      return (
                        <button
                          key={id}
                          type="button"
                          data-testid={`title-gadget-${id}`}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onEquipGadget(id);
                          }}
                          className={`min-h-[30px] cursor-pointer rounded-lg border px-1 py-0.5 text-[9px] font-bold tracking-wide uppercase transition-colors ${
                            active
                              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                              : 'border-slate-700/70 bg-slate-900/70 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {spec.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Threat Ascension (T1-T10), Weather Atmosphere Preset & Active Tactical Chips */}
              <div className="grid grid-cols-1 gap-1.5 border-t border-slate-800/80 pt-1.5 sm:grid-cols-2 sm:gap-2">
                <div>
                  <div className="mb-0.5 flex items-center justify-between text-[10px] font-bold tracking-wider uppercase">
                    <span className="text-slate-400">Threat Ascension</span>
                    <span className="font-mono-tabular text-rose-300">
                      T{threatMods.tier} · {threatMods.scrapMultiplier.toFixed(2)}x Scrap
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {Array.from(
                      { length: MAX_THREAT_LEVEL - MIN_THREAT_LEVEL + 1 },
                      (_, idx) => MIN_THREAT_LEVEL + idx,
                    ).map((tier) => {
                      const unlocked = tier <= career.maxThreatUnlocked;
                      const active = tier === career.selectedThreatLevel;
                      return (
                        <button
                          key={tier}
                          type="button"
                          data-testid={`title-threat-${tier}`}
                          disabled={!unlocked}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            if (unlocked) onSelectThreatLevel(tier);
                          }}
                          className={`font-mono-tabular min-h-[28px] cursor-pointer rounded border px-1 py-0.5 text-[10px] font-extrabold uppercase transition-colors ${
                            active
                              ? 'border-rose-400 bg-rose-500/25 text-rose-200'
                              : unlocked
                                ? 'border-slate-700/80 bg-slate-900/75 text-slate-300 hover:border-slate-500'
                                : 'cursor-not-allowed border-slate-800/70 bg-slate-950/70 text-slate-600'
                          }`}
                        >
                          T{tier}
                        </button>
                      );
                    })}
                  </div>
                  {career.maxThreatUnlocked < MAX_THREAT_LEVEL && (
                    <div className="mt-0.5 text-[9px] text-slate-400">
                      Clear W{THREAT_UNLOCK_WAVE} on T{career.maxThreatUnlocked} to unlock T
                      {career.maxThreatUnlocked + 1}
                    </div>
                  )}
                </div>

                <div className="flex flex-col justify-between gap-1">
                  <div>
                    <label
                      htmlFor="weather-preset-select"
                      className="mb-0.5 flex items-center justify-between text-[10px] font-bold tracking-wider uppercase"
                    >
                      <span className="text-slate-400">Weather Preset</span>
                      <span
                        className="font-mono-tabular"
                        style={{
                          color:
                            SELECTABLE_WEATHER_SPECS[career.selectedWeatherPreset]
                              .accentHex,
                        }}
                      >
                        {
                          SELECTABLE_WEATHER_SPECS[career.selectedWeatherPreset]
                            .label
                        }
                      </span>
                    </label>
                    <select
                      id="weather-preset-select"
                      data-testid="title-weather-select"
                      value={career.selectedWeatherPreset}
                      onChange={(e) => {
                        onSelectWeatherPreset(e.target.value as WeatherToggleId);
                        e.currentTarget.blur();
                      }}
                      className="font-mono-tabular h-7.5 w-full cursor-pointer rounded-lg border border-slate-700 bg-slate-950 px-2 text-[11px] font-bold text-sky-200 focus:border-sky-400 focus:outline-none sm:h-8"
                    >
                      {SELECTABLE_WEATHER_ORDER.map((wId) => (
                        <option key={wId} value={wId}>
                          {SELECTABLE_WEATHER_SPECS[wId].label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-950/70 px-2 py-1 text-[10px]">
                    <span className="truncate text-slate-300">
                      {activeClassTac
                        ? `Tac [E]: ${activeClassTac.shortLabel} · `
                        : ''}
                      Chips:{' '}
                      <strong className="text-indigo-300">
                        {career.equippedChips.length}/{MAX_EQUIPPED_CHIPS}
                      </strong>
                      {career.equippedChips.length > 0 && (
                        <span className="text-slate-400">
                          {' '}
                          ({career.equippedChips.map((id) => CHIP_SPECS[id].name).join(', ')})
                        </span>
                      )}
                    </span>
                    <button
                      type="button"
                      data-testid="title-manage-chips-btn"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setTab('classes');
                      }}
                      className="shrink-0 cursor-pointer text-[10px] font-extrabold text-amber-300 uppercase hover:text-amber-200"
                    >
                      Loadout
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Daily Seeded Challenge Card */}
            <div
              data-testid="daily-challenge-card"
              className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/50 bg-amber-950/25 px-2.5 py-1.5 sm:px-3 sm:py-2"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>Daily Seed ({dailyConfig.dateKey})</span>
                </div>
                <div className="mt-0.5 text-[11px] font-bold text-white">
                  {ARENA_SPECS[dailyConfig.arena].name} · {dailyConfig.mutator.name}
                </div>
                <div className="text-[10px] text-slate-300">
                  {dailyConfig.mutator.summary}
                </div>
              </div>
              <button
                type="button"
                data-testid="start-daily-run"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStartDailyRun();
                }}
                className="min-h-[36px] shrink-0 cursor-pointer rounded-lg border border-amber-400 bg-amber-500/20 px-3 py-1 text-[11px] font-extrabold tracking-wider text-amber-200 uppercase hover:bg-amber-500 hover:text-slate-950"
              >
                Play Daily
              </button>
            </div>
          </div>
        )}

        {tab === 'skins' && (
          <div className="flex w-full justify-center pb-1">
            <SkinsPanel
              career={career}
              previewSkinId={previewSkinId}
              onPreview={(skinId) => setPreviewSkinId(skinId)}
              onEquip={onEquipSkin}
            />
          </div>
        )}

        {tab === 'classes' && (
          <div className="flex w-full justify-center pb-1 sm:my-auto">
            <WorkshopPanel
              career={career}
              onSelectClass={onSelectClass}
              onBuyPermanentUpgrade={onBuyPermanentUpgrade}
              onBuyTechLabUpgrade={onBuyTechLabUpgrade}
              onClaimDailyContract={onClaimDailyContract}
              onUnlockArmoryWeapon={onUnlockArmoryWeapon}
              onSelectOrUnlockDrone={onSelectOrUnlockDrone}
              onToggleChip={onToggleChip}
            />
          </div>
        )}

        {tab === 'intel' && (
          <div className="flex w-full justify-center pb-1 sm:my-auto">
            <BestiaryPanel
              career={career}
              onEquipWeaponCamo={onEquipWeaponCamo}
            />
          </div>
        )}
      </div>

      {/* Pinned Primary DEPLOY / PLAY Action Bar + Control Hint */}
      <div
        data-testid="title-bottom-action-bar"
        className="pointer-events-auto flex max-w-xl shrink-0 flex-col gap-1.5 pt-2 pb-[max(16px,env(safe-area-inset-bottom))] sm:max-w-none sm:pb-[max(20px,env(safe-area-inset-bottom))]"
      >
        {canResume && tab === 'play' && (
          <button
            type="button"
            data-testid="resume-interrupted-run"
            onClick={(e) => {
              e.currentTarget.blur();
              onResumeInterrupted();
            }}
            className="group w-full max-w-xl cursor-pointer rounded-xl border border-cyan-400/80 bg-cyan-950/85 px-3.5 py-2 text-left shadow-[0_0_24px_rgba(34,211,238,0.28)] transition-all hover:border-cyan-300 hover:bg-cyan-900/85 active:scale-[0.99]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold tracking-wide text-cyan-200 uppercase sm:text-sm">
                Active Run Interrupted (Wave {savedProgress.lastWave}) — Resume &amp; Revive
              </span>
            </div>
            <div className="font-mono-tabular mt-0.5 text-[11px] text-slate-300">
              Score {savedProgress.score} · {savedProgress.kills} Kills ·{' '}
              {savedProgress.upgradePoints} UP ·{' '}
              {savedProgress.hasUsedRevive ? 'Revive Used' : '1 Free Revive'}
            </div>
          </button>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            data-start="true"
            data-testid="start-beginning"
            onClick={(e) => {
              e.currentTarget.blur();
              onStartFromBeginning();
            }}
            className={
              canResume && tab === 'play'
                ? 'min-h-[44px] w-full cursor-pointer rounded-xl border border-slate-600/80 bg-slate-900/90 px-5 py-2 text-xs font-bold tracking-wide text-slate-100 uppercase shadow-lg transition-colors hover:border-slate-400 hover:bg-slate-800 active:scale-[0.98] sm:w-auto sm:min-h-[46px] sm:px-6 sm:text-sm'
                : 'min-h-[44px] w-full cursor-pointer rounded-xl bg-amber-500 px-7 py-2.5 text-sm font-extrabold tracking-wide text-slate-950 uppercase shadow-lg transition-transform hover:bg-amber-400 active:scale-[0.98] sm:w-auto sm:min-h-[46px] sm:px-8 sm:text-base'
            }
          >
            New Run
          </button>
        </div>

        {!isSkinsTab && (
          <div className="hud-text-shadow hidden text-left text-xs font-medium tracking-wide text-slate-400 sm:block">
            Left Stick / WASD Move · Right Stick / Mouse Aim &amp; Fire · Space Dash · Q Ult ·{' '}
            {classHasTac ? 'E Tac · F Gadget' : 'E Gadget'} · G Gear · R Reload
          </div>
        )}
      </div>
    </div>
  );
};

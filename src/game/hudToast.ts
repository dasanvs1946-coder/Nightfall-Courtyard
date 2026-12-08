import { HudSnapshot } from './types';

export const HUD_TOAST_DURATION_MS = 2500;
export const HUD_TOAST_FADE_MS = 350;

export type HudNotificationTone = 'emerald' | 'amber' | 'rose' | 'cyan';

export interface HudNotification {
  key: string;
  text: string;
  tone: HudNotificationTone;
}

export type HudNotificationInput = Pick<
  HudSnapshot,
  | 'phase'
  | 'rivalOvertakenBanner'
  | 'evolutionBanner'
  | 'hazardWarningBanner'
  | 'skinUnlockToast'
  | 'pickupToast'
  | 'bossKillCamActive'
  | 'waveBanner'
>;

export function selectActiveHudNotification(
  hud: HudNotificationInput,
): HudNotification | null {
  if (hud.phase !== 'playing') return null;

  if (hud.rivalOvertakenBanner) {
    return {
      key: `rival:${hud.rivalOvertakenBanner}`,
      text: hud.rivalOvertakenBanner,
      tone: 'emerald',
    };
  }
  if (hud.evolutionBanner) {
    return {
      key: `evo:${hud.evolutionBanner}`,
      text: hud.evolutionBanner,
      tone: 'amber',
    };
  }
  if (hud.hazardWarningBanner) {
    return {
      key: `hazard:${hud.hazardWarningBanner}`,
      text: hud.hazardWarningBanner,
      tone: 'rose',
    };
  }
  if (hud.skinUnlockToast) {
    return {
      key: `skin:${hud.skinUnlockToast}`,
      text: hud.skinUnlockToast,
      tone: 'amber',
    };
  }
  if (hud.pickupToast) {
    return {
      key: `pickup:${hud.pickupToast}`,
      text: hud.pickupToast,
      tone: hud.pickupToast.includes('RAPID') || hud.pickupToast.includes('BLACK MARKET')
        ? 'amber'
        : hud.pickupToast.includes('OVERSHIELD') || hud.pickupToast.includes('REWIND')
          ? 'cyan'
          : 'emerald',
    };
  }
  if (hud.bossKillCamActive) {
    return {
      key: 'killcam:boss',
      text: 'BOSS ELIMINATED · KILL-CAM',
      tone: 'rose',
    };
  }
  if (hud.waveBanner) {
    return {
      key: `wave:${hud.waveBanner}`,
      text: hud.waveBanner,
      tone: 'amber',
    };
  }

  return null;
}

export function formatCompactWeaponAmmo(
  weaponName: string,
  mag: number,
  reserve: number,
  options: {
    infiniteReserve: boolean;
    isReloading: boolean;
    minigunRemaining: number;
  },
): string {
  const ammo = options.isReloading
    ? 'RLD'
    : options.minigunRemaining > 0
      ? '∞'
      : `${mag}/${options.infiniteReserve ? '∞' : reserve}`;
  return `${weaponName.toUpperCase()} • ${ammo}`;
}

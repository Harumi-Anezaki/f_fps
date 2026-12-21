import { DEFAULT_BEST_RECORD, DEFAULT_SETTINGS } from '../config/gameConstants';
import type { BestRecord, CameraPerspective, GameSettings, TouchUiMode } from '../config/gameTypes';
import { STORAGE_KEYS } from '../config/storageKeys';

function isValidPerspective(val: unknown): val is CameraPerspective {
  return val === 'tpp' || val === 'fpp';
}

function isValidTouchMode(val: unknown): val is TouchUiMode {
  return val === 'auto' || val === 'on' || val === 'off';
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      sensitivity: typeof parsed.sensitivity === 'number' ? clamp(parsed.sensitivity, 0.3, 2.5) : DEFAULT_SETTINGS.sensitivity,
      volume: typeof parsed.volume === 'number' ? clamp(parsed.volume, 0, 1) : DEFAULT_SETTINGS.volume,
      defaultPerspective: isValidPerspective(parsed.defaultPerspective)
        ? parsed.defaultPerspective
        : DEFAULT_SETTINGS.defaultPerspective,
      touchUiMode: isValidTouchMode(parsed.touchUiMode) ? parsed.touchUiMode : DEFAULT_SETTINGS.touchUiMode,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function loadBestRecord(): BestRecord {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.BEST_RECORD);
    if (!raw) return { ...DEFAULT_BEST_RECORD };
    const parsed = JSON.parse(raw) as Partial<BestRecord>;
    return {
      bestRank: typeof parsed.bestRank === 'number' && parsed.bestRank >= 0 ? Math.floor(parsed.bestRank) : 0,
      mostKills: typeof parsed.mostKills === 'number' && parsed.mostKills >= 0 ? Math.floor(parsed.mostKills) : 0,
      wins: typeof parsed.wins === 'number' && parsed.wins >= 0 ? Math.floor(parsed.wins) : 0,
      matches: typeof parsed.matches === 'number' && parsed.matches >= 0 ? Math.floor(parsed.matches) : 0,
    };
  } catch {
    return { ...DEFAULT_BEST_RECORD };
  }
}

export function recordMatchResult(rank: number, kills: number): BestRecord {
  const prev = loadBestRecord();
  const next: BestRecord = {
    bestRank: prev.bestRank === 0 ? rank : Math.min(prev.bestRank, rank),
    mostKills: Math.max(prev.mostKills, kills),
    wins: prev.wins + (rank === 1 ? 1 : 0),
    matches: prev.matches + 1,
  };
  try {
    localStorage.setItem(STORAGE_KEYS.BEST_RECORD, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

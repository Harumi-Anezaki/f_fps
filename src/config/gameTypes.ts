export type GamePhase = 'title' | 'dropping' | 'playing' | 'paused' | 'gameover';

export type CameraPerspective = 'tpp' | 'fpp';

export type TouchUiMode = 'auto' | 'on' | 'off';

export type WeaponId = 'fists' | 'ar_m4' | 'smg_uz' | 'sr_kar' | 'sg_m870' | 'awm_drop';

export type AmmoType = 'none' | 'ammo_556' | 'ammo_9mm' | 'ammo_762' | 'ammo_12g';

export type LootKind = 'weapon' | 'ammo' | 'helmet' | 'vest' | 'medkit' | 'bandage' | 'airdrop_crate';

export type CombatantDropState = 'transport' | 'freefall' | 'parachute' | 'grounded';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  shortName: string;
  ammoType: AmmoType;
  damage: number;
  headshotMult: number;
  fireIntervalSec: number;
  reloadSec: number;
  magSize: number;
  pellets: number;
  spreadHip: number;
  spreadAds: number;
  range: number;
  automatic: boolean;
  adsFov: number;
  hasScopeOverlay: boolean;
  isMelee: boolean;
  color: number;
  barrelLength: number;
}

export interface WeaponSlotState {
  weaponId: WeaponId;
  magAmmo: number;
}

export interface CombatantIntent {
  moveX: number;
  moveZ: number;
  yaw: number;
  pitch: number;
  sprint: boolean;
  crouch: boolean;
  jump: boolean;
  fire: boolean;
  ads: boolean;
  reload: boolean;
  interact: boolean;
  heal: boolean;
  switchSlot: number | null;
}

export interface GameSettings {
  sensitivity: number;
  volume: number;
  defaultPerspective: CameraPerspective;
  touchUiMode: TouchUiMode;
}

export interface BestRecord {
  bestRank: number;
  mostKills: number;
  wins: number;
  matches: number;
}

export interface KillFeedEntry {
  id: number;
  text: string;
  timeLeft: number;
  isPlayerRelated: boolean;
}

export interface MatchResult {
  rank: number;
  total: number;
  kills: number;
  damage: number;
  survivalSec: number;
  cause: string;
}

export interface LandmarkInfo {
  name: string;
  x: number;
  z: number;
  radius: number;
}

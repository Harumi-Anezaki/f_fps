import type { AmmoType, BestRecord, GameSettings, LandmarkInfo } from './gameTypes';

export const MAP_HALF_SIZE = 260;
export const ISLAND_RADIUS = 235;
export const WATER_LEVEL = -1.8;

export const TOTAL_COMBATANTS = 25;
export const MAX_PLAYER_HP = 100;

export const TRANSPORT_ALTITUDE = 132;
export const TRANSPORT_SPEED = 42;
export const FREEFALL_SPEED = 24;
export const FREEFALL_GLIDE_SPEED = 18;
export const PARACHUTE_AUTO_ALTITUDE = 36;
export const PARACHUTE_FALL_SPEED = 6.5;
export const PARACHUTE_GLIDE_SPEED = 16;

export const MOVE_SPEED_WALK = 7.4;
export const MOVE_SPEED_SPRINT = 11.4;
export const MOVE_SPEED_CROUCH = 4.2;
export const JUMP_VELOCITY = 8.4;
export const GRAVITY = 21.5;

export const PLAYER_RADIUS = 0.55;
export const PLAYER_HEIGHT_STAND = 1.8;
export const PLAYER_HEIGHT_CROUCH = 1.25;
export const EYE_HEIGHT_STAND = 1.62;
export const EYE_HEIGHT_CROUCH = 1.05;

export const MAX_PITCH_RAD = 1.32;
export const DEFAULT_FOV = 68;
export const LOOT_PICKUP_RANGE = 3.2;
export const VEHICLE_ENTER_RANGE = 4.6;

export const MEDKIT_HEAL_AMOUNT = 75;
export const MEDKIT_CHANNEL_SEC = 2.6;
export const BANDAGE_HEAL_AMOUNT = 28;
export const BANDAGE_CHANNEL_SEC = 1.4;

export const ARMOR_REDUCTION = [0, 0.2, 0.35, 0.5] as const;

export const VEHICLE_COUNT = 6;
export const VEHICLE_MAX_HP = 360;
export const VEHICLE_MAX_SPEED = 30;
export const VEHICLE_REVERSE_SPEED = 12;
export const VEHICLE_ACCEL = 18;
export const VEHICLE_BRAKE_DECEL = 28;
export const VEHICLE_TURN_SPEED = 2.0;

export const AIRDROP_FIRST_SEC = 28;
export const AIRDROP_INTERVAL_SEC = 58;
export const AIRDROP_START_ALTITUDE = 120;
export const AIRDROP_FALL_SPEED = 8.5;

export interface SafeZoneStage {
  waitSec: number;
  shrinkSec: number;
  radius: number;
  damagePerSec: number;
}

export const SAFE_ZONE_STAGES: readonly SafeZoneStage[] = [
  { waitSec: 25, shrinkSec: 32, radius: 165, damagePerSec: 2 },
  { waitSec: 20, shrinkSec: 28, radius: 105, damagePerSec: 4 },
  { waitSec: 18, shrinkSec: 24, radius: 58, damagePerSec: 7 },
  { waitSec: 14, shrinkSec: 20, radius: 26, damagePerSec: 12 },
  { waitSec: 10, shrinkSec: 18, radius: 6, damagePerSec: 18 },
];

export const LANDMARKS: readonly LandmarkInfo[] = [
  { name: '中央市街', x: 0, z: 0, radius: 42 },
  { name: '北倉庫群', x: -18, z: -112, radius: 34 },
  { name: '南集落', x: 24, z: 112, radius: 32 },
  { name: '東監視塔', x: 114, z: -14, radius: 28 },
  { name: '西キャンプ', x: -112, z: 22, radius: 30 },
];

export const AMMO_LABELS: Record<AmmoType, string> = {
  none: '',
  ammo_556: '5.56mm',
  ammo_9mm: '9mm',
  ammo_762: '7.62mm',
  ammo_12g: '12G',
};

export const DEFAULT_SETTINGS: GameSettings = {
  sensitivity: 1.0,
  volume: 0.7,
  defaultPerspective: 'tpp',
  touchUiMode: 'auto',
};

export const DEFAULT_BEST_RECORD: BestRecord = {
  bestRank: 0,
  mostKills: 0,
  wins: 0,
  matches: 0,
};

export const BOT_CALLSIGNS: readonly string[] = [
  'KESTREL', 'VULTURE', 'JACKAL', 'COBALT', 'NOMAD', 'RONIN',
  'SABLE', 'VEX', 'HAWK', 'SPECTRE', 'DRIFT', 'KODIAK',
  'LYNX', 'ORION', 'PYRO', 'RAVEN', 'STRIDER', 'TALON',
  'UMBRA', 'VIPER', 'WARDEN', 'XENO', 'ZAP', 'BLITZ',
];

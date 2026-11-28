import * as THREE from 'three';

export type WeaponId = 'pistol' | 'smg' | 'shotgun' | 'rifle';

export interface WeaponConfig {
  id: WeaponId;
  slot: number;
  name: string;
  shortName: string;
  damage: number;
  headshotMultiplier: number;
  fireRate: number; // shots per second
  automatic: boolean;
  pellets: number;
  spread: number;
  adsSpread: number;
  magSize: number;
  startReserve: number;
  maxReserve: number;
  reloadTime: number; // seconds
  recoilKick: number;
  recoilPitch: number;
  range: number;
  adsFov: number;
  color: number;
}

export interface WeaponRuntimeState {
  unlocked: boolean;
  mag: number;
  reserve: number;
}

export type ZombieArchetype = 'walker' | 'runner' | 'brute' | 'spitter';

export interface ZombieStats {
  archetype: ZombieArchetype;
  label: string;
  maxHp: number;
  speed: number;
  damage: number;
  attackRange: number;
  attackCooldown: number;
  score: number;
  scale: number;
  skinColor: number;
  clothesColor: number;
  eyeColor: number;
}

export type PickupKind = 'weapon_smg' | 'weapon_shotgun' | 'weapon_rifle' | 'ammo' | 'medkit' | 'armor';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface LandmarkZone {
  name: string;
  x: number;
  z: number;
  radius: number;
}

export interface RadarBlip {
  x: number;
  z: number;
  color: string;
  size: number;
  pulse?: boolean;
}

export const WEAPON_CONFIGS: Record<WeaponId, WeaponConfig> = {
  pistol: {
    id: 'pistol',
    slot: 0,
    name: 'M9 TACTICAL',
    shortName: 'M9',
    damage: 28,
    headshotMultiplier: 2.3,
    fireRate: 5.5,
    automatic: false,
    pellets: 1,
    spread: 0.012,
    adsSpread: 0.003,
    magSize: 15,
    startReserve: 105,
    maxReserve: 150,
    reloadTime: 1.35,
    recoilKick: 0.06,
    recoilPitch: 0.018,
    range: 95,
    adsFov: 60,
    color: 0x334155
  },
  smg: {
    id: 'smg',
    slot: 1,
    name: 'MP5-K SPEC OPS',
    shortName: 'MP5',
    damage: 20,
    headshotMultiplier: 2.0,
    fireRate: 12.0,
    automatic: true,
    pellets: 1,
    spread: 0.026,
    adsSpread: 0.009,
    magSize: 32,
    startReserve: 128,
    maxReserve: 256,
    reloadTime: 1.7,
    recoilKick: 0.045,
    recoilPitch: 0.013,
    range: 80,
    adsFov: 56,
    color: 0x1e293b
  },
  shotgun: {
    id: 'shotgun',
    slot: 2,
    name: 'M870 BREACHER',
    shortName: 'M870',
    damage: 19,
    headshotMultiplier: 1.75,
    fireRate: 1.25,
    automatic: false,
    pellets: 8,
    spread: 0.075,
    adsSpread: 0.048,
    magSize: 6,
    startReserve: 24,
    maxReserve: 48,
    reloadTime: 2.15,
    recoilKick: 0.14,
    recoilPitch: 0.055,
    range: 42,
    adsFov: 62,
    color: 0x3f2e21
  },
  rifle: {
    id: 'rifle',
    slot: 3,
    name: 'M4A1 CARBINE',
    shortName: 'M4A1',
    damage: 34,
    headshotMultiplier: 2.2,
    fireRate: 8.8,
    automatic: true,
    pellets: 1,
    spread: 0.018,
    adsSpread: 0.004,
    magSize: 30,
    startReserve: 120,
    maxReserve: 240,
    reloadTime: 1.9,
    recoilKick: 0.065,
    recoilPitch: 0.02,
    range: 130,
    adsFov: 50,
    color: 0x27272a
  }
};

export const WEAPON_ORDER: WeaponId[] = ['pistol', 'smg', 'shotgun', 'rifle'];

export const ZOMBIE_STATS: Record<ZombieArchetype, ZombieStats> = {
  walker: {
    archetype: 'walker',
    label: 'WALKER',
    maxHp: 90,
    speed: 3.5,
    damage: 14,
    attackRange: 1.9,
    attackCooldown: 1.15,
    score: 100,
    scale: 1.0,
    skinColor: 0x6b7f5e,
    clothesColor: 0x374151,
    eyeColor: 0xfef08a
  },
  runner: {
    archetype: 'runner',
    label: 'RUNNER',
    maxHp: 65,
    speed: 6.4,
    damage: 12,
    attackRange: 1.8,
    attackCooldown: 0.85,
    score: 150,
    scale: 0.94,
    skinColor: 0x7c5c52,
    clothesColor: 0x7f1d1d,
    eyeColor: 0xf97316
  },
  brute: {
    archetype: 'brute',
    label: 'BRUTE',
    maxHp: 320,
    speed: 2.7,
    damage: 28,
    attackRange: 2.4,
    attackCooldown: 1.5,
    score: 350,
    scale: 1.38,
    skinColor: 0x4b5548,
    clothesColor: 0x1f2937,
    eyeColor: 0xef4444
  },
  spitter: {
    archetype: 'spitter',
    label: 'SPITTER',
    maxHp: 85,
    speed: 3.9,
    damage: 15,
    attackRange: 16.0,
    attackCooldown: 2.6,
    score: 220,
    scale: 0.98,
    skinColor: 0x4d7c0f,
    clothesColor: 0x1e3a2f,
    eyeColor: 0x84cc16
  }
};

export interface ShotHitResult {
  hitPoint: THREE.Vector3;
  isZombie: boolean;
  isHeadshot: boolean;
  killed: boolean;
  zombieLabel?: string;
  scoreAwarded: number;
}

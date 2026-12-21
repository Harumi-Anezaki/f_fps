import * as THREE from 'three';
import {
  AIRDROP_FALL_SPEED,
  AIRDROP_FIRST_SEC,
  AIRDROP_INTERVAL_SEC,
  AIRDROP_START_ALTITUDE,
  LOOT_PICKUP_RANGE,
} from '../config/gameConstants';
import type { AmmoType, LootKind, WeaponId } from '../config/gameTypes';
import { FLOOR_LOOT_WEAPONS, WEAPON_CATALOG } from '../weapons/weaponCatalog';
import { getTerrainHeight } from './terrainAndColliders';
import type { SafeZoneSystem } from './safeZoneSystem';

export interface LootItem {
  id: number;
  kind: LootKind;
  weaponId?: WeaponId;
  ammoType?: AmmoType;
  amount?: number;
  level?: number;
  label: string;
  position: THREE.Vector3;
  mesh: THREE.Object3D;
  isAirdrop?: boolean;
  falling?: boolean;
}

interface SmokeParticle {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  origin: THREE.Vector3;
}

const LOOT_COLORS: Record<LootKind, number> = {
  weapon: 0xf5b942,
  ammo: 0x99cc66,
  helmet: 0x4ca6e8,
  vest: 0x3b8ed0,
  medkit: 0xf05a5a,
  bandage: 0xffffff,
  airdrop_crate: 0xc93838,
};

export class LootAndAirdropSystem {
  public readonly items: LootItem[] = [];
  private readonly group = new THREE.Group();
  private readonly smokeParticles: SmokeParticle[] = [];
  private readonly smokeGeo = new THREE.SphereGeometry(0.65, 6, 5);
  private readonly smokeMat = new THREE.MeshBasicMaterial({ color: 0xe63946, transparent: true, opacity: 0.45 });
  private nextId = 1;
  private airdropTimer = AIRDROP_FIRST_SEC;

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
    // Pool smoke puffs for airdrops
    for (let i = 0; i < 16; i++) {
      const mesh = new THREE.Mesh(this.smokeGeo, this.smokeMat);
      mesh.visible = false;
      this.group.add(mesh);
      this.smokeParticles.push({ mesh, age: 0, maxAge: 2.2, origin: new THREE.Vector3() });
    }
  }

  public reset(spawnPoints: THREE.Vector3[]): void {
    for (const item of this.items) {
      this.disposeObject(item.mesh);
      this.group.remove(item.mesh);
    }
    this.items.length = 0;
    for (const p of this.smokeParticles) p.mesh.visible = false;
    this.nextId = 1;
    this.airdropTimer = AIRDROP_FIRST_SEC;

    for (const pt of spawnPoints) {
      const roll = Math.random();
      if (roll < 0.52) {
        const wId = FLOOR_LOOT_WEAPONS[Math.floor(Math.random() * FLOOR_LOOT_WEAPONS.length)];
        this.spawnWeaponAndAmmo(pt, wId);
      } else if (roll < 0.72) {
        const lvl = Math.random() < 0.25 ? 3 : Math.random() < 0.6 ? 2 : 1;
        this.spawnItem(Math.random() < 0.5 ? 'helmet' : 'vest', pt, { level: lvl });
      } else if (roll < 0.9) {
        this.spawnItem(Math.random() < 0.4 ? 'medkit' : 'bandage', pt, { amount: 1 });
      } else {
        const types: AmmoType[] = ['ammo_556', 'ammo_9mm', 'ammo_762', 'ammo_12g'];
        this.spawnItem('ammo', pt, { ammoType: types[Math.floor(Math.random() * types.length)], amount: 30 });
      }
    }
  }

  private spawnWeaponAndAmmo(pt: THREE.Vector3, weaponId: WeaponId): void {
    this.spawnItem('weapon', pt, { weaponId });
    const def = WEAPON_CATALOG[weaponId];
    if (def.ammoType !== 'none') {
      const offset = new THREE.Vector3(pt.x + 1.1, pt.y, pt.z + 0.5);
      this.spawnItem('ammo', offset, { ammoType: def.ammoType, amount: def.magSize * 2 });
    }
  }

  public spawnItem(
    kind: LootKind,
    pos: THREE.Vector3,
    opts: { weaponId?: WeaponId; ammoType?: AmmoType; amount?: number; level?: number; isAirdrop?: boolean } = {},
  ): LootItem {
    let label = '';
    if (kind === 'weapon' && opts.weaponId) label = WEAPON_CATALOG[opts.weaponId].name;
    else if (kind === 'ammo') label = `弾薬 +${opts.amount ?? 24}`;
    else if (kind === 'helmet') label = `ヘルメット Lv${opts.level ?? 1}`;
    else if (kind === 'vest') label = `防弾チョッキ Lv${opts.level ?? 1}`;
    else if (kind === 'medkit') label = '救急キット';
    else if (kind === 'bandage') label = '包帯';
    else if (kind === 'airdrop_crate') label = '補給物資（AWM + Lv3防具）';

    let mesh: THREE.Object3D;
    if (kind === 'airdrop_crate') {
      const boxGroup = new THREE.Group();
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 1.3, 1.7),
        new THREE.MeshLambertMaterial({ color: LOOT_COLORS.airdrop_crate }),
      );
      const tarp = new THREE.Mesh(
        new THREE.BoxGeometry(1.76, 0.35, 1.76),
        new THREE.MeshLambertMaterial({ color: 0x2a5496 }),
      );
      tarp.position.y = 0.55;
      const chute = new THREE.Mesh(
        new THREE.SphereGeometry(2.6, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
        new THREE.MeshLambertMaterial({ color: 0xf4f4f4, side: THREE.DoubleSide }),
      );
      chute.position.y = 3.2;
      chute.name = 'chute';
      boxGroup.add(crate, tarp, chute);
      mesh = boxGroup;
    } else {
      const size = kind === 'weapon' ? [0.95, 0.24, 0.3] : [0.5, 0.32, 0.5];
      mesh = new THREE.Mesh(
        new THREE.BoxGeometry(size[0], size[1], size[2]),
        new THREE.MeshLambertMaterial({ color: LOOT_COLORS[kind], emissive: LOOT_COLORS[kind], emissiveIntensity: 0.22 }),
      );
    }
    mesh.position.set(pos.x, pos.y + (kind === 'airdrop_crate' ? 0.65 : 0.24), pos.z);
    this.group.add(mesh);

    const item: LootItem = {
      id: this.nextId++,
      kind,
      weaponId: opts.weaponId,
      ammoType: opts.ammoType,
      amount: opts.amount,
      level: opts.level,
      label,
      position: pos.clone(),
      mesh,
      isAirdrop: opts.isAirdrop,
      falling: opts.isAirdrop,
    };
    this.items.push(item);
    return item;
  }

  public spawnDeathBox(pos: THREE.Vector3, weaponId: WeaponId, ammoType: AmmoType, medkits: number): void {
    const base = pos.clone();
    base.y = Math.max(getTerrainHeight(pos.x, pos.z) + 0.1, pos.y);
    if (weaponId !== 'fists') {
      this.spawnItem('weapon', base, { weaponId });
    }
    if (ammoType !== 'none') {
      this.spawnItem('ammo', new THREE.Vector3(base.x + 0.8, base.y, base.z), { ammoType, amount: 30 });
    }
    this.spawnItem(medkits > 0 ? 'medkit' : 'bandage', new THREE.Vector3(base.x - 0.7, base.y, base.z + 0.4), {
      amount: 1,
    });
  }

  public update(dt: number, timeSec: number, zone: SafeZoneSystem, onAlert: (msg: string) => void): void {
    this.airdropTimer -= dt;
    if (this.airdropTimer <= 0) {
      this.airdropTimer = AIRDROP_INTERVAL_SEC;
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.random() * Math.min(zone.targetRadius * 0.75, 110);
      const ax = zone.targetX + Math.cos(ang) * rad;
      const az = zone.targetZ + Math.sin(ang) * rad;
      this.spawnItem('airdrop_crate', new THREE.Vector3(ax, AIRDROP_START_ALTITUDE, az), { isAirdrop: true });
      onAlert('補給物資が投下されました！（赤い煙を確認）');
    }

    let smokeOrigin: THREE.Vector3 | null = null;
    for (const item of this.items) {
      if (item.isAirdrop && item.falling) {
        const groundY = getTerrainHeight(item.position.x, item.position.z);
        item.position.y -= AIRDROP_FALL_SPEED * dt;
        if (item.position.y <= groundY) {
          item.position.y = groundY;
          item.falling = false;
          const chute = item.mesh.getObjectByName('chute');
          if (chute) chute.visible = false;
        }
        item.mesh.position.set(item.position.x, item.position.y + 0.65, item.position.z);
      } else if (!item.isAirdrop) {
        item.mesh.rotation.y = timeSec * 1.4 + item.id;
        item.mesh.position.y = item.position.y + 0.28 + Math.sin(timeSec * 3 + item.id) * 0.08;
      } else if (!item.falling) {
        smokeOrigin = item.position;
      }
    }

    // Animate pooled red smoke above landed airdrop
    for (let i = 0; i < this.smokeParticles.length; i++) {
      const p = this.smokeParticles[i];
      if (!smokeOrigin) {
        p.mesh.visible = false;
        continue;
      }
      if (!p.mesh.visible) {
        p.mesh.visible = true;
        p.age = (i / this.smokeParticles.length) * p.maxAge;
        p.origin.copy(smokeOrigin);
      }
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.age = 0;
        p.origin.copy(smokeOrigin);
      }
      const t = p.age / p.maxAge;
      p.mesh.position.set(p.origin.x + Math.sin(timeSec + i) * t * 1.4, p.origin.y + 1.4 + t * 28, p.origin.z);
      const s = 0.6 + t * 2.4;
      p.mesh.scale.setScalar(s);
    }
  }

  public findNearest(pos: THREE.Vector3, maxDist = LOOT_PICKUP_RANGE): LootItem | null {
    let best: LootItem | null = null;
    let bestD = maxDist;
    for (const item of this.items) {
      if (item.falling) continue;
      const d = pos.distanceTo(item.position);
      if (d < bestD) {
        bestD = d;
        best = item;
      }
    }
    return best;
  }

  public removeItem(item: LootItem): void {
    const idx = this.items.indexOf(item);
    if (idx >= 0) {
      this.items.splice(idx, 1);
      this.disposeObject(item.mesh);
      this.group.remove(item.mesh);
    }
  }

  private disposeObject(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
    });
  }
}

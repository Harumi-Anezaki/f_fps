import * as THREE from 'three';
import type { SoundManager } from '../audio/soundManager';
import type { Combatant } from '../entities/combatant';
import type { Vehicle, VehicleSystem } from '../entities/vehicleSystem';
import type { ColliderRegistry } from '../world/terrainAndColliders';
import { WEAPON_CATALOG } from './weaponCatalog';

interface TracerLine {
  line: THREE.Line;
  positions: Float32Array;
  life: number;
}

export interface ShotOutcome {
  shooter: Combatant;
  victim?: Combatant;
  headshot?: boolean;
  killed?: boolean;
  weaponName: string;
}

const SCRATCH_ORIGIN = new THREE.Vector3();
const SCRATCH_DIR = new THREE.Vector3();
const SCRATCH_TO_TARGET = new THREE.Vector3();
const SCRATCH_END = new THREE.Vector3();

export class ShootingSystem {
  private readonly tracers: TracerLine[] = [];
  private readonly tracerMat = new THREE.LineBasicMaterial({ color: 0xffdd88, transparent: true, opacity: 0.85 });

  constructor(scene: THREE.Scene) {
    // Pool reusable tracer segments to avoid per-shot allocations
    for (let i = 0; i < 28; i++) {
      const positions = new Float32Array(6);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const line = new THREE.Line(geo, this.tracerMat);
      line.visible = false;
      line.frustumCulled = false;
      scene.add(line);
      this.tracers.push({ line, positions, life: 0 });
    }
  }

  public updateTracers(dt: number): void {
    for (let i = 0; i < this.tracers.length; i++) {
      const t = this.tracers[i];
      if (t.life > 0) {
        t.life -= dt;
        if (t.life <= 0) t.line.visible = false;
      }
    }
  }

  private spawnTracer(from: THREE.Vector3, to: THREE.Vector3): void {
    for (let i = 0; i < this.tracers.length; i++) {
      const t = this.tracers[i];
      if (t.life <= 0) {
        t.positions[0] = from.x;
        t.positions[1] = from.y;
        t.positions[2] = from.z;
        t.positions[3] = to.x;
        t.positions[4] = to.y;
        t.positions[5] = to.z;
        (t.line.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        t.line.visible = true;
        t.life = 0.065;
        return;
      }
    }
  }

  public processShot(
    shooter: Combatant,
    combatants: Combatant[],
    colliders: ColliderRegistry,
    vehicles: VehicleSystem,
    sound: SoundManager,
    playerPos: THREE.Vector3,
    onHit: (outcome: ShotOutcome) => void,
    onVehicleExplode: (v: Vehicle, driver: Combatant | null) => void,
  ): boolean {
    if (!shooter.alive || shooter.vehicleId !== null || shooter.dropState !== 'grounded') return false;
    if (shooter.fireCooldown > 0 || shooter.reloadTimer > 0) return false;

    const slot = shooter.slots[shooter.activeSlot];
    if (!slot) return false;
    const def = WEAPON_CATALOG[slot.weaponId];
    if (!def.isMelee) {
      if (slot.magAmmo <= 0) {
        if (shooter.startReload() && shooter.isPlayer) sound.playReload();
        return false;
      }
      slot.magAmmo -= 1;
    }

    shooter.cancelHeal();
    shooter.fireCooldown = def.fireIntervalSec;

    const distToPlayer = shooter.position.distanceTo(playerPos);
    sound.playGunshot(def.id, shooter.isPlayer ? 0 : Math.min(1, distToPlayer / 160));

    SCRATCH_ORIGIN.set(shooter.position.x, shooter.position.y + shooter.getEyeHeight(), shooter.position.z);
    const spread = shooter.intent.ads ? def.spreadAds : def.spreadHip;

    for (let p = 0; p < def.pellets; p++) {
      const yawJ = shooter.yaw + (Math.random() - 0.5) * 2 * spread;
      const pitchJ = shooter.pitch + (Math.random() - 0.5) * 2 * spread;
      const cosP = Math.cos(pitchJ);
      SCRATCH_DIR.set(-Math.sin(yawJ) * cosP, Math.sin(pitchJ), -Math.cos(yawJ) * cosP).normalize();

      const worldDist = colliders.raycast(SCRATCH_ORIGIN, SCRATCH_DIR, def.range);
      let bestDist = worldDist;
      let hitVictim: Combatant | null = null;
      let hitHead = false;
      let hitVehicle: Vehicle | null = null;

      // Check combatant bounding cylinders (body + head)
      for (let i = 0; i < combatants.length; i++) {
        const target = combatants[i];
        if (!target.alive || target.id === shooter.id || target.dropState === 'transport') continue;
        if (target.vehicleId !== null) continue;
        const tHeight = target.getHeight();
        SCRATCH_TO_TARGET.set(
          target.position.x - SCRATCH_ORIGIN.x,
          target.position.y + tHeight * 0.55 - SCRATCH_ORIGIN.y,
          target.position.z - SCRATCH_ORIGIN.z,
        );
        const proj = SCRATCH_TO_TARGET.dot(SCRATCH_DIR);
        if (proj < 0 || proj > bestDist) continue;
        const px = SCRATCH_ORIGIN.x + SCRATCH_DIR.x * proj;
        const py = SCRATCH_ORIGIN.y + SCRATCH_DIR.y * proj;
        const pz = SCRATCH_ORIGIN.z + SCRATCH_DIR.z * proj;
        const horiz = Math.hypot(px - target.position.x, pz - target.position.z);
        if (horiz <= 0.62 && py >= target.position.y - 0.05 && py <= target.position.y + tHeight + 0.14) {
          bestDist = proj;
          hitVictim = target;
          hitHead = py >= target.position.y + tHeight - 0.42;
        }
      }

      // Check vehicle hits
      for (let i = 0; i < vehicles.vehicles.length; i++) {
        const v = vehicles.vehicles[i];
        if (v.destroyed) continue;
        SCRATCH_TO_TARGET.set(
          v.position.x - SCRATCH_ORIGIN.x,
          v.position.y + 1.15 - SCRATCH_ORIGIN.y,
          v.position.z - SCRATCH_ORIGIN.z,
        );
        const proj = SCRATCH_TO_TARGET.dot(SCRATCH_DIR);
        if (proj < 0 || proj > bestDist) continue;
        const px = SCRATCH_ORIGIN.x + SCRATCH_DIR.x * proj;
        const py = SCRATCH_ORIGIN.y + SCRATCH_DIR.y * proj;
        const pz = SCRATCH_ORIGIN.z + SCRATCH_DIR.z * proj;
        if (Math.hypot(px - v.position.x, pz - v.position.z) <= 1.9 && py >= v.position.y && py <= v.position.y + 2.3) {
          bestDist = proj;
          hitVictim = null;
          hitVehicle = v;
        }
      }

      if (!def.isMelee) {
        SCRATCH_END.copy(SCRATCH_ORIGIN).addScaledVector(SCRATCH_DIR, bestDist);
        this.spawnTracer(SCRATCH_ORIGIN, SCRATCH_END);
      }

      if (hitVictim) {
        const raw = def.damage * (hitHead ? def.headshotMult : 1);
        hitVictim.lastAttackerId = shooter.id;
        hitVictim.lastAttackerName = shooter.name;
        const dealt = hitVictim.applyDamage(raw, hitHead);
        shooter.damageDealt += dealt;
        const killed = !hitVictim.alive;
        if (killed) shooter.kills += 1;
        onHit({ shooter, victim: hitVictim, headshot: hitHead, killed, weaponName: def.shortName });
      } else if (hitVehicle) {
        vehicles.damageVehicle(hitVehicle, def.damage, combatants, onVehicleExplode);
        if (shooter.isPlayer) sound.playHitmarker(false);
      }
    }

    if (!def.isMelee && slot.magAmmo <= 0) {
      shooter.startReload();
    }
    return true;
  }
}

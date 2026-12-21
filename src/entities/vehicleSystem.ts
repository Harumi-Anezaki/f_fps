import * as THREE from 'three';
import {
  VEHICLE_ACCEL,
  VEHICLE_BRAKE_DECEL,
  VEHICLE_ENTER_RANGE,
  VEHICLE_MAX_HP,
  VEHICLE_MAX_SPEED,
  VEHICLE_REVERSE_SPEED,
  VEHICLE_TURN_SPEED,
} from '../config/gameConstants';
import { ColliderRegistry, getTerrainHeight } from '../world/terrainAndColliders';
import type { Combatant } from './combatant';

export interface Vehicle {
  id: number;
  position: THREE.Vector3;
  yaw: number;
  speed: number;
  hp: number;
  destroyed: boolean;
  driverId: string | null;
  group: THREE.Group;
  wheels: THREE.Mesh[];
  bodyMat: THREE.MeshLambertMaterial;
}

const VEHICLE_COLORS = [0x4c5d3a, 0x706349, 0x3b4d5f, 0x5c3e3a];

export class VehicleSystem {
  public readonly vehicles: Vehicle[] = [];
  private readonly root = new THREE.Group();

  constructor(scene: THREE.Scene) {
    scene.add(this.root);
  }

  public reset(spawns: Array<{ x: number; z: number; yaw: number }>): void {
    for (const v of this.vehicles) {
      v.group.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
          else child.material.dispose();
        }
      });
      this.root.remove(v.group);
    }
    this.vehicles.length = 0;

    spawns.forEach((sp, idx) => {
      const group = new THREE.Group();
      const bodyMat = new THREE.MeshLambertMaterial({ color: VEHICLE_COLORS[idx % VEHICLE_COLORS.length] });
      const darkMat = new THREE.MeshLambertMaterial({ color: 0x22262b });
      const glassMat = new THREE.MeshLambertMaterial({ color: 0x6ea6c9, transparent: true, opacity: 0.7 });

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.85, 4.4), bodyMat);
      chassis.position.y = 0.85;
      chassis.castShadow = true;
      chassis.receiveShadow = true;

      const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.78, 2.1), bodyMat);
      cabin.position.set(0, 1.62, -0.25);
      cabin.castShadow = true;

      const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.56, 0.14), glassMat);
      windshield.position.set(0, 1.6, 0.78);

      const wheels: THREE.Mesh[] = [];
      const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.34, 10);
      wheelGeo.rotateZ(Math.PI / 2);
      const wheelCoords = [
        [-1.12, 0.45, 1.35],
        [1.12, 0.45, 1.35],
        [-1.12, 0.45, -1.35],
        [1.12, 0.45, -1.35],
      ];
      for (const [wx, wy, wz] of wheelCoords) {
        const w = new THREE.Mesh(wheelGeo, darkMat);
        w.position.set(wx, wy, wz);
        w.castShadow = true;
        group.add(w);
        wheels.push(w);
      }

      group.add(chassis, cabin, windshield);
      const y = getTerrainHeight(sp.x, sp.z);
      group.position.set(sp.x, y, sp.z);
      group.rotation.y = sp.yaw;
      this.root.add(group);

      this.vehicles.push({
        id: idx + 1,
        position: new THREE.Vector3(sp.x, y, sp.z),
        yaw: sp.yaw,
        speed: 0,
        hp: VEHICLE_MAX_HP,
        destroyed: false,
        driverId: null,
        group,
        wheels,
        bodyMat,
      });
    });
  }

  public findNearest(pos: THREE.Vector3): Vehicle | null {
    let best: Vehicle | null = null;
    let bestD = VEHICLE_ENTER_RANGE;
    for (const v of this.vehicles) {
      if (v.destroyed || v.driverId !== null) continue;
      const d = pos.distanceTo(v.position);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  public getById(id: number | null): Vehicle | null {
    if (id === null) return null;
    return this.vehicles.find((v) => v.id === id) ?? null;
  }

  public board(combatant: Combatant, vehicle: Vehicle): void {
    if (vehicle.destroyed || vehicle.driverId !== null) return;
    vehicle.driverId = combatant.id;
    combatant.vehicleId = vehicle.id;
    combatant.cancelHeal();
  }

  public exit(combatant: Combatant, colliders: ColliderRegistry): void {
    const v = this.getById(combatant.vehicleId);
    if (!v) return;
    v.driverId = null;
    combatant.vehicleId = null;
    const exitX = v.position.x + Math.cos(v.yaw) * 2.4;
    const exitZ = v.position.z - Math.sin(v.yaw) * 2.4;
    combatant.position.set(exitX, getTerrainHeight(exitX, exitZ) + 0.2, exitZ);
    colliders.resolveHorizontal(combatant.position, 0.55, combatant.getHeight());
    combatant.grounded = true;
  }

  public damageVehicle(
    v: Vehicle,
    amount: number,
    combatants: Combatant[],
    onExplode: (v: Vehicle, driver: Combatant | null) => void,
  ): void {
    if (v.destroyed) return;
    v.hp = Math.max(0, v.hp - amount);
    if (v.hp <= 0) {
      v.destroyed = true;
      v.speed = 0;
      v.bodyMat.color.setHex(0x262120);
      const driver = combatants.find((c) => c.id === v.driverId) ?? null;
      if (driver) {
        driver.vehicleId = null;
      }
      v.driverId = null;
      onExplode(v, driver);
    }
  }

  public update(
    dt: number,
    combatants: Combatant[],
    colliders: ColliderRegistry,
    onRoadkill: (driver: Combatant, victim: Combatant) => void,
  ): void {
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      const driver = v.driverId ? combatants.find((c) => c.id === v.driverId && c.alive) ?? null : null;
      if (driver) {
        const throttle = driver.intent.moveZ;
        const steer = -driver.intent.moveX;
        if (driver.intent.jump) {
          // Handbrake
          if (Math.abs(v.speed) <= VEHICLE_BRAKE_DECEL * dt) v.speed = 0;
          else v.speed -= Math.sign(v.speed) * VEHICLE_BRAKE_DECEL * dt;
        } else if (throttle > 0.1) {
          v.speed = Math.min(VEHICLE_MAX_SPEED, v.speed + VEHICLE_ACCEL * throttle * dt);
        } else if (throttle < -0.1) {
          v.speed = Math.max(-VEHICLE_REVERSE_SPEED, v.speed + VEHICLE_ACCEL * throttle * dt);
        } else {
          const drag = 7.5 * dt;
          if (Math.abs(v.speed) <= drag) v.speed = 0;
          else v.speed -= Math.sign(v.speed) * drag;
        }

        const speedFactor = Math.min(1, Math.abs(v.speed) / 6);
        v.yaw += steer * VEHICLE_TURN_SPEED * speedFactor * (v.speed >= 0 ? 1 : -1) * dt;
      } else {
        const drag = 10 * dt;
        if (Math.abs(v.speed) <= drag) v.speed = 0;
        else v.speed -= Math.sign(v.speed) * drag;
      }

      if (Math.abs(v.speed) > 0.05) {
        v.position.x -= Math.sin(v.yaw) * v.speed * dt;
        v.position.z -= Math.cos(v.yaw) * v.speed * dt;
        const hitWall = colliders.resolveHorizontal(v.position, 1.85, 2.0);
        if (hitWall) v.speed *= -0.3;
        for (const wheel of v.wheels) {
          wheel.rotation.x -= (v.speed * dt) / 0.45;
        }
      }

      v.position.y = getTerrainHeight(v.position.x, v.position.z);
      v.group.position.copy(v.position);
      v.group.rotation.y = v.yaw;

      if (driver) {
        driver.position.set(v.position.x, v.position.y + 0.8, v.position.z);
        driver.yaw = v.yaw;
      }

      // High-speed impact roadkill
      if (driver && Math.abs(v.speed) > 9.5) {
        for (const c of combatants) {
          if (!c.alive || c.id === driver.id || c.vehicleId !== null || c.dropState !== 'grounded') continue;
          if (Math.hypot(c.position.x - v.position.x, c.position.z - v.position.z) < 2.2) {
            onRoadkill(driver, c);
          }
        }
      }
    }
  }
}

import * as THREE from 'three';
import { DEFAULT_FOV } from '../config/gameConstants';
import type { CameraPerspective } from '../config/gameTypes';
import { FirstPersonViewmodel } from '../entities/characterRig';
import type { Combatant } from '../entities/combatant';
import type { Vehicle } from '../entities/vehicleSystem';
import { WEAPON_CATALOG } from '../weapons/weaponCatalog';
import type { ColliderRegistry } from '../world/terrainAndColliders';

const SCRATCH_TARGET = new THREE.Vector3();
const SCRATCH_OFFSET = new THREE.Vector3();
const SCRATCH_DIR = new THREE.Vector3();

export class CameraController {
  public readonly camera: THREE.PerspectiveCamera;
  public readonly viewmodel = new FirstPersonViewmodel();
  public perspective: CameraPerspective = 'tpp';
  public scopeOverlayActive = false;
  private titleOrbitAngle = 0;

  constructor(camera: THREE.PerspectiveCamera, scene: THREE.Scene) {
    this.camera = camera;
    this.camera.add(this.viewmodel.group);
    scene.add(this.camera);
  }

  public setPerspective(p: CameraPerspective): void {
    this.perspective = p;
  }

  public togglePerspective(): CameraPerspective {
    this.perspective = this.perspective === 'tpp' ? 'fpp' : 'tpp';
    return this.perspective;
  }

  public updateTitleOrbit(dt: number): void {
    this.titleOrbitAngle += dt * 0.08;
    const r = 135;
    this.camera.position.set(Math.cos(this.titleOrbitAngle) * r, 58, Math.sin(this.titleOrbitAngle) * r);
    this.camera.lookAt(0, 6, 0);
    this.viewmodel.group.visible = false;
    this.scopeOverlayActive = false;
    this.setFov(DEFAULT_FOV, dt);
  }

  public updateGameplay(
    player: Combatant,
    vehicle: Vehicle | null,
    colliders: ColliderRegistry,
    planePos: THREE.Vector3,
    dt: number,
  ): void {
    const weaponDef = WEAPON_CATALOG[player.getActiveWeaponId()];
    const ads = player.intent.ads && player.dropState === 'grounded' && vehicle === null;
    this.scopeOverlayActive = ads && weaponDef.hasScopeOverlay;

    const targetFov = ads ? weaponDef.adsFov : DEFAULT_FOV;
    this.setFov(targetFov, dt);

    if (player.dropState === 'transport') {
      player.rig.root.visible = false;
      this.viewmodel.group.visible = false;
      this.camera.position.set(planePos.x + 18, planePos.y + 12, planePos.z + 24);
      this.camera.lookAt(planePos.x, planePos.y - 18, planePos.z);
      return;
    }

    if (vehicle) {
      player.rig.root.visible = false;
      this.viewmodel.group.visible = false;
      const dist = 9.2;
      this.camera.position.set(
        vehicle.position.x + Math.sin(vehicle.yaw) * dist,
        vehicle.position.y + 4.4,
        vehicle.position.z + Math.cos(vehicle.yaw) * dist,
      );
      this.camera.lookAt(vehicle.position.x, vehicle.position.y + 1.4, vehicle.position.z);
      return;
    }

    if (player.dropState === 'freefall' || player.dropState === 'parachute') {
      player.rig.root.visible = true;
      this.viewmodel.group.visible = false;
      const dist = player.dropState === 'parachute' ? 8.5 : 7.0;
      SCRATCH_TARGET.set(player.position.x, player.position.y + 1.8, player.position.z);
      this.camera.position.set(
        SCRATCH_TARGET.x + Math.sin(player.yaw) * dist,
        SCRATCH_TARGET.y + 3.4 - Math.sin(player.pitch) * 3.0,
        SCRATCH_TARGET.z + Math.cos(player.yaw) * dist,
      );
      this.camera.lookAt(SCRATCH_TARGET);
      return;
    }

    const useFpp = this.perspective === 'fpp' || this.scopeOverlayActive;
    SCRATCH_TARGET.set(player.position.x, player.position.y + player.getEyeHeight(), player.position.z);

    if (useFpp) {
      player.rig.root.visible = false;
      this.camera.position.copy(SCRATCH_TARGET);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = player.yaw;
      this.camera.rotation.x = player.pitch;
      this.camera.rotation.z = 0;
      this.viewmodel.update(player.getActiveWeaponId(), ads, !this.scopeOverlayActive, dt);
    } else {
      player.rig.root.visible = true;
      this.viewmodel.group.visible = false;
      const desiredDist = ads ? 2.1 : 4.6;
      const shoulderRight = ads ? 0.55 : 0.72;
      const cosP = Math.cos(player.pitch);
      const backX = Math.sin(player.yaw) * cosP;
      const backY = -Math.sin(player.pitch);
      const backZ = Math.cos(player.yaw) * cosP;
      const rightX = Math.cos(player.yaw);
      const rightZ = -Math.sin(player.yaw);

      SCRATCH_OFFSET.set(
        backX * desiredDist + rightX * shoulderRight,
        backY * desiredDist + 0.52,
        backZ * desiredDist + rightZ * shoulderRight,
      );
      const maxD = SCRATCH_OFFSET.length();
      SCRATCH_DIR.copy(SCRATCH_OFFSET).normalize();
      const clampedD = Math.min(maxD, colliders.raycast(SCRATCH_TARGET, SCRATCH_DIR, maxD) - 0.3);
      this.camera.position.copy(SCRATCH_TARGET).addScaledVector(SCRATCH_DIR, Math.max(0.45, clampedD));
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = player.yaw;
      this.camera.rotation.x = player.pitch;
      this.camera.rotation.z = 0;
    }
  }

  private setFov(target: number, dt: number): void {
    if (Math.abs(this.camera.fov - target) > 0.1) {
      this.camera.fov += (target - this.camera.fov) * Math.min(1, dt * 14);
      this.camera.updateProjectionMatrix();
    }
  }
}

import * as THREE from 'three';
import type { WeaponId } from '../config/gameTypes';
import { WEAPON_CATALOG } from '../weapons/weaponCatalog';

export class CharacterRig {
  public readonly root = new THREE.Group();
  private readonly torso: THREE.Mesh;
  private readonly head: THREE.Mesh;
  private readonly helmet: THREE.Mesh;
  private readonly vest: THREE.Mesh;
  private readonly leftLeg: THREE.Mesh;
  private readonly rightLeg: THREE.Mesh;
  private readonly gunMesh: THREE.Mesh;
  private readonly gunMat: THREE.MeshLambertMaterial;
  private readonly chute: THREE.Mesh;
  private readonly helmetMat: THREE.MeshLambertMaterial;
  private readonly vestMat: THREE.MeshLambertMaterial;
  private animPhase = 0;

  constructor(isPlayer: boolean) {
    const suitColor = isPlayer ? 0x2f6b58 : 0x5c3c36;
    const bodyMat = new THREE.MeshLambertMaterial({ color: suitColor });
    const skinMat = new THREE.MeshLambertMaterial({ color: 0xd9b394 });
    const legMat = new THREE.MeshLambertMaterial({ color: 0x262b30 });
    this.helmetMat = new THREE.MeshLambertMaterial({ color: 0x2b3e50 });
    this.vestMat = new THREE.MeshLambertMaterial({ color: 0x3b4958 });
    this.gunMat = new THREE.MeshLambertMaterial({ color: 0x33383e });

    this.leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), legMat);
    this.leftLeg.position.set(-0.15, 0.36, 0);
    this.leftLeg.castShadow = true;

    this.rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), legMat);
    this.rightLeg.position.set(0.15, 0.36, 0);
    this.rightLeg.castShadow = true;

    this.torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.32), bodyMat);
    this.torso.position.set(0, 1.06, 0);
    this.torso.castShadow = true;

    this.vest = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.48, 0.38), this.vestMat);
    this.vest.position.set(0, 1.06, 0);
    this.vest.visible = false;

    this.head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), skinMat);
    this.head.position.set(0, 1.59, 0);
    this.head.castShadow = true;

    this.helmet = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.24, 0.44), this.helmetMat);
    this.helmet.position.set(0, 1.72, 0);
    this.helmet.visible = false;

    this.gunMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.72), this.gunMat);
    this.gunMesh.position.set(0.34, 1.12, -0.34);
    this.gunMesh.castShadow = true;

    this.chute = new THREE.Mesh(
      new THREE.SphereGeometry(2.8, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshLambertMaterial({ color: isPlayer ? 0x38d39f : 0xf08a4b, side: THREE.DoubleSide }),
    );
    this.chute.position.set(0, 3.6, 0);
    this.chute.visible = false;

    this.root.add(this.leftLeg, this.rightLeg, this.torso, this.vest, this.head, this.helmet, this.gunMesh, this.chute);
  }

  public sync(
    x: number,
    y: number,
    z: number,
    yaw: number,
    movingSpeed: number,
    crouch: boolean,
    parachuting: boolean,
    helmetLv: number,
    vestLv: number,
    weaponId: WeaponId,
    dt: number,
  ): void {
    this.root.position.set(x, y, z);
    this.root.rotation.y = yaw;

    const crouchOffset = crouch ? -0.45 : 0;
    this.torso.position.y = 1.06 + crouchOffset;
    this.vest.position.y = 1.06 + crouchOffset;
    this.head.position.y = 1.59 + crouchOffset;
    this.helmet.position.y = 1.72 + crouchOffset;
    this.gunMesh.position.y = 1.12 + crouchOffset;
    this.leftLeg.scale.y = crouch ? 0.55 : 1;
    this.rightLeg.scale.y = crouch ? 0.55 : 1;

    if (movingSpeed > 0.6 && !parachuting) {
      this.animPhase += dt * Math.min(12, movingSpeed * 1.4);
      const swing = Math.sin(this.animPhase) * 0.45;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
    } else {
      this.leftLeg.rotation.x = 0;
      this.rightLeg.rotation.x = 0;
    }

    this.helmet.visible = helmetLv > 0;
    if (helmetLv > 0) {
      this.helmetMat.color.setHex(helmetLv === 3 ? 0xd8a12d : helmetLv === 2 ? 0x4573a6 : 0x5c6f7e);
    }
    this.vest.visible = vestLv > 0;
    if (vestLv > 0) {
      this.vestMat.color.setHex(vestLv === 3 ? 0xc2932a : vestLv === 2 ? 0x3a6494 : 0x556470);
    }

    const wDef = WEAPON_CATALOG[weaponId];
    this.gunMesh.visible = !wDef.isMelee && !parachuting;
    if (!wDef.isMelee) {
      this.gunMat.color.setHex(wDef.color);
      this.gunMesh.scale.z = wDef.barrelLength / 0.72;
    }
    this.chute.visible = parachuting;
  }

  public dispose(): void {
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }
}

export class FirstPersonViewmodel {
  public readonly group = new THREE.Group();
  private readonly barrel: THREE.Mesh;
  private readonly body: THREE.Mesh;
  private readonly scope: THREE.Mesh;
  private readonly bodyMat = new THREE.MeshLambertMaterial({ color: 0x3b444f });
  private recoil = 0;

  constructor() {
    this.body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.44), this.bodyMat);
    this.barrel = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.05, 0.56),
      new THREE.MeshLambertMaterial({ color: 0x1d2228 }),
    );
    this.barrel.position.set(0, 0.03, -0.34);
    this.scope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.22, 8),
      new THREE.MeshLambertMaterial({ color: 0x171a1e }),
    );
    this.scope.rotation.x = Math.PI / 2;
    this.scope.position.set(0, 0.11, -0.05);
    this.group.add(this.body, this.barrel, this.scope);
    this.group.position.set(0.28, -0.24, -0.5);
  }

  public triggerRecoil(): void {
    this.recoil = 0.08;
  }

  public update(weaponId: WeaponId, ads: boolean, visible: boolean, dt: number): void {
    this.group.visible = visible;
    if (!visible) return;
    const def = WEAPON_CATALOG[weaponId];
    this.recoil = Math.max(0, this.recoil - dt * 0.55);
    this.bodyMat.color.setHex(def.color);
    this.barrel.visible = !def.isMelee;
    this.barrel.scale.z = def.isMelee ? 0.2 : def.barrelLength / 0.72;
    this.scope.visible = def.hasScopeOverlay;

    const tx = ads ? 0.0 : 0.28;
    const ty = ads ? -0.17 : -0.24;
    const tz = ads ? -0.36 : -0.5;
    this.group.position.x += (tx - this.group.position.x) * Math.min(1, dt * 16);
    this.group.position.y += (ty - this.group.position.y) * Math.min(1, dt * 16);
    this.group.position.z = tz + this.recoil;
  }
}

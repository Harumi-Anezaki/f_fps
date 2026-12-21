import * as THREE from 'three';
import {
  ARMOR_REDUCTION,
  BANDAGE_CHANNEL_SEC,
  BANDAGE_HEAL_AMOUNT,
  EYE_HEIGHT_CROUCH,
  EYE_HEIGHT_STAND,
  FREEFALL_GLIDE_SPEED,
  FREEFALL_SPEED,
  GRAVITY,
  JUMP_VELOCITY,
  MAX_PITCH_RAD,
  MAX_PLAYER_HP,
  MEDKIT_CHANNEL_SEC,
  MEDKIT_HEAL_AMOUNT,
  MOVE_SPEED_CROUCH,
  MOVE_SPEED_SPRINT,
  MOVE_SPEED_WALK,
  PARACHUTE_AUTO_ALTITUDE,
  PARACHUTE_FALL_SPEED,
  PARACHUTE_GLIDE_SPEED,
  PLAYER_HEIGHT_CROUCH,
  PLAYER_HEIGHT_STAND,
  PLAYER_RADIUS,
} from '../config/gameConstants';
import type { AmmoType, CombatantDropState, CombatantIntent, WeaponId, WeaponSlotState } from '../config/gameTypes';
import { WEAPON_CATALOG } from '../weapons/weaponCatalog';
import type { ColliderRegistry } from '../world/terrainAndColliders';
import { CharacterRig } from './characterRig';

export function createEmptyIntent(): CombatantIntent {
  return {
    moveX: 0, moveZ: 0, yaw: 0, pitch: 0,
    sprint: false, crouch: false, jump: false,
    fire: false, ads: false, reload: false,
    interact: false, heal: false, switchSlot: null,
  };
}

export class Combatant {
  public readonly id: string;
  public readonly name: string;
  public readonly isPlayer: boolean;
  public readonly position = new THREE.Vector3();
  public readonly velocity = new THREE.Vector3();
  public readonly rig: CharacterRig;
  public readonly intent: CombatantIntent = createEmptyIntent();

  public yaw = 0;
  public pitch = 0;
  public alive = true;
  public hp = MAX_PLAYER_HP;
  public helmetLevel = 0;
  public vestLevel = 0;
  public kills = 0;
  public damageDealt = 0;

  public dropState: CombatantDropState = 'transport';
  public crouch = false;
  public grounded = false;
  public vehicleId: number | null = null;

  public slots: [WeaponSlotState | null, WeaponSlotState | null, WeaponSlotState] = [
    null,
    null,
    { weaponId: 'fists', magAmmo: 0 },
  ];
  public activeSlot = 2;
  public ammo: Record<AmmoType, number> = {
    none: 0,
    ammo_556: 0,
    ammo_9mm: 0,
    ammo_762: 0,
    ammo_12g: 0,
  };
  public medkits = 1;
  public bandages = 2;

  public fireCooldown = 0;
  public reloadTimer = 0;
  public healTimer = 0;
  public healKind: 'medkit' | 'bandage' | null = null;
  public lastAttackerId: string | null = null;
  public lastAttackerName = '';

  constructor(id: string, name: string, isPlayer: boolean, scene: THREE.Scene) {
    this.id = id;
    this.name = name;
    this.isPlayer = isPlayer;
    this.rig = new CharacterRig(isPlayer);
    scene.add(this.rig.root);
  }

  public getActiveWeaponId(): WeaponId {
    return this.slots[this.activeSlot]?.weaponId ?? 'fists';
  }

  public getEyeHeight(): number {
    return this.crouch ? EYE_HEIGHT_CROUCH : EYE_HEIGHT_STAND;
  }

  public getHeight(): number {
    return this.crouch ? PLAYER_HEIGHT_CROUCH : PLAYER_HEIGHT_STAND;
  }

  public equipWeapon(weaponId: WeaponId, bonusAmmo = 0): void {
    const def = WEAPON_CATALOG[weaponId];
    if (weaponId === 'fists') return;
    const newSlot: WeaponSlotState = { weaponId, magAmmo: def.magSize };
    if (!this.slots[0]) {
      this.slots[0] = newSlot;
      this.activeSlot = 0;
    } else if (!this.slots[1]) {
      this.slots[1] = newSlot;
      this.activeSlot = 1;
    } else {
      const target = this.activeSlot === 2 ? 0 : this.activeSlot;
      this.slots[target] = newSlot;
      this.activeSlot = target;
    }
    this.reloadTimer = 0;
    if (def.ammoType !== 'none' && bonusAmmo > 0) {
      this.ammo[def.ammoType] += bonusAmmo;
    }
  }

  public startReload(): boolean {
    const slot = this.slots[this.activeSlot];
    if (!slot) return false;
    const def = WEAPON_CATALOG[slot.weaponId];
    if (def.isMelee || this.reloadTimer > 0) return false;
    if (slot.magAmmo >= def.magSize) return false;
    if (this.ammo[def.ammoType] <= 0) return false;
    this.reloadTimer = def.reloadSec;
    this.cancelHeal();
    return true;
  }

  public startHeal(): boolean {
    if (this.healTimer > 0 || this.hp >= MAX_PLAYER_HP || this.dropState !== 'grounded') return false;
    if (this.medkits > 0) {
      this.healKind = 'medkit';
      this.healTimer = MEDKIT_CHANNEL_SEC;
      return true;
    }
    if (this.bandages > 0) {
      this.healKind = 'bandage';
      this.healTimer = BANDAGE_CHANNEL_SEC;
      return true;
    }
    return false;
  }

  public cancelHeal(): void {
    this.healTimer = 0;
    this.healKind = null;
  }

  public applyDamage(rawDamage: number, isHeadshot: boolean, ignoreArmor = false): number {
    if (!this.alive) return 0;
    const armorLv = isHeadshot ? this.helmetLevel : this.vestLevel;
    const reduction = ignoreArmor ? 0 : ARMOR_REDUCTION[Math.max(0, Math.min(3, armorLv))];
    const finalDmg = Math.max(1, rawDamage * (1 - reduction));
    this.hp = Math.max(0, this.hp - finalDmg);
    if (this.hp <= 0) {
      this.alive = false;
      this.cancelHeal();
    }
    return finalDmg;
  }

  public update(dt: number, colliders: ColliderRegistry, onHealDone?: () => void): void {
    if (!this.alive) {
      this.rig.root.visible = false;
      return;
    }

    this.yaw = this.intent.yaw;
    this.pitch = Math.max(-MAX_PITCH_RAD, Math.min(MAX_PITCH_RAD, this.intent.pitch));
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);

    if (this.intent.switchSlot !== null && this.intent.switchSlot >= 0 && this.intent.switchSlot <= 2) {
      if (this.slots[this.intent.switchSlot] && this.activeSlot !== this.intent.switchSlot) {
        this.activeSlot = this.intent.switchSlot;
        this.reloadTimer = 0;
        this.cancelHeal();
      }
    }

    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        const slot = this.slots[this.activeSlot];
        if (slot) {
          const def = WEAPON_CATALOG[slot.weaponId];
          const needed = def.magSize - slot.magAmmo;
          const take = Math.min(needed, this.ammo[def.ammoType]);
          slot.magAmmo += take;
          this.ammo[def.ammoType] -= take;
        }
      }
    }

    if (this.healTimer > 0 && this.healKind) {
      this.healTimer -= dt;
      if (this.healTimer <= 0) {
        const amt = this.healKind === 'medkit' ? MEDKIT_HEAL_AMOUNT : BANDAGE_HEAL_AMOUNT;
        if (this.healKind === 'medkit' && this.medkits > 0) this.medkits -= 1;
        else if (this.healKind === 'bandage' && this.bandages > 0) this.bandages -= 1;
        this.hp = Math.min(MAX_PLAYER_HP, this.hp + amt);
        this.healKind = null;
        this.healTimer = 0;
        onHealDone?.();
      }
    }

    if (this.vehicleId !== null) {
      this.rig.root.visible = false;
      return;
    }

    this.rig.root.visible = this.dropState !== 'transport';
    if (this.dropState === 'transport') return;

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const forwardX = -sinY;
    const forwardZ = -cosY;
    const rightX = cosY;
    const rightZ = -sinY;

    let dirX = forwardX * this.intent.moveZ + rightX * this.intent.moveX;
    let dirZ = forwardZ * this.intent.moveZ + rightZ * this.intent.moveX;
    const mag = Math.hypot(dirX, dirZ);
    if (mag > 1) {
      dirX /= mag;
      dirZ /= mag;
    }

    const supportY = colliders.getSupportHeight(this.position.x, this.position.z, this.position.y);

    if (this.dropState === 'freefall' || this.dropState === 'parachute') {
      const alt = this.position.y - supportY;
      if (this.dropState === 'freefall' && (this.intent.jump || alt <= PARACHUTE_AUTO_ALTITUDE)) {
        this.dropState = 'parachute';
      }
      const fallSpeed = this.dropState === 'freefall' ? FREEFALL_SPEED : PARACHUTE_FALL_SPEED;
      const glideSpeed = this.dropState === 'freefall' ? FREEFALL_GLIDE_SPEED : PARACHUTE_GLIDE_SPEED;
      this.position.x += dirX * glideSpeed * dt;
      this.position.z += dirZ * glideSpeed * dt;
      this.position.y -= fallSpeed * dt;
      if (this.position.y <= supportY) {
        this.position.y = supportY;
        this.velocity.y = 0;
        this.dropState = 'grounded';
        this.grounded = true;
      }
    } else {
      this.crouch = this.intent.crouch;
      if (mag > 0.25 && this.healTimer > 0 && this.intent.sprint) {
        this.cancelHeal();
      }
      const speed = this.healTimer > 0
        ? MOVE_SPEED_CROUCH * 0.65
        : this.crouch
          ? MOVE_SPEED_CROUCH
          : this.intent.sprint && this.intent.moveZ > 0.1
            ? MOVE_SPEED_SPRINT
            : MOVE_SPEED_WALK;
      this.velocity.x = dirX * speed;
      this.velocity.z = dirZ * speed;
      this.position.x += this.velocity.x * dt;
      this.position.z += this.velocity.z * dt;

      if (this.intent.jump && this.grounded) {
        this.velocity.y = JUMP_VELOCITY;
        this.grounded = false;
        this.crouch = false;
      }
      this.velocity.y -= GRAVITY * dt;
      this.position.y += this.velocity.y * dt;

      const newSupport = colliders.getSupportHeight(this.position.x, this.position.z, this.position.y);
      if (this.position.y <= newSupport) {
        this.position.y = newSupport;
        this.velocity.y = 0;
        this.grounded = true;
      } else if (this.position.y - newSupport > 0.2) {
        this.grounded = false;
      }

      colliders.resolveHorizontal(this.position, PLAYER_RADIUS, this.getHeight());
    }

    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    this.rig.sync(
      this.position.x,
      this.position.y,
      this.position.z,
      this.yaw,
      horizSpeed,
      this.crouch,
      this.dropState === 'parachute',
      this.helmetLevel,
      this.vestLevel,
      this.getActiveWeaponId(),
      dt,
    );
  }
}

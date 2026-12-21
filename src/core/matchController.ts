import * as THREE from 'three';
import { SoundManager } from '../audio/soundManager';
import {
  BOT_CALLSIGNS,
  MAP_HALF_SIZE,
  TOTAL_COMBATANTS,
  TRANSPORT_ALTITUDE,
  TRANSPORT_SPEED,
} from '../config/gameConstants';
import type { GamePhase, GameSettings, KillFeedEntry, MatchResult } from '../config/gameTypes';
import { BotBrainSystem } from '../entities/botBrainSystem';
import { Combatant } from '../entities/combatant';
import { VehicleSystem } from '../entities/vehicleSystem';
import { ShootingSystem } from '../weapons/shootingSystem';
import { WEAPON_CATALOG } from '../weapons/weaponCatalog';
import { LootAndAirdropSystem } from '../world/lootAndAirdropSystem';
import { SafeZoneSystem } from '../world/safeZoneSystem';
import { ColliderRegistry, getTerrainHeight } from '../world/terrainAndColliders';
import { CameraController } from './cameraController';
import { InputController } from './inputController';
import { recordMatchResult } from './settingsStore';

export class MatchController {
  public phase: GamePhase = 'title';
  public readonly combatants: Combatant[] = [];
  public player: Combatant;
  public readonly colliders: ColliderRegistry;
  public readonly zone: SafeZoneSystem;
  public readonly loot: LootAndAirdropSystem;
  public readonly vehicles: VehicleSystem;
  public readonly shooting: ShootingSystem;
  public readonly botBrain = new BotBrainSystem();
  public readonly killFeed: KillFeedEntry[] = [];
  public readonly planePos = new THREE.Vector3(0, TRANSPORT_ALTITUDE, -MAP_HALF_SIZE + 20);
  public planeStart = new THREE.Vector3(-120, TRANSPORT_ALTITUDE, -210);
  public planeEnd = new THREE.Vector3(120, TRANSPORT_ALTITUDE, 210);
  public alertText = '';
  public alertTimer = 0;
  public hitmarkerTimer = 0;
  public hitmarkerHeadshot = false;
  public damageFlashTimer = 0;
  public mapOpen = false;
  public survivalSec = 0;
  public aliveCount = TOTAL_COMBATANTS;
  public lastResult: MatchResult | null = null;

  private readonly planeMesh: THREE.Group;
  private readonly lootPoints: THREE.Vector3[];
  private readonly vehiclePoints: Array<{ x: number; z: number; yaw: number }>;
  private readonly scene: THREE.Scene;
  private readonly cameraCtrl: CameraController;
  private readonly inputCtrl: InputController;
  private readonly sound: SoundManager;
  private settings: GameSettings;
  private planeProgress = 0;
  private killFeedId = 1;
  private matchTime = 0;
  private lastZoneBeep = 0;

  public onPhaseChange: ((phase: GamePhase) => void) | null = null;

  constructor(
    scene: THREE.Scene,
    colliders: ColliderRegistry,
    lootPoints: THREE.Vector3[],
    vehiclePoints: Array<{ x: number; z: number; yaw: number }>,
    cameraCtrl: CameraController,
    inputCtrl: InputController,
    sound: SoundManager,
    settings: GameSettings,
  ) {
    this.scene = scene;
    this.colliders = colliders;
    this.lootPoints = lootPoints;
    this.vehiclePoints = vehiclePoints;
    this.cameraCtrl = cameraCtrl;
    this.inputCtrl = inputCtrl;
    this.sound = sound;
    this.settings = settings;

    this.zone = new SafeZoneSystem(scene);
    this.loot = new LootAndAirdropSystem(scene);
    this.vehicles = new VehicleSystem(scene);
    this.shooting = new ShootingSystem(scene);

    // Simple visible transport aircraft flying across island
    this.planeMesh = new THREE.Group();
    const fuselage = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 2.8, 16),
      new THREE.MeshLambertMaterial({ color: 0x566473 }),
    );
    const wings = new THREE.Mesh(
      new THREE.BoxGeometry(22, 0.5, 4.2),
      new THREE.MeshLambertMaterial({ color: 0x434e5a }),
    );
    const tail = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 4.2, 3.0),
      new THREE.MeshLambertMaterial({ color: 0x3b444f }),
    );
    tail.position.set(0, 2.6, 6.8);
    this.planeMesh.add(fuselage, wings, tail);
    this.planeMesh.visible = false;
    scene.add(this.planeMesh);

    this.player = new Combatant('player', 'あなた', true, this.scene);
    this.combatants.push(this.player);
    for (let i = 0; i < TOTAL_COMBATANTS - 1; i++) {
      this.combatants.push(new Combatant(`bot_${i}`, BOT_CALLSIGNS[i % BOT_CALLSIGNS.length], false, this.scene));
    }
    this.cameraCtrl.setPerspective(settings.defaultPerspective);
  }

  public applySettings(settings: GameSettings): void {
    this.settings = settings;
    this.inputCtrl.setSensitivity(settings.sensitivity);
    this.sound.setVolume(settings.volume);
    this.cameraCtrl.setPerspective(settings.defaultPerspective);
  }

  public startMatch(): void {
    this.sound.unlock();
    this.zone.reset();
    this.loot.reset(this.lootPoints);
    this.vehicles.reset(this.vehiclePoints);
    this.killFeed.length = 0;
    this.alertText = '輸送機から [F] / 降下ボタンで飛び降りよう';
    this.alertTimer = 5.5;
    this.mapOpen = false;
    this.survivalSec = 0;
    this.matchTime = 0;
    this.planeProgress = 0;
    this.lastResult = null;
    this.hitmarkerTimer = 0;
    this.damageFlashTimer = 0;

    // Randomize flight line crossing island
    const ang = Math.random() * Math.PI * 2;
    this.planeStart.set(Math.cos(ang) * -215, TRANSPORT_ALTITUDE, Math.sin(ang) * -215);
    this.planeEnd.set(Math.cos(ang) * 215, TRANSPORT_ALTITUDE, Math.sin(ang) * 215);
    this.planePos.copy(this.planeStart);
    this.planeMesh.visible = true;
    this.planeMesh.position.copy(this.planePos);
    this.planeMesh.lookAt(this.planeEnd);

    for (const c of this.combatants) {
      c.alive = true;
      c.hp = 100;
      c.helmetLevel = 0;
      c.vestLevel = 0;
      c.kills = 0;
      c.damageDealt = 0;
      c.dropState = 'transport';
      c.vehicleId = null;
      c.slots = [null, null, { weaponId: 'fists', magAmmo: 0 }];
      c.activeSlot = 2;
      c.ammo = { none: 0, ammo_556: 0, ammo_9mm: 0, ammo_762: 0, ammo_12g: 0 };
      c.medkits = 1;
      c.bandages = 2;
      c.fireCooldown = 0;
      c.reloadTimer = 0;
      c.healTimer = 0;
      c.healKind = null;
      c.lastAttackerId = null;
      c.position.copy(this.planeStart);
      c.velocity.set(0, 0, 0);
      c.rig.root.visible = false;
    }

    this.inputCtrl.yaw = Math.atan2(-(this.planeEnd.x - this.planeStart.x), -(this.planeEnd.z - this.planeStart.z));
    this.inputCtrl.pitch = -0.35;
    this.inputCtrl.crouchToggle = false;
    this.cameraCtrl.setPerspective(this.settings.defaultPerspective);
    this.botBrain.reset(this.combatants.slice(1));

    this.aliveCount = TOTAL_COMBATANTS;
    this.setPhase('dropping');
    this.inputCtrl.setActive(true);
    this.inputCtrl.requestPointerLock();
  }

  public pause(): void {
    if (this.phase === 'dropping' || this.phase === 'playing') {
      this.setPhase('paused');
      this.inputCtrl.setActive(false);
      this.inputCtrl.releasePointerLock();
      this.sound.updateVehicleEngine(false, 0);
    }
  }

  public resume(): void {
    if (this.phase === 'paused') {
      this.setPhase(this.player.dropState === 'transport' ? 'dropping' : 'playing');
      this.inputCtrl.setActive(true);
      this.inputCtrl.requestPointerLock();
    }
  }

  public returnToTitle(): void {
    this.planeMesh.visible = false;
    this.mapOpen = false;
    this.inputCtrl.setActive(false);
    this.inputCtrl.releasePointerLock();
    this.sound.updateVehicleEngine(false, 0);
    this.setPhase('title');
  }

  private setPhase(p: GamePhase): void {
    this.phase = p;
    this.onPhaseChange?.(p);
  }

  private pushAlert(msg: string): void {
    this.alertText = msg;
    this.alertTimer = 4.0;
    this.sound.playZoneBeep();
  }

  private pushKillFeed(text: string, isPlayerRelated: boolean): void {
    this.killFeed.unshift({ id: this.killFeedId++, text, timeLeft: 6.0, isPlayerRelated });
    if (this.killFeed.length > 5) this.killFeed.pop();
  }

  private handleCombatantEliminated(victim: Combatant, killerName: string, weaponLabel: string): void {
    const isPlayerRel = victim.isPlayer || killerName === this.player.name;
    this.pushKillFeed(`${killerName} [${weaponLabel}] ${victim.name}`, isPlayerRel);
    const activeW = victim.getActiveWeaponId();
    const ammoType = WEAPON_CATALOG[activeW].ammoType;
    this.loot.spawnDeathBox(victim.position, activeW, ammoType, victim.medkits);
    this.vehicles.exit(victim, this.colliders);
    if (victim.isPlayer) {
      this.finishMatch(this.aliveCount, `${killerName} に撃破された`);
    }
  }

  private finishMatch(rank: number, cause: string): void {
    if (this.phase === 'gameover') return;
    this.sound.updateVehicleEngine(false, 0);
    this.inputCtrl.setActive(false);
    this.inputCtrl.releasePointerLock();
    this.mapOpen = false;
    if (rank === 1) this.sound.playVictory();
    recordMatchResult(rank, this.player.kills);
    this.lastResult = {
      rank,
      total: TOTAL_COMBATANTS,
      kills: this.player.kills,
      damage: Math.round(this.player.damageDealt),
      survivalSec: Math.round(this.survivalSec),
      cause,
    };
    this.setPhase('gameover');
  }

  private interactFor(c: Combatant): boolean {
    if (c.dropState === 'transport') {
      c.dropState = 'freefall';
      c.position.copy(this.planePos);
      c.position.y -= 3;
      if (c.isPlayer) {
        this.setPhase('playing');
        this.pushAlert('降下開始！ [Space] でパラシュート展開');
      }
      return true;
    }
    if (c.vehicleId !== null) {
      this.vehicles.exit(c, this.colliders);
      return true;
    }
    const nearVehicle = c.isPlayer ? this.vehicles.findNearest(c.position) : null;
    if (nearVehicle) {
      this.vehicles.board(c, nearVehicle);
      return true;
    }
    const item = this.loot.findNearest(c.position);
    if (!item) return false;
    if (item.kind === 'weapon' && item.weaponId) {
      const def = WEAPON_CATALOG[item.weaponId];
      c.equipWeapon(item.weaponId, def.magSize);
    } else if (item.kind === 'ammo' && item.ammoType) {
      c.ammo[item.ammoType] += item.amount ?? 24;
    } else if (item.kind === 'helmet') {
      c.helmetLevel = Math.max(c.helmetLevel, item.level ?? 1);
    } else if (item.kind === 'vest') {
      c.vestLevel = Math.max(c.vestLevel, item.level ?? 1);
    } else if (item.kind === 'medkit') {
      c.medkits += 1;
    } else if (item.kind === 'bandage') {
      c.bandages += 1;
    } else if (item.kind === 'airdrop_crate') {
      c.equipWeapon('awm_drop', 20);
      c.helmetLevel = 3;
      c.vestLevel = 3;
      c.medkits += 2;
      if (c.isPlayer) this.pushAlert('補給物資を取得！ AWM / Lv3防具 装備');
    }
    this.loot.removeItem(item);
    if (c.isPlayer) this.sound.playPickup();
    return true;
  }

  public update(dt: number): void {
    this.shooting.updateTracers(dt);
    if (this.phase === 'title') {
      this.cameraCtrl.updateTitleOrbit(dt);
      return;
    }
    if (this.phase === 'paused' || this.phase === 'gameover') return;

    this.matchTime += dt;
    this.survivalSec += dt;
    if (this.alertTimer > 0) this.alertTimer = Math.max(0, this.alertTimer - dt);
    if (this.hitmarkerTimer > 0) this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);
    if (this.damageFlashTimer > 0) this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt);
    for (let i = this.killFeed.length - 1; i >= 0; i--) {
      this.killFeed[i].timeLeft -= dt;
      if (this.killFeed[i].timeLeft <= 0) this.killFeed.splice(i, 1);
    }

    // Advance transport aircraft
    const flightLen = this.planeStart.distanceTo(this.planeEnd);
    if (this.planeProgress < 1) {
      this.planeProgress = Math.min(1, this.planeProgress + (TRANSPORT_SPEED * dt) / Math.max(1, flightLen));
      this.planePos.lerpVectors(this.planeStart, this.planeEnd, this.planeProgress);
      this.planeMesh.position.copy(this.planePos);
      if (this.planeProgress >= 1) {
        this.planeMesh.visible = false;
        for (const c of this.combatants) {
          if (c.alive && c.dropState === 'transport') this.interactFor(c);
        }
      }
    }

    // Player input
    const actions = this.inputCtrl.sampleInto(this.player.intent);
    if (actions.pause) {
      this.pause();
      return;
    }
    if (actions.togglePerspective) this.cameraCtrl.togglePerspective();
    if (actions.toggleMap) this.mapOpen = !this.mapOpen;
    if (actions.interact) this.interactFor(this.player);
    if (actions.reload && this.player.startReload()) this.sound.playReload();
    if (actions.heal) this.player.startHeal();

    // AI bots
    this.botBrain.update(dt, this.combatants, this.zone, this.loot, this.colliders, (bot) => {
      this.interactFor(bot);
    });
    for (let i = 1; i < this.combatants.length; i++) {
      const bot = this.combatants[i];
      if (bot.alive && bot.intent.interact) this.interactFor(bot);
    }

    // Safe zone & loot/airdrops
    this.zone.update(dt, (msg) => this.pushAlert(msg));
    this.loot.update(dt, this.matchTime, this.zone, (msg) => this.pushAlert(msg));

    // Vehicles update & roadkill
    this.vehicles.update(dt, this.combatants, this.colliders, (driver, victim) => {
      victim.applyDamage(120, false, true);
      if (!victim.alive) {
        driver.kills += 1;
        this.handleCombatantEliminated(victim, driver.name, '車両');
      }
    });

    const pVehicle = this.vehicles.getById(this.player.vehicleId);
    this.sound.updateVehicleEngine(pVehicle !== null, pVehicle ? Math.abs(pVehicle.speed) / 30 : 0);

    // Update combatants, shooting & storm damage
    let alive = 0;
    for (const c of this.combatants) {
      if (!c.alive) continue;
      if (c.dropState === 'transport') c.position.copy(this.planePos);
      c.update(dt, this.colliders, c.isPlayer ? () => this.sound.playHealComplete() : undefined);

      if (c.intent.fire && !this.mapOpen) {
        const fired = this.shooting.processShot(
          c,
          this.combatants,
          this.colliders,
          this.vehicles,
          this.sound,
          this.player.position,
          (out) => {
            if (out.shooter.isPlayer && out.victim) {
              this.hitmarkerTimer = 0.14;
              this.hitmarkerHeadshot = Boolean(out.headshot);
              this.sound.playHitmarker(Boolean(out.headshot));
            }
            if (out.victim?.isPlayer) {
              this.damageFlashTimer = 0.25;
            }
            if (out.killed && out.victim) {
              this.handleCombatantEliminated(out.victim, out.shooter.name, out.weaponName);
            }
          },
          (v, driver) => {
            this.sound.playExplosion();
            if (driver && driver.alive) {
              driver.applyDamage(100, false, true);
              if (!driver.alive) {
                this.handleCombatantEliminated(driver, '爆発', '車両爆発');
              }
            }
            this.pushAlert(`車両 #${v.id} が爆発しました`);
          },
        );
        if (fired && c.isPlayer) this.cameraCtrl.viewmodel.triggerRecoil();
      }

      if (c.dropState === 'grounded' && !this.zone.isInsideCurrent(c.position.x, c.position.z)) {
        c.applyDamage(this.zone.damagePerSec * dt, false, true);
        if (c.isPlayer && this.matchTime - this.lastZoneBeep > 1.2) {
          this.lastZoneBeep = this.matchTime;
          this.damageFlashTimer = 0.18;
        }
        if (!c.alive) {
          this.handleCombatantEliminated(c, '安全地帯外', '電磁エリア');
        }
      }

      if (c.position.y < getTerrainHeight(c.position.x, c.position.z) - 4) {
        c.position.y = getTerrainHeight(c.position.x, c.position.z) + 0.5;
      }

      if (c.alive) alive += 1;
    }

    this.aliveCount = alive;
    if (this.player.alive && this.aliveCount <= 1) {
      this.finishMatch(1, '最後の生存者として勝利！');
      return;
    }

    this.cameraCtrl.updateGameplay(this.player, pVehicle, this.colliders, this.planePos, dt);
  }
}

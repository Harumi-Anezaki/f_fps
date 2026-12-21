import * as THREE from 'three';
import { LANDMARKS } from '../config/gameConstants';
import { FLOOR_LOOT_WEAPONS, WEAPON_CATALOG } from '../weapons/weaponCatalog';
import type { LootAndAirdropSystem } from '../world/lootAndAirdropSystem';
import type { SafeZoneSystem } from '../world/safeZoneSystem';
import type { ColliderRegistry } from '../world/terrainAndColliders';
import type { Combatant } from './combatant';

const SCRATCH_BOT_EYE = new THREE.Vector3();
const SCRATCH_BOT_DIR = new THREE.Vector3();

interface BotMemory {
  jumpDelaySec: number;
  targetLandmarkIdx: number;
  strafeSign: number;
  strafeTimer: number;
  burstTimer: number;
  thinkTimer: number;
}

export class BotBrainSystem {
  private readonly memory = new Map<string, BotMemory>();

  public reset(bots: Combatant[]): void {
    this.memory.clear();
    bots.forEach((bot, idx) => {
      // Give bots modest random starting gear or let them loot on landing
      this.memory.set(bot.id, {
        jumpDelaySec: 1.2 + Math.random() * 6.5,
        targetLandmarkIdx: idx % LANDMARKS.length,
        strafeSign: Math.random() < 0.5 ? -1 : 1,
        strafeTimer: 1 + Math.random() * 2,
        burstTimer: 0,
        thinkTimer: Math.random() * 0.25,
      });
    });
  }

  public update(
    dt: number,
    combatants: Combatant[],
    zone: SafeZoneSystem,
    loot: LootAndAirdropSystem,
    colliders: ColliderRegistry,
    onBotInteractLoot: (bot: Combatant) => void,
  ): void {
    for (let i = 0; i < combatants.length; i++) {
      const bot = combatants[i];
      if (!bot.alive || bot.isPlayer) continue;
      const mem = this.memory.get(bot.id);
      if (!mem) continue;

      bot.intent.interact = false;
      bot.intent.reload = false;
      bot.intent.heal = false;
      bot.intent.switchSlot = null;
      bot.intent.fire = false;
      bot.intent.ads = false;
      bot.intent.jump = false;
      bot.intent.crouch = false;

      if (bot.dropState === 'transport') {
        mem.jumpDelaySec -= dt;
        if (mem.jumpDelaySec <= 0) {
          bot.intent.interact = true;
        }
        continue;
      }

      if (bot.dropState === 'freefall' || bot.dropState === 'parachute') {
        const lm = LANDMARKS[mem.targetLandmarkIdx];
        const dx = lm.x - bot.position.x;
        const dz = lm.z - bot.position.z;
        bot.intent.yaw = Math.atan2(-dx, -dz);
        bot.intent.moveZ = 1;
        bot.intent.moveX = 0;
        if (bot.dropState === 'freefall' && bot.position.y < 68) bot.intent.jump = true;
        continue;
      }

      // Grounded AI: ensure bots carry a weapon shortly after landing
      if (bot.slots[0] === null) {
        const nearLoot = loot.findNearest(bot.position, 4.0);
        if (nearLoot) {
          onBotInteractLoot(bot);
        } else if (Math.random() < dt * 0.22) {
          // Fallback scavenging so matches keep flowing
          const wId = FLOOR_LOOT_WEAPONS[Math.floor(Math.random() * FLOOR_LOOT_WEAPONS.length)];
          bot.equipWeapon(wId, WEAPON_CATALOG[wId].magSize * 2);
        }
      }

      // Heal if injured and safe
      if (bot.hp < 55 && (bot.medkits > 0 || bot.bandages > 0) && bot.healTimer <= 0) {
        bot.startHeal();
      }

      mem.strafeTimer -= dt;
      if (mem.strafeTimer <= 0) {
        mem.strafeSign *= -1;
        mem.strafeTimer = 1.0 + Math.random() * 1.8;
      }

      const distToZone = Math.hypot(bot.position.x - zone.targetX, bot.position.z - zone.targetZ);
      const outsideSafe = !zone.isInsideCurrent(bot.position.x, bot.position.z) || distToZone > zone.targetRadius * 0.9;

      // Acquire nearest visible enemy
      let enemy: Combatant | null = null;
      let enemyDist = 115;
      for (let j = 0; j < combatants.length; j++) {
        const other = combatants[j];
        if (!other.alive || other.id === bot.id || other.dropState !== 'grounded') continue;
        const d = bot.position.distanceTo(other.position);
        if (d < enemyDist) {
          enemyDist = d;
          enemy = other;
        }
      }

      if (enemy && !outsideSafe) {
        const dx = enemy.position.x - bot.position.x;
        const dy = enemy.position.y + enemy.getEyeHeight() - (bot.position.y + bot.getEyeHeight());
        const dz = enemy.position.z - bot.position.z;
        const horiz = Math.max(0.01, Math.hypot(dx, dz));
        const aimYaw = Math.atan2(-dx, -dz);
        const aimPitch = Math.atan2(dy, horiz);

        // Quick LOS check with reusable scratch vectors
        SCRATCH_BOT_EYE.set(bot.position.x, bot.position.y + bot.getEyeHeight(), bot.position.z);
        SCRATCH_BOT_DIR.set(dx, dy, dz).normalize();
        const blocked = colliders.raycast(SCRATCH_BOT_EYE, SCRATCH_BOT_DIR, enemyDist) < enemyDist - 1.2;

        if (!blocked) {
          bot.intent.yaw = aimYaw + (Math.random() - 0.5) * 0.08;
          bot.intent.pitch = aimPitch + (Math.random() - 0.5) * 0.05;
          bot.intent.moveX = mem.strafeSign * 0.7;
          bot.intent.moveZ = enemyDist > 36 ? 0.5 : enemyDist < 12 ? -0.4 : 0;
          bot.intent.sprint = false;
          bot.intent.ads = enemyDist > 26;
          if (bot.slots[0] && bot.activeSlot !== 0) bot.intent.switchSlot = 0;
          bot.intent.fire = bot.reloadTimer <= 0 && Math.random() < 0.72;
          continue;
        }
      }

      // Migrate toward safe zone center or landmark
      const goalX = outsideSafe ? zone.targetX : LANDMARKS[mem.targetLandmarkIdx].x;
      const goalZ = outsideSafe ? zone.targetZ : LANDMARKS[mem.targetLandmarkIdx].z;
      const gdx = goalX - bot.position.x;
      const gdz = goalZ - bot.position.z;
      if (Math.hypot(gdx, gdz) < 16 && !outsideSafe) {
        mem.targetLandmarkIdx = (mem.targetLandmarkIdx + 1) % LANDMARKS.length;
      }
      bot.intent.yaw = Math.atan2(-gdx, -gdz);
      bot.intent.pitch = 0;
      bot.intent.moveZ = 1;
      bot.intent.moveX = mem.strafeSign * 0.15;
      bot.intent.sprint = outsideSafe;
    }
  }
}

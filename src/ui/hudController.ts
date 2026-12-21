import { BANDAGE_CHANNEL_SEC, MEDKIT_CHANNEL_SEC, VEHICLE_MAX_HP } from '../config/gameConstants';
import type { TouchUiMode } from '../config/gameTypes';
import type { CameraController } from '../core/cameraController';
import type { MatchController } from '../core/matchController';
import { WEAPON_CATALOG } from '../weapons/weaponCatalog';
import { MinimapRenderer } from './minimapRenderer';

export class HudController {
  private readonly root = document.getElementById('hud-root')!;
  private readonly aliveEl = document.getElementById('hud-alive')!;
  private readonly killsEl = document.getElementById('hud-kills')!;
  private readonly zoneStatusEl = document.getElementById('hud-zone-status')!;
  private readonly compassEl = document.getElementById('hud-compass')!;
  private readonly alertEl = document.getElementById('hud-alert-banner')!;
  private readonly killfeedEl = document.getElementById('hud-killfeed')!;
  private readonly scopeEl = document.getElementById('hud-scope-overlay')!;
  private readonly crosshairEl = document.getElementById('hud-crosshair')!;
  private readonly hitmarkerEl = document.getElementById('hud-hitmarker')!;
  private readonly damageFlashEl = document.getElementById('hud-damage-flash')!;
  private readonly zoneTintEl = document.getElementById('hud-zone-tint')!;
  private readonly interactEl = document.getElementById('hud-interact-prompt')!;
  private readonly dropHintEl = document.getElementById('hud-drop-hint')!;
  private readonly healBarEl = document.getElementById('hud-heal-bar')!;
  private readonly healLabelEl = document.getElementById('hud-heal-label')!;
  private readonly healFillEl = document.getElementById('hud-heal-fill')!;
  private readonly vehiclePanelEl = document.getElementById('hud-vehicle-panel')!;
  private readonly vehicleSpeedEl = document.getElementById('hud-vehicle-speed')!;
  private readonly vehicleHpFillEl = document.getElementById('hud-vehicle-hp-fill')!;
  private readonly hpFillEl = document.getElementById('hud-hp-fill')!;
  private readonly hpTextEl = document.getElementById('hud-hp-text')!;
  private readonly helmetEl = document.getElementById('hud-helmet')!;
  private readonly vestEl = document.getElementById('hud-vest')!;
  private readonly perspectiveEl = document.getElementById('hud-perspective')!;
  private readonly medsEl = document.getElementById('hud-meds')!;
  private readonly ammoMagEl = document.getElementById('hud-ammo-mag')!;
  private readonly ammoReserveEl = document.getElementById('hud-ammo-reserve')!;
  private readonly fullmapEl = document.getElementById('hud-fullmap-panel')!;
  private readonly touchEl = document.getElementById('hud-touch-controls')!;
  private readonly slotEls = [
    document.getElementById('hud-slot-0')!,
    document.getElementById('hud-slot-1')!,
    document.getElementById('hud-slot-2')!,
  ];

  private readonly minimap = new MinimapRenderer();
  private cache: Record<string, string> = {};

  private setText(key: string, el: HTMLElement, value: string): void {
    if (this.cache[key] !== value) {
      this.cache[key] = value;
      el.textContent = value;
    }
  }

  public setTouchMode(mode: TouchUiMode): void {
    const isTouchCapable = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
    const show = mode === 'on' || (mode === 'auto' && isTouchCapable);
    this.touchEl.classList.toggle('hud-hidden', !show);
    this.root.classList.toggle('hud-touch-on', show);
  }

  public update(match: MatchController, cameraCtrl: CameraController): void {
    const visible = match.phase === 'dropping' || match.phase === 'playing';
    this.root.classList.toggle('hud-hidden', !visible);
    if (!visible) return;

    this.setText('alive', this.aliveEl, String(match.aliveCount));
    this.setText('kills', this.killsEl, String(match.player.kills));
    this.setText('zone', this.zoneStatusEl, match.zone.getStatusLabel());

    // Compass heading in degrees
    const deg = (((-match.player.yaw * 180) / Math.PI) % 360 + 360) % 360;
    const card = deg < 45 || deg >= 315 ? 'N' : deg < 135 ? 'E' : deg < 225 ? 'S' : 'W';
    this.setText('compass', this.compassEl, `${card} ${String(Math.round(deg)).padStart(3, '0')}°`);

    // Alert banner
    const showAlert = match.alertTimer > 0 && match.alertText.length > 0;
    this.alertEl.classList.toggle('hud-hidden', !showAlert);
    if (showAlert) this.setText('alert', this.alertEl, match.alertText);

    // Kill feed diff
    const kfKey = match.killFeed.map((e) => e.id).join(',');
    if (this.cache.kf !== kfKey) {
      this.cache.kf = kfKey;
      this.killfeedEl.innerHTML = '';
      for (const entry of match.killFeed) {
        const div = document.createElement('div');
        div.className = 'hud-killfeed-item';
        div.textContent = entry.text;
        if (entry.isPlayerRelated) div.style.borderLeftColor = 'var(--hud-accent)';
        this.killfeedEl.appendChild(div);
      }
    }

    // Scope & Crosshair
    this.scopeEl.classList.toggle('hud-hidden', !cameraCtrl.scopeOverlayActive);
    this.crosshairEl.classList.toggle('hud-hidden', cameraCtrl.scopeOverlayActive || match.player.dropState !== 'grounded');
    this.crosshairEl.classList.toggle('hud-ads', match.player.intent.ads);

    // Hitmarker & flashes
    this.hitmarkerEl.classList.toggle('hud-hidden', match.hitmarkerTimer <= 0);
    this.hitmarkerEl.classList.toggle('hud-headshot', match.hitmarkerHeadshot);
    this.damageFlashEl.style.opacity = match.damageFlashTimer > 0 ? String(Math.min(1, match.damageFlashTimer * 4)) : '0';
    const outsideZone = match.player.dropState === 'grounded' && !match.zone.isInsideCurrent(match.player.position.x, match.player.position.z);
    this.zoneTintEl.style.opacity = outsideZone ? '1' : '0';

    // Drop & Interact prompts
    let dropText = '';
    if (match.player.dropState === 'transport') dropText = '[F] / 降下ボタン で輸送機から降下';
    else if (match.player.dropState === 'freefall') dropText = `[Space] パラシュート展開（高度 ${Math.max(0, Math.round(match.player.position.y))}m）`;
    this.dropHintEl.classList.toggle('hud-hidden', dropText === '');
    if (dropText) this.setText('drop', this.dropHintEl, dropText);

    let prompt = '';
    if (match.player.vehicleId !== null) {
      prompt = '[F] 降車';
    } else if (match.player.dropState === 'grounded') {
      const v = match.vehicles.findNearest(match.player.position);
      const l = match.loot.findNearest(match.player.position);
      if (v) prompt = `[F] 車両に乗車（HP ${Math.round(v.hp)}）`;
      else if (l) prompt = `[F] ${l.label} を拾う`;
    }
    this.interactEl.classList.toggle('hud-hidden', prompt === '');
    if (prompt) this.setText('interact', this.interactEl, prompt);

    // Healing bar
    const healing = match.player.healTimer > 0 && match.player.healKind !== null;
    this.healBarEl.classList.toggle('hud-hidden', !healing);
    if (healing) {
      const maxT = match.player.healKind === 'medkit' ? MEDKIT_CHANNEL_SEC : BANDAGE_CHANNEL_SEC;
      const pct = Math.max(0, Math.min(100, (1 - match.player.healTimer / maxT) * 100));
      this.setText('healLabel', this.healLabelEl, match.player.healKind === 'medkit' ? '救急キット使用中...' : '包帯使用中...');
      this.healFillEl.style.width = `${pct}%`;
    }

    // Vehicle HUD
    const vehicle = match.vehicles.getById(match.player.vehicleId);
    this.vehiclePanelEl.classList.toggle('hud-hidden', vehicle === null);
    if (vehicle) {
      const kmh = Math.round(Math.abs(vehicle.speed) * 3.6);
      this.setText('vSpeed', this.vehicleSpeedEl, `${kmh} km/h`);
      this.vehicleHpFillEl.style.width = `${Math.max(0, (vehicle.hp / VEHICLE_MAX_HP) * 100)}%`;
    }

    // Player status
    const hp = Math.ceil(match.player.hp);
    this.hpFillEl.style.width = `${Math.max(0, hp)}%`;
    this.hpFillEl.style.background = hp <= 30 ? 'var(--hud-danger)' : hp <= 60 ? 'var(--hud-warning)' : 'var(--hud-accent)';
    this.setText('hp', this.hpTextEl, String(hp));
    this.setText('helmet', this.helmetEl, `頭 Lv${match.player.helmetLevel}`);
    this.setText('vest', this.vestEl, `胴 Lv${match.player.vestLevel}`);
    this.setText('persp', this.perspectiveEl, cameraCtrl.perspective.toUpperCase());
    this.setText('meds', this.medsEl, `救急 ${match.player.medkits} / 包帯 ${match.player.bandages}`);

    for (let i = 0; i < 3; i++) {
      const s = match.player.slots[i];
      const label = s ? `${i + 1} ${WEAPON_CATALOG[s.weaponId].shortName}` : `${i + 1} 空き`;
      this.setText(`slot${i}`, this.slotEls[i], label);
      this.slotEls[i].classList.toggle('hud-active', match.player.activeSlot === i);
    }

    const activeSlot = match.player.slots[match.player.activeSlot];
    const wDef = WEAPON_CATALOG[activeSlot?.weaponId ?? 'fists'];
    if (wDef.isMelee) {
      this.setText('mag', this.ammoMagEl, '∞');
      this.setText('res', this.ammoReserveEl, '—');
    } else {
      const magStr = match.player.reloadTimer > 0 ? '...' : String(activeSlot?.magAmmo ?? 0);
      this.setText('mag', this.ammoMagEl, magStr);
      this.setText('res', this.ammoReserveEl, String(match.player.ammo[wDef.ammoType]));
    }

    this.fullmapEl.classList.toggle('hud-hidden', !match.mapOpen);
    this.minimap.render(match);
  }
}

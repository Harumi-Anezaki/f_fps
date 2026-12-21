import { MAX_PITCH_RAD } from '../config/gameConstants';
import type { CombatantIntent } from '../config/gameTypes';

export interface DiscreteInputActions {
  togglePerspective: boolean;
  toggleMap: boolean;
  pause: boolean;
  interact: boolean;
  reload: boolean;
  heal: boolean;
  switchSlot: number | null;
}

export class InputController {
  private readonly keys = new Set<string>();
  private readonly canvas: HTMLCanvasElement;
  private sensitivity = 1.0;
  private pointerLocked = false;
  private active = false;
  private mouseFire = false;
  private mouseAds = false;

  // Touch state
  private joyTouchId: number | null = null;
  private joyCenterX = 0;
  private joyCenterY = 0;
  private joyX = 0;
  private joyY = 0;
  private lookTouchId: number | null = null;
  private lookLastX = 0;
  private lookLastY = 0;
  private touchFire = false;
  private touchAds = false;
  private touchCrouch = false;
  private touchJump = false;

  public yaw = 0;
  public pitch = 0;
  public crouchToggle = false;

  private readonly queued: DiscreteInputActions = {
    togglePerspective: false,
    toggleMap: false,
    pause: false,
    interact: false,
    reload: false,
    heal: false,
    switchSlot: null,
  };

  private readonly onPauseRequest: () => void;

  constructor(canvas: HTMLCanvasElement, onPauseRequest: () => void) {
    this.canvas = canvas;
    this.onPauseRequest = onPauseRequest;
    this.bindEvents();
  }

  public setSensitivity(s: number): void {
    this.sensitivity = Math.max(0.3, Math.min(2.5, s));
  }

  public setActive(active: boolean): void {
    this.active = active;
    if (!active) {
      this.keys.clear();
      this.mouseFire = false;
      this.mouseAds = false;
      this.touchFire = false;
      this.touchAds = false;
      this.joyX = 0;
      this.joyY = 0;
    }
  }

  public requestPointerLock(): void {
    try {
      if (this.canvas.requestPointerLock) {
        const maybePromise = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
        if (maybePromise && typeof maybePromise.catch === 'function') {
          maybePromise.catch(() => {
            // Unfocused tab, touch device, or sandboxed browser may reject pointer lock
          });
        }
      }
    } catch {
      // Touch or sandboxed browser may disallow pointer lock
    }
  }

  public releasePointerLock(): void {
    try {
      if (document.pointerLockElement && document.exitPointerLock) {
        document.exitPointerLock();
      }
    } catch {
      // Ignore
    }
  }

  public isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  private bindEvents(): void {
    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      const code = e.code;
      if (code === 'Tab' || code === 'Space') e.preventDefault();
      if (!this.keys.has(code)) {
        if (code === 'KeyV') this.queued.togglePerspective = true;
        else if (code === 'KeyM' || code === 'Tab') this.queued.toggleMap = true;
        else if (code === 'KeyF') this.queued.interact = true;
        else if (code === 'KeyR') this.queued.reload = true;
        else if (code === 'KeyH' || code === 'Digit4') this.queued.heal = true;
        else if (code === 'KeyC') this.crouchToggle = !this.crouchToggle;
        else if (code === 'Digit1') this.queued.switchSlot = 0;
        else if (code === 'Digit2') this.queued.switchSlot = 1;
        else if (code === 'Digit3') this.queued.switchSlot = 2;
        else if (code === 'Escape') this.queued.pause = true;
      }
      this.keys.add(code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    document.addEventListener('pointerlockchange', () => {
      const wasLocked = this.pointerLocked;
      this.pointerLocked = document.pointerLockElement === this.canvas;
      if (wasLocked && !this.pointerLocked && this.active) {
        this.onPauseRequest();
      }
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.active) return;
      if (!this.pointerLocked && e.button === 0) {
        this.requestPointerLock();
      }
      if (e.button === 0) this.mouseFire = true;
      if (e.button === 2) this.mouseAds = true;
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseFire = false;
      if (e.button === 2) this.mouseAds = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('mousemove', (e) => {
      if (!this.active || !this.pointerLocked) return;
      const scale = 0.0022 * this.sensitivity;
      this.yaw -= e.movementX * scale;
      this.pitch = Math.max(-MAX_PITCH_RAD, Math.min(MAX_PITCH_RAD, this.pitch - e.movementY * scale));
    });

    // Right-side touch camera look directly on canvas (never blocks PC mouse clicks)
    this.canvas.addEventListener('touchstart', (e) => {
      if (!this.active) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (this.lookTouchId === null && t.clientX >= window.innerWidth * 0.35) {
          this.lookTouchId = t.identifier;
          this.lookLastX = t.clientX;
          this.lookLastY = t.clientY;
        }
      }
    }, { passive: true });

    this.canvas.addEventListener('touchmove', (e) => {
      if (!this.active || this.lookTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.lookTouchId) {
          const dx = t.clientX - this.lookLastX;
          const dy = t.clientY - this.lookLastY;
          this.lookLastX = t.clientX;
          this.lookLastY = t.clientY;
          const scale = 0.0046 * this.sensitivity;
          this.yaw -= dx * scale;
          this.pitch = Math.max(-MAX_PITCH_RAD, Math.min(MAX_PITCH_RAD, this.pitch - dy * scale));
        }
      }
    }, { passive: true });

    const endLook = (e: TouchEvent): void => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.lookTouchId) {
          this.lookTouchId = null;
        }
      }
    };
    this.canvas.addEventListener('touchend', endLook, { passive: true });
    this.canvas.addEventListener('touchcancel', endLook, { passive: true });

    this.bindTouchControls();
  }

  private bindTouchControls(): void {
    const joy = document.getElementById('hud-joystick');
    const knob = document.getElementById('hud-joystick-knob');
    if (joy && knob) {
      const radius = 44;
      const updateKnob = (clientX: number, clientY: number): void => {
        const dx = clientX - this.joyCenterX;
        const dy = clientY - this.joyCenterY;
        const dist = Math.hypot(dx, dy);
        const clamped = Math.min(radius, dist);
        const ang = Math.atan2(dy, dx);
        const ox = Math.cos(ang) * clamped;
        const oy = Math.sin(ang) * clamped;
        knob.style.transform = `translate(calc(-50% + ${ox}px), calc(-50% + ${oy}px))`;
        this.joyX = ox / radius;
        this.joyY = -oy / radius;
      };

      joy.addEventListener('touchstart', (e) => {
        if (this.joyTouchId !== null || e.changedTouches.length === 0) return;
        const t = e.changedTouches[0];
        this.joyTouchId = t.identifier;
        const rect = joy.getBoundingClientRect();
        this.joyCenterX = rect.left + rect.width * 0.5;
        this.joyCenterY = rect.top + rect.height * 0.5;
        updateKnob(t.clientX, t.clientY);
      }, { passive: true });

      joy.addEventListener('touchmove', (e) => {
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === this.joyTouchId) updateKnob(t.clientX, t.clientY);
        }
      }, { passive: true });

      const endJoy = (e: TouchEvent): void => {
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === this.joyTouchId) {
            this.joyTouchId = null;
            this.joyX = 0;
            this.joyY = 0;
            knob.style.transform = 'translate(-50%, -50%)';
          }
        }
      };
      joy.addEventListener('touchend', endJoy, { passive: true });
      joy.addEventListener('touchcancel', endJoy, { passive: true });
    }

    document.querySelectorAll<HTMLButtonElement>('[data-touch-action]').forEach((btn) => {
      const action = btn.dataset.touchAction;
      const fireAction = (e: Event): void => {
        e.preventDefault();
        if (action === 'map') this.queued.toggleMap = true;
        else if (action === 'perspective') this.queued.togglePerspective = true;
        else if (action === 'pause') this.queued.pause = true;
        else if (action === 'interact') this.queued.interact = true;
        else if (action === 'reload') this.queued.reload = true;
        else if (action === 'heal') this.queued.heal = true;
        else if (action === 'crouch') {
          this.touchCrouch = !this.touchCrouch;
          this.crouchToggle = this.touchCrouch;
        } else if (action === 'jump') {
          this.touchJump = true;
        } else if (action === 'slot0') this.queued.switchSlot = 0;
        else if (action === 'slot1') this.queued.switchSlot = 1;
        else if (action === 'slot2') this.queued.switchSlot = 2;
      };
      btn.addEventListener('touchstart', fireAction);
      btn.addEventListener('click', fireAction);
    });

    document.querySelectorAll<HTMLButtonElement>('[data-touch-hold]').forEach((btn) => {
      const kind = btn.dataset.touchHold;
      const setHold = (on: boolean): void => {
        if (kind === 'fire') this.touchFire = on;
        else if (kind === 'ads') this.touchAds = on;
      };
      btn.addEventListener('touchstart', (e) => { e.preventDefault(); setHold(true); });
      btn.addEventListener('touchend', () => setHold(false));
      btn.addEventListener('touchcancel', () => setHold(false));
      btn.addEventListener('mousedown', () => setHold(true));
      btn.addEventListener('mouseup', () => setHold(false));
      btn.addEventListener('mouseleave', () => setHold(false));
    });
  }

  public sampleInto(intent: CombatantIntent): DiscreteInputActions {
    let moveX = this.joyX;
    let moveZ = this.joyY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ -= 1;
    const len = Math.hypot(moveX, moveZ);
    if (len > 1) {
      moveX /= len;
      moveZ /= len;
    }

    intent.moveX = moveX;
    intent.moveZ = moveZ;
    intent.yaw = this.yaw;
    intent.pitch = this.pitch;
    intent.sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.joyY > 0.85;
    intent.crouch = this.crouchToggle;
    intent.jump = this.keys.has('Space') || this.touchJump;
    intent.fire = this.mouseFire || this.touchFire;
    intent.ads = this.mouseAds || this.touchAds;
    intent.interact = this.queued.interact;
    intent.reload = this.queued.reload;
    intent.heal = this.queued.heal;
    intent.switchSlot = this.queued.switchSlot;

    const actions: DiscreteInputActions = { ...this.queued };
    this.queued.togglePerspective = false;
    this.queued.toggleMap = false;
    this.queued.pause = false;
    this.queued.interact = false;
    this.queued.reload = false;
    this.queued.heal = false;
    this.queued.switchSlot = null;
    this.touchJump = false;
    return actions;
  }
}

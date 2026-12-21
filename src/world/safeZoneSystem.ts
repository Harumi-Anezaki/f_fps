import * as THREE from 'three';
import { ISLAND_RADIUS, SAFE_ZONE_STAGES } from '../config/gameConstants';

export class SafeZoneSystem {
  public currentX = 0;
  public currentZ = 0;
  public currentRadius = ISLAND_RADIUS + 20;

  public targetX = 0;
  public targetZ = 0;
  public targetRadius = SAFE_ZONE_STAGES[0].radius;

  private startX = 0;
  private startZ = 0;
  private startRadius = ISLAND_RADIUS + 20;

  public stageIndex = 0;
  public shrinking = false;
  public timerSec = SAFE_ZONE_STAGES[0].waitSec;
  public damagePerSec = SAFE_ZONE_STAGES[0].damagePerSec;

  private readonly mesh: THREE.Mesh;

  constructor(scene: THREE.Scene) {
    const geo = new THREE.CylinderGeometry(1, 1, 200, 48, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x3b9eff,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    scene.add(this.mesh);
    this.reset();
  }

  public reset(): void {
    this.currentX = 0;
    this.currentZ = 0;
    this.currentRadius = ISLAND_RADIUS + 20;
    this.stageIndex = 0;
    this.shrinking = false;
    this.pickNextTarget();
    this.timerSec = SAFE_ZONE_STAGES[0].waitSec;
    this.damagePerSec = SAFE_ZONE_STAGES[0].damagePerSec;
    this.syncMesh();
  }

  private pickNextTarget(): void {
    const stage = SAFE_ZONE_STAGES[Math.min(this.stageIndex, SAFE_ZONE_STAGES.length - 1)];
    this.startX = this.currentX;
    this.startZ = this.currentZ;
    this.startRadius = this.currentRadius;
    this.targetRadius = stage.radius;
    const maxOffset = Math.max(0, this.currentRadius - this.targetRadius) * 0.52;
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.random() * maxOffset;
    this.targetX = Math.max(-130, Math.min(130, this.currentX + Math.cos(ang) * dist));
    this.targetZ = Math.max(-130, Math.min(130, this.currentZ + Math.sin(ang) * dist));
    this.damagePerSec = stage.damagePerSec;
  }

  public update(dt: number, onPhaseAlert?: (msg: string) => void): void {
    const stage = SAFE_ZONE_STAGES[this.stageIndex];
    if (!stage) return;

    this.timerSec -= dt;
    if (!this.shrinking) {
      if (this.timerSec <= 0) {
        this.shrinking = true;
        this.timerSec = stage.shrinkSec;
        onPhaseAlert?.(`安全地帯 第${this.stageIndex + 1}段階 収縮開始！`);
      }
    } else {
      const progress = Math.max(0, Math.min(1, 1 - this.timerSec / stage.shrinkSec));
      this.currentX = this.startX + (this.targetX - this.startX) * progress;
      this.currentZ = this.startZ + (this.targetZ - this.startZ) * progress;
      this.currentRadius = this.startRadius + (this.targetRadius - this.startRadius) * progress;
      if (this.timerSec <= 0) {
        this.shrinking = false;
        if (this.stageIndex < SAFE_ZONE_STAGES.length - 1) {
          this.stageIndex += 1;
          this.pickNextTarget();
          this.timerSec = SAFE_ZONE_STAGES[this.stageIndex].waitSec;
          onPhaseAlert?.(`次の安全地帯が確定しました`);
        } else {
          this.timerSec = 0;
        }
      }
    }
    this.syncMesh();
  }

  public isInsideCurrent(x: number, z: number): boolean {
    return Math.hypot(x - this.currentX, z - this.currentZ) <= this.currentRadius;
  }

  public getStatusLabel(): string {
    const sec = Math.max(0, Math.ceil(this.timerSec));
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${this.shrinking ? '収縮中' : '待機'} ${m}:${s}`;
  }

  private syncMesh(): void {
    this.mesh.position.set(this.currentX, 82, this.currentZ);
    const r = Math.max(0.5, this.currentRadius);
    this.mesh.scale.set(r, 1, r);
  }
}

import { LANDMARKS, MAP_HALF_SIZE } from '../config/gameConstants';
import type { MatchController } from '../core/matchController';

export class MinimapRenderer {
  private readonly miniCtx: CanvasRenderingContext2D | null;
  private readonly fullCtx: CanvasRenderingContext2D | null;
  private readonly miniSize = 160;
  private readonly fullSize = 480;

  constructor() {
    const mini = document.getElementById('hud-minimap-canvas') as HTMLCanvasElement | null;
    const full = document.getElementById('hud-fullmap-canvas') as HTMLCanvasElement | null;
    this.miniCtx = mini ? mini.getContext('2d') : null;
    this.fullCtx = full ? full.getContext('2d') : null;
  }

  public render(match: MatchController): void {
    if (this.miniCtx) {
      this.drawMap(this.miniCtx, this.miniSize, match, false);
    }
    if (match.mapOpen && this.fullCtx) {
      this.drawMap(this.fullCtx, this.fullSize, match, true);
    }
  }

  private drawMap(ctx: CanvasRenderingContext2D, size: number, match: MatchController, isFull: boolean): void {
    const worldSpan = MAP_HALF_SIZE * 2;
    const toX = (wx: number): number => ((wx + MAP_HALF_SIZE) / worldSpan) * size;
    const toY = (wz: number): number => ((wz + MAP_HALF_SIZE) / worldSpan) * size;
    const scale = size / worldSpan;

    // Ocean background
    ctx.fillStyle = '#1b4965';
    ctx.fillRect(0, 0, size, size);

    // Island landmass
    ctx.fillStyle = '#3f5a36';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 232 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Dirt cross roads
    ctx.strokeStyle = '#8b7757';
    ctx.lineWidth = Math.max(2, 10 * scale);
    ctx.beginPath();
    ctx.moveTo(toX(-145), toY(0));
    ctx.lineTo(toX(145), toY(0));
    ctx.moveTo(toX(0), toY(-145));
    ctx.lineTo(toX(0), toY(145));
    ctx.stroke();

    // Flight path while dropping
    if (match.phase === 'dropping' || match.player.dropState === 'freefall' || match.player.dropState === 'parachute') {
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(toX(match.planeStart.x), toY(match.planeStart.z));
      ctx.lineTo(toX(match.planeEnd.x), toY(match.planeEnd.z));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Current blue storm circle
    ctx.strokeStyle = '#4da3ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(toX(match.zone.currentX), toY(match.zone.currentZ), Math.max(2, match.zone.currentRadius * scale), 0, Math.PI * 2);
    ctx.stroke();

    // Next white safe zone circle
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(toX(match.zone.targetX), toY(match.zone.targetZ), Math.max(2, match.zone.targetRadius * scale), 0, Math.PI * 2);
    ctx.stroke();

    // Landmarks on full map
    if (isFull) {
      ctx.fillStyle = '#e7edf2';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      for (const lm of LANDMARKS) {
        ctx.fillText(lm.name, toX(lm.x), toY(lm.z));
      }
    }

    // Vehicles (amber squares)
    ctx.fillStyle = '#f5b942';
    for (const v of match.vehicles.vehicles) {
      if (v.destroyed) continue;
      ctx.fillRect(toX(v.position.x) - 2.5, toY(v.position.z) - 2.5, 5, 5);
    }

    // Supply airdrops (red diamonds)
    ctx.fillStyle = '#f05a5a';
    for (const item of match.loot.items) {
      if (!item.isAirdrop) continue;
      const ax = toX(item.position.x);
      const ay = toY(item.position.z);
      ctx.beginPath();
      ctx.moveTo(ax, ay - 4.5);
      ctx.lineTo(ax + 4.5, ay);
      ctx.lineTo(ax, ay + 4.5);
      ctx.lineTo(ax - 4.5, ay);
      ctx.closePath();
      ctx.fill();
    }

    // Transport plane marker
    if (match.phase === 'dropping') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(toX(match.planePos.x), toY(match.planePos.z), 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player heading arrow
    const px = toX(match.player.position.x);
    const py = toY(match.player.position.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-match.player.yaw);
    ctx.fillStyle = '#38d39f';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

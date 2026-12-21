import type { CameraPerspective, GamePhase, GameSettings, MatchResult, TouchUiMode } from '../config/gameTypes';
import { loadBestRecord, saveSettings } from '../core/settingsStore';

export interface MenuCallbacks {
  onStart: () => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onSettingsChanged: (settings: GameSettings) => void;
}

export class MenuController {
  private readonly titleEl = document.getElementById('menu-title')!;
  private readonly pauseEl = document.getElementById('menu-pause')!;
  private readonly settingsEl = document.getElementById('menu-settings')!;
  private readonly resultEl = document.getElementById('menu-result')!;
  private readonly bestRecordEl = document.getElementById('menu-best-record')!;
  private readonly resultBadgeEl = document.getElementById('result-badge')!;
  private readonly resultTitleEl = document.getElementById('result-title')!;
  private readonly resultStatsEl = document.getElementById('result-stats')!;

  private readonly sensInput = document.getElementById('set-sensitivity') as HTMLInputElement;
  private readonly sensVal = document.getElementById('val-sensitivity')!;
  private readonly volInput = document.getElementById('set-volume') as HTMLInputElement;
  private readonly volVal = document.getElementById('val-volume')!;
  private readonly perspSelect = document.getElementById('set-perspective') as HTMLSelectElement;
  private readonly touchSelect = document.getElementById('set-touch') as HTMLSelectElement;

  private settings: GameSettings;
  private returnTarget: 'title' | 'pause' = 'title';

  constructor(initialSettings: GameSettings, cb: MenuCallbacks) {
    this.settings = { ...initialSettings };
    this.syncSettingsForm();
    this.refreshBestRecord();

    document.getElementById('btn-play')?.addEventListener('click', () => cb.onStart());
    document.getElementById('btn-resume')?.addEventListener('click', () => cb.onResume());
    document.getElementById('btn-restart')?.addEventListener('click', () => cb.onRestart());
    document.getElementById('btn-to-title')?.addEventListener('click', () => cb.onReturnTitle());
    document.getElementById('btn-result-retry')?.addEventListener('click', () => cb.onStart());
    document.getElementById('btn-result-title')?.addEventListener('click', () => cb.onReturnTitle());

    document.getElementById('btn-open-settings')?.addEventListener('click', () => {
      this.returnTarget = 'title';
      this.titleEl.classList.add('menu-hidden');
      this.settingsEl.classList.remove('menu-hidden');
    });
    document.getElementById('btn-pause-settings')?.addEventListener('click', () => {
      this.returnTarget = 'pause';
      this.pauseEl.classList.add('menu-hidden');
      this.settingsEl.classList.remove('menu-hidden');
    });
    document.getElementById('btn-close-settings')?.addEventListener('click', () => {
      this.settings = {
        sensitivity: Number(this.sensInput.value),
        volume: Number(this.volInput.value),
        defaultPerspective: this.perspSelect.value as CameraPerspective,
        touchUiMode: this.touchSelect.value as TouchUiMode,
      };
      saveSettings(this.settings);
      cb.onSettingsChanged(this.settings);
      this.settingsEl.classList.add('menu-hidden');
      if (this.returnTarget === 'pause') this.pauseEl.classList.remove('menu-hidden');
      else this.titleEl.classList.remove('menu-hidden');
    });

    this.sensInput.addEventListener('input', () => {
      this.sensVal.textContent = Number(this.sensInput.value).toFixed(1);
    });
    this.volInput.addEventListener('input', () => {
      this.volVal.textContent = `${Math.round(Number(this.volInput.value) * 100)}%`;
    });
  }

  private syncSettingsForm(): void {
    this.sensInput.value = String(this.settings.sensitivity);
    this.sensVal.textContent = this.settings.sensitivity.toFixed(1);
    this.volInput.value = String(this.settings.volume);
    this.volVal.textContent = `${Math.round(this.settings.volume * 100)}%`;
    this.perspSelect.value = this.settings.defaultPerspective;
    this.touchSelect.value = this.settings.touchUiMode;
  }

  private refreshBestRecord(): void {
    const rec = loadBestRecord();
    const rankStr = rec.bestRank > 0 ? `#${rec.bestRank}` : '—';
    this.bestRecordEl.innerHTML =
      `<div>最高順位 <b>${rankStr}</b></div>` +
      `<div>最多撃破 <b>${rec.mostKills}</b></div>` +
      `<div>勝利 / 出撃 <b>${rec.wins} / ${rec.matches}</b></div>`;
  }

  public showPhase(phase: GamePhase, result: MatchResult | null): void {
    this.titleEl.classList.toggle('menu-hidden', phase !== 'title');
    this.pauseEl.classList.toggle('menu-hidden', phase !== 'paused');
    this.resultEl.classList.toggle('menu-hidden', phase !== 'gameover');
    this.settingsEl.classList.add('menu-hidden');

    if (phase === 'title') {
      this.refreshBestRecord();
    } else if (phase === 'gameover' && result) {
      const won = result.rank === 1;
      this.resultBadgeEl.textContent = won ? 'VICTORY ROYALE' : result.cause;
      this.resultTitleEl.textContent = won ? '#1 勝者！' : `#${result.rank} / ${result.total}`;
      this.resultStatsEl.innerHTML =
        `<div>撃破 <b>${result.kills}</b></div>` +
        `<div>ダメージ <b>${result.damage}</b></div>` +
        `<div>生存 <b>${result.survivalSec}秒</b></div>`;
    }
  }
}

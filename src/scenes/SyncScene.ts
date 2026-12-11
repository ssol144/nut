/**
 * "어느 기록을 쓸까요?" (11-2장): 최신 기록의 진행도가 더 낮을 때만 뜬다.
 */
import Phaser from 'phaser';
import { SCREEN } from '../config/balance';
import type { SaveData } from '../core/save';
import { applyStartupSync, type SyncPlan } from '../online/cloudSave';
import { theme, TEX } from '../themes';
import { ensureWorldTextures } from './BootScene';
import { routeProfile } from './ProfileScene';
import { FONT, makeButton, makeText } from './ui';

const W = SCREEN.width;
const H = SCREEN.height;
const T = theme.text.sync;
const P = theme.palette;

export class SyncScene extends Phaser.Scene {
  private plan!: SyncPlan;
  private next = 'Lobby';
  private nextData?: object;
  private busy = false;

  constructor() {
    super('Sync');
  }

  init(data: { plan: SyncPlan; next?: string; nextData?: object }): void {
    this.plan = data.plan;
    this.next = data.next ?? 'Lobby';
    this.nextData = data.nextData;
    this.busy = false;
  }

  create(): void {
    ensureWorldTextures(this, 1);
    this.add.image(0, 0, TEX.background(1)).setOrigin(0, 0);
    this.add.rectangle(0, 0, W, H, P.hex.overlay, 0.6).setOrigin(0, 0);
    makeText(this, W / 2, 170, T.title, 48, P.css.title, '900');
    makeText(this, W / 2, 245, T.desc, 26, P.css.subText, '700', false);
    this.card(450, T.local, this.plan.local, 'local');
    if (this.plan.cloud) this.card(800, T.cloud, this.plan.cloud, 'cloud');
    makeText(this, W / 2, 1040, T.warn, 24, P.css.danger, '800', false);
  }

  private card(y: number, label: string, s: SaveData, which: 'local' | 'cloud'): void {
    this.add.rectangle(W / 2, y, 620, 300, P.hex.panel, 0.95).setStrokeStyle(3, P.hex.panelEdge, 1);
    makeText(this, W / 2, y - 110, label, 32, P.css.title, '900', false);
    const lines = [T.stage(s.clearedStage), T.money(theme.text.formatNumber(s.coins), theme.text.formatNumber(s.goldNuts)), T.savedAt(s.updatedAt)];
    this.add
      .text(W / 2, y - 20, lines.join('\n'), {
        fontFamily: FONT,
        fontSize: '26px',
        fontStyle: '800',
        color: P.css.title,
        align: 'center',
        lineSpacing: 10,
      })
      .setOrigin(0.5);
    makeButton(this, W / 2, y + 100, T.use, () => void this.choose(which), {
      w: 320,
      h: 76,
      size: 28,
      fill: P.hex.rarity.epic,
      edge: 0xffffff,
    });
  }

  private async choose(which: 'local' | 'cloud'): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    await applyStartupSync(this.plan, which).catch(() => null);
    await routeProfile(this, this.next, this.nextData);
  }
}

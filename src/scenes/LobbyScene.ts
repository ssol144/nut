/**
 * 로비 (4장). 상단: 닉네임·코인·황금 너트. 중앙: 월드 탭, 스테이지 10칸(잠금·최고 기록·상자 3개).
 * 하단: 전투 개시 버튼, 탭 5개 (상점·스킬 카드·퀘스트·랭킹은 이후 단계).
 */
import Phaser from 'phaser';
import { REWARDS, SCREEN, STAGE_FORMULA } from '../config/balance';
import { buildStage } from '../config/stages';
import { maxPlayableStage, stageRecord, type SaveData } from '../core/save';
import { getSave } from '../platform/storage';
import { theme, TEX } from '../themes';
import { ensureWorldTextures } from './BootScene';
import { showDevMenu } from './DevMenu';
import { FONT, makeButton, makeText, onFiveTaps, toast } from './ui';

const W = SCREEN.width;
const H = SCREEN.height;
const T = theme.text;
const P = theme.palette;
const PER_WORLD = STAGE_FORMULA.stagesPerWorld;

const TOP_H = 96;
const TAB_H = 112;
const GRID_TOP = 360;
const CELL_W = 316;
const CELL_H = 104;
const CELL_GAP_Y = 14;

export class LobbyScene extends Phaser.Scene {
  private save!: SaveData;
  private world = 1;
  private selected = 1;
  private bg!: Phaser.GameObjects.Image;
  private coinText!: Phaser.GameObjects.Text;
  private nutText!: Phaser.GameObjects.Text;
  private worldLayer!: Phaser.GameObjects.Container;
  private stageLayer!: Phaser.GameObjects.Container;
  private selectedText!: Phaser.GameObjects.Text;
  private devMenu?: Phaser.GameObjects.Container;

  constructor() {
    super('Lobby');
  }

  init(data: { stage?: number }): void {
    this.save = getSave();
    const max = maxPlayableStage(this.save);
    this.selected = Phaser.Math.Clamp(data.stage ?? max, 1, max);
    this.world = Math.ceil(this.selected / PER_WORLD);
    this.devMenu = undefined;
  }

  create(): void {
    ensureWorldTextures(this, this.world);
    this.bg = this.add.image(0, 0, TEX.background(this.world)).setOrigin(0, 0);
    this.add.rectangle(0, 0, W, H, P.hex.overlay, 0.35).setOrigin(0, 0);

    this.createTopBar();
    const title = makeText(this, W / 2, 168, T.gameTitle, 64, P.css.title, '900');
    onFiveTaps(this, title, () => this.openDevMenu());

    this.worldLayer = this.add.container(0, 0);
    this.stageLayer = this.add.container(0, 0);
    this.selectedText = makeText(this, W / 2, 1000, '', 28, P.css.hudText, '800');
    makeButton(this, W / 2, 1075, T.lobby.startBattle, () => this.startBattle(), {
      w: 420,
      h: 100,
      size: 40,
      fill: P.hex.rarity.epic,
      edge: 0xffffff,
    });
    this.createTabs();
    this.refresh();
  }

  private refresh(): void {
    this.save = getSave();
    this.coinText.setText(T.formatNumber(this.save.coins));
    this.nutText.setText(T.formatNumber(this.save.goldNuts));
    ensureWorldTextures(this, this.world);
    this.bg.setTexture(TEX.background(this.world));
    this.drawWorldTabs();
    this.drawStages();
    const s = buildStage(this.selected);
    this.selectedText.setText(T.stageName(s.id, s.world, s.indexInWorld, s.isBoss));
  }

  // ── 상단 ──

  private createTopBar(): void {
    this.add.rectangle(0, 0, W, TOP_H, P.hex.overlay, 0.6).setOrigin(0, 0);
    this.add
      .text(24, TOP_H / 2, T.lobby.guestName, { fontFamily: FONT, fontSize: '28px', fontStyle: '800', color: P.css.title })
      .setOrigin(0, 0.5);
    const pill = (x: number, icon: string) => {
      this.add.rectangle(x, TOP_H / 2, 170, 52, P.hex.panel, 0.95).setStrokeStyle(2, P.hex.buttonEdge, 0.4);
      this.add.image(x - 62, TOP_H / 2, TEX.icon(icon)).setScale(0.75);
      return this.add
        .text(x + 66, TOP_H / 2, '', { fontFamily: FONT, fontSize: '28px', fontStyle: '900', color: P.css.gold })
        .setOrigin(1, 0.5);
    };
    this.coinText = pill(W - 296, 'coin');
    this.nutText = pill(W - 106, 'goldNut');
  }

  // ── 월드 탭 ──

  private drawWorldTabs(): void {
    this.worldLayer.removeAll(true);
    const max = maxPlayableStage(this.save);
    const n = STAGE_FORMULA.worlds;
    const tw = 124;
    for (let w = 1; w <= n; w++) {
      const x = W / 2 + (w - (n + 1) / 2) * (tw + 10);
      const open = (w - 1) * PER_WORLD + 1 <= max;
      const on = w === this.world;
      const bg = this.add
        .rectangle(x, 262, tw, 64, on ? P.hex.buttonEdge : P.hex.button, on ? 0.95 : 0.9)
        .setStrokeStyle(3, P.hex.buttonEdge, open ? 0.8 : 0.25)
        .setInteractive({ useHandCursor: true });
      const label = this.add
        .text(x, 262, open ? `${w}` : '', {
          fontFamily: FONT,
          fontSize: '30px',
          fontStyle: '900',
          color: on ? P.css.numberStroke : P.css.title,
        })
        .setOrigin(0.5);
      this.worldLayer.add([bg, label]);
      if (!open) this.worldLayer.add(this.add.image(x, 262, TEX.icon('lock')).setScale(0.6).setAlpha(0.6));
      bg.on('pointerup', () => {
        if (!open) {
          const prev = buildStage((w - 1) * PER_WORLD);
          toast(this, T.lobby.worldLockHint(`${prev.world}-${prev.indexInWorld}`));
          return;
        }
        this.world = w;
        this.selected = Math.min(max, w * PER_WORLD);
        if (this.selected < (w - 1) * PER_WORLD + 1) this.selected = (w - 1) * PER_WORLD + 1;
        this.refresh();
      });
    }
    this.worldLayer.add(makeText(this, W / 2, 318, T.worldNames[this.world - 1] ?? '', 30, P.css.subText, '800'));
  }

  // ── 스테이지 10칸 ──

  private drawStages(): void {
    this.stageLayer.removeAll(true);
    const max = maxPlayableStage(this.save);
    for (let i = 0; i < PER_WORLD; i++) {
      const id = (this.world - 1) * PER_WORLD + i + 1;
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = W / 2 + (col === 0 ? -1 : 1) * (CELL_W / 2 + 8);
      const y = GRID_TOP + row * (CELL_H + CELL_GAP_Y) + CELL_H / 2;
      this.stageLayer.add(this.stageCell(id, x, y, id <= max));
    }
  }

  private stageCell(id: number, x: number, y: number, open: boolean): Phaser.GameObjects.Container {
    const def = buildStage(id);
    const rec = stageRecord(this.save, id);
    const sel = id === this.selected;
    const cleared = id <= this.save.clearedStage;
    const edge = sel ? 0xffffff : def.isBoss ? P.hex.danger : P.hex.buttonEdge;
    const bg = this.add
      .rectangle(0, 0, CELL_W, CELL_H, sel ? P.hex.button : P.hex.panel, open ? 0.95 : 0.55)
      .setStrokeStyle(sel ? 5 : 3, edge, open ? (sel ? 1 : 0.6) : 0.2);
    const c = this.add.container(x, y, [bg]).setSize(CELL_W, CELL_H);
    const num = this.add
      .text(-CELL_W / 2 + 22, -20, `${def.world}-${def.indexInWorld}`, {
        fontFamily: FONT,
        fontSize: '34px',
        fontStyle: '900',
        color: open ? (def.isBoss ? P.css.danger : P.css.title) : P.css.subText,
      })
      .setOrigin(0, 0.5);
    c.add(num);
    if (!open) {
      c.add(this.add.image(CELL_W / 2 - 44, 0, TEX.icon('lock')).setScale(0.7).setAlpha(0.7));
      c.setAlpha(0.75);
    } else {
      const best = rec.bestPercent > 0 || cleared ? `${T.lobby.bestRecord} ${rec.bestPercent}%` : T.lobby.notPlayed;
      c.add(
        this.add
          .text(-CELL_W / 2 + 22, 24, best, {
            fontFamily: FONT,
            fontSize: '22px',
            fontStyle: '800',
            color: rec.bestPercent >= 100 ? P.css.good : P.css.subText,
          })
          .setOrigin(0, 0.5),
      );
      REWARDS.chestThresholds.forEach((_, k) => {
        const got = rec.chests[k];
        c.add(
          this.add
            .image(CELL_W / 2 - 112 + k * 44, 0, TEX.icon(got ? 'chestOpen' : 'chest'))
            .setScale(0.72)
            .setAlpha(got ? 1 : 0.45),
        );
      });
    }
    c.setInteractive({ useHandCursor: true });
    c.on('pointerup', () => {
      if (!open) {
        toast(this, T.lobby.locked);
        return;
      }
      if (this.selected === id) {
        this.startBattle();
        return;
      }
      this.selected = id;
      this.refresh();
    });
    return c;
  }

  // ── 하단 탭 ──

  private createTabs(): void {
    const y0 = H - TAB_H;
    this.add.rectangle(0, y0, W, TAB_H, P.hex.overlay, 0.75).setOrigin(0, 0);
    const tabs: { id: keyof typeof T.lobby.tabs; icon: string }[] = [
      { id: 'shop', icon: 'tab.shop' },
      { id: 'cards', icon: 'tab.cards' },
      { id: 'battle', icon: 'tab.battle' },
      { id: 'quest', icon: 'tab.quest' },
      { id: 'ranking', icon: 'tab.ranking' },
    ];
    const tw = W / tabs.length;
    tabs.forEach((t, i) => {
      const x = tw * i + tw / 2;
      const on = t.id === 'battle';
      const hit = this.add.rectangle(x, y0 + TAB_H / 2, tw, TAB_H, P.hex.button, on ? 0.8 : 0.001);
      hit.setInteractive({ useHandCursor: true });
      this.add.image(x, y0 + 42, TEX.icon(t.icon)).setScale(0.6).setAlpha(on ? 1 : 0.55);
      this.add
        .text(x, y0 + 86, T.lobby.tabs[t.id], {
          fontFamily: FONT,
          fontSize: '22px',
          fontStyle: '800',
          color: on ? P.css.title : P.css.subText,
        })
        .setOrigin(0.5);
      hit.on('pointerup', () => {
        if (!on) toast(this, T.lobby.comingSoon);
      });
    });
  }

  // ── 이동 ──

  private startBattle(): void {
    if (this.selected > maxPlayableStage(getSave())) return;
    this.scene.start('Battle', { stage: this.selected });
  }

  private openDevMenu(): void {
    if (this.devMenu) return;
    this.devMenu = showDevMenu(this, {
      stage: this.selected,
      inBattle: false,
      onStart: (stage) => this.scene.start('Battle', { stage }),
      onClose: () => {
        this.devMenu?.destroy(true);
        this.devMenu = undefined;
      },
      onDataChanged: () => {
        const max = maxPlayableStage(getSave());
        if (this.selected > max) {
          this.selected = max;
          this.world = Math.ceil(max / PER_WORLD);
        }
        this.refresh();
      },
    });
  }
}

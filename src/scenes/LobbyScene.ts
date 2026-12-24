/**
 * 로비 (4장). 상단: 닉네임·코인·황금 너트. 중앙: 월드 탭, 스테이지 10칸(잠금·최고 기록·상자 3개).
 * 하단: 전투 개시 버튼, 탭 5개 (상점·스킬 카드·퀘스트·랭킹은 이후 단계).
 */
import { playMusic } from '../platform/music';
import Phaser from 'phaser';
import { REWARDS, SCREEN, STAGE_FORMULA } from '../config/balance';
import { buildStage } from '../config/stages';
import { isEndlessUnlocked } from '../core/endless';
import { maxPlayableStage, stageRecord, type SaveData } from '../core/save';
import { claimWeeklyReward, syncMyBoardEntries } from '../online/leaderboard';
import { claimRaidReward } from '../online/raid';
import { playSound } from '../platform/sound';
import { getSave } from '../platform/storage';
import { myPower, powerGrade, recommendedPower } from '../core/progression';
import { theme, TEX } from '../themes';
import { ensureWorldTextures } from './BootScene';
import { showDevMenu } from './DevMenu';
import { createTabBar, createTopBar, FONT, makeButton, makeText, onFiveTaps, toast, addBackground, addFrame, buttonSkin } from './ui';

const W = SCREEN.width;
const H = SCREEN.height;
const T = theme.text;
const P = theme.palette;
const PER_WORLD = STAGE_FORMULA.stagesPerWorld;

const GRID_TOP = 360;
const CELL_W = 316;
const CELL_H = 104;
const CELL_GAP_Y = 14;

export class LobbyScene extends Phaser.Scene {
  private save!: SaveData;
  private world = 1;
  private selected = 1;
  private topBar!: { refresh: () => void };
  private worldLayer!: Phaser.GameObjects.Container;
  private stageLayer!: Phaser.GameObjects.Container;
  private selectedText!: Phaser.GameObjects.Text;
  private powerLeft!: Phaser.GameObjects.Text;
  private powerRight!: Phaser.GameObjects.Text;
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
    playMusic('menu');
    ensureWorldTextures(this, this.world);
    addBackground(this);
    this.add.rectangle(0, 0, W, H, P.hex.overlay, 0.35).setOrigin(0, 0);

    this.topBar = createTopBar(this);
    const title = makeText(this, W / 2, 168, T.gameTitle, 64, P.css.title, '900');
    onFiveTaps(this, title, () => this.openDevMenu());

    this.worldLayer = this.add.container(0, 0);
    this.stageLayer = this.add.container(0, 0);
    this.selectedText = makeText(this, W / 2, 976, '', 28, P.css.hudText, '800');
    this.powerLeft = makeText(this, W / 2 - 12, 1010, '', 23, P.css.subText, '800').setOrigin(1, 0.5);
    this.powerRight = makeText(this, W / 2 + 12, 1010, '', 23, P.css.good, '900').setOrigin(0, 0.5);
    makeButton(this, 236, 1075, T.lobby.startBattle, () => this.startBattle(), {
      w: 400,
      h: 100,
      size: 40,
      fill: P.hex.rarity.epic,
      edge: 0xffffff,
    });
    this.endlessButton();
    this.raidButton();
    createTabBar(this, 'battle');
    this.refresh();
    // 온라인: 내 랭킹 항목 맞추기, 지난주 무한 모드 보상 (12-3장)
    void syncMyBoardEntries();
    void claimWeeklyReward().then((r) => {
      if (!r || !this.scene.isActive()) return;
      this.topBar.refresh();
      playSound('reward');
      toast(this, T.lobby.weeklyReward(r.rank, r.nuts), 640, 3500);
    });
    // 공동 레이드: 보스를 잡았거나 지난주 레이드가 끝났으면 보상 (13장)
    void claimRaidReward().then((r) => {
      if (!r || !this.scene.isActive()) return;
      this.topBar.refresh();
      playSound('reward');
      toast(this, T.raid.rewardClaimed(r.nuts), 720, 3500);
    });
  }

  /** 공동 레이드 입구 (13장). 제목 오른쪽 */
  private raidButton(): void {
    makeButton(this, W - 82, 168, T.raid.lobbyButton, () => this.scene.start('Raid', {}), {
      w: 132,
      h: 64,
      size: 26,
      fill: P.hex.danger,
      edge: 0xffffff,
    });
  }

  /** 무한 모드 입구 (5-6장). 50스테이지 클리어 전에는 잠김 */
  private endlessButton(): void {
    const s = getSave();
    const open = isEndlessUnlocked(s);
    const x = 588;
    const y = 1075;
    const best = s.endless.bestScore;
    const btn = makeButton(this, x, y, '', () => {
      if (!open) {
        toast(this, T.lobby.endlessLocked);
        return;
      }
      this.scene.start('Battle', { endless: true });
    }, { w: 236, h: 100, fill: open ? P.hex.danger : P.hex.panel, edge: open ? 0xffffff : P.hex.buttonEdge });
    btn.add(makeText(this, 0, open ? -18 : 0, T.lobby.endless, 30, open ? P.css.title : P.css.subText, '900', false));
    if (open) {
      btn.add(makeText(this, 0, 22, T.lobby.endlessBest(T.formatNumber(best)), 22, P.css.gold, '800', false));
    } else {
      btn.add(this.add.image(96, -30, TEX.icon('lock')).setScale(0.5).setAlpha(0.8));
      btn.setAlpha(0.8);
    }
  }

  private refresh(): void {
    this.save = getSave();
    this.topBar.refresh();
    ensureWorldTextures(this, this.world);
    this.drawWorldTabs();
    this.drawStages();
    const s = buildStage(this.selected);
    this.selectedText.setText(T.stageName(s.id, s.world, s.indexInWorld, s.isBoss));
    // 전투력 (8-3): 권장 대비 내 전투력 색 (초록 충분 / 노랑 조금 부족 / 빨강 부족)
    const rec = recommendedPower(s.id);
    const mine = myPower(this.save);
    const grade = powerGrade(mine, rec);
    this.powerLeft.setText(`${T.lobby.recommendedPower} ${T.formatNumber(rec)}`);
    this.powerRight
      .setText(`${T.lobby.myPower} ${T.formatNumber(mine)}`)
      .setColor(grade === 'good' ? P.css.good : grade === 'warn' ? P.css.gold : P.css.danger);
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
      // 9-4 그림 버튼: 고른 월드 주황, 열림 파랑, 잠김 회색 (누르는 판정은 위 사각형)
      const skin = buttonSkin(this, on ? P.hex.rarity.epic : open ? P.hex.button : P.hex.panel, tw, 64);
      if (skin) {
        bg.setFillStyle(0, 0.001).setStrokeStyle();
        skin.setPosition(x, 262);
        this.worldLayer.add(skin);
      }
      const label = this.add
        .text(x, 262, open ? `${w}` : '', {
          fontFamily: FONT,
          fontSize: '30px',
          fontStyle: '900',
          color: on && !skin ? P.css.numberStroke : P.css.title,
          stroke: P.css.numberStroke,
          strokeThickness: skin ? 5 : 0,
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
    // 9-4 판 그림: 고른 칸은 빛나는 판, 보스 칸은 빨간 빛을 곱함
    const frame = addFrame(this, TEX.ui(sel ? 'panel-on' : 'panel'), CELL_W + (sel ? 14 : 0), CELL_H + (sel ? 14 : 0), 56, 0.5, true);
    if (frame) {
      bg.setVisible(false);
      if (def.isBoss && !sel) for (const part of frame.list as Phaser.GameObjects.Image[]) part.setTint(P.bossPanelTint);
      c.add(frame);
    }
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

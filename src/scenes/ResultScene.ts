/**
 * 결과 화면 (4장). 클리어/실패, 생존 기록, 받은 보상, 다시 하기·다음 스테이지·로비로.
 * 기록 복사: 결과를 한 줄 문구로 클립보드에 (14장). 그룹에 있으면 순위 변화도 보여준다 (12-3장).
 * 무한 모드 판은 점수·최고 기록을 따로 보여준다.
 */
import { playMusic } from '../platform/music';
import Phaser from 'phaser';
import { REWARDS, SCREEN, STAGE_FORMULA } from '../config/balance';
import { buildStage } from '../config/stages';
import type { WeaponId } from '../config/weapons';
import type { EndlessRewards } from '../core/endless';
import type { RunRewards } from '../core/progression';
import { maxPlayableStage } from '../core/save';
import { isRankingAvailable, pendingRankChange } from '../online/leaderboard';
import { pendingRaidResult, type RaidRun } from '../online/raid';
import { getSave } from '../platform/storage';
import { theme, TEX } from '../themes';
import { ensureWorldTextures } from './BootScene';
import { showTextDialog } from './textDialog';
import { FONT, makeButton, makeText, toast, addBackground, addPanel } from './ui';

const W = SCREEN.width;
const H = SCREEN.height;
const T = theme.text;
const P = theme.palette;
const MAX_STAGE = STAGE_FORMULA.stagesPerWorld * STAGE_FORMULA.worlds;

export interface ResultData {
  stage: number;
  cleared: boolean;
  destroyed: number;
  total: number;
  seconds: number;
  level: number;
  weapons: WeaponId[];
  rewards: RunRewards;
  /** 무한 모드 판이면 */
  endless?: EndlessRewards;
  /** 공동 레이드 판이면 (이번 판 보스 피해, 이번 판에 처치했는지) */
  raid?: { run: RaidRun; damage: number; killed: boolean };
}

/** 결과 패널 높이와 아래 버튼 두 줄 (버튼 높이 86, 패널 아래 테두리와 약 25 띄움) */
const RESULT_PANEL_H = 1120;
const BUTTON_Y1 = 1030;
const BUTTON_Y2 = 1130;

export class ResultScene extends Phaser.Scene {
  private d!: ResultData;
  private rank = 0;

  constructor() {
    super('Result');
  }

  init(data: ResultData): void {
    this.d = data;
    this.rank = 0;
  }

  /** 그룹 순위 변화 (온라인, 그룹에 있을 때만). 판을 올린 결과를 기다렸다가 보여준다 */
  private showRankChange(y: number): void {
    if (!isRankingAvailable()) return;
    const t = makeText(this, W / 2, y, T.result.rankLoading, 26, P.css.subText, '800', false);
    void pendingRankChange().then((rc) => {
      if (!t.active) return;
      if (!rc || rc.after <= 0) {
        t.destroy();
        return;
      }
      this.rank = rc.after;
      t.setText(T.result.rankChange(rc.before, rc.after)).setColor(rc.before === 0 || rc.after < rc.before ? P.css.good : P.css.gold);
    });
  }

  create(): void {
    playMusic('menu');
    if (this.d.raid) {
      this.createRaid(this.d.raid);
      return;
    }
    if (this.d.endless) {
      this.createEndless(this.d.endless);
      return;
    }
    const d = this.d;
    const r = d.rewards;
    const stage = buildStage(d.stage);
    ensureWorldTextures(this, stage.world);
    addBackground(this, TEX.background(stage.world));
    this.add.rectangle(0, 0, W, H, P.hex.overlay, 0.55).setOrigin(0, 0);
    addPanel(this, W / 2, H / 2, 620, RESULT_PANEL_H, { solid: true, fillAlpha: 0.96, stroke: 4, edgeAlpha: 0.7 });

    let y = 170;
    makeText(this, W / 2, y, d.cleared ? T.ui.cleared : T.ui.defeated, 60, d.cleared ? P.css.good : P.css.danger, '900');
    y += 64;
    makeText(this, W / 2, y, T.stageName(stage.id, stage.world, stage.indexInWorld, stage.isBoss), 28, P.css.hudText);
    y += 80;
    makeText(this, W / 2, y, `${T.ui.survival} ${r.percent}%`, 48, P.css.title, '900');
    if (r.newBest && r.percent > 0) {
      const nb = makeText(this, W / 2 + 230, y - 34, T.result.newBest, 22, P.css.gold, '900', true).setAngle(12);
      this.tweens.add({ targets: nb, scale: 1.15, duration: 500, yoyo: true, repeat: -1 });
    }
    y += 50;
    makeText(
      this,
      W / 2,
      y,
      `${d.destroyed} / ${d.total} · ${d.seconds}초 · ${T.ui.level} ${d.level}`,
      24,
      P.css.subText,
      '700',
    );

    // 상자 3개 상태 (이번에 연 상자는 반짝)
    y += 60;
    const rec = getSave().stageRecords[String(d.stage)];
    REWARDS.chestThresholds.forEach((th, k) => {
      const x = W / 2 + (k - 1) * 150;
      const got = rec?.chests[k] ?? false;
      const img = this.add.image(x, y, TEX.icon(got ? 'chestOpen' : 'chest')).setAlpha(got ? 1 : 0.4);
      this.add
        .text(x, y + 40, `${th}%`, { fontFamily: FONT, fontSize: '20px', fontStyle: '800', color: P.css.subText })
        .setOrigin(0.5);
      if (r.chestsOpened.includes(k)) {
        this.tweens.add({ targets: img, scale: { from: 0.4, to: 1.25 }, duration: 380, delay: 250 + k * 180, ease: 'Back.Out' });
      }
    });

    // 보상 목록
    y += 90;
    makeText(this, W / 2, y, T.result.rewards, 28, P.css.gold, '900');
    y += 42;
    const rows: { icon?: string; text: string; color?: string }[] = [];
    if (r.clearCoins) rows.push({ icon: 'coin', text: `${T.result.clearCoins} +${T.formatNumber(r.clearCoins)}` });
    if (r.firstClearNuts) rows.push({ icon: 'goldNut', text: `${T.result.firstClear} +${T.formatNumber(r.firstClearNuts)}` });
    if (r.chestCoins) rows.push({ icon: 'coin', text: `${T.result.chestCoins} +${T.formatNumber(r.chestCoins)}` });
    // 같은 무기 조각은 한 줄로
    const shardSum = new Map<WeaponId, number>();
    for (const g of r.shards) shardSum.set(g.weapon, (shardSum.get(g.weapon) ?? 0) + g.amount);
    for (const [w, n] of shardSum) rows.push({ icon: w, text: T.result.shards(T.weaponNames[w] ?? w, n) });
    for (const w of r.unlocked) rows.push({ icon: w, text: T.result.unlocked(T.weaponNames[w] ?? w, getSave().cards[w]?.level ?? 1), color: P.css.good });
    if (r.newStageUnlocked) {
      const ns = buildStage(r.newStageUnlocked);
      rows.push({ text: T.result.stageOpened(T.stageName(ns.id, ns.world, ns.indexInWorld, ns.isBoss)), color: P.css.good });
    }
    if (rows.length === 0) rows.push({ text: T.result.noRewards, color: P.css.subText });
    for (const row of rows.slice(0, 7)) {
      const hasIcon = !!row.icon;
      if (hasIcon) this.add.image(W / 2 - 230, y, TEX.icon(row.icon!)).setScale(0.6);
      this.add
        .text(hasIcon ? W / 2 - 195 : W / 2, y, row.text, {
          fontFamily: FONT,
          fontSize: '26px',
          fontStyle: '800',
          color: row.color ?? P.css.title,
        })
        .setOrigin(hasIcon ? 0 : 0.5, 0.5);
      y += 40;
    }

    // 이번 빌드
    makeText(this, W / 2, y + 6, T.result.build, 22, P.css.subText, '800');
    const by = y + 56;
    d.weapons.forEach((w, i) => {
      const x = W / 2 + (i - (d.weapons.length - 1) / 2) * 88;
      this.add.circle(x, by, 36, P.hex.button, 1).setStrokeStyle(3, P.hex.buttonEdge, 0.6);
      this.add.image(x, by, TEX.icon(w)).setScale(0.85);
    });

    this.showRankChange(960);

    // 버튼
    const canNext = d.cleared && d.stage < MAX_STAGE && d.stage + 1 <= maxPlayableStage(getSave());
    const by2 = BUTTON_Y1;
    if (canNext) {
      makeButton(this, W / 2 - 140, by2, T.ui.retry, () => this.go('Battle', d.stage), { w: 250 });
      makeButton(this, W / 2 + 140, by2, T.ui.nextStage, () => this.go('Battle', d.stage + 1), {
        w: 250,
        fill: P.hex.rarity.epic,
        edge: 0xffffff,
      });
    } else {
      makeButton(this, W / 2, by2, T.ui.retry, () => this.go('Battle', d.stage), { w: 520 });
    }
    makeButton(this, W / 2 - 140, BUTTON_Y2, T.ui.lobby, () => this.go('Lobby', canNext ? d.stage + 1 : d.stage), { w: 250 });
    makeButton(this, W / 2 + 140, BUTTON_Y2, T.result.copy, () => void this.copyRecord(), { w: 250 });
  }

  /** "너트 크래커 3-7 클리어! 생존 100% / 빌드: 레이저·드론·체인" */
  private async copyRecord(): Promise<void> {
    const d = this.d;
    const st = buildStage(d.stage);
    const text = T.result.shareText(
      `${st.world}-${st.indexInWorld}`,
      d.cleared,
      d.rewards.percent,
      d.weapons.map((w) => T.weaponNames[w] ?? w),
      this.rank || undefined,
    );
    try {
      if (!navigator.clipboard?.writeText) throw new Error('no clipboard');
      await navigator.clipboard.writeText(text);
      toast(this, T.result.copied);
    } catch {
      await showTextDialog({ title: T.settings.copyManual, value: text, readOnly: true, okLabel: T.settings.close });
    }
  }

  private go(scene: 'Battle' | 'Lobby', stage: number): void {
    this.scene.start(scene, { stage });
  }

  /** 무한 모드 결과: 점수, 역대·이번 주 최고, 그룹 순위 */
  private createEndless(e: EndlessRewards): void {
    const d = this.d;
    ensureWorldTextures(this, 5);
    addBackground(this, TEX.background(5));
    this.add.rectangle(0, 0, W, H, P.hex.overlay, 0.55).setOrigin(0, 0);
    addPanel(this, W / 2, H / 2, 620, RESULT_PANEL_H, { solid: true, fillAlpha: 0.96, stroke: 4, edgeAlpha: 0.7 });
    makeText(this, W / 2, 190, T.result.endlessTitle, 56, P.css.title, '900');
    makeText(this, W / 2, 330, T.ui.endlessScore(T.formatNumber(e.score)), 64, P.css.gold, '900');
    if (e.newBest || e.newWeekBest) {
      const nb = makeText(this, W / 2 + 220, 280, T.result.newBest, 22, P.css.gold, '900', true).setAngle(12);
      this.tweens.add({ targets: nb, scale: 1.15, duration: 500, yoyo: true, repeat: -1 });
    }
    makeText(this, W / 2, 420, T.result.endlessWeekBest(T.formatNumber(e.weekBest)), 30, P.css.title, '800', false);
    makeText(this, W / 2, 470, T.result.endlessBest(T.formatNumber(Math.max(e.prevBest, e.score))), 26, P.css.subText, '800', false);
    makeText(this, W / 2, 530, T.result.endlessStats(d.destroyed, d.seconds, d.level), 24, P.css.subText, '700', false);
    // 블랙홀 탄 해금 (7-2)
    e.unlocked.forEach((w, i) => {
      const y = 585 + i * 34;
      this.add.image(W / 2 - 170, y, TEX.icon(w)).setScale(0.5);
      makeText(this, W / 2 + 20, y, T.result.unlocked(T.weaponNames[w] ?? w, getSave().cards[w]?.level ?? 1), 24, P.css.good, '900', false);
    });

    makeText(this, W / 2, 640, T.result.build, 22, P.css.subText, '800');
    d.weapons.forEach((w, i) => {
      const x = W / 2 + (i - (d.weapons.length - 1) / 2) * 88;
      this.add.circle(x, 700, 36, P.hex.button, 1).setStrokeStyle(3, P.hex.buttonEdge, 0.6);
      this.add.image(x, 700, TEX.icon(w)).setScale(0.85);
    });
    this.showRankChange(820);

    makeButton(this, W / 2, BUTTON_Y1, T.ui.retry, () => this.scene.start('Battle', { endless: true }), {
      w: 520,
      fill: P.hex.rarity.epic,
      edge: 0xffffff,
    });
    makeButton(this, W / 2 - 140, BUTTON_Y2, T.ui.lobby, () => this.scene.start('Lobby', {}), { w: 250 });
    makeButton(this, W / 2 + 140, BUTTON_Y2, T.result.copy, () => void this.copyText(this.endlessShare(e)), { w: 250 });
  }

  /** 레이드 결과: 이번 판 피해, 내 누적 기여, 보스 남은 체력, 기여도 순위 */
  private createRaid(r: NonNullable<ResultData['raid']>): void {
    const d = this.d;
    const R = T.raid;
    ensureWorldTextures(this, r.run.bossWorld);
    addBackground(this, TEX.background(r.run.bossWorld));
    this.add.rectangle(0, 0, W, H, P.hex.overlay, 0.55).setOrigin(0, 0);
    addPanel(this, W / 2, H / 2, 620, RESULT_PANEL_H, { solid: true, fillAlpha: 0.96, stroke: 4, edgeAlpha: 0.7 });
    makeText(this, W / 2, 180, r.killed ? R.killedTitle : R.resultTitle, 56, r.killed ? P.css.gold : P.css.title, '900');
    makeText(this, W / 2, 250, T.bossNames[r.run.bossWorld - 1] ?? '', 28, P.css.hudText);
    this.add.image(W / 2, 360, TEX.boss(r.run.bossWorld)).setScale(0.9);
    makeText(this, W / 2, 480, R.runDamage(T.formatNumber(r.damage)), 52, P.css.gold, '900');
    makeText(this, W / 2, 540, T.result.endlessStats(d.destroyed, d.seconds, d.level), 24, P.css.subText, '700', false);

    // 그룹 합계는 올린 뒤 다시 읽어서 보여준다
    const status = makeText(this, W / 2, 640, R.saving, 26, P.css.subText, '800', false);
    const bar = { x: W / 2 - 240, y: 700, w: 480 };
    void pendingRaidResult().then((res) => {
      if (!status.active) return;
      if (!res) {
        status.setText(R.saveFailed).setColor(P.css.danger);
        return;
      }
      const ratio = res.maxHp > 0 ? Math.min(1, res.damageTotal / res.maxHp) : 0;
      status.setText(res.killed ? R.groupKilled : R.bossLeft(Math.ceil((1 - ratio) * 1000) / 10));
      this.add.rectangle(bar.x, bar.y, bar.w, 26, 0xffffff, 0.12).setOrigin(0, 0.5);
      this.add.rectangle(bar.x, bar.y, Math.max(2, bar.w * (1 - ratio)), 26, P.hex.danger, 1).setOrigin(0, 0.5);
      makeText(this, W / 2, 760, R.myTotal(T.formatNumber(res.myTotal)), 28, P.css.title, '800', false);
      if (res.rank > 0) {
        this.rank = res.rank;
        makeText(this, W / 2, 810, R.myRank(res.rank), 28, P.css.good, '800', false);
      }
    });

    makeText(this, W / 2, 880, T.result.build, 22, P.css.subText, '800');
    d.weapons.forEach((w, i) => {
      const x = W / 2 + (i - (d.weapons.length - 1) / 2) * 88;
      this.add.circle(x, 935, 36, P.hex.button, 1).setStrokeStyle(3, P.hex.buttonEdge, 0.6);
      this.add.image(x, 935, TEX.icon(w)).setScale(0.85);
    });

    makeButton(this, W / 2, BUTTON_Y1, R.backToRaid, () => this.scene.start('Raid', {}), {
      w: 520,
      fill: P.hex.danger,
      edge: 0xffffff,
    });
    makeButton(this, W / 2 - 140, BUTTON_Y2, T.ui.lobby, () => this.scene.start('Lobby', {}), { w: 250 });
    makeButton(this, W / 2 + 140, BUTTON_Y2, T.result.copy, () =>
      void this.copyText(R.share(T.bossNames[r.run.bossWorld - 1] ?? '', T.formatNumber(r.damage), this.rank || undefined)), { w: 250 });
  }

  private endlessShare(e: EndlessRewards): string {
    return T.result.shareEndless(
      T.formatNumber(e.score),
      this.d.weapons.map((w) => T.weaponNames[w] ?? w),
      this.rank || undefined,
    );
  }

  private async copyText(text: string): Promise<void> {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('no clipboard');
      await navigator.clipboard.writeText(text);
      toast(this, T.result.copied);
    } catch {
      await showTextDialog({ title: T.settings.copyManual, value: text, readOnly: true, okLabel: T.settings.close });
    }
  }
}

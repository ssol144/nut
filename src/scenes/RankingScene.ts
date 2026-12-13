/**
 * 랭킹 (12-3장). 탭 3개: 스테이지 진행 / 주간 무한 모드 / 레이드 기여도 (13장).
 * 로그인 + 그룹이 있어야 보인다. 읽기는 leaderboard.ts의 1분 캐시를 쓴다.
 */
import Phaser from 'phaser';
import { RAID, SCREEN, STAGE_FORMULA, WEEKLY_REWARD } from '../config/balance';
import { buildStage } from '../config/stages';
import { msUntilWeekEnd, sortEndless, sortStage, type EndlessEntry, type StageEntry } from '../core/ranking';
import { currentAccount } from '../online/auth';
import { isOnlineConfigured } from '../online/firebase';
import { cachedProfile } from '../online/groups';
import { isRankingAvailable, loadEndlessBoard, loadStageBoard } from '../online/leaderboard';
import { loadRaid } from '../online/raid';
import { sortHits, type RaidHit } from '../core/raid';
import { now } from '../platform/clock';
import { theme, TEX } from '../themes';
import { ensureWorldTextures } from './BootScene';
import { createTabBar, createTopBar, FONT, makeButton, makeText, TAB_BAR_H, TOP_BAR_H } from './ui';

const W = SCREEN.width;
const H = SCREEN.height;
const T = theme.text;
const R = T.ranking;
const P = theme.palette;

type Tab = 'stage' | 'endless' | 'raid';
const LIST_TOP = TOP_BAR_H + 200;
const ROW_H = 74;
const REFRESH_Y = H - TAB_BAR_H - 60;
const MAX_ROWS = Math.floor((REFRESH_Y - 50 - LIST_TOP) / ROW_H);

export class RankingScene extends Phaser.Scene {
  private tab: Tab = 'stage';
  private force = false;
  private layer?: Phaser.GameObjects.Container;
  private endsText?: Phaser.GameObjects.Text;

  constructor() {
    super('Ranking');
  }

  init(data: { tab?: Tab; force?: boolean }): void {
    if (data.tab) this.tab = data.tab;
    this.force = data.force ?? false;
    this.endsText = undefined;
  }

  create(): void {
    ensureWorldTextures(this, 1);
    this.add.image(0, 0, TEX.background(1)).setOrigin(0, 0);
    this.add.rectangle(0, 0, W, H, P.hex.overlay, 0.45).setOrigin(0, 0);
    createTopBar(this);
    createTabBar(this, 'ranking');
    this.drawTabs();
    this.layer = this.add.container(0, 0);
    if (!isRankingAvailable()) {
      this.drawGate();
      return;
    }
    if (this.tab === 'endless') {
      this.endsText = makeText(this, W / 2, TOP_BAR_H + 128, '', 24, P.css.title, '800', false);
      makeText(this, W / 2, TOP_BAR_H + 164, R.rewardInfo(WEEKLY_REWARD.rankNuts, WEEKLY_REWARD.participationNuts), 20, P.css.gold, '700', false);
      this.updateEnds();
      this.time.addEvent({ delay: 30_000, loop: true, callback: () => this.updateEnds() });
    }
    if (this.tab === 'raid') {
      makeText(this, W / 2, TOP_BAR_H + 146, T.raid.rewardInfo(RAID.killNuts, RAID.rankBonusNuts), 18, P.css.gold, '700', false);
    }
    makeButton(this, W / 2, REFRESH_Y, R.refresh, () => this.scene.restart({ tab: this.tab, force: true }), { w: 240, h: 72, size: 26 });
    void this.fetchBoard();
  }

  private drawTabs(): void {
    const bw = 212;
    const label = { stage: R.tabStage, endless: R.tabEndless, raid: R.tabRaid };
    (['stage', 'endless', 'raid'] as Tab[]).forEach((t, i) => {
      const on = t === this.tab;
      makeButton(this, W / 2 + (i - 1) * (bw + 12), TOP_BAR_H + 56, label[t], () => {
        if (!on) this.scene.restart({ tab: t });
      }, { w: bw, h: 72, size: 24, fill: on ? P.hex.rarity.rare : P.hex.button, edge: on ? 0xffffff : P.hex.buttonEdge });
    });
  }

  private updateEnds(): void {
    const ms = msUntilWeekEnd(now());
    const d = Math.floor(ms / 86400_000);
    const h = Math.floor((ms % 86400_000) / 3600_000);
    const m = Math.floor((ms % 3600_000) / 60_000);
    this.endsText?.setText(R.endsIn(d, h, m));
  }

  /** 로그인·그룹이 없을 때 안내 */
  private drawGate(): void {
    const c = this.layer!;
    const y = H * 0.42;
    if (!isOnlineConfigured()) {
      c.add(makeText(this, W / 2, y, R.offline, 30, P.css.subText, '800', false));
      return;
    }
    if (!currentAccount()) {
      c.add(makeText(this, W / 2, y, R.needLogin, 32, P.css.title, '800', false));
      c.add(makeButton(this, W / 2, y + 150, R.login, () => this.scene.start('Login', { next: 'Ranking', nextData: { tab: this.tab } }), { w: 300, h: 90 }));
      return;
    }
    c.add(makeText(this, W / 2, y, R.needGroup, 32, P.css.title, '800', false));
    c.add(
      makeButton(this, W / 2, y + 150, R.group, () => {
        const back = { next: 'Ranking', nextData: { tab: this.tab } };
        if (cachedProfile()?.nickname) this.scene.start('Profile', { mode: 'group', ...back });
        else this.scene.start('Profile', { mode: 'setup', ...back });
      }, { w: 360, h: 90 }),
    );
  }

  private async fetchBoard(): Promise<void> {
    const status = makeText(this, W / 2, LIST_TOP + 200, R.loading, 28, P.css.subText, '800', false);
    this.layer!.add(status);
    const tab = this.tab;
    try {
      if (tab === 'stage') {
        const list = await loadStageBoard(this.force);
        if (!this.scene.isActive() || this.tab !== tab) return;
        status.destroy();
        this.drawStageList(sortStage(list ?? []));
      } else if (tab === 'endless') {
        const list = await loadEndlessBoard(undefined, this.force);
        if (!this.scene.isActive() || this.tab !== tab) return;
        status.destroy();
        this.drawEndlessList(sortEndless(list ?? []));
      } else {
        const st = await loadRaid(this.force);
        if (!this.scene.isActive() || this.tab !== tab) return;
        status.destroy();
        this.drawRaidList(sortHits(st?.hits ?? []));
      }
    } catch {
      if (this.scene.isActive()) status.setText(R.failed);
    }
  }

  /** 위에서부터 MAX_ROWS줄. 내가 밖에 있으면 마지막 줄에 내 순위 */
  private visible<E extends { uid: string }>(sorted: E[]): { e: E; rank: number }[] {
    const rows = sorted.map((e, i) => ({ e, rank: i + 1 }));
    if (rows.length <= MAX_ROWS) return rows;
    const uid = currentAccount()?.uid;
    const mine = rows.find((r) => r.e.uid === uid);
    const top = rows.slice(0, MAX_ROWS);
    if (mine && mine.rank > MAX_ROWS) top[MAX_ROWS - 1] = mine;
    return top;
  }

  private row(y: number, rank: number, uid: string, nickname: string): Phaser.GameObjects.Container {
    const mine = uid === currentAccount()?.uid;
    const c = this.add.container(W / 2, y);
    c.add(
      this.add
        .rectangle(0, 0, W - 48, ROW_H - 8, mine ? P.hex.button : P.hex.panel, 0.92)
        .setStrokeStyle(mine ? 4 : 2, mine ? P.hex.gold : P.hex.buttonEdge, mine ? 1 : 0.4),
    );
    const rankColor = rank === 1 ? P.css.gold : rank <= 3 ? P.css.title : P.css.subText;
    c.add(makeText(this, -W / 2 + 70, 0, `${rank}`, 34, rankColor, '900', false));
    c.add(
      this.add
        .text(-W / 2 + 116, 0, mine ? `${nickname} (${R.me})` : nickname, { fontFamily: FONT, fontSize: '28px', fontStyle: '800', color: P.css.title })
        .setOrigin(0, 0.5),
    );
    this.layer!.add(c);
    return c;
  }

  private drawEmpty(): void {
    this.layer!.add(makeText(this, W / 2, LIST_TOP + 200, R.empty, 28, P.css.subText, '800', false));
  }

  private drawStageList(sorted: StageEntry[]): void {
    if (sorted.length === 0) return this.drawEmpty();
    this.visible(sorted).forEach(({ e, rank }, i) => {
      const c = this.row(LIST_TOP + i * ROW_H, rank, e.uid, e.nickname);
      let label: string = R.noStage;
      if (e.clearedStage > 0) {
        const s = buildStage(e.clearedStage);
        const all = e.clearedStage >= STAGE_FORMULA.worlds * STAGE_FORMULA.stagesPerWorld;
        label = R.stageRow(`${s.world}-${s.indexInWorld}`, all ? null : e.bestPercent);
      }
      // 오른쪽: 스테이지, 그 아래 무기 아이콘
      c.add(
        this.add
          .text(W / 2 - 44, -12, label, { fontFamily: FONT, fontSize: '22px', fontStyle: '800', color: P.css.gold })
          .setOrigin(1, 0.5),
      );
      e.weapons.slice(0, 4).forEach((w, k) => {
        const key = TEX.icon(w);
        if (!this.textures.exists(key)) return;
        c.add(this.add.image(W / 2 - 60 - k * 34, 18, key).setScale(0.36));
      });
    });
  }

  /** 이번 주 레이드: 피해, 그룹 안 비율 */
  private drawRaidList(sorted: RaidHit[]): void {
    if (sorted.length === 0) return this.drawEmpty();
    const total = Math.max(1, sorted.reduce((a, h) => a + h.damage, 0));
    this.visible(sorted).forEach(({ e, rank }, i) => {
      const c = this.row(LIST_TOP + i * ROW_H, rank, e.uid, e.nickname);
      const pct = Math.round((e.damage / total) * 1000) / 10;
      c.add(
        this.add
          .text(W / 2 - 44, 0, T.raid.contributionRow(T.formatNumber(e.damage), pct), {
            fontFamily: FONT,
            fontSize: '26px',
            fontStyle: '900',
            color: P.css.gold,
          })
          .setOrigin(1, 0.5),
      );
    });
  }

  private drawEndlessList(sorted: EndlessEntry[]): void {
    if (sorted.length === 0) return this.drawEmpty();
    this.visible(sorted).forEach(({ e, rank }, i) => {
      const c = this.row(LIST_TOP + i * ROW_H, rank, e.uid, e.nickname);
      c.add(
        this.add
          .text(W / 2 - 44, 0, T.formatNumber(e.score), { fontFamily: FONT, fontSize: '30px', fontStyle: '900', color: P.css.gold })
          .setOrigin(1, 0.5),
      );
    });
  }
}

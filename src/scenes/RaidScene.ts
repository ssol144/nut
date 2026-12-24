/**
 * 공동 레이드 화면 (13장): 이번 주 보스, 그룹 합계 체력 바, 오늘 남은 도전, 기여도 상위, 도전 버튼.
 * 로그인 + 그룹이 있어야 한다 (없으면 랭킹 화면과 같은 안내).
 */
import { playMusic } from '../platform/music';
import Phaser from 'phaser';
import { RAID, SCREEN } from '../config/balance';
import { isRaidKilled, raidRatio, raidRemainingHp, sortHits, triesLeft } from '../core/raid';
import { msUntilWeekEnd } from '../core/ranking';
import { dayKey } from '../core/time';
import { currentAccount } from '../online/auth';
import { isOnlineConfigured } from '../online/firebase';
import { cachedProfile } from '../online/groups';
import { claimRaidReward, isRaidAvailable, loadRaid, startRaidTry, type RaidState } from '../online/raid';
import { now } from '../platform/clock';
import { playSound } from '../platform/sound';
import { theme, TEX } from '../themes';
import { ensureWorldTextures } from './BootScene';
import { createTabBar, createTopBar, FONT, makeButton, makeText, TAB_BAR_H, TOP_BAR_H, toast, addBackground, addPanel } from './ui';

const W = SCREEN.width;
const H = SCREEN.height;
const T = theme.text;
const R = T.raid;
const P = theme.palette;

export class RaidScene extends Phaser.Scene {
  private force = false;
  private layer!: Phaser.GameObjects.Container;
  private topBar!: { refresh: () => void };
  private starting = false;

  constructor() {
    super('Raid');
  }

  init(data: { force?: boolean }): void {
    this.force = data.force ?? false;
    this.starting = false;
  }

  create(): void {
    playMusic('menu');
    ensureWorldTextures(this, 1);
    const bg = addBackground(this);
    this.add.rectangle(0, 0, W, H, P.hex.overlay, 0.5).setOrigin(0, 0);
    this.topBar = createTopBar(this);
    createTabBar(this, 'battle');
    makeText(this, W / 2, TOP_BAR_H + 60, R.title, 48, P.css.danger, '900');
    this.layer = this.add.container(0, 0);
    if (!isRaidAvailable()) {
      this.drawGate();
      return;
    }
    const status = makeText(this, W / 2, H * 0.45, R.loading, 28, P.css.subText, '800', false);
    this.layer.add(status);
    void claimRaidReward().then((r) => {
      if (!r || !this.scene.isActive()) return;
      this.topBar.refresh();
      playSound('reward');
      toast(this, R.rewardClaimed(r.nuts), H * 0.5, 3000);
    });
    loadRaid(this.force)
      .then((st) => {
        if (!this.scene.isActive()) return;
        status.destroy();
        if (!st) return this.drawGate();
        ensureWorldTextures(this, st.raid.bossWorld);
        bg.setTexture(TEX.background(st.raid.bossWorld));
        this.draw(st);
      })
      .catch(() => {
        if (this.scene.isActive()) status.setText(T.ranking.failed);
      });
  }

  /** 로그인·그룹이 없을 때 안내 (랭킹 화면과 같음) */
  private drawGate(): void {
    const c = this.layer;
    const y = H * 0.42;
    const RK = T.ranking;
    if (!isOnlineConfigured()) {
      c.add(makeText(this, W / 2, y, RK.offline, 30, P.css.subText, '800', false));
      return;
    }
    if (!currentAccount()) {
      c.add(makeText(this, W / 2, y, RK.needLogin, 32, P.css.title, '800', false));
      c.add(makeButton(this, W / 2, y + 150, RK.login, () => this.scene.start('Login', { next: 'Raid', nextData: {} }), { w: 300, h: 90 }));
      return;
    }
    c.add(makeText(this, W / 2, y, RK.needGroup, 32, P.css.title, '800', false));
    c.add(
      makeButton(this, W / 2, y + 150, RK.group, () => {
        const back = { next: 'Raid', nextData: {} };
        if (cachedProfile()?.nickname) this.scene.start('Profile', { mode: 'group', ...back });
        else this.scene.start('Profile', { mode: 'setup', ...back });
      }, { w: 360, h: 90 }),
    );
  }

  private draw(st: RaidState): void {
    const { raid, hits } = st;
    const c = this.layer;
    const uid = currentAccount()?.uid ?? '';
    let y = TOP_BAR_H + 120;
    c.add(makeText(this, W / 2, y, T.bossNames[raid.bossWorld - 1] ?? '', 30, P.css.title, '800'));
    y += 26;
    c.add(makeText(this, W / 2, y + 12, R.levelLine(raid.level, raid.members), 20, P.css.subText, '700', false));

    // 보스 그림 (살짝 위아래로)
    const boss = this.add.image(W / 2, y + 150, TEX.boss(raid.bossWorld)).setScale(1.5);
    c.add(boss);
    this.tweens.add({ targets: boss, y: boss.y - 10, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    const killed = isRaidKilled(raid);
    if (killed) boss.setAlpha(0.35);

    // 그룹 합계 체력 바
    y += 300;
    const ratio = raidRatio(raid);
    const left = raidRemainingHp(raid);
    const bw = 600;
    c.add(this.add.rectangle(W / 2, y, bw, 34, 0xffffff, 0.12).setStrokeStyle(3, P.hex.buttonEdge, 0.6));
    c.add(this.add.rectangle(W / 2 - bw / 2, y, Math.max(2, bw * (1 - ratio)), 34, P.hex.danger, 1).setOrigin(0, 0.5));
    y += 40;
    const pct = Math.ceil((1 - ratio) * 1000) / 10;
    c.add(makeText(this, W / 2, y, R.hpLine(T.formatNumber(Math.round(left)), T.formatNumber(raid.maxHp), pct), 24, P.css.title, '800', false));

    // 남은 시간, 오늘 도전
    y += 38;
    const ms = msUntilWeekEnd(now());
    c.add(
      makeText(
        this,
        W / 2,
        y,
        T.ranking.endsIn(Math.floor(ms / 86400_000), Math.floor((ms % 86400_000) / 3600_000), Math.floor((ms % 3600_000) / 60_000)),
        22,
        P.css.subText,
        '700',
        false,
      ),
    );
    const mine = hits.find((h) => h.uid === uid) ?? null;
    const tl = triesLeft(mine, dayKey(now()));
    y += 34;
    c.add(makeText(this, W / 2, y, R.triesLeft(tl, RAID.triesPerDay), 24, tl > 0 ? P.css.good : P.css.subText, '800', false));

    // 도전 버튼
    y += 78;
    const can = !killed && tl > 0;
    const btn = makeButton(this, W / 2, y, killed ? R.killed : can ? R.challenge : R.noTries.split('\n')[0], () => void this.start(can, killed), {
      w: killed ? 620 : 420,
      h: 96,
      size: killed ? 24 : 40,
      fill: can ? P.hex.danger : P.hex.panel,
      edge: can ? 0xffffff : P.hex.buttonEdge,
    });
    c.add(btn);
    y += 70;
    c.add(makeText(this, W / 2, y, R.rewardInfo(RAID.killNuts, RAID.rankBonusNuts), 18, P.css.gold, '700', false));

    // 기여도 상위
    y += 70;
    c.add(makeText(this, W / 2, y, R.contributors, 26, P.css.title, '900'));
    y += 46;
    const sorted = sortHits(hits);
    if (sorted.length === 0) {
      c.add(makeText(this, W / 2, y, R.noContributors, 22, P.css.subText, '700', false));
      return;
    }
    const total = Math.max(1, sorted.reduce((a, h) => a + h.damage, 0));
    const rowH = 46;
    const maxRows = Math.max(1, Math.floor((H - TAB_BAR_H - 20 - y) / rowH));
    sorted.slice(0, maxRows).forEach((h, i) => {
      const ry = y + i * rowH;
      const me = h.uid === uid;
      c.add(
        addPanel(this, W / 2, ry, W - 80, rowH - 6, { glow: me, fillAlpha: 0.9, stroke: me ? 3 : 1, edge: me ? P.hex.gold : P.hex.buttonEdge, edgeAlpha: me ? 1 : 0.4 }),
      );
      const rc = i === 0 ? P.css.gold : i < 3 ? P.css.title : P.css.subText;
      c.add(makeText(this, 80, ry, `${i + 1}`, 26, rc, '900', false));
      c.add(this.add.text(112, ry, h.nickname, { fontFamily: FONT, fontSize: '24px', fontStyle: '800', color: P.css.title }).setOrigin(0, 0.5));
      c.add(
        this.add
          .text(W - 56, ry, R.contributionRow(T.formatNumber(h.damage), Math.round((h.damage / total) * 1000) / 10), {
            fontFamily: FONT,
            fontSize: '22px',
            fontStyle: '800',
            color: P.css.gold,
          })
          .setOrigin(1, 0.5),
      );
    });
  }

  private async start(can: boolean, killed: boolean): Promise<void> {
    if (killed) return toast(this, R.killed, H * 0.5, 1500);
    if (!can) return toast(this, R.noTries, H * 0.5, 1500);
    if (this.starting) return;
    this.starting = true;
    toast(this, R.starting);
    try {
      const run = await startRaidTry();
      if (this.scene.isActive()) this.scene.start('Battle', { raid: run });
    } catch (e) {
      this.starting = false;
      if (!this.scene.isActive()) return;
      const code = (e as { code?: string }).code;
      if (code === 'no-tries' || code === 'killed') {
        toast(this, code === 'no-tries' ? R.noTries : R.killed, H * 0.5, 1500);
        this.scene.restart({ force: true });
      } else {
        toast(this, R.startFailed, H * 0.5, 2000);
      }
    }
  }
}

/**
 * 퀘스트 화면 (4장): 위쪽 작은 탭 3개 — 출석 7일 달력 / 일일 퀘스트 4개 / 업적 목록.
 * 받을 보상이 있으면 하단 "퀘스트" 탭에 빨간 점 (ui.ts tabBadges).
 */
import Phaser from 'phaser';
import { ATTENDANCE, DAILY_QUEST, SCREEN } from '../config/balance';
import { ACHIEVEMENTS, DAILY_QUEST_IDS, dailyQuestTarget, type DailyQuestId } from '../config/quests';
import {
  achievementValue,
  canClaimAchievement,
  canClaimAllBonus,
  canClaimAttendance,
  canClaimQuest,
  claimAchievement,
  claimAllBonus,
  claimAttendance,
  claimQuest,
  questProgress,
} from '../core/quests';
import type { SaveData } from '../core/save';
import { dayKey, msUntilReset } from '../core/time';
import { now } from '../platform/clock';
import { playSound } from '../platform/sound';
import { getSave, updateSave } from '../platform/storage';
import { theme, TEX } from '../themes';
import { ensureWorldTextures } from './BootScene';
import { createTabBar, createTopBar, FONT, makeButton, makeText, TAB_BAR_H, TOP_BAR_H, toast, addBackground, addPanel } from './ui';

const W = SCREEN.width;
const H = SCREEN.height;
const T = theme.text;
const P = theme.palette;

type SubTab = 'attendance' | 'daily' | 'achievements';
const SUBTABS: SubTab[] = ['attendance', 'daily', 'achievements'];
const CONTENT_TOP = TOP_BAR_H + 130;

export class QuestScene extends Phaser.Scene {
  private tab: SubTab = 'attendance';
  private timerText?: Phaser.GameObjects.Text;
  /** 화면을 그린 날. 05:00이 지나 날짜가 바뀌면 다시 그림 */
  private drawnDay = '';

  constructor() {
    super('Quest');
  }

  init(data: { tab?: SubTab }): void {
    this.timerText = undefined;
    const s = getSave();
    const day = dayKey(now());
    if (data.tab) this.tab = data.tab;
    // 처음 열 때: 받을 것이 있는 탭부터
    else if (canClaimAttendance(s, day)) this.tab = 'attendance';
    else if (DAILY_QUEST_IDS.some((id) => canClaimQuest(s, day, id)) || canClaimAllBonus(s, day)) this.tab = 'daily';
    else if (ACHIEVEMENTS.some((a) => canClaimAchievement(s, a))) this.tab = 'achievements';
    else this.tab = 'daily';
  }

  create(): void {
    ensureWorldTextures(this, 1);
    addBackground(this);
    this.add.rectangle(0, 0, W, H, P.hex.overlay, 0.45).setOrigin(0, 0);
    createTopBar(this);
    this.drawSubTabs();
    const s = getSave();
    const day = dayKey(now());
    this.drawnDay = day;
    if (this.tab === 'attendance') this.drawAttendance(s, day);
    else if (this.tab === 'daily') this.drawDaily(s, day);
    else this.drawAchievements(s);
    createTabBar(this, 'quest');
    if (this.timerText) {
      this.updateTimer();
      this.time.addEvent({ delay: 1000, loop: true, callback: () => this.updateTimer() });
    }
  }

  private updateTimer(): void {
    // 날짜가 바뀌면 화면을 새로 그림
    if (dayKey(now()) !== this.drawnDay) {
      this.scene.restart({ tab: this.tab });
      return;
    }
    const ms = msUntilReset(now());
    this.timerText?.setText(T.quest.resetIn(Math.floor(ms / 3600_000), Math.floor((ms % 3600_000) / 60_000)));
  }

  private redraw(): void {
    this.scene.restart({ tab: this.tab });
  }

  private got(nuts: number): void {
    playSound('reward');
    toast(this, T.quest.got(T.formatNumber(nuts)));
  }

  private drawSubTabs(): void {
    const s = getSave();
    const day = dayKey(now());
    const has: Record<SubTab, boolean> = {
      attendance: canClaimAttendance(s, day),
      daily: DAILY_QUEST_IDS.some((id) => canClaimQuest(s, day, id)) || canClaimAllBonus(s, day),
      achievements: ACHIEVEMENTS.some((a) => canClaimAchievement(s, a)),
    };
    const bw = 214;
    SUBTABS.forEach((t, i) => {
      const x = W / 2 + (i - 1) * (bw + 10);
      const on = t === this.tab;
      const b = makeButton(this, x, TOP_BAR_H + 56, T.quest.tabs[t], () => {
        if (!on) {
          this.tab = t;
          this.redraw();
        }
      }, { w: bw, h: 72, size: 26, fill: on ? P.hex.rarity.rare : P.hex.button, edge: on ? 0xffffff : P.hex.buttonEdge });
      if (has[t]) b.add(this.add.circle(bw / 2 - 12, -28, 9, P.hex.danger, 1).setStrokeStyle(2, 0xffffff, 1));
    });
  }

  // ── 출석 ──

  private drawAttendance(s: SaveData, day: string): void {
    makeText(this, W / 2, CONTENT_TOP, T.quest.attendanceDesc, 22, P.css.subText, '700');
    const can = canClaimAttendance(s, day);
    // 오늘 받을 칸: 아직 안 받았으면 dayIndex, 받았으면 방금 받은 칸
    const todayIdx = can ? s.attendance.dayIndex : (s.attendance.dayIndex + 6) % 7;
    const cw = 150;
    const ch = 176;
    const rows = [
      [0, 1, 2, 3],
      [4, 5, 6],
    ];
    rows.forEach((row, r) => {
      row.forEach((i, k) => {
        const x = W / 2 + (k - (row.length - 1) / 2) * (cw + 14);
        const y = CONTENT_TOP + 140 + r * (ch + 18);
        this.attendanceCell(x, y, cw, ch, i, s, can, todayIdx);
      });
    });
    const by = CONTENT_TOP + 140 + 2 * (ch + 18) + 40;
    const b = makeButton(this, W / 2, by, can ? T.quest.claim : T.quest.claimed, () => {
      if (!can) return;
      const r = claimAttendance(getSave(), dayKey(now()));
      if (!r) return;
      updateSave(() => r.save);
      this.got(r.reward.nuts);
      this.redraw();
    }, { w: 360, h: 96, size: 36, fill: can ? P.hex.rarity.epic : P.hex.panel, edge: 0xffffff });
    if (!can) b.setAlpha(0.6);
  }

  private attendanceCell(
    x: number,
    y: number,
    w: number,
    h: number,
    i: number,
    s: SaveData,
    can: boolean,
    todayIdx: number,
  ): void {
    // 이번 바퀴에서 이미 받은 칸: dayIndex보다 앞 (오늘 받았으면 오늘 칸 포함)
    // 7일째를 받으면 dayIndex가 0으로 돌아가므로, 오늘 받은 7일째 칸은 따로 표시
    const done = i < s.attendance.dayIndex || (!can && s.attendance.dayIndex === 0 && i === 6);
    const isToday = i === todayIdx;
    const edge = isToday && can ? P.hex.gold : P.hex.panelEdge;
    addPanel(this, x, y, w, h, { glow: isToday && can, stroke: isToday && can ? 5 : 3, edge });
    this.add.text(x, y - h / 2 + 24, isToday ? T.quest.today : T.quest.day(i + 1), {
      fontFamily: FONT, fontSize: '24px', fontStyle: '900', color: isToday ? P.css.gold : P.css.hudText,
    }).setOrigin(0.5);
    const last = i === 6;
    this.add.image(x, y + (last ? -10 : 4), TEX.icon('goldNut')).setScale(last ? 0.8 : 0.9);
    this.add.text(x, y + (last ? 26 : 52), `×${ATTENDANCE.nuts[i]}`, {
      fontFamily: FONT, fontSize: '26px', fontStyle: '900', color: P.css.gold,
    }).setOrigin(0.5);
    if (i === 6) {
      this.add.text(x, y + h / 2 + 2, T.quest.epicShards(ATTENDANCE.day7EpicShards), {
        fontFamily: FONT, fontSize: '18px', fontStyle: '800', color: P.css.rarity.epic,
      }).setOrigin(0.5, 1).setY(y + h / 2 - 14); // 판 그림 테두리(약 14px) 안쪽
    }
    if (done) {
      this.add.rectangle(x, y, w, h, 0x000000, 0.45);
      this.add.image(x, y, TEX.icon('check')).setScale(1.3);
    }
  }

  // ── 일일 퀘스트 ──

  private drawDaily(s: SaveData, day: string): void {
    this.timerText = makeText(this, W / 2, CONTENT_TOP, '', 22, P.css.subText, '700');
    const rowH = 128;
    DAILY_QUEST_IDS.forEach((id, i) => {
      const y = CONTENT_TOP + 90 + i * (rowH + 14);
      const q = questProgress(s, day, id);
      const target = dailyQuestTarget(id);
      this.questRow(y, rowH, T.quest.daily[id](target), q.progress, target, DAILY_QUEST.rewardEach, q.claimed,
        canClaimQuest(s, day, id), () => {
          const next = claimQuest(getSave(), dayKey(now()), id as DailyQuestId);
          if (!next) return;
          updateSave(() => next);
          this.got(DAILY_QUEST.rewardEach);
          this.redraw();
        });
    });
    const y = CONTENT_TOP + 90 + 4 * (rowH + 14) + 10;
    const claimedAll = s.daily.dayKey === day && s.daily.allClaimed;
    const doneCount = DAILY_QUEST_IDS.filter((id) => questProgress(s, day, id).claimed).length;
    this.questRow(y, rowH, T.quest.allBonus, doneCount, DAILY_QUEST_IDS.length, DAILY_QUEST.allClearBonus, claimedAll,
      canClaimAllBonus(s, day), () => {
        const next = claimAllBonus(getSave(), dayKey(now()));
        if (!next) return;
        updateSave(() => next);
        this.got(DAILY_QUEST.allClearBonus);
        this.redraw();
      }, true);
  }

  /** 퀘스트·업적 공통 한 줄: 이름, 진행 막대, 보상, 받기 버튼 */
  private questRow(
    y: number,
    h: number,
    name: string,
    cur: number,
    target: number,
    nuts: number,
    claimed: boolean,
    can: boolean,
    onClaim: () => void,
    highlight = false,
  ): void {
    const w = 660;
    const left = W / 2 - w / 2;
    addPanel(this, W / 2, y, w, h, {
      glow: can,
      tint: !can && highlight ? P.highlightPanelTint : undefined,
      stroke: can ? 4 : 2,
      edge: can ? P.hex.gold : highlight ? P.hex.rarity.epic : P.hex.panelEdge,
    });
    const compact = h < 110;
    this.add.text(left + 24, y - (compact ? 16 : 24), name, {
      fontFamily: FONT, fontSize: compact ? '24px' : '27px', fontStyle: '800', color: P.css.title,
    }).setOrigin(0, 0.5);
    // 진행 막대
    const bw = 300;
    const by = y + (compact ? 20 : 26);
    const ratio = Math.min(1, cur / target);
    this.add.rectangle(left + 24, by, bw, 18, 0x0c1020, 1).setOrigin(0, 0.5).setStrokeStyle(2, P.hex.panelEdge, 1);
    if (ratio > 0) this.add.rectangle(left + 24, by, bw * ratio, 18, ratio >= 1 ? 0x3cc98a : P.hex.rarity.rare, 1).setOrigin(0, 0.5);
    this.add.text(left + 24 + bw + 12, by, `${T.formatNumber(Math.min(cur, target))} / ${T.formatNumber(target)}`, {
      fontFamily: FONT, fontSize: '20px', fontStyle: '700', color: P.css.subText,
    }).setOrigin(0, 0.5);
    // 보상
    const rx = left + w - 250;
    this.add.image(rx, y - (compact ? 16 : 24), TEX.icon('goldNut')).setScale(0.55);
    this.add.text(rx + 20, y - (compact ? 16 : 24), T.formatNumber(nuts), {
      fontFamily: FONT, fontSize: '24px', fontStyle: '900', color: P.css.gold,
    }).setOrigin(0, 0.5);
    // 버튼
    const label = claimed ? T.quest.claimed : T.quest.claim;
    const b = makeButton(this, left + w - 82, y, label, () => (can ? onClaim() : undefined), {
      w: 136, h: compact ? 60 : 70, size: 26, fill: can ? P.hex.rarity.epic : P.hex.button,
    });
    if (!can) b.setAlpha(claimed ? 0.45 : 0.6);
    if (claimed) this.add.image(left + w - 150, y - h / 2 + 4, TEX.icon('check')).setScale(0.6);
  }

  // ── 업적 ──

  private drawAchievements(s: SaveData): void {
    const order = (a: (typeof ACHIEVEMENTS)[number]) =>
      canClaimAchievement(s, a) ? 0 : s.achievements[a.id]?.claimed ? 2 : 1;
    const list = [...ACHIEVEMENTS].sort((a, b) => order(a) - order(b));
    const rowH = 82;
    const gap = 8;
    const top = CONTENT_TOP - 16;
    const maxRows = Math.floor((H - TAB_BAR_H - top) / (rowH + gap));
    list.slice(0, maxRows).forEach((a, i) => {
      const y = top + i * (rowH + gap) + rowH / 2;
      const name = T.quest.achievements[a.id]?.(a.target, a.arg) ?? a.id;
      const claimed = s.achievements[a.id]?.claimed === true;
      this.questRow(y, rowH, name, achievementValue(s, a), a.target, a.nuts, claimed, canClaimAchievement(s, a), () => {
        const next = claimAchievement(getSave(), a.id);
        if (!next) return;
        updateSave(() => next);
        this.got(a.nuts);
        this.redraw();
      });
    });
  }
}

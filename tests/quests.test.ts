import { describe, expect, it } from 'vitest';
import { ACHIEVEMENT, ATTENDANCE, DAILY_QUEST } from '../src/config/balance';
import { ACHIEVEMENTS } from '../src/config/quests';
import { applyRunResult } from '../src/core/progression';
import {
  addQuestProgress,
  anyQuestClaimable,
  canClaimAchievement,
  canClaimAllBonus,
  canClaimAttendance,
  claimAchievement,
  claimAllBonus,
  claimAttendance,
  claimQuest,
  questProgress,
} from '../src/core/quests';
import { createDefaultSave } from '../src/core/save';

const D1 = '2026-12-10';
const D2 = '2026-12-11';

describe('출석', () => {
  it('하루 한 번, 7일 순서대로, 7일째 영웅 조각', () => {
    let s = createDefaultSave();
    const days = Array.from({ length: 8 }, (_, i) => `2026-12-${String(10 + i).padStart(2, '0')}`);
    let total = 0;
    days.forEach((d, i) => {
      expect(canClaimAttendance(s, d)).toBe(true);
      const r = claimAttendance(s, d, () => 0)!;
      expect(r.reward.dayIndex).toBe(i % 7);
      expect(claimAttendance(r.save, d)).toBeNull(); // 같은 날 두 번 안 됨
      total += r.reward.nuts;
      if (i === 6) {
        expect(r.reward.shards?.amount).toBe(ATTENDANCE.day7EpicShards);
        expect(r.reward.shards?.weapon).toBe('pulse'); // 기본 해금 중 영웅 등급
      } else expect(r.reward.shards).toBeNull();
      s = r.save;
    });
    const sum7 = ATTENDANCE.nuts.reduce((a, b) => a + b, 0);
    expect(total).toBe(sum7 + ATTENDANCE.nuts[0]);
    expect(s.goldNuts).toBe(total);
  });
  it('하루 빠져도 초기화하지 않고 이어서', () => {
    let s = claimAttendance(createDefaultSave(), '2026-12-01')!.save;
    s = claimAttendance(s, '2026-12-05')!.save;
    expect(s.attendance.dayIndex).toBe(2);
  });
});

describe('일일 퀘스트', () => {
  it('진행도는 목표치에서 멈추고, 받으면 15, 4개 다 받으면 보너스 40', () => {
    let s = createDefaultSave();
    s = addQuestProgress(s, D1, { clear3: 5, destroy500: 800, cardUp1: 1, bossOrEndless1: 1 });
    expect(questProgress(s, D1, 'clear3').progress).toBe(3);
    expect(questProgress(s, D1, 'destroy500').progress).toBe(500);
    expect(canClaimAllBonus(s, D1)).toBe(false);
    for (const id of ['clear3', 'destroy500', 'cardUp1', 'bossOrEndless1'] as const) {
      s = claimQuest(s, D1, id)!;
      expect(claimQuest(s, D1, id)).toBeNull();
    }
    expect(s.goldNuts).toBe(DAILY_QUEST.rewardEach * 4);
    s = claimAllBonus(s, D1)!;
    expect(s.goldNuts).toBe(DAILY_QUEST.rewardEach * 4 + DAILY_QUEST.allClearBonus);
    expect(claimAllBonus(s, D1)).toBeNull();
  });
  it('목표 전에는 못 받고, 다음 날 초기화', () => {
    let s = addQuestProgress(createDefaultSave(), D1, { clear3: 2 });
    expect(claimQuest(s, D1, 'clear3')).toBeNull();
    expect(questProgress(s, D2, 'clear3').progress).toBe(0);
    s = addQuestProgress(s, D2, { clear3: 1 });
    expect(questProgress(s, D2, 'clear3').progress).toBe(1);
  });
  it('판 결과가 퀘스트에 반영 (클리어, 칸 파괴, 보스)', () => {
    const now = Date.UTC(2026, 11, 10, 12); // 한국 기준 시각과 무관하게 같은 날 안
    const { save } = applyRunResult(createDefaultSave(), { stage: 10, isBoss: true, destroyed: 48, total: 48, cleared: true }, () => 0, now);
    const day = save.daily.dayKey;
    expect(questProgress(save, day, 'clear3').progress).toBe(1);
    expect(questProgress(save, day, 'destroy500').progress).toBe(48);
    expect(questProgress(save, day, 'bossOrEndless1').progress).toBe(1);
  });
});

describe('업적', () => {
  it('조건을 채우면 한 번만 받음', () => {
    let s = { ...createDefaultSave(), clearedStage: 10 };
    const w1 = ACHIEVEMENTS.find((a) => a.id === 'world1')!;
    const w2 = ACHIEVEMENTS.find((a) => a.id === 'world2')!;
    expect(canClaimAchievement(s, w1)).toBe(true);
    expect(canClaimAchievement(s, w2)).toBe(false);
    s = claimAchievement(s, 'world1')!;
    expect(s.goldNuts).toBe(ACHIEVEMENT.worldClearNuts);
    expect(claimAchievement(s, 'world1')).toBeNull();
  });
  it('무기 7종 해금 업적은 해금 수로 판단', () => {
    const s = createDefaultSave();
    const a = ACHIEVEMENTS.find((x) => x.id === 'allWeapons')!;
    expect(a.target).toBe(7);
    expect(canClaimAchievement(s, a)).toBe(false);
    const all = { ...s, cards: Object.fromEntries(Object.entries(s.cards).map(([k, c]) => [k, { ...c, unlocked: true }])) };
    expect(canClaimAchievement(all, a)).toBe(true);
  });
});

describe('퀘스트 탭 빨간 점', () => {
  it('출석을 안 받았으면 켜지고, 다 받으면 꺼짐', () => {
    let s = createDefaultSave();
    expect(anyQuestClaimable(s, D1)).toBe(true);
    s = claimAttendance(s, D1)!.save;
    expect(anyQuestClaimable(s, D1)).toBe(false);
  });
});

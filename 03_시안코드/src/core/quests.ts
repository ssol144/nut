/**
 * 출석, 일일 퀘스트, 업적의 진행과 보상 받기 (8-4, 8-5장).
 * 날짜는 time.ts의 dayKey (매일 05:00 기준)를 밖에서 받아 쓴다.
 */
import { ATTENDANCE, DAILY_QUEST } from '../config/balance';
import {
  ACHIEVEMENTS,
  DAILY_QUEST_IDS,
  dailyQuestTarget,
  type AchievementDef,
  type DailyQuestId,
} from '../config/quests';
import { WEAPONS } from '../config/weapons';
import { ensureDay } from './economy';
import { unlockedWeapons, type SaveData } from './save';

// ── 출석 ──

/** 오늘 아직 출석 보상을 안 받았으면 true */
export function canClaimAttendance(s: SaveData, day: string): boolean {
  return s.attendance.lastDayKey !== day;
}

export interface AttendanceReward {
  dayIndex: number;
  nuts: number;
  shards: { weapon: string; amount: number } | null;
}

/** 출석 보상 받기. 7일째 다음은 1일째로 돌아간다 */
export function claimAttendance(
  s: SaveData,
  day: string,
  rng: () => number = Math.random,
): { save: SaveData; reward: AttendanceReward } | null {
  if (!canClaimAttendance(s, day)) return null;
  const i = s.attendance.dayIndex;
  const nuts = ATTENDANCE.nuts[i] ?? 0;
  let next: SaveData = {
    ...s,
    goldNuts: s.goldNuts + nuts,
    attendance: { lastDayKey: day, dayIndex: (i + 1) % ATTENDANCE.nuts.length },
  };
  let shards: AttendanceReward['shards'] = null;
  if (i === ATTENDANCE.nuts.length - 1) {
    // 영웅 등급 이상 해금 무기 중 하나 (없으면 아무 해금 무기)
    const all = unlockedWeapons(next);
    const epic = all.filter((w) => WEAPONS[w].rarity === 'epic' || WEAPONS[w].rarity === 'legendary');
    const pool = epic.length > 0 ? epic : all;
    const w = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
    if (w) {
      const c = next.cards[w];
      next = { ...next, cards: { ...next.cards, [w]: { ...c, shards: c.shards + ATTENDANCE.day7EpicShards } } };
      shards = { weapon: w, amount: ATTENDANCE.day7EpicShards };
    }
  }
  return { save: next, reward: { dayIndex: i, nuts, shards } };
}

// ── 일일 퀘스트 ──

export function questProgress(s: SaveData, day: string, id: DailyQuestId): { progress: number; claimed: boolean } {
  if (s.daily.dayKey !== day) return { progress: 0, claimed: false };
  return s.daily.quests[id] ?? { progress: 0, claimed: false };
}

/** 진행도 더하기 (날짜가 바뀌었으면 먼저 초기화). 목표치에서 멈춤 */
export function addQuestProgress(s: SaveData, day: string, add: Partial<Record<DailyQuestId, number>>): SaveData {
  const d = ensureDay(s, day);
  const quests = { ...d.daily.quests };
  let changed = false;
  for (const id of DAILY_QUEST_IDS) {
    const n = add[id] ?? 0;
    if (n <= 0) continue;
    const q = quests[id] ?? { progress: 0, claimed: false };
    const progress = Math.min(dailyQuestTarget(id), q.progress + n);
    if (progress !== q.progress) {
      quests[id] = { ...q, progress };
      changed = true;
    }
  }
  return changed ? { ...d, daily: { ...d.daily, quests } } : d;
}

export function canClaimQuest(s: SaveData, day: string, id: DailyQuestId): boolean {
  const q = questProgress(s, day, id);
  return !q.claimed && q.progress >= dailyQuestTarget(id);
}

export function claimQuest(s: SaveData, day: string, id: DailyQuestId): SaveData | null {
  if (!canClaimQuest(s, day, id)) return null;
  const d = ensureDay(s, day);
  const q = d.daily.quests[id];
  return {
    ...d,
    goldNuts: d.goldNuts + DAILY_QUEST.rewardEach,
    daily: { ...d.daily, quests: { ...d.daily.quests, [id]: { ...q, claimed: true } } },
  };
}

/** 4개를 모두 받았고 보너스는 아직 안 받았으면 true */
export function canClaimAllBonus(s: SaveData, day: string): boolean {
  if (s.daily.dayKey !== day || s.daily.allClaimed) return false;
  return DAILY_QUEST_IDS.every((id) => questProgress(s, day, id).claimed);
}

export function claimAllBonus(s: SaveData, day: string): SaveData | null {
  if (!canClaimAllBonus(s, day)) return null;
  return { ...s, goldNuts: s.goldNuts + DAILY_QUEST.allClearBonus, daily: { ...s.daily, allClaimed: true } };
}

// ── 업적 ──

export function achievementValue(s: SaveData, a: AchievementDef): number {
  switch (a.metric) {
    case 'clearedStage':
      return s.clearedStage;
    case 'perfectClears':
      return s.stats.perfectClears;
    case 'unlockedWeapons':
      return unlockedWeapons(s).length;
    case 'segmentsDestroyed':
      return s.stats.segmentsDestroyed;
    case 'maxCardLevel':
      return Math.max(1, ...Object.values(s.cards).map((c) => c.level));
  }
}

export function canClaimAchievement(s: SaveData, a: AchievementDef): boolean {
  return !s.achievements[a.id]?.claimed && achievementValue(s, a) >= a.target;
}

export function claimAchievement(s: SaveData, id: string): SaveData | null {
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (!a || !canClaimAchievement(s, a)) return null;
  return { ...s, goldNuts: s.goldNuts + a.nuts, achievements: { ...s.achievements, [id]: { claimed: true } } };
}

// ── 탭 빨간 점 ──

export function anyQuestClaimable(s: SaveData, day: string): boolean {
  return (
    canClaimAttendance(s, day) ||
    DAILY_QUEST_IDS.some((id) => canClaimQuest(s, day, id)) ||
    canClaimAllBonus(s, day) ||
    ACHIEVEMENTS.some((a) => canClaimAchievement(s, a))
  );
}

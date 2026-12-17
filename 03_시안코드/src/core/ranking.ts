/**
 * 그룹 랭킹 계산 (12-3장). 순수 함수.
 */
import { STAGE_FORMULA, WEEKLY_REWARD } from '../config/balance';
import { stageRecord, type SaveData } from './save';
import { weekKey } from './time';

export interface StageEntry {
  uid: string;
  nickname: string;
  clearedStage: number;
  /** 다음(도전 중인) 스테이지의 최고 생존 %. 50스테이지를 다 깼으면 100 */
  bestPercent: number;
  weapons: string[];
  /** 이 기록(클리어 스테이지 + %)에 처음 도달한 시각 */
  achievedAt: number;
}

export interface EndlessEntry {
  uid: string;
  nickname: string;
  score: number;
  updatedAt: number;
}

const MAX_STAGE = STAGE_FORMULA.stagesPerWorld * STAGE_FORMULA.worlds;

/** 클리어 스테이지 → 생존 % → 먼저 달성한 사람 */
export function sortStage(list: StageEntry[]): StageEntry[] {
  return [...list].sort(
    (a, b) => b.clearedStage - a.clearedStage || b.bestPercent - a.bestPercent || a.achievedAt - b.achievedAt,
  );
}

/** 점수 → 먼저 달성한 사람 */
export function sortEndless(list: EndlessEntry[]): EndlessEntry[] {
  return [...list].filter((e) => e.score > 0).sort((a, b) => b.score - a.score || a.updatedAt - b.updatedAt);
}

/** 1부터. 없으면 0 */
export function rankOf(sorted: { uid: string }[], uid: string): number {
  return sorted.findIndex((e) => e.uid === uid) + 1;
}

/** 내 저장 데이터로 진행 랭킹 항목 만들기. 기록이 그대로면 달성 시각·무기를 유지 */
export function stageEntryFromSave(
  s: SaveData,
  uid: string,
  nickname: string,
  weapons: string[],
  prev: StageEntry | null,
  now: number,
): StageEntry {
  const cleared = s.clearedStage;
  const bestPercent = cleared >= MAX_STAGE ? 100 : stageRecord(s, cleared + 1).bestPercent;
  const same = prev !== null && prev.clearedStage === cleared && prev.bestPercent === bestPercent;
  return {
    uid,
    nickname,
    clearedStage: cleared,
    bestPercent,
    weapons: same || weapons.length === 0 ? (prev?.weapons ?? weapons) : weapons,
    achievedAt: same ? prev.achievedAt : now,
  };
}

/** 내 항목을 바꿔 넣고 다시 정렬했을 때의 순위 */
export function rankWith<T extends { uid: string }>(list: T[], mine: T, sort: (l: T[]) => T[]): number {
  return rankOf(sort([...list.filter((e) => e.uid !== mine.uid), mine]), mine.uid);
}

/** 지난주 순위에 따른 황금 너트. 참가하지 않았으면(순위 0) 0 */
export function weeklyRewardNuts(rank: number): number {
  if (rank <= 0) return 0;
  return WEEKLY_REWARD.rankNuts[rank - 1] ?? WEEKLY_REWARD.participationNuts;
}

/** 지난주 키 */
export function previousWeekKey(nowMs: number): string {
  return weekKey(nowMs - 7 * 86400_000);
}

/** 이번 주 끝(다음 월요일 05:00)까지 남은 ms */
export function msUntilWeekEnd(nowMs: number): number {
  // 한 시간씩 앞으로 가며 주간 키가 바뀌는 지점을 찾고, 분 단위로 좁힌다
  const wk = weekKey(nowMs);
  let t = nowMs;
  while (weekKey(t + 3600_000) === wk) t += 3600_000;
  while (weekKey(t + 60_000) === wk) t += 60_000;
  return t + 60_000 - nowMs;
}

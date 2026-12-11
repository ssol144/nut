/**
 * 그룹 랭킹 (12-3장).
 *   groups/{groupId}/stageBoard/{uid}          진행 랭킹
 *   groups/{groupId}/endless_{weekKey}/{uid}   주간 무한 모드
 * 읽기는 1분 캐시 (12-6장). 판이 끝나면 내 기록을 올리고 순위 변화를 계산해 둔다 (결과 화면에서 보여줌).
 * 주간 보상은 서버 함수 없이: 새 주에 앱을 켜면 지난주 순위를 읽어 지급하고 weeklyRewardsClaimed에 기록.
 */
import { RANKING } from '../config/balance';
import {
  previousWeekKey,
  rankOf,
  rankWith,
  sortEndless,
  sortStage,
  stageEntryFromSave,
  weeklyRewardNuts,
  type EndlessEntry,
  type StageEntry,
} from '../core/ranking';
import { weekKey } from '../core/time';
import { now } from '../platform/clock';
import { getSave, updateSave } from '../platform/storage';
import { currentAccount } from './auth';
import { getDb, withTimeout } from './firebase';
import { cachedGroupInfo, cachedProfile } from './groups';


const T = 8000;
const fs = () => import('firebase/firestore');

interface Cache<E> {
  key: string;
  at: number;
  list: E[];
}
let stageCache: Cache<StageEntry> | null = null;
let endlessCache: Cache<EndlessEntry> | null = null;

/** 로그인했고 그룹에 있으면 [uid, groupId, 닉네임] */
function me(): { uid: string; groupId: string; nickname: string } | null {
  const acc = currentAccount();
  const p = cachedProfile();
  if (!acc || !p || p.uid !== acc.uid || !p.groupId || !p.nickname) return null;
  return { uid: acc.uid, groupId: p.groupId, nickname: p.nickname };
}

export function isRankingAvailable(): boolean {
  return me() !== null;
}

/** 그룹에서 나간 사람은 빼고, 표시 이름은 그룹 문서의 최신 닉네임으로 */
function onlyMembers<E extends { uid: string; nickname: string }>(groupId: string, list: E[]): E[] {
  const g = cachedGroupInfo();
  if (!g || g.id !== groupId) return list;
  return list.filter((e) => g.memberUids.includes(e.uid)).map((e) => ({ ...e, nickname: g.names[e.uid] ?? e.nickname }));
}

const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

export async function loadStageBoard(force = false): Promise<StageEntry[] | null> {
  const m0 = me();
  if (!m0) return null;
  const key = m0.groupId;
  if (!force && stageCache && stageCache.key === key && Date.now() - stageCache.at < RANKING.cacheMs) {
    return onlyMembers(key, stageCache.list);
  }
  const [db, m] = await Promise.all([getDb(), fs()]);
  const snap = await withTimeout(m.getDocs(m.collection(db, 'groups', key, 'stageBoard')), T);
  const list: StageEntry[] = snap.docs.map((d) => {
    const x = d.data();
    return {
      uid: d.id,
      nickname: String(x.nickname ?? ''),
      clearedStage: num(x.clearedStage),
      bestPercent: num(x.bestPercent),
      weapons: Array.isArray(x.weapons) ? x.weapons.map(String) : [],
      achievedAt: num(x.achievedAt),
    };
  });
  stageCache = { key, at: Date.now(), list };
  return onlyMembers(key, list);
}

export async function loadEndlessBoard(week = weekKey(now()), force = false): Promise<EndlessEntry[] | null> {
  const m0 = me();
  if (!m0) return null;
  const key = `${m0.groupId}/${week}`;
  if (!force && endlessCache && endlessCache.key === key && Date.now() - endlessCache.at < RANKING.cacheMs) {
    return onlyMembers(m0.groupId, endlessCache.list);
  }
  const [db, m] = await Promise.all([getDb(), fs()]);
  const snap = await withTimeout(m.getDocs(m.collection(db, 'groups', m0.groupId, `endless_${week}`)), T);
  const list: EndlessEntry[] = snap.docs.map((d) => {
    const x = d.data();
    return { uid: d.id, nickname: String(x.nickname ?? ''), score: num(x.score), updatedAt: num(x.updatedAt) };
  });
  endlessCache = { key, at: Date.now(), list };
  return onlyMembers(m0.groupId, list);
}

async function putStage(groupId: string, e: StageEntry): Promise<void> {
  const [db, m] = await Promise.all([getDb(), fs()]);
  const { uid, ...data } = e;
  await withTimeout(m.setDoc(m.doc(db, 'groups', groupId, 'stageBoard', uid), data), T);
  if (stageCache?.key === groupId) stageCache.list = [...stageCache.list.filter((x) => x.uid !== uid), e];
}

async function putEndless(groupId: string, week: string, e: EndlessEntry): Promise<void> {
  const [db, m] = await Promise.all([getDb(), fs()]);
  const { uid, ...data } = e;
  await withTimeout(m.setDoc(m.doc(db, 'groups', groupId, `endless_${week}`, uid), data), T);
  if (endlessCache?.key === `${groupId}/${week}`) endlessCache.list = [...endlessCache.list.filter((x) => x.uid !== uid), e];
}

const sameStage = (a: StageEntry, b: StageEntry) =>
  a.clearedStage === b.clearedStage &&
  a.bestPercent === b.bestPercent &&
  a.nickname === b.nickname &&
  a.achievedAt === b.achievedAt &&
  a.weapons.join() === b.weapons.join();

export interface RankChange {
  kind: 'stage' | 'endless';
  before: number;
  after: number;
}

let pending: Promise<RankChange | null> = Promise.resolve(null);

/** 마지막 판의 순위 변화 (결과 화면) */
export function pendingRankChange(): Promise<RankChange | null> {
  return pending;
}

/** 스테이지 판이 끝난 뒤 (저장 반영 후) */
export function submitStageRun(weapons: string[]): void {
  pending = (async (): Promise<RankChange | null> => {
    const m0 = me();
    if (!m0) return null;
    const list = (await loadStageBoard()) ?? [];
    const prev = list.find((e) => e.uid === m0.uid) ?? null;
    const entry = stageEntryFromSave(getSave(), m0.uid, m0.nickname, weapons, prev, now());
    const before = prev ? rankOf(sortStage(list), m0.uid) : 0;
    const after = rankWith(list, entry, sortStage);
    if (!prev || !sameStage(prev, entry)) await putStage(m0.groupId, entry);
    return { kind: 'stage', before, after };
  })().catch(() => null);
}

/** 무한 모드 판이 끝난 뒤 (저장 반영 후) */
export function submitEndlessRun(): void {
  pending = (async (): Promise<RankChange | null> => {
    const m0 = me();
    if (!m0) return null;
    const s = getSave();
    const week = weekKey(now());
    if (s.endless.weekKey !== week || s.endless.weekBest <= 0) return null;
    const list = (await loadEndlessBoard(week)) ?? [];
    const prev = list.find((e) => e.uid === m0.uid) ?? null;
    const sorted = sortEndless(list);
    const before = prev ? rankOf(sorted, m0.uid) : 0;
    if (prev && prev.score >= s.endless.weekBest) return { kind: 'endless', before, after: before };
    const entry: EndlessEntry = { uid: m0.uid, nickname: m0.nickname, score: s.endless.weekBest, updatedAt: now() };
    const after = rankWith(list, entry, sortEndless);
    await putEndless(m0.groupId, week, entry);
    return { kind: 'endless', before, after };
  })().catch(() => null);
}

let syncedGroup = '';

/** 로그인·그룹 참가 뒤 한 번: 내 랭킹 항목이 저장 데이터와 맞는지 확인하고 맞춘다 */
export async function syncMyBoardEntries(): Promise<void> {
  const m0 = me();
  if (!m0 || syncedGroup === m0.groupId) return;
  syncedGroup = m0.groupId;
  try {
    const list = (await loadStageBoard(true)) ?? [];
    const prev = list.find((e) => e.uid === m0.uid) ?? null;
    const entry = stageEntryFromSave(getSave(), m0.uid, m0.nickname, [], prev, now());
    if (!prev || !sameStage(prev, entry)) await putStage(m0.groupId, entry);
    const s = getSave();
    const week = weekKey(now());
    if (s.endless.weekKey === week && s.endless.weekBest > 0) {
      const el = (await loadEndlessBoard(week, true)) ?? [];
      const ep = el.find((e) => e.uid === m0.uid);
      if (!ep || ep.score < s.endless.weekBest || ep.nickname !== m0.nickname) {
        await putEndless(m0.groupId, week, {
          uid: m0.uid,
          nickname: m0.nickname,
          score: Math.max(ep?.score ?? 0, s.endless.weekBest),
          updatedAt: ep && ep.score >= s.endless.weekBest ? ep.updatedAt : now(),
        });
      }
    }
  } catch {
    syncedGroup = '';
  }
}

export interface WeeklyRewardResult {
  week: string;
  rank: number;
  nuts: number;
}

let weeklyChecking: Promise<WeeklyRewardResult | null> | null = null;

/**
 * 지난주 무한 모드 보상 (한 번만). 참가하지 않았으면 기록만 남기고 null.
 * 그룹이 없거나 오프라인이면 아무것도 하지 않음 (다음에 다시 시도).
 */
export function claimWeeklyReward(): Promise<WeeklyRewardResult | null> {
  weeklyChecking ??= (async (): Promise<WeeklyRewardResult | null> => {
    const m0 = me();
    if (!m0) return null;
    const week = previousWeekKey(now());
    if (getSave().weeklyRewardsClaimed.includes(week)) return null;
    const list = (await loadEndlessBoard(week, true)) ?? [];
    const rank = rankOf(sortEndless(list), m0.uid);
    const nuts = weeklyRewardNuts(rank);
    updateSave((s) =>
      s.weeklyRewardsClaimed.includes(week)
        ? s
        : {
            ...s,
            goldNuts: s.goldNuts + nuts,
            weeklyRewardsClaimed: [...s.weeklyRewardsClaimed, week].slice(-20),
          },
    );
    return nuts > 0 ? { week, rank, nuts } : null;
  })()
    .catch(() => null)
    .finally(() => {
      weeklyChecking = null;
    });
  return weeklyChecking;
}

/** 로그아웃·그룹 변경 때 */
export function clearRankingCache(): void {
  stageCache = null;
  endlessCache = null;
  syncedGroup = '';
}

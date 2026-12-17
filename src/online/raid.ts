/**
 * 공동 레이드 (13장).
 *   groups/{gid}/raids/{weekKey}             bossWorld, level, members, maxHp, damageTotal, createdAt
 *   groups/{gid}/raids/{weekKey}/hits/{uid}  nickname, damage, dayKey, triesToday, updatedAt
 * - 이번 주 레이드 문서는 그 주에 처음 레이드 화면을 연 그룹원이 만든다 (트랜잭션, 이미 있으면 그대로).
 * - 도전 1회는 전투를 시작할 때 쓴다 (트랜잭션). 판이 끝나면 피해를 그룹 합계와 내 기여도에 같이 더한다 (increment, 한 번에).
 * - 보상은 서버 함수 없이: 보스를 잡았거나 주가 끝난 뒤 레이드 화면·로비에서 계산해 받고 raidRewardsClaimed에 기록.
 */
import { ONLINE, RAID } from '../config/balance';
import { previousWeekKey } from '../core/ranking';
import {
  applyRaidReward,
  isRaidRewardReady,
  newRaid,
  raidRewardNuts,
  useTry,
  type RaidDoc,
  type RaidHit,
} from '../core/raid';
import { dayKey, weekKey } from '../core/time';
import { now } from '../platform/clock';
import { getSave, updateSave } from '../platform/storage';
import { currentAccount } from './auth';
import { getDb, withTimeout } from './firebase';
import { cachedGroupInfo, cachedProfile, loadGroup } from './groups';
import { loadStageBoard } from './leaderboard';

const T = ONLINE.requestTimeoutMs;
const fs = () => import('firebase/firestore');
const fail = (code: string) => Object.assign(new Error(code), { code });

export interface RaidState {
  raid: RaidDoc;
  hits: RaidHit[];
}

/** 로그인했고 그룹에 있으면 */
function me(): { uid: string; groupId: string; nickname: string } | null {
  const acc = currentAccount();
  const p = cachedProfile();
  if (!acc || !p || p.uid !== acc.uid || !p.groupId || !p.nickname) return null;
  return { uid: acc.uid, groupId: p.groupId, nickname: p.nickname };
}

export function isRaidAvailable(): boolean {
  return me() !== null;
}

const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

function toRaid(week: string, x: Record<string, unknown>): RaidDoc {
  return {
    week,
    bossWorld: Math.min(5, Math.max(1, Math.floor(num(x.bossWorld, 1)))),
    level: Math.max(1, Math.floor(num(x.level, 1))),
    members: Math.max(1, Math.floor(num(x.members, 1))),
    maxHp: num(x.maxHp, 1),
    damageTotal: num(x.damageTotal),
  };
}

function toHit(uid: string, x: Record<string, unknown>): RaidHit {
  return {
    uid,
    nickname: String(x.nickname ?? ''),
    damage: num(x.damage),
    dayKey: String(x.dayKey ?? ''),
    triesToday: Math.floor(num(x.triesToday)),
    updatedAt: num(x.updatedAt),
  };
}

/** 그룹에서 나간 사람은 빼고, 표시 이름은 그룹 문서의 최신 닉네임으로 */
function onlyMembers(groupId: string, list: RaidHit[]): RaidHit[] {
  const g = cachedGroupInfo();
  if (!g || g.id !== groupId) return list;
  return list.filter((e) => g.memberUids.includes(e.uid)).map((e) => ({ ...e, nickname: g.names[e.uid] ?? e.nickname }));
}

let cache: { key: string; at: number; state: RaidState } | null = null;

async function readRaid(groupId: string, week: string): Promise<RaidState | null> {
  const [db, m] = await Promise.all([getDb(), fs()]);
  const snap = await withTimeout(m.getDoc(m.doc(db, 'groups', groupId, 'raids', week)), T);
  if (!snap.exists()) return null;
  const hs = await withTimeout(m.getDocs(m.collection(db, 'groups', groupId, 'raids', week, 'hits')), T);
  return { raid: toRaid(week, snap.data()), hits: hs.docs.map((d) => toHit(d.id, d.data())) };
}

/** 이번 주 레이드 (없으면 만든다). 30초 캐시 */
export async function loadRaid(force = false): Promise<RaidState | null> {
  const m0 = me();
  if (!m0) return null;
  const week = weekKey(now());
  const key = `${m0.groupId}/${week}`;
  if (!force && cache && cache.key === key && Date.now() - cache.at < RAID.cacheMs) {
    return { ...cache.state, hits: onlyMembers(m0.groupId, cache.state.hits) };
  }
  let state = await readRaid(m0.groupId, week);
  if (!state) {
    await createRaid(m0.groupId, week);
    state = await readRaid(m0.groupId, week);
  }
  if (!state) throw fail('no-raid');
  cache = { key, at: Date.now(), state };
  return { ...state, hits: onlyMembers(m0.groupId, state.hits) };
}

/** 레이드 레벨은 그룹원 도전 스테이지 평균, 체력은 지금 인원 기준 */
async function createRaid(groupId: string, week: string): Promise<void> {
  const group = cachedGroupInfo()?.id === groupId ? cachedGroupInfo() : await loadGroup(groupId);
  const board = (await loadStageBoard(true)) ?? [];
  const myUid = currentAccount()?.uid;
  // 8-3 전체 그룹: 가입만 하고 안 하는 사람까지 세면 보스 체력이 너무 커지므로, 랭킹 기록이 있는 사람(+ 나)만 센다
  const members = (group?.memberUids ?? []).filter((uid) => uid === myUid || board.some((e) => e.uid === uid));
  const stages = members.map((uid) => board.find((e) => e.uid === uid)?.clearedStage ?? 0);
  // 내 랭킹 항목이 아직 안 올라갔어도 내 진행은 넣는다
  const mi = members.indexOf(myUid ?? '');
  if (mi >= 0) stages[mi] = Math.max(stages[mi], getSave().clearedStage);
  const r = newRaid(week, stages, Math.max(1, members.length));
  const [db, m] = await Promise.all([getDb(), fs()]);
  const ref = m.doc(db, 'groups', groupId, 'raids', week);
  await withTimeout(
    m.runTransaction(db, async (tx) => {
      const cur = await tx.get(ref);
      if (cur.exists()) return;
      tx.set(ref, {
        bossWorld: r.bossWorld,
        level: r.level,
        members: r.members,
        maxHp: r.maxHp,
        damageTotal: 0,
        createdAt: now(),
      });
    }),
    T,
  );
}

/** 이번 판 정보 (전투 화면에 넘김) */
export interface RaidRun {
  groupId: string;
  week: string;
  bossWorld: number;
  level: number;
  /** 시작할 때 보스 남은 체력 */
  bossHp: number;
  maxHp: number;
}

/**
 * 도전 1회를 쓰고 판 정보를 돌려준다.
 * 오류 code: no-tries(오늘 3회 다 씀) / killed(이미 처치) / timeout / Firebase 코드
 */
export async function startRaidTry(): Promise<RaidRun> {
  const m0 = me();
  if (!m0) throw fail('no-group');
  const week = weekKey(now());
  const today = dayKey(now());
  const [db, m] = await Promise.all([getDb(), fs()]);
  const raidRef = m.doc(db, 'groups', m0.groupId, 'raids', week);
  const hitRef = m.doc(db, 'groups', m0.groupId, 'raids', week, 'hits', m0.uid);
  const run = await withTimeout(
    m.runTransaction(db, async (tx) => {
      const rs = await tx.get(raidRef);
      if (!rs.exists()) throw fail('no-raid');
      const raid = toRaid(week, rs.data());
      if (raid.damageTotal >= raid.maxHp) throw fail('killed');
      const hs = await tx.get(hitRef);
      const hit = hs.exists() ? toHit(m0.uid, hs.data()) : null;
      const next = useTry(hit, today);
      if (!next) throw fail('no-tries');
      tx.set(hitRef, {
        nickname: m0.nickname,
        damage: hit?.damage ?? 0,
        dayKey: next.dayKey,
        triesToday: next.triesToday,
        updatedAt: hit?.updatedAt ?? now(),
      });
      return {
        groupId: m0.groupId,
        week,
        bossWorld: raid.bossWorld,
        level: raid.level,
        bossHp: raid.maxHp - raid.damageTotal,
        maxHp: raid.maxHp,
      } satisfies RaidRun;
    }),
    T,
  );
  cache = null;
  return run;
}

export interface RaidSubmitResult {
  /** 올린 뒤 그룹 합계·내 합계 (다시 읽은 값, 못 읽으면 계산값) */
  damageTotal: number;
  myTotal: number;
  maxHp: number;
  /** 기여도 순위 (1부터, 0 = 없음) */
  rank: number;
  killed: boolean;
}

let pending: Promise<RaidSubmitResult | null> = Promise.resolve(null);

/** 마지막 레이드 판의 결과 (결과 화면) */
export function pendingRaidResult(): Promise<RaidSubmitResult | null> {
  return pending;
}

/** 판이 끝나면: 피해를 그룹 합계와 내 기여도에 같이 더한다 */
export function submitRaidDamage(run: RaidRun, damage: number): void {
  const d = Math.max(0, Math.round(damage));
  pending = (async (): Promise<RaidSubmitResult | null> => {
    const m0 = me();
    if (!m0 || m0.groupId !== run.groupId) return null;
    const [db, m] = await Promise.all([getDb(), fs()]);
    if (d > 0) {
      const b = m.writeBatch(db);
      b.update(m.doc(db, 'groups', run.groupId, 'raids', run.week), { damageTotal: m.increment(d) });
      b.update(m.doc(db, 'groups', run.groupId, 'raids', run.week, 'hits', m0.uid), {
        damage: m.increment(d),
        updatedAt: now(),
      });
      await withTimeout(b.commit(), T);
    }
    cache = null;
    const st = await readRaid(run.groupId, run.week);
    if (!st) return null;
    const sorted = [...st.hits].filter((h) => h.damage > 0).sort((a, b) => b.damage - a.damage || a.updatedAt - b.updatedAt);
    const mine = st.hits.find((h) => h.uid === m0.uid);
    if (run.week === weekKey(now())) cache = { key: `${run.groupId}/${run.week}`, at: Date.now(), state: st };
    return {
      damageTotal: st.raid.damageTotal,
      myTotal: mine?.damage ?? d,
      maxHp: st.raid.maxHp,
      rank: sorted.findIndex((h) => h.uid === m0.uid) + 1,
      killed: st.raid.damageTotal >= st.raid.maxHp,
    };
  })().catch(() => null);
}

export interface RaidRewardResult {
  week: string;
  nuts: number;
  killed: boolean;
}

let claiming: Promise<RaidRewardResult | null> | null = null;

/**
 * 받을 레이드 보상이 있으면 받는다 (지난주, 또는 이번 주에 이미 처치).
 * 참가하지 않았으면 0으로 기록만. 그룹이 없거나 오프라인이면 다음에 다시 시도.
 */
export function claimRaidReward(): Promise<RaidRewardResult | null> {
  claiming ??= (async (): Promise<RaidRewardResult | null> => {
    const m0 = me();
    if (!m0) return null;
    const cur = weekKey(now());
    for (const week of [previousWeekKey(now()), cur]) {
      if (getSave().raidRewardsClaimed.includes(week)) continue;
      const st = week === cur ? await loadRaid() : await readRaid(m0.groupId, week);
      if (!st) {
        // 지난주에 레이드가 없었으면 받을 것도 없음
        if (week !== cur) updateSave((s) => applyRaidReward(s, week, 0));
        continue;
      }
      if (!isRaidRewardReady(st.raid, cur)) continue;
      const nuts = raidRewardNuts(st.raid, st.hits, m0.uid);
      updateSave((s) => applyRaidReward(s, week, nuts));
      if (nuts > 0) return { week, nuts, killed: st.raid.damageTotal >= st.raid.maxHp };
    }
    return null;
  })()
    .catch(() => null)
    .finally(() => {
      claiming = null;
    });
  return claiming;
}


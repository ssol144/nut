/**
 * 저장 데이터 구조 (11-1장)와 변환.
 * - 깨진 데이터, 모르는 값, 빠진 칸이 있어도 멈추지 않고 기본값으로 채운다.
 * - 구조가 바뀌면 version을 올리고 MIGRATIONS에 변환 함수를 추가한다.
 * localStorage 읽기·쓰기는 platform/storage.ts에서 한다.
 */
import { SAVE, STAGE_FORMULA } from '../config/balance';
import { ALL_WEAPONS, WEAPONS, type WeaponId } from '../config/weapons';

export interface StageRecord {
  bestPercent: number;
  /** 25%, 50%, 100% 상자를 받았는지 */
  chests: [boolean, boolean, boolean];
  firstClearClaimed: boolean;
}

export interface CardState {
  unlocked: boolean;
  level: number;
  shards: number;
}

export interface SaveData {
  version: number;
  updatedAt: number;
  clearedStage: number;
  stageRecords: Record<string, StageRecord>;
  coins: number;
  goldNuts: number;
  cards: Record<string, CardState>;
  daily: {
    dayKey: string;
    quests: Record<string, { progress: number; claimed: boolean }>;
    allClaimed: boolean;
    shopBought: string[];
  };
  attendance: { lastDayKey: string; dayIndex: number };
  achievements: Record<string, { claimed: boolean }>;
  stats: { segmentsDestroyed: number; perfectClears: number; runs: number; clears: number };
  endless: { bestScore: number; weekKey: string; weekBest: number };
  weeklyRewardsClaimed: string[];
  /** 보상 받은 레이드 주간 id (13장) */
  raidRewardsClaimed: string[];
  tutorialDone: boolean;
  settings: { speed2x: boolean; sound: boolean; music: boolean; vibration: boolean; lowSpec: boolean };
}

const MAX_STAGE = STAGE_FORMULA.stagesPerWorld * STAGE_FORMULA.worlds;

export function createDefaultSave(now = 0): SaveData {
  const cards: Record<string, CardState> = {};
  for (const w of ALL_WEAPONS) {
    cards[w] = { unlocked: WEAPONS[w].unlock.kind === 'default', level: 1, shards: 0 };
  }
  return {
    version: SAVE.version,
    updatedAt: now,
    clearedStage: 0,
    stageRecords: {},
    coins: 0,
    goldNuts: 0,
    cards,
    daily: { dayKey: '', quests: {}, allClaimed: false, shopBought: [] },
    attendance: { lastDayKey: '', dayIndex: 0 },
    achievements: {},
    stats: { segmentsDestroyed: 0, perfectClears: 0, runs: 0, clears: 0 },
    endless: { bestScore: 0, weekKey: '', weekBest: 0 },
    weeklyRewardsClaimed: [],
    raidRewardsClaimed: [],
    tutorialDone: false,
    settings: { speed2x: false, sound: true, music: true, vibration: true, lowSpec: false },
  };
}

// ── 값 다듬기 (깨진 데이터 방어) ──

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
function int(v: unknown, def: number, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return def;
  return Math.min(max, Math.max(min, Math.floor(v)));
}
function num(v: unknown, def: number, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return def;
  return Math.min(max, Math.max(min, v));
}
const bool = (v: unknown, def: boolean): boolean => (typeof v === 'boolean' ? v : def);
const str = (v: unknown, def: string): string => (typeof v === 'string' ? v : def);
const strArr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

function normalize(raw: Obj): SaveData {
  const d = createDefaultSave();
  const MC = SAVE.maxCurrency;
  d.updatedAt = int(raw.updatedAt, 0, 0, Number.MAX_SAFE_INTEGER);
  d.clearedStage = int(raw.clearedStage, 0, 0, MAX_STAGE);
  d.coins = int(raw.coins, 0, 0, MC);
  d.goldNuts = int(raw.goldNuts, 0, 0, MC);

  if (isObj(raw.stageRecords)) {
    for (const [k, r] of Object.entries(raw.stageRecords)) {
      const id = Number(k);
      if (!Number.isInteger(id) || id < 1 || id > MAX_STAGE || !isObj(r)) continue;
      const ch = Array.isArray(r.chests) ? r.chests : [];
      d.stageRecords[k] = {
        bestPercent: int(r.bestPercent, 0, 0, 100),
        chests: [bool(ch[0], false), bool(ch[1], false), bool(ch[2], false)],
        firstClearClaimed: bool(r.firstClearClaimed, false),
      };
    }
  }
  if (isObj(raw.cards)) {
    for (const w of ALL_WEAPONS) {
      const c = raw.cards[w];
      if (!isObj(c)) continue;
      d.cards[w] = {
        unlocked: bool(c.unlocked, d.cards[w].unlocked) || d.cards[w].unlocked,
        level: int(c.level, 1, 1, 999),
        shards: int(c.shards, 0, 0, MC),
      };
    }
  }
  if (isObj(raw.daily)) {
    const q: SaveData['daily']['quests'] = {};
    if (isObj(raw.daily.quests)) {
      for (const [k, v] of Object.entries(raw.daily.quests)) {
        if (isObj(v)) q[k] = { progress: int(v.progress, 0, 0, MC), claimed: bool(v.claimed, false) };
      }
    }
    d.daily = {
      dayKey: str(raw.daily.dayKey, ''),
      quests: q,
      allClaimed: bool(raw.daily.allClaimed, false),
      shopBought: strArr(raw.daily.shopBought),
    };
  }
  if (isObj(raw.attendance)) {
    d.attendance = { lastDayKey: str(raw.attendance.lastDayKey, ''), dayIndex: int(raw.attendance.dayIndex, 0, 0, 6) };
  }
  if (isObj(raw.achievements)) {
    for (const [k, v] of Object.entries(raw.achievements)) {
      if (isObj(v)) d.achievements[k] = { claimed: bool(v.claimed, false) };
    }
  }
  if (isObj(raw.stats)) {
    d.stats = {
      segmentsDestroyed: int(raw.stats.segmentsDestroyed, 0, 0, MC),
      perfectClears: int(raw.stats.perfectClears, 0, 0, MC),
      runs: int(raw.stats.runs, 0, 0, MC),
      clears: int(raw.stats.clears, 0, 0, MC),
    };
  }
  if (isObj(raw.endless)) {
    d.endless = {
      bestScore: num(raw.endless.bestScore, 0, 0, Number.MAX_SAFE_INTEGER),
      weekKey: str(raw.endless.weekKey, ''),
      weekBest: num(raw.endless.weekBest, 0, 0, Number.MAX_SAFE_INTEGER),
    };
  }
  d.weeklyRewardsClaimed = strArr(raw.weeklyRewardsClaimed);
  d.raidRewardsClaimed = strArr(raw.raidRewardsClaimed);
  d.tutorialDone = bool(raw.tutorialDone, false);
  if (isObj(raw.settings)) {
    const s = raw.settings;
    d.settings = {
      speed2x: bool(s.speed2x, false),
      sound: bool(s.sound, true),
      music: bool(s.music, true),
      vibration: bool(s.vibration, true),
      lowSpec: bool(s.lowSpec, false),
    };
  }
  return d;
}

/** 이전 버전 → 다음 버전 변환. 키 = 변환 전 버전 */
const MIGRATIONS: Record<number, (raw: Obj) => Obj> = {
  // 1 → 2: 레일건이 유도 미사일(관통)로 합쳐짐. 레일건 카드의 레벨·조각을 미사일 카드로 옮긴다 (레벨은 높은 쪽, 조각은 합침)
  1: (raw) => {
    if (!isObj(raw.cards) || !isObj(raw.cards.railgun)) return raw;
    const { railgun, ...rest } = raw.cards;
    const r = railgun as Obj;
    const m = isObj(rest.missile) ? rest.missile : {};
    const lvl = (c: Obj) => int(c.level, 1, 1, 999);
    const sh = (c: Obj) => int(c.shards, 0, 0, SAVE.maxCurrency);
    const missile = {
      unlocked: bool(m.unlocked, false) || bool(r.unlocked, false),
      level: Math.max(lvl(m), lvl(r)),
      shards: Math.min(SAVE.maxCurrency, sh(m) + sh(r)),
    };
    return { ...raw, cards: { ...rest, missile } };
  },
};

/** 어떤 값이 들어와도 쓸 수 있는 저장 데이터를 돌려준다 */
export function parseSave(input: unknown): SaveData {
  let raw: unknown = input;
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input);
    } catch {
      return createDefaultSave();
    }
  }
  if (!isObj(raw)) return createDefaultSave();
  let v = int(raw.version, SAVE.version, 0, Number.MAX_SAFE_INTEGER);
  let cur: Obj = raw;
  while (v < SAVE.version) {
    const m = MIGRATIONS[v];
    if (m) cur = m(cur);
    v++;
  }
  return normalize(cur);
}

export function serializeSave(s: SaveData): string {
  return JSON.stringify(s);
}

export function isUnlocked(s: SaveData, w: WeaponId): boolean {
  return s.cards[w]?.unlocked === true;
}

export function unlockedWeapons(s: SaveData): WeaponId[] {
  return ALL_WEAPONS.filter((w) => isUnlocked(s, w));
}

export function stageRecord(s: SaveData, stage: number): StageRecord {
  return s.stageRecords[String(stage)] ?? { bestPercent: 0, chests: [false, false, false], firstClearClaimed: false };
}

/** 도전할 수 있는 가장 높은 스테이지 (클리어한 다음 스테이지까지) */
export function maxPlayableStage(s: SaveData): number {
  return Math.min(MAX_STAGE, s.clearedStage + 1);
}

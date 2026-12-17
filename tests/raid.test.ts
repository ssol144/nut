import { describe, expect, it } from 'vitest';
import { RAID } from '../src/config/balance';
import { baseHp } from '../src/config/stages';
import { buildLayout } from '../src/core/layouts';
import {
  applyRaidReward,
  applyRaidRunLocal,
  expectedRunDamage,
  isRaidKilled,
  isRaidRewardReady,
  newRaid,
  raidBossWorld,
  raidLevel,
  raidMaxHp,
  raidRatio,
  raidRemainingHp,
  raidRewardNuts,
  raidEscortGrowth,
  raidEscortHp,
  raidPathVariant,
  raidSegments,
  raidStageDef,
  sortHits,
  triesLeft,
  useTry,
  type RaidDoc,
  type RaidHit,
} from '../src/core/raid';
import { createDefaultSave } from '../src/core/save';

const hit = (uid: string, damage: number, updatedAt = 0): RaidHit => ({
  uid,
  nickname: uid,
  damage,
  dayKey: '2026-12-14',
  triesToday: 1,
  updatedAt,
});
const raid = (damageTotal: number, week = '2026-W51'): RaidDoc => ({
  week,
  bossWorld: 1,
  level: 10,
  members: 6,
  maxHp: 1000,
  damageTotal,
});

describe('보스와 체력', () => {
  it('보스는 주마다 5종을 순환한다', () => {
    const ws = ['2026-W51', '2026-W52', '2026-W53', '2027-W01', '2027-W02'].map(raidBossWorld);
    expect(new Set(ws).size).toBe(5);
    expect(ws.every((w) => w >= 1 && w <= 5)).toBe(true);
    expect(raidBossWorld('이상한 값')).toBe(1);
  });

  it('레이드 레벨 = 도전 스테이지(클리어 + 1) 평균, 1~50', () => {
    expect(raidLevel([])).toBe(1);
    expect(raidLevel([0, 0])).toBe(1);
    expect(raidLevel([9, 19])).toBe(15);
    expect(raidLevel([50, 50])).toBe(50);
  });

  it('보스 체력 = 예상 1판 데미지 × 인원 × 3회 × 4일', () => {
    expect(raidMaxHp(10, 6)).toBe(Math.round(expectedRunDamage(10) * 6 * 3 * 4));
    expect(expectedRunDamage(10)).toBeCloseTo(baseHp(10) * RAID.expectedDamageMulByWorld[0]);
    expect(expectedRunDamage(31)).toBeCloseTo(baseHp(31) * RAID.expectedDamageMulByWorld[3]);
    expect(raidMaxHp(10, 0)).toBe(raidMaxHp(10, 1));
  });

  it('새 레이드는 피해 0에서 시작', () => {
    const r = newRaid('2026-W51', [9, 9, 9], 3);
    expect(r).toMatchObject({ week: '2026-W51', level: 10, members: 3, damageTotal: 0 });
    expect(r.maxHp).toBe(raidMaxHp(10, 3));
  });

  it('비율·처치·남은 체력', () => {
    expect(raidRatio(raid(250))).toBe(0.25);
    expect(raidRatio(raid(5000))).toBe(1);
    expect(isRaidKilled(raid(999))).toBe(false);
    expect(isRaidKilled(raid(1000))).toBe(true);
    expect(raidRemainingHp(raid(1200))).toBe(0);
  });
});

describe('하루 도전 횟수', () => {
  const today = '2026-12-14';
  it('처음이거나 날이 바뀌면 3회', () => {
    expect(triesLeft(null, today)).toBe(3);
    expect(triesLeft({ dayKey: '2026-12-13', triesToday: 3 }, today)).toBe(3);
  });
  it('쓰면 줄고 3회를 다 쓰면 더 못 쓴다', () => {
    let h = useTry(null, today)!;
    expect(h).toEqual({ dayKey: today, triesToday: 1 });
    h = useTry(h, today)!;
    h = useTry(h, today)!;
    expect(h.triesToday).toBe(3);
    expect(triesLeft(h, today)).toBe(0);
    expect(useTry(h, today)).toBeNull();
    expect(useTry(h, '2026-12-15')).toEqual({ dayKey: '2026-12-15', triesToday: 1 });
  });
});

describe('보상', () => {
  const hits = [hit('a', 500, 1), hit('b', 300, 2), hit('c', 300, 1), hit('d', 100), hit('e', 0)];

  it('기여도 순: 피해 → 먼저 넣은 사람, 0은 빠짐', () => {
    expect(sortHits(hits).map((h) => h.uid)).toEqual(['a', 'c', 'b', 'd']);
  });

  it('처치: 전원 200 + 1~3위 150/100/70, 참가 안 한 사람 0', () => {
    const r = raid(1000);
    expect(raidRewardNuts(r, hits, 'a')).toBe(350);
    expect(raidRewardNuts(r, hits, 'c')).toBe(300);
    expect(raidRewardNuts(r, hits, 'b')).toBe(270);
    expect(raidRewardNuts(r, hits, 'd')).toBe(200);
    expect(raidRewardNuts(r, hits, 'e')).toBe(0);
    expect(raidRewardNuts(r, hits, 'x')).toBe(0);
  });

  it('못 잡으면 깎은 비율만큼 (70% → 200은 140)', () => {
    const r = raid(700);
    expect(raidRewardNuts(r, hits, 'd')).toBe(140);
    expect(raidRewardNuts(r, hits, 'a')).toBe(245);
  });

  it('받을 수 있는 때: 처치했거나 그 주가 끝남', () => {
    expect(isRaidRewardReady(raid(500, '2026-W51'), '2026-W51')).toBe(false);
    expect(isRaidRewardReady(raid(1000, '2026-W51'), '2026-W51')).toBe(true);
    expect(isRaidRewardReady(raid(500, '2026-W51'), '2026-W52')).toBe(true);
    expect(isRaidRewardReady(raid(500, '2026-W52'), '2027-W01')).toBe(true);
  });

  it('한 주에 한 번만 받는다', () => {
    let s = createDefaultSave();
    s = applyRaidReward(s, '2026-W51', 140);
    s = applyRaidReward(s, '2026-W51', 140);
    expect(s.goldNuts).toBe(140);
    expect(s.raidRewardsClaimed).toEqual(['2026-W51']);
  });
});

describe('레이드 전투', () => {
  it('맨 앞은 보스(남은 그룹 체력), 뒤는 호위칸, 12칸마다 보급 상자', () => {
    const segs = raidSegments(0, 30, 10, 123456);
    expect(segs[0]).toEqual({ type: 'boss', hp: 123456 });
    expect(segs[12].type).toBe('supply');
    expect(segs[5]).toEqual({ type: 'normal', hp: Math.round(baseHp(10) * RAID.escortHpMul) });
    // 뒤에 붙이는 칸에는 보스가 없다
    expect(raidSegments(40, 15, 10, 0).every((s) => s.type !== 'boss')).toBe(true);
  });

  it('호위칸 체력은 시간에 따라 오른다 (판 시작 = 기본, 15초마다 ×1.25)', () => {
    expect(raidEscortGrowth(0)).toBe(1);
    expect(raidEscortGrowth(RAID.escortGrowEvery)).toBeCloseTo(RAID.escortGrowMul);
    expect(raidEscortGrowth(RAID.escortGrowEvery * 2)).toBeCloseTo(RAID.escortGrowMul ** 2);
    expect(raidEscortHp(10, 30)).toBe(Math.round(baseHp(10) * RAID.escortHpMul * RAID.escortGrowMul ** 2));
    expect(raidSegments(40, 3, 10, 0, 15).every((s) => s.hp === raidEscortHp(10, 15))).toBe(true);
  });

  it('경로는 가로 지그재그 고정, 보스 월드마다 시작 쪽이 번갈아 바뀜', () => {
    expect(raidPathVariant(1)).toBe('rowsLeft');
    expect(raidPathVariant(2)).toBe('rowsRight');
    expect(raidPathVariant(5)).toBe('rowsLeft');
    const r = { bossWorld: 3, level: 25 };
    expect(buildLayout(raidStageDef(r, 1), raidPathVariant(3)).variant).toBe('rowsLeft');
  });

  it('배치는 항상 하단형', () => {
    for (let w = 1; w <= 5; w++) {
      for (const level of [1, 5, 10, 25, 50]) {
        const def = raidStageDef({ bossWorld: w, level }, 1000);
        expect(buildLayout(def).kind).toBe('bottom');
        expect(def.world).toBe(Math.ceil(level / 10));
      }
    }
  });

  it('판 결과: 통계와 일일 퀘스트(보스 또는 무한 모드)', () => {
    const s = applyRaidRunLocal(createDefaultSave(), 40, new Date(2026, 11, 14, 12).getTime());
    expect(s.stats.runs).toBe(1);
    expect(s.stats.segmentsDestroyed).toBe(40);
    expect(s.daily.quests.bossOrEndless1?.progress).toBe(1);
  });
});

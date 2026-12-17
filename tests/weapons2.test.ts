import { describe, expect, it } from 'vitest';
import { BLACKHOLE, BLADE, GACHA, ORBITAL } from '../src/config/balance';
import { ALL_WEAPONS, WEAPONS } from '../src/config/weapons';
import { Chain } from '../src/core/chain';
import { densestPoint, pickGachaEffect } from '../src/core/combat';
import { applyEndlessResult } from '../src/core/endless';
import { applyUnlocks } from '../src/core/progression';
import { createDefaultSave, parseSave, unlockedWeapons } from '../src/core/save';
import { applyCard, cardEffect, cardPool, computeStats, newBuild, type CardId } from '../src/core/upgrades';

describe('2차 무기 (7-1)', () => {
  it('블레이드는 월드 4, 랜덤 보급은 월드 5 클리어 때 열린다', () => {
    expect(WEAPONS.blade.unlock).toEqual({ kind: 'world', world: 4 });
    expect(WEAPONS.gacha.unlock).toEqual({ kind: 'world', world: 5 });
    const at39 = applyUnlocks({ ...createDefaultSave(), clearedStage: 39 }).save;
    expect(unlockedWeapons(at39)).not.toContain('blade');
    const at40 = applyUnlocks({ ...createDefaultSave(), clearedStage: 40 });
    expect(at40.unlocked).toContain('blade');
    expect(unlockedWeapons(at40.save)).not.toContain('gacha');
    const at50 = applyUnlocks({ ...createDefaultSave(), clearedStage: 50 }).save;
    expect(unlockedWeapons(at50)).toEqual(expect.arrayContaining(['blade', 'gacha']));
  });

  it('예전 저장(새 무기 카드 없음)을 읽어도 새 카드가 잠긴 채로 생긴다', () => {
    const old = createDefaultSave() as unknown as { cards: Record<string, unknown> };
    delete old.cards.blade;
    delete old.cards.gacha;
    const s = parseSave(JSON.parse(JSON.stringify(old)));
    expect(s.cards.blade).toEqual({ unlocked: false, level: 1, shards: 0 });
    expect(s.cards.gacha).toEqual({ unlocked: false, level: 1, shards: 0 });
    expect(Object.keys(s.cards)).toHaveLength(ALL_WEAPONS.length);
  });

  it('새 무기를 얻으면 강화 카드가 풀에 들어온다', () => {
    const pool0 = cardPool(newBuild(), ALL_WEAPONS);
    expect(pool0).toContain('new:blade');
    expect(pool0).not.toContain('blade.angle');
    const b = applyCard(applyCard(newBuild(), 'new:blade'), 'new:gacha');
    const pool = cardPool(b, ALL_WEAPONS);
    expect(pool).toContain('blade.angle');
    expect(pool).toContain('gacha.interval');
  });

  it('블레이드 각도 120° → 강화마다 +30° (최대 3단계)', () => {
    let b = applyCard(newBuild(), 'new:blade');
    expect(computeStats(b).blade.angle).toBe(BLADE.angle);
    expect(cardEffect(b, 'blade.angle')).toMatchObject({ from: 120, to: 150 });
    for (let i = 0; i < 5; i++) b = applyCard(b, 'blade.angle' as CardId);
    expect(computeStats(b).blade.angle).toBe(210);
  });

  it('랜덤 보급 주기 8초 → 강화마다 −15% (최대 3단계, 4.4초)', () => {
    let b = applyCard(newBuild(), 'new:gacha');
    expect(computeStats(b).gacha.interval).toBeCloseTo(GACHA.interval);
    expect(cardEffect(b, 'gacha.interval')).toMatchObject({ from: 8, to: 6.8, unit: 'seconds' });
    for (let i = 0; i < 5; i++) b = applyCard(b, 'gacha.interval' as CardId);
    expect(computeStats(b).gacha.interval).toBeCloseTo(4.4);
    // 연사 강화도 주기를 줄인다
    const fast = applyCard(b, 'common.rate');
    expect(computeStats(fast).gacha.interval).toBeLessThan(4.4);
  });

  it('랜덤 보급 효과는 4가지가 같은 비율로 나온다', () => {
    const count = [0, 0, 0, 0];
    for (let i = 0; i < 1000; i++) count[pickGachaEffect((i + 0.5) / 1000)]++;
    expect(count).toEqual([250, 250, 250, 250]);
    expect(pickGachaEffect(1)).toBe(3);
    expect(pickGachaEffect(0, [0, 0, 1, 0])).toBe(2);
  });

  it('열차 정지: 정해진 시간 동안 앞 칸이 움직이지 않는다', () => {
    const chain = new Chain([{ type: 'head', hp: 10 }, { type: 'normal', hp: 5 }], { spacing: 50, catchUpPull: 8, catchUpMinExtra: 20, startDistance: 100 });
    const front = chain.front()!;
    const d0 = front.d;
    chain.freeze(2);
    chain.update(1, 100);
    expect(front.d).toBe(d0);
    chain.update(1, 100);
    expect(front.d).toBe(d0);
    chain.update(1, 100);
    expect(front.d).toBeGreaterThan(d0);
  });
});

describe('2차 무기 (7-2)', () => {
  it('궤도 폭격은 50스테이지 클리어, 블랙홀은 무한 모드 점수 기준으로 열린다', () => {
    expect(WEAPONS.orbital).toMatchObject({ rarity: 'legendary', unlock: { kind: 'stage', stage: 50 } });
    expect(WEAPONS.blackhole).toMatchObject({ rarity: 'legendary', unlock: { kind: 'endless' } });
    const at50 = applyUnlocks({ ...createDefaultSave(), clearedStage: 50 }).save;
    expect(unlockedWeapons(at50)).toContain('orbital');
    expect(unlockedWeapons(at50)).not.toContain('blackhole');
    const need = Math.max(1, BLACKHOLE.unlockScore);
    const low = applyUnlocks({ ...at50, endless: { ...at50.endless, bestScore: need - 1 } }).save;
    expect(unlockedWeapons(low)).not.toContain('blackhole');
    const ok = applyUnlocks({ ...at50, endless: { ...at50.endless, bestScore: need } }).save;
    expect(unlockedWeapons(ok)).toContain('blackhole');
  });

  it('무한 모드 결과에서 기준을 넘으면 블랙홀이 열리고 결과에 표시된다', () => {
    const at50 = applyUnlocks({ ...createDefaultSave(), clearedStage: 50 }).save;
    const r = applyEndlessResult(at50, { score: Math.max(1, BLACKHOLE.unlockScore), destroyed: 10 }, Date.UTC(2026, 11, 17));
    expect(r.rewards.unlocked).toEqual(['blackhole']);
    expect(r.save.cards.blackhole.unlocked).toBe(true);
    const again = applyEndlessResult(r.save, { score: 1, destroyed: 1 }, Date.UTC(2026, 11, 17));
    expect(again.rewards.unlocked).toEqual([]);
  });

  it('궤도 폭격 주기 12초 → 강화마다 −1.5초, 블랙홀 유지 2.5초 → +0.5초', () => {
    let b = applyCard(applyCard(newBuild(), 'new:orbital'), 'new:blackhole');
    expect(computeStats(b).orbital.interval).toBeCloseTo(ORBITAL.interval);
    expect(cardEffect(b, 'orbital.interval')).toMatchObject({ from: 12, to: 10.5 });
    expect(cardEffect(b, 'blackhole.duration')).toMatchObject({ from: 2.5, to: 3 });
    for (let i = 0; i < 5; i++) b = applyCard(applyCard(b, 'orbital.interval' as CardId), 'blackhole.duration' as CardId);
    expect(computeStats(b).orbital.interval).toBeCloseTo(7.5);
    expect(computeStats(b).blackhole.duration).toBeCloseTo(4);
  });

  it('블랙홀은 칸이 가장 많이 모인 칸 위치에 생긴다', () => {
    const ts = [
      { x: 0, y: 0, r: 10 },
      { x: 500, y: 500, r: 10 },
      { x: 540, y: 500, r: 10 },
      { x: 520, y: 540, r: 10 },
    ];
    const p = densestPoint(ts, 120);
    expect(p.x).toBeGreaterThanOrEqual(500);
    expect(densestPoint([], 120)).toEqual({ x: 0, y: 0 });
  });

  it('카드 화면 무기는 11종', () => {
    expect(ALL_WEAPONS).toHaveLength(11);
  });
});

import { describe, expect, it } from 'vitest';
import { circlesOverlap, computeDamage, findHit, findInRadius, findNearest, rollDamage } from '../src/core/combat';

describe('combat', () => {
  it('원 충돌', () => {
    expect(circlesOverlap({ x: 0, y: 0, r: 5 }, { x: 10, y: 0, r: 5 })).toBe(true);
    expect(circlesOverlap({ x: 0, y: 0, r: 5 }, { x: 10.1, y: 0, r: 5 })).toBe(false);
  });

  it('겹치는 것 중 가장 가까운 목표를 고른다', () => {
    const targets = [
      { x: 0, y: 20, r: 25 },
      { x: 0, y: 5, r: 25 },
      { x: 200, y: 0, r: 25 },
    ];
    expect(findHit({ x: 0, y: 0, r: 5 }, targets)).toBe(1);
    expect(findHit({ x: 100, y: 0, r: 5 }, targets)).toBe(-1);
  });

  it('피해 계산', () => {
    expect(computeDamage(3)).toBe(3);
    expect(computeDamage(3, 1.2)).toBeCloseTo(3.6);
    expect(computeDamage(3, -1)).toBe(0);
  });
});

describe('combat 추가', () => {
  it('치명타', () => {
    expect(rollDamage(3, 1.5, 0, 2, () => 0)).toEqual({ amount: 4.5, crit: false });
    expect(rollDamage(3, 1.5, 0.1, 2, () => 0.05)).toEqual({ amount: 9, crit: true });
    expect(rollDamage(3, 1, 0.1, 2, () => 0.5).crit).toBe(false);
  });

  it('가장 가까운 목표 (범위·제외 반영)', () => {
    const t = [
      { x: 0, y: 0, r: 10 },
      { x: 50, y: 0, r: 10 },
      { x: 120, y: 0, r: 10 },
    ];
    expect(findNearest(0, 0, t, 200, new Set([0]))).toBe(1);
    expect(findNearest(0, 0, t, 40, new Set([0]))).toBe(-1);
    expect(findNearest(100, 0, t, 200)).toBe(2);
  });

  it('반경 안 목표', () => {
    const t = [
      { x: 0, y: 0, r: 10 },
      { x: 95, y: 0, r: 10 },
      { x: 200, y: 0, r: 10 },
    ];
    expect(findInRadius(0, 0, 90, t)).toEqual([0, 1]);
  });
});

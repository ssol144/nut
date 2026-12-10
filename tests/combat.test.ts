import { describe, expect, it } from 'vitest';
import { circlesOverlap, computeDamage, findHit } from '../src/core/combat';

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

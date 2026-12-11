import { describe, expect, it } from 'vitest';
import { baseHp, buildStage, segmentCount, stageSpeed } from '../src/config/stages';

describe('stages', () => {
  it('마디 수: 30 + 2×(n−1), 최대 90', () => {
    expect(segmentCount(1)).toBe(30);
    expect(segmentCount(10)).toBe(48);
    expect(segmentCount(31)).toBe(90);
    expect(segmentCount(50)).toBe(90);
  });

  it('기본 체력과 속도', () => {
    expect(baseHp(1)).toBe(10);
    expect(baseHp(2)).toBeCloseTo(10.43);
    expect(baseHp(2, 1.12)).toBeCloseTo(11.2);
    expect(stageSpeed(1)).toBeCloseTo(40.8);
    expect(stageSpeed(50)).toBeCloseTo(80);
  });

  it('스테이지 1: 머리 80, 첫 마디 11(10.5 반올림), 마지막 마디 25', () => {
    const s = buildStage(1);
    expect(s.segments).toHaveLength(30);
    expect(s.segments[0]).toEqual({ type: 'head', hp: 80 });
    expect(s.segments[1].hp).toBe(11);
    expect(s.segments[29].hp).toBe(Math.round(10 * (1 + 0.05 * 29)));
    expect(s.world).toBe(1);
    expect(s.isBoss).toBe(false);
  });

  it('10번째 스테이지는 보스, 보급 상자는 12번째마다 (옵션)', () => {
    const s = buildStage(10, { withSupply: true });
    expect(s.isBoss).toBe(true);
    expect(s.segments[0].type).toBe('boss');
    expect(s.segments[12].type).toBe('supply');
    expect(s.segments[24].type).toBe('supply');
    expect(s.segments[13].type).toBe('normal');
    expect(buildStage(11).world).toBe(2);
    expect(buildStage(11).indexInWorld).toBe(1);
  });
});

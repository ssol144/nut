import { describe, expect, it } from 'vitest';
import { baseHp, buildStage, segmentCount, stageSpeed } from '../src/config/stages';

describe('stages', () => {
  it('마디 수: 30 + 2×(n−1), 최대 90', () => {
    // 월드 1은 칸 수 ×1.2 (8-3 WORLD_TUNE)
    expect(segmentCount(1)).toBe(36);
    expect(segmentCount(10)).toBe(58);
    expect(segmentCount(11)).toBe(50);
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

  it('월드 3 보정: 체력 ×1.3, 세로 지그재그 판(3-3·3-9)은 그대로', () => {
    expect(buildStage(21).segments[0].hp).toBe(Math.round(baseHp(21) * 1.3 * 8));
    expect(buildStage(24).segments[0].hp).toBe(Math.round(baseHp(24) * 1.3 * 8));
    expect(buildStage(23).segments[0].hp).toBe(Math.round(baseHp(23) * 8));
    expect(buildStage(29).segments[0].hp).toBe(Math.round(baseHp(29) * 8));
    // 월드 2·4는 그대로
    expect(buildStage(19).segments[0].hp).toBe(Math.round(baseHp(19) * 8));
    expect(buildStage(31).segments[0].hp).toBe(Math.round(baseHp(31) * 8));
  });

  it('스테이지 1 (월드 1 보정: 체력 ×1.5, 칸 ×1.2, 속도 ×1.3): 머리 120, 첫 마디 16(15.75 반올림)', () => {
    const s = buildStage(1);
    expect(s.segments).toHaveLength(36);
    expect(s.segments[0]).toEqual({ type: 'head', hp: 120 });
    expect(s.segments[1].hp).toBe(16);
    expect(s.segments[35].hp).toBe(Math.round(15 * (1 + 0.05 * 35)));
    expect(s.speed).toBeCloseTo(40.8 * 1.3);
    // 월드 2부터는 보정 없음
    expect(buildStage(11).speed).toBeCloseTo(stageSpeed(11));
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

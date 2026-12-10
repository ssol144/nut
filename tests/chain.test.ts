import { describe, expect, it } from 'vitest';
import { Chain } from '../src/core/chain';
import type { SegmentSpec } from '../src/config/stages';

const specs = (n: number): SegmentSpec[] =>
  Array.from({ length: n }, (_, i) => ({ type: i === 0 ? 'head' : 'normal', hp: 10 }));

const make = (n = 5) => new Chain(specs(n), { spacing: 50, catchUpMultiplier: 3, startDistance: 1000 });

describe('Chain', () => {
  it('시작 위치는 간격만큼 뒤로 늘어선다', () => {
    const c = make();
    expect(c.segments.map((s) => s.d)).toEqual([1000, 950, 900, 850, 800]);
  });

  it('모든 마디가 같은 속도로 전진하고 간격을 유지한다', () => {
    const c = make();
    for (let i = 0; i < 100; i++) c.update(0.1, 40);
    expect(c.segments[0].d).toBeCloseTo(1400);
    for (let i = 1; i < 5; i++) expect(c.segments[i - 1].d - c.segments[i].d).toBeCloseTo(50);
  });

  it('중간 마디가 파괴되면 뒤 마디가 3배 속도로 따라잡는다', () => {
    const c = make();
    c.damage(c.segments[2], 999);
    expect(c.segments[2].alive).toBe(false);
    // 빈자리: 1번(950)과 3번(850) 사이 100
    c.update(1, 10); // 앞: +10, 뒤: +30
    expect(c.segments[1].d).toBeCloseTo(960);
    expect(c.segments[3].d).toBeCloseTo(880);
    expect(c.segments[4].d).toBeCloseTo(830); // 3번 바로 뒤라 간격 유지
  });

  it('따라잡을 때 기본 간격보다 가까워지지 않는다', () => {
    const c = make();
    c.damage(c.segments[2], 999);
    for (let i = 0; i < 50; i++) c.update(0.2, 10);
    expect(c.segments[1].d - c.segments[3].d).toBeCloseTo(50);
    expect(c.segments[3].d - c.segments[4].d).toBeCloseTo(50);
  });

  it('머리가 파괴되면 다음 마디가 맨 앞이 되어 기본 속도로 진행', () => {
    const c = make();
    c.damage(c.segments[0], 999);
    expect(c.front()?.index).toBe(1);
    c.update(1, 10);
    expect(c.segments[1].d).toBeCloseTo(960);
  });

  it('피해, 진행률, 클리어', () => {
    const c = make(4);
    expect(c.damage(c.segments[1], 4)).toBe(false);
    expect(c.segments[1].hp).toBe(6);
    expect(c.damage(c.segments[1], 6)).toBe(true);
    expect(c.damage(c.segments[1], 6)).toBe(false); // 이미 파괴됨
    expect(c.progressPercent()).toBe(25);
    for (const s of c.segments) c.damage(s, 999);
    expect(c.isCleared()).toBe(true);
    expect(c.progressPercent()).toBe(100);
  });

  it('맨 앞 마디가 경로 끝에 닿으면 돌파', () => {
    const c = make();
    expect(c.hasBreached(1100)).toBe(false);
    c.update(3, 40);
    expect(c.hasBreached(1100)).toBe(true);
  });
});

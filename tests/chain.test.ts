import { describe, expect, it } from 'vitest';
import { Chain } from '../src/core/chain';
import type { SegmentSpec } from '../src/config/stages';

const specs = (n: number): SegmentSpec[] =>
  Array.from({ length: n }, (_, i) => ({ type: i === 0 ? 'head' : 'normal', hp: 10 }));

const make = (n = 5) =>
  new Chain(specs(n), { spacing: 50, catchUpPull: 10, catchUpMinExtra: 60, startDistance: 1000 });

/** 작은 시간 단위로 t초 진행 */
const run = (c: Chain, t: number, speed: number, dt = 1 / 60) => {
  for (let x = 0; x < t - 1e-9; x += dt) c.update(dt, speed);
};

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

  it('중간 마디가 파괴되면 앞쪽 몸이 뒤로 물러나 붙는다 (뒤 칸은 그대로 진행)', () => {
    const c = make();
    c.damage(c.segments[2], 999);
    // 빈자리: 1번(950)과 3번(850) 사이 100 → 초과 50
    c.update(1 / 60, 40);
    // 뒤 칸(3·4번)은 기본 속도만큼만 전진
    expect(c.segments[3].d - 850).toBeCloseTo(40 / 60, 5);
    // 앞 칸(0·1번)은 함께 물러남: 전진 40/60 − (10 × 50 + 60)/60
    const back = (10 * 50 + 60) / 60;
    expect(c.segments[1].d - 950).toBeCloseTo(40 / 60 - back, 5);
    expect(c.segments[0].d - 1000).toBeCloseTo(40 / 60 - back, 5);
    run(c, 0.3, 40);
    expect(c.segments[1].d - c.segments[3].d).toBeCloseTo(50, 5);
    expect(c.segments[0].d - c.segments[1].d).toBeCloseTo(50, 5);
    // 맨 앞은 0.3초 + 1프레임 전진분에서 빈자리 1칸(50)만큼 뒤로
    expect(c.segments[0].d).toBeCloseTo(1000 + 40 * (0.3 + 1 / 60) - 50, 1);
  });

  it('1칸 빈자리는 0.25초 안에 메워진다 (돌진 중에도)', () => {
    for (const speed of [40, 40 * 3.7]) {
      const c = make();
      c.damage(c.segments[2], 999);
      run(c, 0.25, speed);
      expect(c.segments[1].d - c.segments[3].d).toBeCloseTo(50, 3);
    }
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

describe('Chain 감속·밀어내기', () => {
  it('한 마디만 얼어도 행렬 전체가 느려지고, 끊어지지 않는다', () => {
    const c = make();
    c.applySlow(c.segments[2], 0.5, 1);
    expect(c.currentSlow()).toBe(0.5);
    run(c, 1, 40);
    expect(c.segments[0].d).toBeCloseTo(1020, 0); // 절반 속도
    for (let i = 1; i < 5; i++) expect(c.segments[i - 1].d - c.segments[i].d).toBeCloseTo(50, 3);
    expect(c.currentSlow()).toBe(0);
  });

  it('얼어붙은 구간 안에서 부서진 빈자리도 메워진다 (버그 재현)', () => {
    const c = new Chain(
      Array.from({ length: 8 }, (_, i) => ({ type: i === 0 ? ('head' as const) : ('normal' as const), hp: 10 })),
      { spacing: 50, catchUpPull: 10, catchUpMinExtra: 60, startDistance: 1000 },
    );
    c.damage(c.segments[3], 999);
    for (let t = 0; t < 180; t++) {
      if (t % 60 === 0) for (const i of [4, 5, 6]) c.applySlow(c.segments[i], 0.3, 2.5);
      c.update(1 / 60, 40);
    }
    expect(c.segments[2].d - c.segments[4].d).toBeCloseTo(50, 3);
  });

  it('얼어붙은 마디가 부서지면 감속도 풀린다', () => {
    const c = make();
    c.applySlow(c.segments[2], 0.5, 5);
    c.damage(c.segments[2], 999);
    expect(c.currentSlow()).toBe(0);
  });

  it('더 약한 감속이 와도 센 감속을 유지', () => {
    const c = make();
    c.applySlow(c.segments[1], 0.6, 2);
    c.applySlow(c.segments[1], 0.3, 1);
    expect(c.segments[1].slow).toBe(0.6);
    expect(c.segments[1].slowLeft).toBe(2);
  });

  it('밀어내기는 살아있는 마디를 모두 뒤로 보낸다', () => {
    const c = make();
    c.damage(c.segments[4], 999);
    c.pushBack(300);
    expect(c.segments[0].d).toBe(700);
    expect(c.segments[3].d).toBe(550);
    expect(c.segments[4].d).toBe(800); // 죽은 마디는 그대로
  });
});

describe('무한 모드: 이어 붙이기와 정리', () => {
  const o = { spacing: 50, catchUpPull: 8, catchUpMinExtra: 30, startDistance: -100 };
  const spec = (n: number) => Array.from({ length: n }, () => ({ type: 'normal' as const, hp: 10 }));
  it('살아있는 꼬리 뒤에 간격대로 붙고 번호가 이어진다', () => {
    const c = new Chain(spec(3), o);
    const added = c.append(spec(2));
    expect(added.map((s) => s.index)).toEqual([3, 4]);
    expect(added[0].d).toBe(c.segments[2].d - 50);
    expect(c.aliveCount).toBe(5);
  });
  it('정리해도 살아있는 수와 파괴 수는 맞다', () => {
    const c = new Chain(spec(4), o);
    c.damage(c.segments[0], 99);
    c.damage(c.segments[1], 99);
    expect(c.prune()).toHaveLength(2);
    expect(c.segments).toHaveLength(2);
    expect(c.aliveCount).toBe(2);
    expect(c.destroyedCount).toBe(2);
    c.append(spec(1));
    expect(c.aliveCount).toBe(3);
  });
});

describe('leadGap (보스 뒤 간격)', () => {
  it('0번 칸 뒤만 더 띄우고, 움직여도 유지된다', () => {
    const c = new Chain(specs(4), { spacing: 50, catchUpPull: 10, catchUpMinExtra: 60, startDistance: 1000, leadGap: 40 });
    const d = () => c.segments.map((s) => s.d);
    expect(d()).toEqual([1000, 910, 860, 810]);
    for (let i = 0; i < 60; i++) c.update(1 / 60, 100);
    const [a, b, e] = d();
    expect(a - b).toBeCloseTo(90, 5);
    expect(b - e).toBeCloseTo(50, 5);
  });
});

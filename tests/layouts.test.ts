import { describe, expect, it } from 'vitest';
import { CENTER, CHAIN, PATH, SCREEN } from '../src/config/balance';
import { buildStage } from '../src/config/stages';
import {
  BOTTOM_VARIANTS,
  CENTER_VARIANTS,
  buildLayout,
  buildPath,
  layoutKindFor,
  robotCountFor,
  variantFor,
} from '../src/core/layouts';

const ALL = [...BOTTOM_VARIANTS, ...CENTER_VARIANTS];

describe('경로 8종', () => {
  for (const v of ALL) {
    describe(v, () => {
      const path = buildPath(v);

      it('끊김 없이 이어지고 길이가 적당하다', () => {
        let prev = path.poseAt(0);
        for (let d = 2; d <= path.length; d += 2) {
          const p = path.poseAt(d);
          expect(Math.hypot(p.x - prev.x, p.y - prev.y)).toBeLessThanOrEqual(2.001);
          prev = p;
        }
        expect(path.length).toBeGreaterThan(4500);
        expect(path.length).toBeLessThan(7500);
      });

      it('화면 밖에서 시작하고, 진입 후에는 화면 안에 있다', () => {
        const start = path.points[0];
        expect(start.y < 0 || start.y > SCREEN.height).toBe(true);
        for (let d = 400; d <= path.length; d += 10) {
          const p = path.poseAt(d);
          expect(p.x).toBeGreaterThanOrEqual(CHAIN.segmentRadius - 1);
          expect(p.x).toBeLessThanOrEqual(SCREEN.width - CHAIN.segmentRadius + 1);
        }
      });

      it('경로끼리 마디가 겹칠 만큼 가까이 지나가지 않는다', () => {
        // 경로상 300px 이상 떨어진 두 점은 화면에서도 마디 지름보다 멀어야 함
        const pts: { x: number; y: number; d: number }[] = [];
        for (let d = 300; d <= path.length; d += 12) pts.push({ ...path.poseAt(d), d });
        let min = Infinity;
        for (let i = 0; i < pts.length; i++)
          for (let j = i + 1; j < pts.length; j++) {
            if (pts[j].d - pts[i].d < 300) continue;
            min = Math.min(min, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y));
          }
        expect(min).toBeGreaterThan(CHAIN.segmentRadius * 2 + 10);
      });
    });
  }

  it('하단형 끝은 방어선, 중앙형 끝은 방어 원', () => {
    for (const v of BOTTOM_VARIANTS) {
      const p = buildPath(v);
      expect(p.points[p.points.length - 1].y).toBeCloseTo(PATH.defenseY);
    }
    for (const v of CENTER_VARIANTS) {
      const p = buildPath(v);
      const e = p.points[p.points.length - 1];
      expect(Math.hypot(e.x - CENTER.x, e.y - CENTER.y)).toBeCloseTo(CENTER.defenseRadius, 0);
    }
  });
});

describe('스테이지 배치', () => {
  it('월드마다 5·10번째는 중앙형', () => {
    expect(layoutKindFor(5)).toBe('center');
    expect(layoutKindFor(10)).toBe('center');
    expect(layoutKindFor(4)).toBe('bottom');
    expect(buildLayout(buildStage(15)).kind).toBe('center');
    expect(buildLayout(buildStage(15)).aim).toBe('auto');
    expect(buildLayout(buildStage(1)).aim).toBe('up');
  });

  it('하단형은 스테이지마다 다가오는 방향이 바뀐다', () => {
    const vs = [1, 2, 3, 4].map((s) => variantFor(s, 1, 'bottom'));
    expect(new Set(vs).size).toBe(4);
  });

  it('중앙형 10판이 4종을 고루 쓴다', () => {
    const vs: string[] = [];
    for (let w = 1; w <= 5; w++) for (const i of [5, 10]) vs.push(variantFor((w - 1) * 10 + i, w, 'center'));
    expect(new Set(vs).size).toBe(4);
  });

  it('로봇 수: 월드 4부터 2대, 월드 5부터 3대', () => {
    expect(robotCountFor(3)).toBe(1);
    expect(robotCountFor(4)).toBe(2);
    expect(robotCountFor(5)).toBe(3);
    const b = buildLayout(buildStage(41)).robots;
    expect(b.map((r) => r.mode)).toEqual(['drag', 'mirror', 'fixed']);
    expect(b.map((r) => r.damageScale)).toEqual([1, 0.6, 0.4]);
    const c = buildLayout(buildStage(45)).robots;
    expect(c.every((r) => r.mode === 'fixed')).toBe(true);
    expect(c).toHaveLength(3);
  });
});

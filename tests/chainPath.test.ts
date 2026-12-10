import { describe, expect, it } from 'vitest';
import { buildZigzagPath, ChainPath } from '../src/core/chainPath';

const opts = { left: 100, right: 600, topY: 0, bottomY: 200, rows: 3, arcSteps: 64, endY: 300 };

describe('ChainPath', () => {
  it('직선 경로의 길이와 위치', () => {
    const p = new ChainPath([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 50 },
    ]);
    expect(p.length).toBe(150);
    expect(p.poseAt(50)).toMatchObject({ x: 50, y: 0 });
    expect(p.poseAt(125)).toMatchObject({ x: 100, y: 25 });
    expect(p.poseAt(125).angle).toBeCloseTo(Math.PI / 2);
  });

  it('범위 밖 거리는 첫/마지막 구간 방향으로 연장', () => {
    const p = new ChainPath([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ]);
    expect(p.poseAt(-30)).toMatchObject({ x: -30, y: 0 });
    expect(p.poseAt(130)).toMatchObject({ x: 130, y: 0 });
  });
});

describe('buildZigzagPath', () => {
  const path = buildZigzagPath(opts);

  it('첫 줄 왼쪽에서 시작해 마지막에 방어선으로 내려간다', () => {
    expect(path.points[0]).toEqual({ x: 100, y: 0 });
    const end = path.points[path.points.length - 1];
    // 3줄: 왼→오, 오→왼, 왼→오 이므로 오른쪽 끝에서 끝남
    expect(end).toEqual({ x: 600, y: 300 });
  });

  it('전체 길이 = 직선 3줄 + 반원 2개 + 마지막 수직 (반원은 근사)', () => {
    const r = 50;
    const expected = 500 * 3 + Math.PI * r * 2 + 100;
    expect(path.length).toBeCloseTo(expected, 0);
  });

  it('U턴 중간에서는 바깥쪽으로 반지름만큼 불룩하다', () => {
    const arcMid = 500 + (Math.PI * 50) / 2;
    const pose = path.poseAt(arcMid);
    expect(pose.x).toBeCloseTo(650, 0);
    expect(pose.y).toBeCloseTo(50, 0);
  });

  it('두 번째 줄은 오른쪽→왼쪽으로 진행', () => {
    const d = 500 + Math.PI * 50 + 10;
    const pose = path.poseAt(d);
    expect(pose.y).toBeCloseTo(100, 3);
    expect(Math.abs(pose.angle)).toBeCloseTo(Math.PI);
  });

  it('경로 위 위치가 끊김 없이 이어진다', () => {
    let prev = path.poseAt(0);
    for (let d = 1; d <= path.length; d += 1) {
      const p = path.poseAt(d);
      expect(Math.hypot(p.x - prev.x, p.y - prev.y)).toBeLessThanOrEqual(1.0001);
      prev = p;
    }
  });
});

describe('buildZigzagPath 진입로', () => {
  const path = buildZigzagPath({ ...opts, entryY: -100 });
  it('화면 위 바깥에서 세로로 내려와 첫 줄 왼쪽 끝으로 이어진다', () => {
    expect(path.points[0]).toEqual({ x: 50, y: -100 });
    const r = 50;
    const entryLen = (0 - r - -100) + (Math.PI * r) / 2;
    const p = path.poseAt(entryLen);
    expect(p.x).toBeCloseTo(100, 0);
    expect(p.y).toBeCloseTo(0, 0);
    expect(path.poseAt(entryLen + 5).angle).toBeCloseTo(0);
    expect(path.poseAt(10).angle).toBeCloseTo(Math.PI / 2);
  });
});

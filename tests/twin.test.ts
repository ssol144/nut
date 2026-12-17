import { describe, expect, it } from 'vitest';
import { PATH, SCREEN, TWIN } from '../src/config/balance';
import { buildStage } from '../src/config/stages';
import { buildLayout } from '../src/core/layouts';
import { buildTwinHalfPath, buildTwinPaths, isTwinStage, splitSegments, twinEntries } from '../src/core/twin';

const all = Array.from({ length: 50 }, (_, i) => buildStage(i + 1, { withSupply: true }));

describe('8-2 열차 두 대', () => {
  it('월드 3은 2판, 월드 4·5는 3판, 월드 1·2와 보스·중앙형은 없음', () => {
    const byWorld = [0, 0, 0, 0, 0];
    for (const s of all) {
      const l = buildLayout(s);
      if (!l.twin) continue;
      byWorld[s.world - 1]++;
      expect(s.isBoss).toBe(false);
      expect(l.kind).toBe('bottom');
      expect(isTwinStage(s.world, s.indexInWorld)).toBe(true);
    }
    expect(byWorld).toEqual([0, 0, 2, 3, 3]);
  });

  it('나눠도 칸 수는 같고 체력 합은 거의 같음 (차이 3% 이내)', () => {
    for (const s of all.filter((s) => isTwinStage(s.world, s.indexInWorld))) {
      const [a, b] = splitSegments(s.segments);
      expect(a.length + b.length).toBe(s.segments.length);
      expect(a[0].type).toBe('head');
      expect(b[0].type).toBe('head');
      const sum = (x: { hp: number }[]) => x.reduce((t, q) => t + q.hp, 0);
      const total = sum(s.segments);
      expect(Math.abs(sum(a) + sum(b) - total) / total).toBeLessThan(0.03);
      expect(Math.abs(a.length - b.length)).toBeLessThanOrEqual(1);
    }
  });

  it('두 열차 경로는 겹치지 않음 (왼쪽은 가운데 왼쪽, 오른쪽은 가운데 오른쪽)', () => {
    const mid = SCREEN.width / 2;
    for (const s of all.filter((s) => isTwinStage(s.world, s.indexInWorld))) {
      const [l, r] = buildTwinPaths(s.world, s.indexInWorld);
      for (let d = 0; d <= l.length; d += 10) expect(l.poseAt(d).x).toBeLessThan(mid - 25);
      for (let d = 0; d <= r.length; d += 10) expect(r.poseAt(d).x).toBeGreaterThan(mid + 25);
      expect(l.points[l.points.length - 1].y).toBe(PATH.defenseY);
      expect(r.points[r.points.length - 1].y).toBe(PATH.defenseY);
    }
  });

  it('방어선까지 걸리는 시간 = 한 대일 때 ÷ 속도 추가 배수', () => {
    for (const s of all) {
      const l = buildLayout(s);
      if (!l.twin) continue;
      for (const k of [0, 1]) {
        const len = l.twin.paths[k].length;
        expect(len / (s.speed * l.twin.speedMuls[k])).toBeCloseTo(l.path.length / s.speed / (TWIN.speedBoostByWorld[s.world] ?? TWIN.speedBoost), 5);
        // 화면 위 실제 속도는 한 대일 때와 비슷 (0.6~1.1배)
        expect(l.twin.speedMuls[k]).toBeGreaterThan(0.6);
        expect(l.twin.speedMuls[k]).toBeLessThan(1.1);
      }
    }
  });

  it('세로형(쭉 내려왔다 올라감)도 나오고, 세로형 경로는 위에서 들어와 아래로 내려갔다 다시 올라감', () => {
    const twins = all.filter((s) => isTwinStage(s.world, s.indexInWorld));
    const used = new Set(twins.flatMap((s) => twinEntries(s.world, s.indexInWorld)));
    expect([...used].sort()).toEqual(['colIn', 'colOut', 'top', 'wall']);
    for (const e of ['colOut', 'colIn'] as const) {
      const p = buildTwinHalfPath(e);
      expect(p.points[0].y).toBeLessThan(0);
      let ups = 0;
      for (let i = 1; i < p.points.length; i++) if (p.points[i].y < p.points[i - 1].y - 50) ups++;
      expect(ups).toBe(1);
    }
  });

  it('두 대 판 8개는 등장 조합이 모두 다름', () => {
    const twins = all.filter((s) => isTwinStage(s.world, s.indexInWorld));
    const keys = twins.map((s) => twinEntries(s.world, s.indexInWorld).join('+'));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('등장 조합은 판마다 정해져 있고 바로 앞 두 대 판과 다름', () => {
    const twins = all.filter((s) => isTwinStage(s.world, s.indexInWorld));
    const keys = twins.map((s) => twinEntries(s.world, s.indexInWorld).join('+'));
    for (let i = 1; i < keys.length; i++) expect(keys[i]).not.toBe(keys[i - 1]);
    expect(keys).toEqual(twins.map((s) => twinEntries(s.world, s.indexInWorld).join('+')));
  });
});

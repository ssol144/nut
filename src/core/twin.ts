/**
 * 8-2 열차 두 대: 나오는 판, 칸 나누기, 반쪽 화면 경로. 테마·Phaser와 무관한 순수 계산.
 */
import { PATH, SCREEN, STAGE_FORMULA, TWIN, type TwinEntryId } from '../config/balance';
import type { SegmentSpec } from '../config/stages';
import { ChainPath, appendRounded, dedupe, mirrorX, rowPoints, type Vec } from './chainPath';

export type TwinEntry = TwinEntryId;

export function isTwinStage(world: number, indexInWorld: number): boolean {
  return (TWIN.indicesByWorld[world] ?? []).includes(indexInWorld);
}

/** 두 대가 나오는 판의 전체 순번 (0부터, 월드를 넘어 이어짐). 아니면 −1 */
export function twinOrdinal(world: number, indexInWorld: number): number {
  if (!isTwinStage(world, indexInWorld)) return -1;
  let n = 0;
  for (let w = 1; w <= STAGE_FORMULA.worlds; w++) {
    for (const i of TWIN.indicesByWorld[w] ?? []) {
      if (w === world && i === indexInWorld) return n;
      n++;
    }
  }
  return -1;
}

/** 판마다 정해진 (왼쪽, 오른쪽) 등장 조합 */
export function twinEntries(world: number, indexInWorld: number): readonly [TwinEntry, TwinEntry] {
  const k = Math.max(0, twinOrdinal(world, indexInWorld));
  return TWIN.pairs[k % TWIN.pairs.length];
}

/**
 * 칸 목록을 두 열차로 나눈다. 칸 수 합은 그대로.
 * A = 머리(체력 반) + 앞쪽 칸들, B = 뒤쪽 칸들 (첫 칸을 머리(체력 반)로 바꿈).
 */
export function splitSegments(specs: SegmentSpec[]): [SegmentSpec[], SegmentSpec[]] {
  const n = specs.length;
  const half = Math.ceil(n / 2);
  const headHp = Math.max(1, Math.round(specs[0].hp / 2));
  const a: SegmentSpec[] = [{ type: specs[0].type, hp: headHp }, ...specs.slice(1, half)];
  const b: SegmentSpec[] = [{ type: specs[0].type, hp: headHp }, ...specs.slice(half + 1)];
  return [a, b];
}

/** 왼쪽 절반 경로. 오른쪽 열차는 좌우 반전 */
export function buildTwinHalfPath(entry: TwinEntry): ChainPath {
  const o = TWIN;
  if (entry === 'colOut' || entry === 'colIn') {
    // 세로 기둥: 가로 줄 계산을 x·y를 바꿔 씀 (기둥 사이 반원은 위·아래로 튀어나옴)
    const fromOuter = entry === 'colOut';
    const xs = Array.from({ length: o.columns }, (_, i) => {
      const t = i / (o.columns - 1);
      return fromOuter ? o.outer + (o.inner - o.outer) * t : o.inner - (o.inner - o.outer) * t;
    });
    const cols = rowPoints(xs, o.colTopY, o.colBottomY, true, PATH.arcSteps).map((q) => ({ x: q.y, y: q.x }));
    let pts: Vec[] = [{ x: xs[0], y: PATH.entryY }, ...cols];
    // 마지막 기둥 아래에서 꺾어 아래쪽 절반을 가로 지그재그로
    const ys = Array.from({ length: o.colRows }, (_, i) => o.colRowsTopY + ((o.bottomY - o.colRowsTopY) * i) / (o.colRows - 1));
    const rows = rowPoints(ys, o.outer, o.inner, !fromOuter, PATH.arcSteps);
    pts = appendRounded(pts, [rows[0], rows[1]], o.colCornerRadius);
    pts.push(...rows.slice(2));
    const last = pts[pts.length - 1];
    pts.push({ x: last.x, y: PATH.defenseY });
    return new ChainPath(dedupe(pts));
  }
  const ys = Array.from({ length: o.rows }, (_, i) => o.topY + ((o.bottomY - o.topY) * i) / (o.rows - 1));
  // top: 가운데 틈 위에서 내려와 바깥쪽으로 / wall: 옆 벽에서 안쪽으로
  const fromOuter = entry === 'wall';
  const start: Vec = fromOuter ? { x: o.wallX, y: o.topY } : { x: o.inner, y: PATH.entryY };
  const pts: Vec[] = [start, ...rowPoints(ys, o.outer, o.inner, fromOuter, PATH.arcSteps)];
  const last = pts[pts.length - 1];
  pts.push({ x: last.x, y: PATH.defenseY });
  return new ChainPath(dedupe(pts));
}

export function buildTwinPaths(world: number, indexInWorld: number): [ChainPath, ChainPath] {
  const [l, r] = twinEntries(world, indexInWorld);
  return [buildTwinHalfPath(l), mirrorX(buildTwinHalfPath(r), SCREEN.width / 2)];
}

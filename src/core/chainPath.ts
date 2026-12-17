/**
 * 지그재그 경로: 가로 직선 + 반원 U턴을 이은 폴리라인.
 * 누적 거리(d)로 위치와 진행 방향을 구한다.
 * 테마·Phaser와 무관한 순수 계산.
 */

export interface Vec {
  x: number;
  y: number;
}

export interface PathPose extends Vec {
  /** 진행 방향 (라디안, 0 = 오른쪽) */
  angle: number;
}

export interface ZigzagOptions {
  left: number;
  right: number;
  topY: number;
  bottomY: number;
  rows: number;
  arcSteps: number;
  /** 마지막 줄 끝에서 수직으로 내려가 닿는 y (방어선) */
  endY: number;
  /**
   * 있으면 화면 위 바깥 이 y에서 세로로 내려와 1/4 원으로 꺾여 첫 줄에 들어온다.
   * 없으면 첫 줄 왼쪽 끝에서 바로 시작한다.
   */
  entryY?: number;
}

export class ChainPath {
  readonly points: Vec[];
  /** points[i]까지의 누적 거리 */
  readonly cumulative: number[];
  readonly length: number;

  constructor(points: Vec[]) {
    if (points.length < 2) throw new Error('경로에는 점이 2개 이상 필요합니다');
    this.points = points;
    this.cumulative = [0];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      this.cumulative.push(this.cumulative[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
    }
    this.length = this.cumulative[this.cumulative.length - 1];
  }

  /**
   * 거리 d의 위치. d < 0이면 시작점에서 첫 구간 반대 방향으로 연장,
   * d > length이면 끝점에서 마지막 구간 방향으로 연장한다.
   */
  poseAt(d: number): PathPose {
    const pts = this.points;
    const cum = this.cumulative;
    let i: number;
    if (d <= 0) {
      i = 0;
    } else if (d >= this.length) {
      i = pts.length - 2;
    } else {
      // 이진 탐색: cum[i] <= d < cum[i+1]
      let lo = 0;
      let hi = pts.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (cum[mid] <= d) lo = mid;
        else hi = mid;
      }
      i = lo;
    }
    const a = pts[i];
    const b = pts[i + 1];
    const segLen = cum[i + 1] - cum[i];
    const t = segLen === 0 ? 0 : (d - cum[i]) / segLen;
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      angle: Math.atan2(b.y - a.y, b.x - a.x),
    };
  }
}

/**
 * 첫 줄은 왼쪽→오른쪽, 다음 줄은 오른쪽→왼쪽 … 으로 내려온다.
 * 줄 사이는 지름 = 줄 간격인 반원으로 잇는다.
 */
export function buildZigzagPath(o: ZigzagOptions): ChainPath {
  if (o.rows < 1) throw new Error('rows는 1 이상이어야 합니다');
  const gap = o.rows > 1 ? (o.bottomY - o.topY) / (o.rows - 1) : 0;
  const r = gap / 2;
  const pts: Vec[] = [];

  if (o.entryY !== undefined && r > 0) {
    // 세로 진입: (left − r, entryY) → (left − r, topY − r), 이어서 1/4 원으로 (left, topY)
    const cx = o.left;
    const cy = o.topY - r;
    pts.push({ x: cx - r, y: o.entryY });
    const steps = Math.max(2, Math.round(o.arcSteps / 2));
    for (let k = 0; k < steps; k++) {
      const a = Math.PI - (Math.PI / 2) * (k / steps); // 180° → 90°
      pts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
    }
  }

  for (let row = 0; row < o.rows; row++) {
    const y = o.topY + gap * row;
    const leftToRight = row % 2 === 0;
    const startX = leftToRight ? o.left : o.right;
    const endX = leftToRight ? o.right : o.left;
    if (row === 0) pts.push({ x: startX, y });
    pts.push({ x: endX, y });

    if (row < o.rows - 1) {
      // 반원 U턴: 중심 (endX, y + r), 위쪽 점에서 아래쪽 점으로
      const cx = endX;
      const cy = y + r;
      const side = leftToRight ? 1 : -1; // 오른쪽 끝이면 오른쪽으로 불룩
      for (let k = 1; k <= o.arcSteps; k++) {
        const a = -Math.PI / 2 + (Math.PI * k) / o.arcSteps; // -90° → +90°
        pts.push({ x: cx + side * r * Math.cos(a), y: cy + r * Math.sin(a) });
      }
    }
  }

  const last = pts[pts.length - 1];
  if (o.endY > last.y) pts.push({ x: last.x, y: o.endY });
  return new ChainPath(pts);
}

// ───────────────────────── 경로 변형 (다가오는 방향 섞기) ─────────────────────────

/** 세로선 x = cx 기준 좌우 뒤집기 */
export function mirrorX(path: ChainPath, cx: number): ChainPath {
  return new ChainPath(path.points.map((p) => ({ x: 2 * cx - p.x, y: p.y })));
}

/** 가로선 y = cy 기준 위아래 뒤집기 */
export function mirrorY(path: ChainPath, cy: number): ChainPath {
  return new ChainPath(path.points.map((p) => ({ x: p.x, y: 2 * cy - p.y })));
}

/**
 * 꺾인 모서리를 둥글게 (2차 곡선 근사). 각 모서리에서 radius만큼 앞뒤를 잘라 곡선으로 잇는다.
 * 첫 점과 끝 점은 그대로 둔다.
 */
export function roundCorners(points: Vec[], radius: number, steps = 8): Vec[] {
  if (points.length < 3 || radius <= 0) return points.slice();
  const out: Vec[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1];
    const p = points[i];
    const b = points[i + 1];
    const la = Math.hypot(p.x - a.x, p.y - a.y);
    const lb = Math.hypot(b.x - p.x, b.y - p.y);
    const r = Math.min(radius, la / 2, lb / 2);
    if (r <= 0) {
      out.push(p);
      continue;
    }
    const s = { x: p.x + ((a.x - p.x) / la) * r, y: p.y + ((a.y - p.y) / la) * r };
    const e = { x: p.x + ((b.x - p.x) / lb) * r, y: p.y + ((b.y - p.y) / lb) * r };
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const u = 1 - t;
      out.push({
        x: u * u * s.x + 2 * u * t * p.x + t * t * e.x,
        y: u * u * s.y + 2 * u * t * p.y + t * t * e.y,
      });
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

export interface ColumnOptions {
  columns: number;
  left: number;
  right: number;
  topY: number;
  bottomY: number;
  arcSteps: number;
  /** 화면 위 바깥 진입 y */
  entryY: number;
  /** 마지막 기둥 아래에서 내려가 닿는 방어선 y */
  endY: number;
}

/**
 * 세로 기둥 지그재그: 첫 기둥은 위→아래, 다음은 아래→위 …
 * 기둥 수는 홀수여야 마지막이 아래로 끝난다.
 */
export function buildColumnPath(o: ColumnOptions): ChainPath {
  if (o.columns < 1 || o.columns % 2 === 0) throw new Error('기둥 수는 홀수여야 합니다');
  const gap = o.columns > 1 ? (o.right - o.left) / (o.columns - 1) : 0;
  const r = gap / 2;
  const pts: Vec[] = [{ x: o.left, y: o.entryY }];
  for (let c = 0; c < o.columns; c++) {
    const x = o.left + gap * c;
    const down = c % 2 === 0;
    const endY = down ? o.bottomY : o.topY;
    if (c > 0) pts.push({ x, y: down ? o.topY : o.bottomY });
    pts.push({ x, y: endY });
    if (c < o.columns - 1) {
      // 반원: 아래 끝이면 아래로 불룩, 위 끝이면 위로 불룩
      const cx = x + r;
      const side = down ? 1 : -1;
      for (let k = 1; k < o.arcSteps; k++) {
        const a = Math.PI - (Math.PI * k) / o.arcSteps; // 180° → 0°
        pts.push({ x: cx + r * Math.cos(a), y: endY + side * r * Math.sin(a) });
      }
    }
  }
  const last = pts[pts.length - 1];
  if (o.endY > last.y) pts.push({ x: last.x, y: o.endY });
  return new ChainPath(pts);
}

export interface SpiralOptions {
  cx: number;
  cy: number;
  halfW: number;
  halfH: number;
  gap: number;
  cornerRadius: number;
  /** 방어 원 반지름. 나선은 이 원에 닿으며 끝난다 */
  defenseRadius: number;
  /** 화면 위 바깥 진입 y */
  entryY: number;
}

/**
 * 둥근 사각 나선: 위에서 내려와 왼쪽 위 모서리에서 시계 방향으로 돌며 안쪽으로 감긴다.
 * 안쪽 바퀴가 방어 원에 너무 가까워지면 멈추고, 왼쪽 변 가운데에서 중심을 향해 방어 원까지 들어간다.
 */
export function buildSpiralPath(o: SpiralOptions): ChainPath {
  const { cx, cy, gap } = o;
  const minHalf = o.defenseRadius + gap / 4;
  const pts: Vec[] = [{ x: cx - o.halfW, y: o.entryY }];
  let k = 0;
  for (;;) {
    const hw = o.halfW - k * gap;
    const hh = o.halfH - k * gap;
    const nextHw = hw - gap;
    const top = cy - hh;
    pts.push({ x: cx - hw, y: top }); // 왼쪽 위
    pts.push({ x: cx + hw, y: top }); // 오른쪽 위
    pts.push({ x: cx + hw, y: cy + hh }); // 오른쪽 아래
    pts.push({ x: cx - hw, y: cy + hh }); // 왼쪽 아래
    if (nextHw < minHalf || hh - gap < minHalf) {
      // 마지막: 왼쪽 변을 가운데까지 올라가 중심 쪽으로 방어 원까지
      pts.push({ x: cx - hw, y: cy });
      pts.push({ x: cx - o.defenseRadius, y: cy });
      break;
    }
    pts.push({ x: cx - hw, y: top + gap }); // 왼쪽 변을 올라가 다음 바퀴로
    k++;
    if (k > 20) break;
  }
  // 위 루프에서 다음 바퀴의 왼쪽 위 = 현재 바퀴 왼쪽 변 위 끝이므로 중복 점 정리
  const dedup = pts.filter((p, i) => i === 0 || p.x !== pts[i - 1].x || p.y !== pts[i - 1].y);
  return new ChainPath(roundCorners(dedup, o.cornerRadius));
}

// ───────────────────────── 8-1 경로 부품 ─────────────────────────

/**
 * 가로 줄 지그재그의 점들. ys 순서대로(위로든 아래로든) 줄을 잇고, 줄 끝은 반원으로 바깥쪽에 불룩하게 돈다.
 * firstFromLeft면 첫 줄은 왼쪽→오른쪽. firstStartX가 있으면 첫 줄은 그 x에서 시작한다.
 */
export function rowPoints(
  ys: number[],
  left: number,
  right: number,
  firstFromLeft: boolean,
  arcSteps: number,
  firstStartX?: number,
): Vec[] {
  const pts: Vec[] = [];
  for (let i = 0; i < ys.length; i++) {
    const fromLeft = i % 2 === 0 ? firstFromLeft : !firstFromLeft;
    const startX = i === 0 && firstStartX !== undefined ? firstStartX : fromLeft ? left : right;
    const endX = fromLeft ? right : left;
    if (i === 0) pts.push({ x: startX, y: ys[0] });
    pts.push({ x: endX, y: ys[i] });
    if (i < ys.length - 1) {
      const y1 = ys[i + 1];
      const r = Math.abs(y1 - ys[i]) / 2;
      const cy = (ys[i] + y1) / 2;
      const sgn = Math.sign(y1 - ys[i]);
      const side = fromLeft ? 1 : -1;
      for (let k = 1; k < arcSteps; k++) {
        const t = (Math.PI * k) / arcSteps;
        pts.push({ x: endX + side * r * Math.sin(t), y: cy - sgn * r * Math.cos(t) });
      }
    }
  }
  return pts;
}

/** 이미 있는 점 목록 끝에 꺾인 점들을 둥근 모서리로 이어 붙임 (첫 점은 목록의 마지막 점) */
export function appendRounded(pts: Vec[], next: Vec[], radius: number): Vec[] {
  const last = pts[pts.length - 1];
  const rounded = roundCorners([last, ...next], radius);
  return [...pts, ...rounded.slice(1)];
}

/** 같은 위치의 점이 연달아 있으면 하나로 */
export function dedupe(pts: Vec[]): Vec[] {
  return pts.filter((p, i) => i === 0 || Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) > 1e-6);
}

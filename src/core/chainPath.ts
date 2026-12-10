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

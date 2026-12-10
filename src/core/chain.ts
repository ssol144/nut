/**
 * 행렬(지네)의 마디 이동.
 * - 맨 앞 살아있는 마디는 기본 속도로 전진한다.
 * - 얼어붙은(감속) 마디가 있으면 행렬 전체가 느려진다.
 * - 뒤 마디는 앞 마디와 간격이 기본 간격보다 벌어져 있으면 스프링처럼 따라잡는다:
 *   속도 = 현재 속도 + pull × (벌어진 거리 − 간격) + minExtra.
 *   기본 간격보다 가까워지지는 않는다.
 */
import type { SegmentSpec, SegmentType } from '../config/stages';

export interface Segment {
  /** 머리 = 0, 꼬리로 갈수록 커짐. 화면 오브젝트 연결용 */
  index: number;
  type: SegmentType;
  hp: number;
  maxHp: number;
  /** 경로 위 누적 거리 */
  d: number;
  alive: boolean;
  /** 감속 비율 (0.3 = 30% 느림), 남은 시간 (초) */
  slow: number;
  slowLeft: number;
}

export interface ChainOptions {
  spacing: number;
  catchUpPull: number;
  catchUpMinExtra: number;
  startDistance: number;
}

export class Chain {
  readonly segments: Segment[];
  readonly spacing: number;
  readonly catchUpPull: number;
  readonly catchUpMinExtra: number;
  destroyedCount = 0;

  constructor(specs: SegmentSpec[], o: ChainOptions) {
    this.spacing = o.spacing;
    this.catchUpPull = o.catchUpPull;
    this.catchUpMinExtra = o.catchUpMinExtra;
    this.segments = specs.map((s, i) => ({
      index: i,
      type: s.type,
      hp: s.hp,
      maxHp: s.hp,
      d: o.startDistance - i * o.spacing,
      alive: true,
      slow: 0,
      slowLeft: 0,
    }));
  }

  get total(): number {
    return this.segments.length;
  }

  get aliveCount(): number {
    return this.total - this.destroyedCount;
  }

  /** 가장 앞(경로 끝에 가장 가까운) 살아있는 마디 */
  front(): Segment | undefined {
    return this.segments.find((s) => s.alive);
  }

  /** 현재 속도 speed(px/초, 돌진 배수 포함)로 dt초만큼 전진 */
  update(dt: number, speed: number): void {
    // 얼어붙은 마디가 하나라도 있으면 행렬 전체가 그중 가장 센 감속만큼 느려진다 (끊어지지 않게)
    const v0 = speed * (1 - this.currentSlow());
    let prev: Segment | undefined;
    for (const s of this.segments) {
      if (!s.alive) continue;
      if (s.slowLeft > 0) {
        s.slowLeft = Math.max(0, s.slowLeft - dt);
        if (s.slowLeft === 0) s.slow = 0;
      }
      if (!prev) {
        s.d += v0 * dt;
      } else {
        const target = prev.d - this.spacing;
        const excess = prev.d - s.d - this.spacing;
        const v = excess > 0.01 ? v0 + this.catchUpPull * excess + this.catchUpMinExtra : v0;
        s.d = Math.min(s.d + v * dt, target);
      }
      prev = s;
    }
  }

  /** 지금 행렬 전체에 걸린 감속 비율 (살아있는 마디 중 가장 센 감속) */
  currentSlow(): number {
    let m = 0;
    for (const s of this.segments) if (s.alive && s.slowLeft > 0 && s.slow > m) m = s.slow;
    return m;
  }

  /** 감속 적용. 이미 더 센 감속이 걸려 있으면 센 쪽을 유지 */
  applySlow(seg: Segment, slow: number, duration: number): void {
    if (!seg.alive) return;
    seg.slow = Math.max(seg.slowLeft > 0 ? seg.slow : 0, slow);
    seg.slowLeft = Math.max(seg.slowLeft, duration);
  }

  /** 살아있는 마디 전체를 경로 뒤로 밀어낸다 (무적, 부활) */
  pushBack(distance: number): void {
    for (const s of this.segments) if (s.alive) s.d -= distance;
  }

  /** 피해를 주고, 이번 피해로 파괴되었으면 true */
  damage(seg: Segment, amount: number): boolean {
    if (!seg.alive) return false;
    seg.hp -= amount;
    if (seg.hp <= 0) {
      seg.hp = 0;
      seg.alive = false;
      this.destroyedCount++;
      return true;
    }
    return false;
  }

  /** 생존 기록 (%) = 파괴한 마디 수 ÷ 전체 마디 수 */
  progressPercent(): number {
    return Math.floor((this.destroyedCount / this.total) * 100);
  }

  isCleared(): boolean {
    return this.destroyedCount >= this.total;
  }

  /** 맨 앞 마디의 경로 진행 비율 (0~1 이상) */
  frontRatio(pathLength: number): number {
    const f = this.front();
    return f ? f.d / pathLength : 0;
  }

  /** 맨 앞 마디가 경로 끝(방어선)에 닿았는지 */
  hasBreached(pathLength: number): boolean {
    const f = this.front();
    return f !== undefined && f.d >= pathLength;
  }
}

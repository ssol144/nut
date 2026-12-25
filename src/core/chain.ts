/**
 * 행렬(지네)의 마디 이동.
 * - 모든 살아있는 마디는 기본 속도로 전진한다.
 * - 얼어붙은(감속) 마디가 있으면 행렬 전체가 느려진다.
 * - 중간 마디가 부서져 빈자리가 생기면 빈자리 앞쪽 몸 전체가 뒤로 물러나 뒤 마디에 붙는다
 *   (v0.11.0 사용자 요청 "몸이 뒤로 붙어야 한다": 칸을 부술수록 열차가 뒤로 밀림. 예전엔 뒤 칸이 따라잡음):
 *   물러나는 속도 = pull × (벌어진 거리 − 간격) + minExtra. 기본 간격보다 가까워지지는 않는다.
 *   맨 앞 마디가 부서지면 다음 칸이 새 머리가 되므로 그만큼(간격 1칸) 뒤에서 시작하는 셈.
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
  /** 맨 앞 칸(0번) 바로 뒤에 더 띄울 거리 (보스처럼 큰 머리 뒤 칸이 가려지지 않게). 없으면 0 */
  leadGap?: number;
}

export class Chain {
  segments: Segment[];
  readonly spacing: number;
  private readonly startDistance: number;
  /** 정리(prune)로 배열에서 뺀 부서진 칸 수 */
  private prunedCount = 0;
  private nextIndex: number;
  readonly catchUpPull: number;
  readonly catchUpMinExtra: number;
  readonly leadGap: number;
  destroyedCount = 0;

  constructor(specs: SegmentSpec[], o: ChainOptions) {
    this.spacing = o.spacing;
    this.catchUpPull = o.catchUpPull;
    this.catchUpMinExtra = o.catchUpMinExtra;
    this.startDistance = o.startDistance;
    this.leadGap = o.leadGap ?? 0;
    this.nextIndex = specs.length;
    this.segments = specs.map((s, i) => ({
      index: i,
      type: s.type,
      hp: s.hp,
      maxHp: s.hp,
      d: o.startDistance - i * o.spacing - (i > 0 ? this.leadGap : 0),
      alive: true,
      slow: 0,
      slowLeft: 0,
    }));
  }

  /** 다음에 붙일 칸 번호 */
  get nextSegmentIndex(): number {
    return this.nextIndex;
  }

  get total(): number {
    return this.segments.length;
  }

  get aliveCount(): number {
    return this.segments.length - (this.destroyedCount - this.prunedCount);
  }

  /**
   * 무한 모드: 꼬리 뒤에 칸을 이어 붙이고 새 칸들을 돌려준다.
   * 살아있는 마지막 칸 뒤(아직 경로 밖이면 시작 위치 뒤)에 간격대로 놓는다.
   */
  append(specs: SegmentSpec[]): Segment[] {
    let tail = this.startDistance + this.spacing;
    for (let i = this.segments.length - 1; i >= 0; i--) {
      if (this.segments[i].alive) {
        tail = this.segments[i].d;
        break;
      }
    }
    tail = Math.min(tail, this.startDistance + this.spacing);
    const added = specs.map((sp, k) => ({
      index: this.nextIndex + k,
      type: sp.type,
      hp: sp.hp,
      maxHp: sp.hp,
      d: tail - (k + 1) * this.spacing,
      alive: true,
      slow: 0,
      slowLeft: 0,
    }));
    this.nextIndex += specs.length;
    this.segments.push(...added);
    return added;
  }

  /** 무한 모드: 부서진 칸을 배열에서 뺀다 (뺀 칸들을 돌려줌) */
  prune(): Segment[] {
    const dead = this.segments.filter((s) => !s.alive);
    if (dead.length === 0) return dead;
    this.segments = this.segments.filter((s) => s.alive);
    this.prunedCount += dead.length;
    return dead;
  }

  /** 가장 앞(경로 끝에 가장 가까운) 살아있는 마디 */
  front(): Segment | undefined {
    return this.segments.find((s) => s.alive);
  }

  /** 랜덤 보급 "열차 정지"가 남은 시간 (초). 냉각 감속과 따로 센다 */
  freezeLeft = 0;

  /** 행렬 전체를 duration초 동안 멈춤 (이미 멈춰 있으면 긴 쪽) */
  freeze(duration: number): void {
    this.freezeLeft = Math.max(this.freezeLeft, duration);
  }

  /** 현재 속도 speed(px/초, 돌진 배수 포함)로 dt초만큼 전진 */
  update(dt: number, speed: number): void {
    // 얼어붙은 마디가 하나라도 있으면 행렬 전체가 그중 가장 센 감속만큼 느려진다 (끊어지지 않게)
    const frozen = this.freezeLeft > 0;
    if (frozen) this.freezeLeft = Math.max(0, this.freezeLeft - dt);
    const v0 = frozen ? 0 : speed * (1 - this.currentSlow());
    const alive: Segment[] = [];
    for (const s of this.segments) {
      if (!s.alive) continue;
      if (s.slowLeft > 0) {
        s.slowLeft = Math.max(0, s.slowLeft - dt);
        if (s.slowLeft === 0) s.slow = 0;
      }
      alive.push(s);
    }
    // 꼬리부터 앞으로: 뒤쪽 빈자리들이 메워지는 만큼 그 앞 몸 전체가 함께 물러남
    let shift = 0;
    for (let i = alive.length - 1; i >= 0; i--) {
      const s = alive[i];
      const ahead = alive[i - 1];
      let retreat = 0;
      if (ahead) {
        const gap = this.spacing + (ahead.index === 0 ? this.leadGap : 0);
        const excess = ahead.d - s.d - gap;
        if (excess > 0.01) retreat = Math.min(excess, (this.catchUpPull * excess + this.catchUpMinExtra) * dt);
      }
      s.d += v0 * dt - shift;
      shift += retreat;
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

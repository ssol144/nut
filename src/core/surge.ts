/**
 * 돌진: 행렬 속도 배수가 예고 → 가속 → 유지 → 감속 → 대기를 반복한다.
 * 테마·Phaser와 무관한 순수 로직. 난수는 주입받아 테스트할 수 있게 한다.
 */

export type SurgePhase = 'wait' | 'warn' | 'rampUp' | 'hold' | 'rampDown';

export interface SurgeParams {
  peak: number;
  waitMin: number;
  waitMax: number;
  warnTime: number;
  rampUpTime: number;
  holdTime: number;
  rampDownTime: number;
  firstDelay: number;
}

export interface SurgeFormula {
  peakBase: number;
  peakPerStage: number;
  waitMinBase: number;
  waitMinPerStage: number;
  waitMaxBase: number;
  waitMaxPerStage: number;
  waitFloor: number;
  warnTime: number;
  rampUpTime: number;
  holdTime: number;
  rampDownTime: number;
  firstDelay: number;
}

/** 스테이지 번호로 돌진 수치를 만든다 (뒤 스테이지일수록 세다) */
export function surgeParamsForStage(stage: number, f: SurgeFormula): SurgeParams {
  const k = stage - 1;
  const waitMin = Math.max(f.waitFloor, f.waitMinBase + f.waitMinPerStage * k);
  const waitMax = Math.max(waitMin, f.waitMaxBase + f.waitMaxPerStage * k);
  return {
    peak: f.peakBase + f.peakPerStage * k,
    waitMin,
    waitMax,
    warnTime: f.warnTime,
    rampUpTime: f.rampUpTime,
    holdTime: f.holdTime,
    rampDownTime: f.rampDownTime,
    firstDelay: f.firstDelay,
  };
}

/** 부드러운 보간 (0→1) */
function smooth(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

export class Surge {
  phase: SurgePhase = 'wait';
  /** 현재 단계에서 지난 시간 */
  private t = 0;
  /** 강제 돌진(보스 폭주) 중이면 그 수치, 아니면 null */
  private burst: { peak: number; hold: number; warn: number } | null = null;
  /** 이번 대기 시간 */
  private waitTime: number;
  /** 감속을 시작할 때의 배수 (돌진 중 안전 구간 진입 시 중간에서 감속하기 위함) */
  private rampDownFrom: number;

  constructor(
    readonly p: SurgeParams,
    private readonly rng: () => number = Math.random,
  ) {
    this.waitTime = p.firstDelay + this.randomWait();
    this.rampDownFrom = p.peak;
  }

  private randomWait(): number {
    return this.p.waitMin + (this.p.waitMax - this.p.waitMin) * this.rng();
  }

  private get peak(): number {
    return this.burst?.peak ?? this.p.peak;
  }

  /**
   * 강제 돌진 (보스 폭주): 지금 하던 돌진을 멈추고 예고부터 다시 시작.
   * 이번 한 번만 peak, hold, warn을 덮어쓴다.
   */
  trigger(peak: number, hold: number, warn: number): void {
    this.burst = { peak, hold, warn };
    this.enter('warn');
  }

  /** 현재 속도 배수 */
  get multiplier(): number {
    const p = this.p;
    switch (this.phase) {
      case 'rampUp':
        return 1 + (this.peak - 1) * smooth(this.t / p.rampUpTime);
      case 'hold':
        return this.peak;
      case 'rampDown':
        return this.rampDownFrom + (1 - this.rampDownFrom) * smooth(this.t / p.rampDownTime);
      default:
        return 1;
    }
  }

  /** 예고 중인지 (화면 경고 표시용) */
  get warning(): boolean {
    return this.phase === 'warn';
  }

  /**
   * dt초 진행. inSafeZone = 맨 앞 마디가 방어선 근처(돌진 금지 구간)에 있는지.
   */
  update(dt: number, inSafeZone: boolean): void {
    if (inSafeZone) {
      if (this.phase === 'warn') {
        this.enter('wait');
      } else if (this.phase === 'rampUp' || this.phase === 'hold') {
        this.rampDownFrom = this.multiplier;
        this.enter('rampDown');
      }
    }

    this.t += dt;
    const p = this.p;
    // 한 프레임에 여러 단계를 넘어갈 수 있으므로 반복
    for (let guard = 0; guard < 6; guard++) {
      if (this.phase === 'wait' && this.t >= this.waitTime) {
        if (inSafeZone) {
          this.t = this.waitTime; // 안전 구간에서는 대기 상태 유지
          break;
        }
        this.enter('warn', this.t - this.waitTime);
      } else if (this.phase === 'warn' && this.t >= (this.burst?.warn ?? p.warnTime)) {
        this.enter('rampUp', this.t - (this.burst?.warn ?? p.warnTime));
      } else if (this.phase === 'rampUp' && this.t >= p.rampUpTime) {
        this.enter('hold', this.t - p.rampUpTime);
      } else if (this.phase === 'hold' && this.t >= (this.burst?.hold ?? p.holdTime)) {
        this.rampDownFrom = this.peak;
        this.enter('rampDown', this.t - (this.burst?.hold ?? p.holdTime));
      } else if (this.phase === 'rampDown' && this.t >= p.rampDownTime) {
        this.enter('wait', this.t - p.rampDownTime);
      } else {
        break;
      }
    }
  }

  private enter(phase: SurgePhase, carry = 0): void {
    this.phase = phase;
    this.t = carry;
    if (phase === 'wait') {
      this.waitTime = this.randomWait();
      this.burst = null;
    }
  }
}

/** 출발 감속 배수: 처음 holdSec은 mul, 그 뒤 rampSec 동안 1까지 일정하게 올라감 */
export function openingMul(t: number, o: { mul: number; holdSec: number; rampSec: number }): number {
  if (t <= o.holdSec) return o.mul;
  if (o.rampSec <= 0 || t >= o.holdSec + o.rampSec) return 1;
  return o.mul + ((1 - o.mul) * (t - o.holdSec)) / o.rampSec;
}

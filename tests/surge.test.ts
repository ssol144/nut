import { describe, expect, it } from 'vitest';
import { SURGE } from '../src/config/balance';
import { Surge, openingMul, surgeParamsForStage, type SurgeParams } from '../src/core/surge';

const params: SurgeParams = {
  peak: 3,
  waitMin: 4,
  waitMax: 4,
  warnTime: 0.5,
  rampUpTime: 0.25,
  holdTime: 1,
  rampDownTime: 0.75,
  firstDelay: 1,
};

const step = (s: Surge, t: number, safe = false, dt = 1 / 60) => {
  for (let x = 0; x < t - 1e-9; x += dt) s.update(dt, safe);
};

describe('surgeParamsForStage', () => {
  it('뒤 스테이지일수록 세고 자주 온다', () => {
    const a = surgeParamsForStage(1, SURGE);
    const b = surgeParamsForStage(50, SURGE);
    expect(a.peak).toBeCloseTo(2.5);
    expect(b.peak).toBeCloseTo(3.725);
    expect(a.waitMin).toBeCloseTo(10.5);
    expect(a.waitMax).toBeCloseTo(15);
    expect(b.waitMin).toBeLessThan(a.waitMin);
    expect(b.waitMax).toBeLessThan(a.waitMax);
    expect(b.waitMin).toBeGreaterThanOrEqual(SURGE.waitFloor);
    expect(b.waitMax).toBeGreaterThanOrEqual(b.waitMin);
  });
});

describe('Surge', () => {
  it('대기 → 예고 → 가속 → 유지 → 감속 → 대기 순서와 배수', () => {
    const s = new Surge(params, () => 0);
    expect(s.multiplier).toBe(1);
    step(s, 4.9); // 첫 대기 = firstDelay 1 + 4
    expect(s.phase).toBe('wait');
    step(s, 0.2);
    expect(s.phase).toBe('warn');
    expect(s.warning).toBe(true);
    expect(s.multiplier).toBe(1);
    step(s, 0.5);
    expect(s.phase).toBe('rampUp');
    step(s, 0.3);
    expect(s.phase).toBe('hold');
    expect(s.multiplier).toBe(3);
    step(s, 1);
    expect(s.phase).toBe('rampDown');
    expect(s.multiplier).toBeLessThan(3);
    expect(s.multiplier).toBeGreaterThan(1);
    step(s, 0.8);
    expect(s.phase).toBe('wait');
    expect(s.multiplier).toBe(1);
  });

  it('가속 중 배수는 1에서 최고값으로 점점 커진다', () => {
    const s = new Surge(params, () => 0);
    step(s, 5.5 + 0.01);
    let prev = 1;
    for (let i = 0; i < 14; i++) {
      step(s, 1 / 60);
      expect(s.multiplier).toBeGreaterThanOrEqual(prev);
      prev = s.multiplier;
    }
  });

  it('안전 구간(방어선 근처)에서는 돌진이 시작되지 않는다', () => {
    const s = new Surge(params, () => 0);
    step(s, 20, true);
    expect(s.phase).toBe('wait');
    expect(s.multiplier).toBe(1);
    // 안전 구간을 벗어나면 바로 예고 시작
    step(s, 1 / 60, false);
    expect(s.phase).toBe('warn');
  });

  it('돌진 중 안전 구간에 들어가면 현재 배수에서 바로 감속', () => {
    const s = new Surge(params, () => 0);
    step(s, 5 + 0.5 + 0.25 + 0.5); // 유지 중간
    expect(s.phase).toBe('hold');
    s.update(1 / 60, true);
    expect(s.phase).toBe('rampDown');
    expect(s.multiplier).toBeGreaterThan(2.9);
    step(s, 0.8, true);
    expect(s.phase).toBe('wait');
    expect(s.multiplier).toBe(1);
  });

  it('예고 중 안전 구간에 들어가면 취소', () => {
    const s = new Surge(params, () => 0);
    step(s, 5.2);
    expect(s.phase).toBe('warn');
    s.update(1 / 60, true);
    expect(s.phase).toBe('wait');
  });
});

describe('Surge 강제 돌진 (보스 폭주)', () => {
  it('지정한 배수·유지 시간으로 한 번 돌진한 뒤 원래 수치로 돌아온다', () => {
    const s = new Surge(params, () => 0);
    s.trigger(2, 5, 1);
    expect(s.phase).toBe('warn');
    step(s, 1 + 0.3);
    expect(s.phase).toBe('hold');
    expect(s.multiplier).toBe(2);
    step(s, 4.5);
    expect(s.phase).toBe('hold'); // 5초 유지
    step(s, 0.6);
    expect(s.phase).toBe('rampDown');
    step(s, 0.8);
    expect(s.phase).toBe('wait');
    // 다음 일반 돌진은 원래 최고 배수
    step(s, 4 + 0.5 + 0.3);
    expect(s.phase).toBe('hold');
    expect(s.multiplier).toBe(3);
  });
});

describe('출발 감속', () => {
  it('처음엔 느리고 서서히 원래 속도로', () => {
    const o = { mul: 0.6, holdSec: 15, rampSec: 10 };
    expect(openingMul(0, o)).toBeCloseTo(0.6);
    expect(openingMul(15, o)).toBeCloseTo(0.6);
    expect(openingMul(20, o)).toBeCloseTo(0.8);
    expect(openingMul(25, o)).toBe(1);
    expect(openingMul(100, o)).toBe(1);
  });
});

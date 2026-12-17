/**
 * 충돌과 피해 계산. 충돌은 테마 모양과 상관없이 항상 원형.
 */
import { GACHA } from '../config/balance';

export interface Circle {
  x: number;
  y: number;
  r: number;
}

export function circlesOverlap(a: Circle, b: Circle): boolean {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const rr = a.r + b.r;
  return dx * dx + dy * dy <= rr * rr;
}

/**
 * 탄과 겹치는 목표 중 탄에 가장 가까운 것의 위치(index)를 돌려준다. 없으면 -1.
 */
export function findHit(bullet: Circle, targets: readonly Circle[]): number {
  let best = -1;
  let bestDist = Infinity;
  for (let i = 0; i < targets.length; i++) {
    const t = targets[i];
    if (!circlesOverlap(bullet, t)) continue;
    const dist = (bullet.x - t.x) ** 2 + (bullet.y - t.y) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return best;
}

/** 무기 기본 피해 × 배율 (2단계부터 강화·치명타가 여기 들어간다) */
export function computeDamage(base: number, multiplier = 1): number {
  return Math.max(0, base * multiplier);
}

/** 치명타 포함 피해. critChance 0~1 */
export function rollDamage(
  base: number,
  damageMul: number,
  critChance: number,
  critMultiplier: number,
  rng: () => number = Math.random,
): { amount: number; crit: boolean } {
  const crit = critChance > 0 && rng() < critChance;
  return { amount: computeDamage(base, damageMul * (crit ? critMultiplier : 1)), crit };
}

/**
 * (x, y)에서 range 안에 있는 목표 중 가장 가까운 것 (exclude에 든 index는 제외). 없으면 -1.
 * 전기 체인 튕김에 쓴다.
 */
export function findNearest(
  x: number,
  y: number,
  targets: readonly Circle[],
  range: number,
  exclude: ReadonlySet<number> = new Set(),
): number {
  let best = -1;
  let bestDist = range * range;
  for (let i = 0; i < targets.length; i++) {
    if (exclude.has(i)) continue;
    const t = targets[i];
    const dist = (x - t.x) ** 2 + (y - t.y) ** 2;
    if (dist <= bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return best;
}

/** 원이 반지름 r 안에 들어오는 목표 index 목록 (냉각 빔 범위) */
export function findInRadius(x: number, y: number, r: number, targets: readonly Circle[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < targets.length; i++) {
    if (circlesOverlap({ x, y, r }, targets[i])) out.push(i);
  }
  return out;
}

/** 랜덤 보급 효과 고르기 (r: 0~1 난수). 0 번개, 1 정지, 2 공격력, 3 미사일 (balance.ts GACHA.weights) */
export function pickGachaEffect(r: number, weights: readonly number[] = GACHA.weights): number {
  const sum = weights.reduce((a, b) => a + Math.max(0, b), 0);
  if (sum <= 0) return 0;
  let x = Math.min(0.999999, Math.max(0, r)) * sum;
  for (let i = 0; i < weights.length; i++) {
    x -= Math.max(0, weights[i]);
    if (x < 0) return i;
  }
  return weights.length - 1;
}

/** 블랙홀 자리: 반경 r 안에 다른 칸이 가장 많은 칸의 위치 (같으면 앞쪽 칸) */
export function densestPoint(targets: readonly Circle[], r: number): { x: number; y: number } {
  let best = 0;
  let bestN = -1;
  for (let i = 0; i < targets.length; i++) {
    let n = 0;
    for (let j = 0; j < targets.length; j++) {
      if ((targets[i].x - targets[j].x) ** 2 + (targets[i].y - targets[j].y) ** 2 <= r * r) n++;
    }
    if (n > bestN) {
      bestN = n;
      best = i;
    }
  }
  const t = targets[best];
  return t ? { x: t.x, y: t.y } : { x: 0, y: 0 };
}

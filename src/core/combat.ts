/**
 * 충돌과 피해 계산. 충돌은 테마 모양과 상관없이 항상 원형.
 */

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

/**
 * 해바라기씨 그림 (앱 아이콘, 창고 더미, 빨려 가는 연출에 같이 씀).
 * 한쪽이 뾰족한 물방울 모양, 검은 껍질에 흰 줄무늬.
 */
import type { G } from '../types';

export const SEED = {
  shell: 0x2f2c36,
  shellLight: 0x4a4654,
  stripe: 0xeee6d2,
  outline: 0x15131a,
  kernel: 0xf3e3b8,
} as const;

/** 길이 방향 위치 t(-1 뾰족한 끝 ~ 1 둥근 끝)에서 반폭 비율 */
function halfWidth(t: number): number {
  return Math.sqrt(Math.max(0, 1 - t * t)) * Math.pow((1 + t) / 2, 0.55);
}

function outlinePts(x: number, y: number, len: number, wid: number, rot: number, grow = 0) {
  const pts = [];
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const n = 28;
  for (let i = 0; i <= n * 2; i++) {
    const a = (Math.PI * i) / n;
    const t = Math.cos(a);
    const side = Math.sin(a) >= 0 ? 1 : -1;
    const u = (t * len) / 2 + (t * grow);
    const v = side * (halfWidth(t) * wid) / 2 + side * grow;
    pts.push({ x: x + u * c - v * s, y: y + u * s + v * c });
  }
  return pts;
}

/**
 * 해바라기씨 하나. (x, y) 중심, len 길이, rot 방향(뾰족한 끝이 rot+π 쪽).
 * outline > 0 이면 그 두께로 테두리를 먼저 깐다.
 */
export function drawSeed(
  g: G,
  x: number,
  y: number,
  len: number,
  rot: number,
  outline = len * 0.07,
  bitten = false,
  colors: Partial<Record<keyof typeof SEED, number>> = {},
): void {
  const S = { ...SEED, ...colors };
  const wid = len * 0.58;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const at = (u: number, v: number) => ({ x: x + u * c - v * s, y: y + u * s + v * c });

  if (outline > 0) {
    g.fillStyle(S.outline, 1);
    g.fillPoints(outlinePts(x, y, len, wid, rot, outline), true);
  }
  g.fillStyle(S.shell, 1);
  g.fillPoints(outlinePts(x, y, len, wid, rot), true);

  // 흰 줄무늬 (길이 방향 2줄)
  g.lineStyle(Math.max(1, len * 0.045), S.stripe, 0.95);
  for (const k of [-0.5, 0.5]) {
    g.beginPath();
    let first = true;
    for (let i = 0; i <= 12; i++) {
      const t = -0.78 + (1.6 * i) / 12;
      const p = at((t * len) / 2, (k * halfWidth(t) * wid) / 2);
      if (first) g.moveTo(p.x, p.y);
      else g.lineTo(p.x, p.y);
      first = false;
    }
    g.strokePath();
  }
  // 윤기
  const hl = at(len * 0.12, -wid * 0.22);
  g.fillStyle(0xffffff, 0.28);
  g.fillEllipse(hl.x, hl.y, len * 0.22, len * 0.08);

  // 깨문 자리: 뾰족한 끝이 갈라져 속살이 보임
  if (bitten) {
    const k1 = at(-len * 0.36, 0);
    g.fillStyle(S.kernel, 1);
    g.fillEllipse(k1.x, k1.y, len * 0.16, len * 0.16);
  }
}

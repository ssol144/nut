/**
 * 너트 창고 (14장 아트 방향): 하단형은 화면 맨 아래 창고 건물 + 양옆 황금 너트 더미,
 * 중앙형은 로봇 발밑 너트 더미. 지켜야 할 대상이 눈에 보이게 한다.
 */
import type { G, Size } from '../types';
import { hexagon } from './art';
import { COLORS as C } from './palette';

export const WAREHOUSE_W = 720;
export const WAREHOUSE_H = 140;
/** 창고 정면 간판 중심 (텍스처 안 좌표). 글자는 전투 화면이 올린다 */
export const WAREHOUSE_SIGN = { x: 360, y: 66 } as const;

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function nut(g: G, x: number, y: number, r: number, rot: number): void {
  g.fillStyle(C.outline, 1);
  g.fillPoints(hexagon(x, y + 1, r + 2, rot), true);
  g.fillStyle(C.goldDark, 1);
  g.fillPoints(hexagon(x, y + 1, r, rot), true);
  g.fillStyle(C.gold, 1);
  g.fillPoints(hexagon(x, y - 1, r * 0.86, rot), true);
  g.fillStyle(C.goldDark, 1);
  g.fillCircle(x, y - 1, r * 0.36);
  g.fillStyle(0xffffff, 0.35);
  g.fillCircle(x - r * 0.4, y - r * 0.45, r * 0.16);
}

/** 산 모양 너트 더미: 아래 줄부터 쌓아 올림 */
function pile(g: G, cx: number, baseY: number, width: number, rows: number, r: number, seed: number): void {
  const rand = rng(seed);
  for (let row = 0; row < rows; row++) {
    const w = width * (1 - row / (rows + 0.5));
    const n = Math.max(1, Math.floor(w / (r * 1.7)));
    const y = baseY - row * r * 1.35;
    for (let i = 0; i < n; i++) {
      const x = cx - w / 2 + (i + 0.5) * (w / n) + (rand() - 0.5) * r * 0.5;
      nut(g, x, y + (rand() - 0.5) * 3, r * (0.85 + rand() * 0.3), rand() * Math.PI);
    }
  }
}

export function drawWarehouse(g: G): Size {
  const W = WAREHOUSE_W;
  const H = WAREHOUSE_H;
  // 바닥 그림자
  g.fillStyle(0x000000, 0.35);
  g.fillEllipse(W / 2, H - 8, W * 0.95, 30);

  // 양옆 너트 더미
  pile(g, 130, H - 18, 220, 4, 15, 11);
  pile(g, W - 130, H - 18, 220, 4, 15, 23);

  // 창고 건물
  const bx = 250;
  const bw = 220;
  const by = 30;
  g.fillStyle(C.outline, 1);
  g.fillRoundedRect(bx - 4, by - 4, bw + 8, H - by - 8, 8);
  g.fillStyle(C.metalDark, 1);
  g.fillRoundedRect(bx, by, bw, H - by - 14, 6);
  // 지붕
  g.fillStyle(C.outline, 1);
  g.fillTriangle(bx - 22, by + 8, W / 2, by - 30, bx + bw + 22, by + 8);
  g.fillStyle(C.supply, 1);
  g.fillTriangle(bx - 12, by + 4, W / 2, by - 24, bx + bw + 12, by + 4);
  g.fillStyle(C.supplyLight, 1);
  g.fillTriangle(W / 2 - 40, by - 4, W / 2, by - 24, W / 2 + 40, by - 4);
  // 간판
  g.fillStyle(C.outline, 1);
  g.fillRoundedRect(WAREHOUSE_SIGN.x - 82, WAREHOUSE_SIGN.y - 18, 164, 36, 8);
  g.fillStyle(0x2a3350, 1);
  g.fillRoundedRect(WAREHOUSE_SIGN.x - 78, WAREHOUSE_SIGN.y - 14, 156, 28, 6);
  // 열린 문 안에 쌓인 너트
  const dy = 88;
  g.fillStyle(C.outline, 1);
  g.fillRect(bx + 30, dy, bw - 60, H - dy - 14);
  g.fillStyle(0x10141f, 1);
  g.fillRect(bx + 34, dy + 4, bw - 68, H - dy - 18);
  pile(g, W / 2, H - 22, bw - 76, 2, 11, 37);
  // 문 위 경고 줄무늬
  for (let i = 0; i < 8; i++) {
    g.fillStyle(i % 2 === 0 ? C.gold : C.outline, 1);
    g.fillRect(bx + 30 + i * ((bw - 60) / 8), dy - 6, (bw - 60) / 8, 6);
  }
  // 옆 벽 창문
  g.fillStyle(C.glass, 0.7);
  g.fillRoundedRect(bx + 8, 52, 16, 22, 4);
  g.fillRoundedRect(bx + bw - 24, 52, 16, 22, 4);
  return { w: W, h: H };
}

export function drawNutPile(g: G): Size {
  g.fillStyle(0x000000, 0.35);
  g.fillEllipse(110, 92, 210, 26);
  pile(g, 110, 84, 200, 4, 14, 51);
  return { w: 220, h: 104 };
}

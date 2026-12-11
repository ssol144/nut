/**
 * 너트 창고 (14장 아트 방향): 하단형은 화면 맨 아래 창고 건물 + 양옆 해바라기씨 더미,
 * 중앙형은 로봇 발밑 해바라기씨 더미 (5-3 뒤 사용자 결정: 황금 너트 → 해바라기씨). 지켜야 할 대상이 눈에 보이게 한다.
 */
import type { G, Size } from '../types';
import { drawSeed } from './seed';
import { COLORS as C } from './palette';

export const WAREHOUSE_W = 720;
export const WAREHOUSE_H = 140;
/** 창고 정면 간판 중심 (텍스처 안 좌표). 글자 대신 해바라기 그림 */
const WAREHOUSE_SIGN = { x: 360, y: 66 } as const;

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 더미 속 해바라기씨 하나 (r = 반지름 정도 크기) */
function seedAt(g: G, x: number, y: number, r: number, rot: number): void {
  drawSeed(g, x, y, r * 2.2, rot, 1.4);
}

/** 해바라기 꽃 그림 (자루 앞 무늬) */
function sunflower(g: G, x: number, y: number, r: number): void {
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI * 2 * i) / 10;
    g.fillStyle(0xffc62e, 1);
    g.fillEllipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.62, r * 0.62);
  }
  g.fillStyle(0x7a4a22, 1);
  g.fillCircle(x, y, r * 0.48);
  g.fillStyle(0x5a3418, 1);
  g.fillCircle(x + r * 0.08, y + r * 0.08, r * 0.3);
}

/** 해바라기씨가 가득 찬 삼베 자루 (아래 가운데 기준) */
function sack(g: G, cx: number, baseY: number, w: number, h: number, seedNo: number): void {
  const OL = 0x4a2f1f;
  const top = baseY - h;
  // 몸통
  g.fillStyle(OL, 1);
  g.fillRoundedRect(cx - w / 2 - 4, top + h * 0.18 - 4, w + 8, h * 0.82 + 8, w * 0.28);
  g.fillStyle(0xd9b37c, 1);
  g.fillRoundedRect(cx - w / 2, top + h * 0.18, w, h * 0.82, w * 0.26);
  g.fillStyle(0xc49a62, 1);
  g.fillRoundedRect(cx - w / 2, top + h * 0.72, w, h * 0.28, { tl: 0, tr: 0, bl: w * 0.26, br: w * 0.26 });
  // 접힌 입구
  g.fillStyle(OL, 1);
  g.fillEllipse(cx, top + h * 0.2, w * 0.98 + 8, h * 0.3 + 8);
  g.fillStyle(0xe8c895, 1);
  g.fillEllipse(cx, top + h * 0.2, w * 0.98, h * 0.3);
  // 입구에 수북한 씨앗
  g.fillStyle(0x2f2c36, 1);
  g.fillEllipse(cx, top + h * 0.16, w * 0.8, h * 0.22);
  pile(g, cx, top + h * 0.2, w * 0.78, 2, 9, seedNo);
  // 해바라기 무늬
  sunflower(g, cx, top + h * 0.6, Math.min(w, h) * 0.2);
}

/** 산 모양 해바라기씨 더미: 아래 줄부터 쌓아 올림 */
function pile(g: G, cx: number, baseY: number, width: number, rows: number, r: number, seed: number): void {
  const rand = rng(seed);
  for (let row = 0; row < rows; row++) {
    const w = width * (1 - row / (rows + 0.5));
    const n = Math.max(1, Math.floor(w / (r * 1.25)));
    const y = baseY - row * r * 1.05;
    for (let i = 0; i < n; i++) {
      const x = cx - w / 2 + (i + 0.5) * (w / n) + (rand() - 0.5) * r * 0.5;
      seedAt(g, x, y + (rand() - 0.5) * 3, r * (0.85 + rand() * 0.3), rand() * Math.PI * 2);
    }
  }
}

export function drawWarehouse(g: G): Size {
  const W = WAREHOUSE_W;
  const H = WAREHOUSE_H;
  // 바닥 그림자
  g.fillStyle(0x000000, 0.35);
  g.fillEllipse(W / 2, H - 8, W * 0.95, 30);

  // 양옆: 해바라기씨 자루 + 쏟아진 씨앗
  sack(g, 92, H - 22, 96, 96, 11);
  sack(g, 180, H - 16, 80, 76, 13);
  sack(g, W - 92, H - 22, 96, 96, 23);
  sack(g, W - 180, H - 16, 80, 76, 29);
  pile(g, 136, H - 12, 120, 2, 9, 31);
  pile(g, W - 136, H - 12, 120, 2, 9, 41);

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
  // 간판: 동그란 판에 해바라기 + 양옆 씨앗
  g.fillStyle(C.outline, 1);
  g.fillRoundedRect(WAREHOUSE_SIGN.x - 82, WAREHOUSE_SIGN.y - 18, 164, 36, 18);
  g.fillStyle(0x2a3350, 1);
  g.fillRoundedRect(WAREHOUSE_SIGN.x - 78, WAREHOUSE_SIGN.y - 14, 156, 28, 14);
  g.fillStyle(C.outline, 1);
  g.fillCircle(WAREHOUSE_SIGN.x, WAREHOUSE_SIGN.y, 24);
  sunflower(g, WAREHOUSE_SIGN.x, WAREHOUSE_SIGN.y, 21);
  drawSeed(g, WAREHOUSE_SIGN.x - 52, WAREHOUSE_SIGN.y, 26, 0, 1.5);
  drawSeed(g, WAREHOUSE_SIGN.x + 52, WAREHOUSE_SIGN.y, 26, Math.PI, 1.5);
  // 열린 문 안에 쌓인 해바라기씨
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
  sack(g, 54, 86, 70, 70, 51);
  sack(g, 166, 86, 70, 70, 53);
  pile(g, 110, 90, 150, 4, 11, 57);
  return { w: 220, h: 104 };
}

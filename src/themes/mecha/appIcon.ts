/**
 * 앱 아이콘·시작 화면 그림 (5-3). 햄스터가 황금 너트를 깨무는 모습.
 * 안드로이드 적응형 아이콘 규격(108 단위 정사각형, 가운데 지름 66 원 안이 안전 영역)으로 그리고 size에 맞춰 늘린다.
 * PNG로 내보내는 일은 scripts/make-app-icons.mjs 가 한다.
 */
import type { G } from '../types';
import { hexagon } from './art';
import { COLORS as C } from './palette';

const U = 108;

/** 시작 화면·아이콘 바탕색 (CSS) */
export const APP_ICON_BG = '#18203a';

/** 시드 고정 난수 (별 위치가 매번 같도록) */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lerpColor(a: number, b: number, t: number): number {
  const ch = (sh: number) => Math.round(((a >> sh) & 255) * (1 - t) + ((b >> sh) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** 배경: 어두운 우주 하늘 + 별 + 가운데 은은한 빛 */
export function drawAppIconBackground(g: G, size: number): void {
  const k = size / U;
  const bands = 48;
  for (let i = 0; i < bands; i++) {
    g.fillStyle(lerpColor(0x24305a, 0x10152a, i / (bands - 1)), 1);
    g.fillRect(0, (size * i) / bands, size, size / bands + 1);
  }
  // 가운데 빛
  for (let i = 6; i >= 1; i--) {
    g.fillStyle(C.laser, 0.035);
    g.fillCircle(54 * k, 56 * k, (14 + i * 6) * k);
  }
  // 별
  const r = rng(7);
  for (let i = 0; i < 40; i++) {
    const x = r() * U;
    const y = r() * U;
    g.fillStyle(C.star, 0.35 + r() * 0.5);
    g.fillCircle(x * k, y * k, (0.35 + r() * 0.6) * k);
  }
}

/** 앞 그림: 햄스터 얼굴 + 앞발로 잡고 깨무는 황금 너트 + 금 간 자국 */
export function drawAppIconForeground(g: G, size: number): void {
  const k = size / U;
  const circle = (x: number, y: number, r: number) => g.fillCircle(x * k, y * k, r * k);
  const ellipse = (x: number, y: number, w: number, h: number) => g.fillEllipse(x * k, y * k, w * k, h * k);
  const hex = (x: number, y: number, r: number) =>
    g.fillPoints(hexagon(x * k, y * k, r * k), true);
  const O = C.outline;
  // 원형으로 잘리는 런처에서도 귀가 닿지 않게 가운데 기준 90%로 그림
  const shrink = 0.9;
  g.save();
  g.translateCanvas(54 * k * (1 - shrink), 54 * k * (1 - shrink));
  g.scaleCanvas(shrink, shrink);

  // ── 굵은 테두리 (먼저 크게 깔기) ──
  g.fillStyle(O, 1);
  circle(39, 33, 8.6);
  circle(69, 33, 8.6);
  circle(54, 50, 22.6);
  hex(54, 73, 14.2);
  circle(42, 75, 6.4);
  circle(66, 75, 6.4);

  // ── 귀 ──
  g.fillStyle(C.hamster, 1);
  circle(39, 33, 7);
  circle(69, 33, 7);
  g.fillStyle(C.hamsterPink, 1);
  circle(39, 33, 4);
  circle(69, 33, 4);

  // ── 머리 ──
  g.fillStyle(C.hamster, 1);
  circle(54, 50, 21);
  // 정수리 줄무늬
  g.fillStyle(0xd98b3f, 1);
  ellipse(54, 33, 7, 8);
  // 볼·입가 크림색
  g.fillStyle(C.hamsterCream, 1);
  ellipse(54, 60, 34, 20);
  // 볼 (빵빵)
  g.fillStyle(C.hamsterCream, 1);
  circle(38, 58, 8);
  circle(70, 58, 8);
  g.fillStyle(C.hamsterPink, 0.55);
  circle(37, 55, 3.6);
  circle(71, 55, 3.6);

  // ── 눈 ──
  g.fillStyle(C.eye, 1);
  circle(45, 46, 4.4);
  circle(63, 46, 4.4);
  g.fillStyle(0xffffff, 1);
  circle(46.6, 44.4, 1.7);
  circle(64.6, 44.4, 1.7);
  circle(43.8, 47.6, 0.8);
  circle(61.8, 47.6, 0.8);

  // ── 코 ──
  g.fillStyle(C.hamsterPink, 1);
  ellipse(54, 54, 6, 4);

  // ── 황금 너트 (육각, 가운데 구멍) ──
  g.fillStyle(C.goldDark, 1);
  hex(54, 73.6, 12.6);
  g.fillStyle(C.gold, 1);
  hex(54, 72.4, 11.6);
  g.fillStyle(0xffe08a, 1);
  hex(51.6, 69.8, 4.4);
  g.fillStyle(C.gold, 1);
  hex(54, 72.4, 7);
  g.fillStyle(C.goldDark, 1);
  circle(54, 72.4, 4.4);
  g.fillStyle(0x6e4f0c, 1);
  circle(54, 72.9, 3);

  // 앞니가 박힌 자리에서 갈라지는 금
  g.lineStyle(1.3 * k, 0x6e4f0c, 1);
  g.beginPath();
  g.moveTo(56.5 * k, 62.5 * k);
  g.lineTo(58.5 * k, 66 * k);
  g.lineTo(57 * k, 68.5 * k);
  g.lineTo(60 * k, 71 * k);
  g.strokePath();

  // ── 앞니 (너트 윗변을 깨묾) ──
  g.fillStyle(O, 1);
  g.fillRoundedRect(49.6 * k, 58.6 * k, 8.8 * k, 6.8 * k, 1.6 * k);
  g.fillStyle(0xffffff, 1);
  g.fillRoundedRect(50.4 * k, 59.2 * k, 3.4 * k, 5.6 * k, 1 * k);
  g.fillRoundedRect(54.2 * k, 59.2 * k, 3.4 * k, 5.6 * k, 1 * k);

  // ── 앞발 (너트 양쪽을 잡음) ──
  g.fillStyle(C.hamster, 1);
  circle(42, 75, 5);
  circle(66, 75, 5);
  g.fillStyle(C.hamsterCream, 1);
  circle(42.4, 76.2, 2.6);
  circle(65.6, 76.2, 2.6);

  // ── 깨지는 조각 (작은 너트 파편) ──
  g.fillStyle(C.gold, 1);
  g.fillPoints(hexagon(74 * k, 64 * k, 2.2 * k, 0.4), true);
  g.fillPoints(hexagon(77.5 * k, 70 * k, 1.5 * k, 0.9), true);
  g.fillStyle(0xffffff, 0.9);
  circle(32, 66, 1.2);
  circle(29.5, 70.5, 0.8);
  g.restore();
}

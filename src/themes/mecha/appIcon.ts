/**
 * 앱 아이콘·시작 화면 그림 (5-3). 볼 빵빵한 햄스터가 해바라기씨를 들고 먹는 모습.
 * 안드로이드 적응형 아이콘 규격(108 단위 정사각형, 가운데 지름 66 원 안이 안전 영역)으로 그리고 size에 맞춰 늘린다.
 * PNG로 내보내는 일은 scripts/make-app-icons.mjs 가 한다.
 */
import type { G } from '../types';
import { drawSeed, SEED } from './seed';

const U = 108;

/** 시작 화면·아이콘 바탕색 (CSS) */
export const APP_ICON_BG = '#262a5e';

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

/** 배경: 보랏빛 우주 하늘 + 반짝이는 별 + 뒤에서 비추는 따뜻한 달빛 */
export function drawAppIconBackground(g: G, size: number): void {
  const k = size / U;
  const bands = 64;
  for (let i = 0; i < bands; i++) {
    g.fillStyle(lerpColor(0x3a3f8f, 0x171b3d, i / (bands - 1)), 1);
    g.fillRect(0, (size * i) / bands, size, size / bands + 1);
  }
  // 달빛 (햄스터 뒤 둥근 후광)
  for (let i = 8; i >= 1; i--) {
    g.fillStyle(0xffe6a0, 0.045);
    g.fillCircle(54 * k, 50 * k, (16 + i * 4.2) * k);
  }
  g.fillStyle(0xfff3cf, 0.16);
  g.fillCircle(54 * k, 50 * k, 30 * k);
  // 작은 별
  const r = rng(11);
  for (let i = 0; i < 46; i++) {
    const x = r() * U;
    const y = r() * U;
    g.fillStyle(0xffffff, 0.3 + r() * 0.5);
    g.fillCircle(x * k, y * k, (0.3 + r() * 0.5) * k);
  }
  // 반짝이 (네 갈래 별)
  const sparkle = (x: number, y: number, s: number) => {
    g.fillStyle(0xfff6d8, 0.95);
    g.fillPoints(
      [
        { x: x * k, y: (y - s) * k },
        { x: (x + s * 0.25) * k, y: (y - s * 0.25) * k },
        { x: (x + s) * k, y: y * k },
        { x: (x + s * 0.25) * k, y: (y + s * 0.25) * k },
        { x: x * k, y: (y + s) * k },
        { x: (x - s * 0.25) * k, y: (y + s * 0.25) * k },
        { x: (x - s) * k, y: y * k },
        { x: (x - s * 0.25) * k, y: (y - s * 0.25) * k },
      ],
      true,
    );
  };
  sparkle(24, 30, 3.2);
  sparkle(85, 26, 2.4);
  sparkle(84, 80, 2.8);
  sparkle(22, 76, 1.8);
}

/** 앞 그림: 볼 빵빵한 햄스터가 두 앞발로 해바라기씨를 들고 오물오물 */
export function drawAppIconForeground(g: G, size: number): void {
  const k = size / U;
  const circle = (x: number, y: number, r: number) => g.fillCircle(x * k, y * k, r * k);
  const ellipse = (x: number, y: number, w: number, h: number) => g.fillEllipse(x * k, y * k, w * k, h * k);
  const OL = 0x5b3a26; // 부드러운 갈색 테두리
  const FUR = 0xf6ad5f;
  const FUR_DARK = 0xe08f43;
  const CREAM = 0xfff4e2;
  const PINK = 0xff9fb4;
  const o = 1.7; // 테두리 두께
  // 원형으로 잘려도 귀까지 보이게 가운데 기준 80%로 그림
  const shrink = 0.8;
  g.save();
  g.translateCanvas(54 * k * (1 - shrink), 56 * k * (1 - shrink));
  g.scaleCanvas(shrink, shrink);

  // ── 몸 (아래로 이어짐) ──
  g.fillStyle(OL, 1);
  ellipse(54, 86, 52 + o * 2, 30 + o * 2);
  g.fillStyle(FUR, 1);
  ellipse(54, 86, 52, 30);
  g.fillStyle(CREAM, 1);
  ellipse(54, 88, 30, 20);

  // ── 귀 ──
  for (const ex of [38, 70]) {
    g.fillStyle(OL, 1);
    circle(ex, 34, 7 + o);
    g.fillStyle(FUR, 1);
    circle(ex, 34, 7);
    g.fillStyle(PINK, 1);
    circle(ex, 34.6, 4.2);
  }

  // ── 머리 (넓적하고 동글) ──
  g.fillStyle(OL, 1);
  ellipse(54, 54, 58 + o * 2, 48 + o * 2);
  // 빵빵한 볼 테두리
  circle(33, 62, 11.5 + o);
  circle(75, 62, 11.5 + o);
  g.fillStyle(FUR, 1);
  ellipse(54, 54, 58, 48);
  circle(33, 62, 11.5);
  circle(75, 62, 11.5);
  // 정수리 무늬
  g.fillStyle(FUR_DARK, 1);
  ellipse(54, 35.5, 10, 9);
  g.fillStyle(FUR, 1);
  ellipse(54, 38.5, 12, 6);
  // 얼굴 아래 크림색 + 볼
  g.fillStyle(CREAM, 1);
  ellipse(54, 65, 40, 22);
  circle(34, 63, 10);
  circle(74, 63, 10);

  // ── 눈 (크고 반짝) ──
  for (const ex of [43, 65]) {
    g.fillStyle(0x24161a, 1);
    ellipse(ex, 51, 10, 11);
    g.fillStyle(0x5a3b45, 1);
    ellipse(ex, 53.5, 7, 4.5);
    g.fillStyle(0xffffff, 1);
    circle(ex + 1.9, 48.6, 2.4);
    circle(ex - 2, 54, 1.1);
  }

  // ── 볼터치 ──
  g.fillStyle(PINK, 0.6);
  ellipse(33, 60, 9, 5.5);
  ellipse(75, 60, 9, 5.5);

  // ── 코와 입 (ω) ──
  g.fillStyle(PINK, 1);
  ellipse(54, 57.5, 4.6, 3.2);
  g.lineStyle(1.1 * k, OL, 1);
  g.beginPath();
  g.arc(52 * k, 60 * k, 2 * k, 0.15, Math.PI - 0.15, false);
  g.strokePath();
  g.beginPath();
  g.arc(56 * k, 60 * k, 2 * k, 0.15, Math.PI - 0.15, false);
  g.strokePath();

  // ── 해바라기씨 (뾰족한 끝을 입에 물고 있음) ──
  drawSeed(g, 54 * k, 71 * k, 26 * k, Math.PI / 2 + 0.18, 1.6 * k, true);

  // ── 앞발 (씨앗 양옆을 꼭 잡음) ──
  for (const [px, py] of [
    [47.5, 74],
    [60.5, 71.5],
  ] as const) {
    g.fillStyle(OL, 1);
    ellipse(px, py, 7.4 + o * 2, 6.4 + o * 2);
    g.fillStyle(FUR, 1);
    ellipse(px, py, 7.4, 6.4);
    g.fillStyle(PINK, 0.9);
    ellipse(px, py + 0.8, 3.4, 2.4);
  }

  // ── 껍질 부스러기 ──
  g.fillStyle(SEED.shell, 1);
  g.fillTriangle(78 * k, 76 * k, 81 * k, 74 * k, 80.5 * k, 78 * k);
  g.fillStyle(SEED.stripe, 1);
  g.fillTriangle(28 * k, 78 * k, 30.5 * k, 76.5 * k, 30 * k, 79.8 * k);
  g.restore();
}

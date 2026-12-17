/**
 * 앱 아이콘·시작 화면 그림 (5-3). 통통한 햄스터가 해바라기씨를 두 앞발로 들고 오물오물 먹는 모습.
 * 파스텔 색, 얇은 갈색 테두리, 작은 점 눈, 볼터치, 흰 배.
 * 안드로이드 적응형 아이콘 규격(108 단위 정사각형, 가운데 지름 66 원 안이 안전 영역)으로 그리고 size에 맞춰 늘린다.
 * PNG로 내보내는 일은 scripts/make-app-icons.mjs 가 한다. 시안 번호는 개발용 #appicon=번호.
 */
import type { G } from '../types';
import { drawSeed } from './seed';

const U = 108;

interface Variant {
  /** 배경: 파스텔 단색 + 바닥 그림자 / 우주 */
  bg: { kind: 'pastel'; color: number; shadow: number } | { kind: 'space' };
  fur: number;
  furDark: number;
  belly: number;
  /** 이마 줄무늬 */
  stripes: boolean;
  /** 눈: 점 눈 / 행복하게 감은 눈 */
  eyes: 'dot' | 'happy';
  /** 볼 주머니에 씨앗을 넣어 빵빵 */
  stuffed: boolean;
}

const LINE = 0x6b4630;
const PINK = 0xf4a3a0;

export const APP_ICON_VARIANTS: Variant[] = [
  // 1. 베이지 햄스터 + 크림색 배경
  { bg: { kind: 'pastel', color: 0xfbe6b8, shadow: 0xf2c99a }, fur: 0xe9cf9e, furDark: 0xc9a46e, belly: 0xffffff, stripes: true, eyes: 'dot', stuffed: false },
  // 2. 귤색 햄스터 + 줄무늬 + 복숭아색 배경
  { bg: { kind: 'pastel', color: 0xffe0cc, shadow: 0xf5c2a6 }, fur: 0xf5c27e, furDark: 0xe39a52, belly: 0xfffaf0, stripes: true, eyes: 'dot', stuffed: false },
  // 3. 볼 빵빵, 눈 감고 냠냠 + 민트 배경
  { bg: { kind: 'pastel', color: 0xd9f1e4, shadow: 0xb7dfc9 }, fur: 0xf0c48a, furDark: 0xd99b5a, belly: 0xffffff, stripes: false, eyes: 'happy', stuffed: true },
  // 4. 2번 햄스터 + 게임과 같은 우주 배경
  { bg: { kind: 'space' }, fur: 0xf5c27e, furDark: 0xe39a52, belly: 0xfffaf0, stripes: true, eyes: 'dot', stuffed: false },
  // 5. 3번(민트 배경, 볼 빵빵, 눈 감고 냠냠) + 1번 털색·줄무늬 (사용자 선택)
  { bg: { kind: 'pastel', color: 0xd9f1e4, shadow: 0xb7dfc9 }, fur: 0xe9cf9e, furDark: 0xc9a46e, belly: 0xffffff, stripes: true, eyes: 'happy', stuffed: true },
];

/** 확정 시안 (APP_ICON_VARIANTS 번호, 1부터) */
export const APP_ICON_DEFAULT = 5;

function variantOf(n?: number): Variant {
  return APP_ICON_VARIANTS[(n ?? APP_ICON_DEFAULT) - 1] ?? APP_ICON_VARIANTS[0];
}

function hexCss(c: number): string {
  return `#${c.toString(16).padStart(6, '0')}`;
}

/** 시작 화면 바탕색 (CSS) */
export function appIconBg(n?: number): string {
  const v = variantOf(n);
  return v.bg.kind === 'pastel' ? hexCss(v.bg.color) : '#262a5e';
}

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

export function drawAppIconBackground(g: G, size: number, n?: number): void {
  const v = variantOf(n);
  const k = size / U;
  if (v.bg.kind === 'pastel') {
    g.fillStyle(v.bg.color, 1);
    g.fillRect(0, 0, size, size);
    // 작은 씨앗 무늬 (아주 옅게)
    const r = rng(5);
    for (let i = 0; i < 14; i++) {
      const x = 8 + r() * 92;
      const y = 8 + r() * 92;
      if (Math.hypot(x - 54, y - 56) < 36) continue;
      g.fillStyle(v.bg.shadow, 0.55);
      g.fillEllipse(x * k, y * k, 3.2 * k, 2 * k);
    }
    return;
  }
  const bands = 64;
  for (let i = 0; i < bands; i++) {
    g.fillStyle(lerpColor(0x3a3f8f, 0x171b3d, i / (bands - 1)), 1);
    g.fillRect(0, (size * i) / bands, size, size / bands + 1);
  }
  for (let i = 8; i >= 1; i--) {
    g.fillStyle(0xffe6a0, 0.04);
    g.fillCircle(54 * k, 54 * k, (16 + i * 4.2) * k);
  }
  const r = rng(11);
  for (let i = 0; i < 46; i++) {
    g.fillStyle(0xffffff, 0.3 + r() * 0.5);
    g.fillCircle(r() * size, r() * size, (0.3 + r() * 0.5) * k);
  }
}

/** 앞 그림: 통통한 햄스터가 해바라기씨를 들고 먹음 */
export function drawAppIconForeground(g: G, size: number, n?: number): void {
  const v = variantOf(n);
  const k = size / U;
  const C = (x: number, y: number, r: number) => g.fillCircle(x * k, y * k, r * k);
  const E = (x: number, y: number, w: number, h: number) => g.fillEllipse(x * k, y * k, w * k, h * k);
  const o = 1.25; // 테두리 두께
  /** 호를 짧은 직선으로 이어 그림 */
  const arcLine = (cx: number, cy: number, r: number, a0: number, a1: number) => {
    g.beginPath();
    for (let i = 0; i <= 16; i++) {
      const a = a0 + ((a1 - a0) * i) / 16;
      const x = (cx + Math.cos(a) * r) * k;
      const y = (cy + Math.sin(a) * r) * k;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.strokePath();
  };

  // 원형으로 잘려도 다 보이게 가운데 기준으로 줄여 그림
  const shrink = 0.76;
  g.save();
  g.translateCanvas(54 * k * (1 - shrink), 57 * k * (1 - shrink));
  g.scaleCanvas(shrink, shrink);

  // 바닥 그림자
  if (v.bg.kind === 'pastel') {
    g.fillStyle(v.bg.shadow, 1);
    E(54, 92, 64, 10);
  } else {
    g.fillStyle(0x000000, 0.25);
    E(54, 92, 60, 9);
  }

  // ── 실루엣 (몸 + 머리 + 볼). grow만큼 키워 그리면 테두리 ──
  const cheekR = v.stuffed ? 12 : 9;
  const cheekX = v.stuffed ? 18.5 : 17;
  const shapes = (grow: number) => {
    E(54, 66, 64 + grow * 2, 50 + grow * 2); // 몸
    E(54, 46, 54 + grow * 2, 42 + grow * 2); // 머리
    C(54 - cheekX, 54, cheekR + grow); // 볼
    C(54 + cheekX, 54, cheekR + grow);
  };
  g.fillStyle(LINE, 1);
  C(36, 29, 6.6 + o);
  C(72, 29, 6.6 + o);
  E(42, 89.5, 11 + o * 2, 6 + o * 2);
  E(66, 89.5, 11 + o * 2, 6 + o * 2);
  shapes(o);

  // ── 귀 ──
  g.fillStyle(v.fur, 1);
  C(36, 29, 6.6);
  C(72, 29, 6.6);
  g.fillStyle(PINK, 1);
  C(36.3, 29.8, 3.8);
  C(71.7, 29.8, 3.8);

  // ── 발 ──
  g.fillStyle(0xf7c9b6, 1);
  E(42, 89.5, 11, 6);
  E(66, 89.5, 11, 6);

  // ── 털 ──
  g.fillStyle(v.fur, 1);
  shapes(0);

  // 이마 줄무늬
  if (v.stripes) {
    g.fillStyle(v.furDark, 1);
    g.fillTriangle(51 * k, 26 * k, 57 * k, 26 * k, 54 * k, 37 * k);
    g.fillTriangle(44 * k, 27.5 * k, 48 * k, 27 * k, 47.5 * k, 34 * k);
    g.fillTriangle(60 * k, 27 * k, 64 * k, 27.5 * k, 60.5 * k, 34 * k);
  }

  // ── 흰 배 + 흰 입가 ──
  g.fillStyle(v.belly, 1);
  E(54, 72, 40, 36);
  E(54, 55, 30, 16);
  C(54 - cheekX + 1, 56, cheekR - 2);
  C(54 + cheekX - 1, 56, cheekR - 2);

  // ── 눈 ──
  if (v.eyes === 'dot') {
    g.fillStyle(0x3a2519, 1);
    C(43.5, 45, 3.1);
    C(64.5, 45, 3.1);
    g.fillStyle(0xffffff, 1);
    C(44.6, 43.8, 1.1);
    C(65.6, 43.8, 1.1);
  } else {
    // 행복하게 감은 눈 (∩)
    g.lineStyle(1.6 * k, 0x3a2519, 1);
    for (const ex of [43.5, 64.5]) arcLine(ex, 47, 3.4, Math.PI * 1.08, Math.PI * 1.92);
  }

  // ── 볼터치 ──
  g.fillStyle(PINK, v.stuffed ? 0.75 : 0.6);
  E(36.5, 51.5, 7.5, 4.2);
  E(71.5, 51.5, 7.5, 4.2);

  // ── 코 ──
  g.fillStyle(0xe98f8c, 1);
  g.fillTriangle(52 * k, 49.6 * k, 56 * k, 49.6 * k, 54 * k, 52 * k);

  // ── 해바라기씨 (입에 대고 오물오물) ──
  const seedColors = { outline: LINE, shell: 0x4b4250, stripe: 0xf4eee2, kernel: 0xfbe8c0 };
  drawSeed(g, 54 * k, 60.5 * k, 15 * k, Math.PI / 2, 1.1 * k, true, seedColors);

  // ── 앞발 (씨앗 양옆을 꼭 잡음) ──
  for (const px of [47.3, 60.7]) {
    g.fillStyle(LINE, 1);
    E(px, 62, 7 + o * 2, 6 + o * 2);
    g.fillStyle(0xf7c9b6, 1);
    E(px, 62, 7, 6);
  }
  // 팔 (배 옆 곡선)
  g.lineStyle(1.1 * k, LINE, 0.8);
  arcLine(41, 60, 10, Math.PI * 0.35, Math.PI * 0.85);
  arcLine(67, 60, 10, Math.PI * 0.15, Math.PI * 0.65);
  // 입 (ω, 씨앗 아래로 살짝)

  // ── 냠냠 표시 (오물오물) ──
  if (v.stuffed) {
    g.lineStyle(1.3 * k, LINE, 0.85);
    for (const [x1, y1, x2, y2] of [
      [25, 46, 21, 44],
      [24, 51, 19.5, 51],
      [83, 46, 87, 44],
      [84, 51, 88.5, 51],
    ]) {
      g.beginPath();
      g.moveTo(x1 * k, y1 * k);
      g.lineTo(x2 * k, y2 * k);
      g.strokePath();
    }
  }
  // 껍질 부스러기
  g.fillStyle(0x4b4250, 1);
  g.fillTriangle(71 * k, 70 * k, 73.5 * k, 68.5 * k, 73 * k, 71.8 * k);
  g.fillStyle(0xf4eee2, 1);
  g.fillTriangle(35 * k, 73 * k, 37.2 * k, 71.8 * k, 36.8 * k, 74.6 * k);

  g.restore();
}

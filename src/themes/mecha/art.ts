/**
 * 우주 메카 테마 그림. 전부 Phaser Graphics로 그린다 (외부 이미지 없음).
 */
import type { G, Size, SegmentArtType } from '../types';
import { COLORS as C } from './palette';


function hexagon(cx: number, cy: number, r: number, rot = 0): { x: number; y: number }[] {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = rot + (Math.PI / 3) * i;
    pts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
  }
  return pts;
}

/** 시드 고정 난수 (배경 별 위치가 매번 같도록) */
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

/** 주인공: 흰색 미니 로봇 + 유리 조종석 안 주황 햄스터 + 양팔 청록 포구. 위쪽을 향함 */
export function drawPlayer(g: G): Size {
  const w = 124;
  const h = 132;
  const cx = w / 2;

  // 추진 불꽃
  g.fillStyle(C.laser, 0.25);
  g.fillEllipse(cx, 124, 50, 16);
  g.fillStyle(C.laser, 0.5);
  g.fillEllipse(cx, 122, 28, 9);

  // 양팔 포구 (중심 cx ± 40)
  for (const ax of [cx - 40, cx + 40]) {
    g.fillStyle(C.outline, 1);
    g.fillRoundedRect(ax - 12, 28, 24, 62, 10);
    g.fillStyle(C.robotShade, 1);
    g.fillRoundedRect(ax - 9, 40, 18, 47, 8);
    g.fillStyle(C.robotWhite, 1);
    g.fillRoundedRect(ax - 9, 40, 12, 44, 6);
    // 청록 포구
    g.fillStyle(C.laser, 1);
    g.fillRoundedRect(ax - 7, 30, 14, 14, 4);
    g.fillStyle(C.laserCore, 1);
    g.fillRoundedRect(ax - 3, 32, 6, 6, 2);
  }

  // 발
  g.fillStyle(C.outline, 1);
  g.fillRoundedRect(cx - 30, 100, 22, 18, 6);
  g.fillRoundedRect(cx + 8, 100, 22, 18, 6);
  g.fillStyle(C.metalDark, 1);
  g.fillRoundedRect(cx - 27, 103, 16, 11, 4);
  g.fillRoundedRect(cx + 11, 103, 16, 11, 4);

  // 몸통
  g.fillStyle(C.outline, 1);
  g.fillRoundedRect(cx - 34, 46, 68, 64, 22);
  g.fillStyle(C.robotShade, 1);
  g.fillRoundedRect(cx - 30, 50, 60, 56, 19);
  g.fillStyle(C.robotWhite, 1);
  g.fillRoundedRect(cx - 30, 50, 60, 46, 19);
  // 가슴 표시등
  g.fillStyle(C.laser, 1);
  g.fillCircle(cx, 96, 4);

  // 조종석 테두리
  const gy = 52;
  const gr = 31;
  g.fillStyle(C.outline, 1);
  g.fillCircle(cx, gy, gr + 4);
  g.fillStyle(0x24304f, 1);
  g.fillCircle(cx, gy, gr);

  // 햄스터
  g.fillStyle(C.hamster, 1);
  g.fillCircle(cx - 15, gy - 15, 8);
  g.fillCircle(cx + 15, gy - 15, 8);
  g.fillStyle(C.hamsterPink, 1);
  g.fillCircle(cx - 15, gy - 15, 4);
  g.fillCircle(cx + 15, gy - 15, 4);
  g.fillStyle(C.hamster, 1);
  g.fillCircle(cx, gy + 3, 21);
  g.fillStyle(C.hamsterCream, 1);
  g.fillEllipse(cx, gy + 12, 30, 17);
  // 큰 눈
  g.fillStyle(C.eye, 1);
  g.fillCircle(cx - 8, gy, 5.5);
  g.fillCircle(cx + 8, gy, 5.5);
  g.fillStyle(0xffffff, 1);
  g.fillCircle(cx - 6, gy - 2, 2.2);
  g.fillCircle(cx + 10, gy - 2, 2.2);
  // 코, 볼
  g.fillStyle(C.hamsterPink, 1);
  g.fillEllipse(cx, gy + 7, 6, 4);
  g.fillStyle(C.hamsterPink, 0.45);
  g.fillCircle(cx - 14, gy + 9, 4);
  g.fillCircle(cx + 14, gy + 9, 4);

  // 유리
  g.fillStyle(C.glass, 0.16);
  g.fillCircle(cx, gy, gr);
  g.lineStyle(5, 0xffffff, 0.55);
  g.beginPath();
  g.arc(cx, gy, gr - 6, Math.PI * 1.12, Math.PI * 1.42);
  g.strokePath();
  g.lineStyle(3, C.glass, 0.9);
  g.strokeCircle(cx, gy, gr);

  return { w, h };
}

/** 몸통 마디: 둥근 사각형 금속 + 위아래 짧은 다리. 오른쪽이 진행 방향 */
export function drawSegment(g: G, type: SegmentArtType, variant: number): Size {
  const w = 64;
  const h = 64;
  const body = type === 'supply' ? C.supply : variant % 2 === 0 ? C.metalA : C.metalB;
  const light = type === 'supply' ? C.supplyLight : C.metalLight;

  // 다리
  g.fillStyle(C.outline, 1);
  for (const lx of [17, 31, 45]) {
    g.fillRoundedRect(lx - 4, 2, 8, 16, 3);
    g.fillRoundedRect(lx - 4, 46, 8, 16, 3);
  }
  g.fillStyle(C.metalDark, 1);
  for (const lx of [17, 31, 45]) {
    g.fillRect(lx - 2, 4, 4, 8);
    g.fillRect(lx - 2, 52, 4, 8);
  }

  // 몸체
  g.fillStyle(C.outline, 1);
  g.fillRoundedRect(5, 9, 54, 46, 15);
  g.fillStyle(body, 1);
  g.fillRoundedRect(9, 13, 46, 38, 12);
  g.fillStyle(light, 0.55);
  g.fillRoundedRect(13, 15, 38, 9, 5);
  // 볼트
  g.fillStyle(C.outline, 0.55);
  for (const [bx, by] of [
    [15, 45],
    [49, 45],
  ]) {
    g.fillCircle(bx, by, 2.5);
  }

  if (type === 'supply') {
    // 흰 화살표 (진행 방향)
    g.fillStyle(0xffffff, 0.95);
    g.fillTriangle(50, 32, 38, 22, 38, 42);
    g.fillRect(20, 28, 20, 8);
  }

  return { w, h };
}

/** 머리: 큰 진회색 몸체 + 빨간 바이저 눈 + 안테나 2개 */
export function drawHead(g: G): Size {
  const w = 92;
  const h = 92;
  const cy = h / 2;

  // 안테나 (뒤쪽으로)
  g.lineStyle(5, C.outline, 1);
  g.lineBetween(30, cy - 24, 12, 8);
  g.lineBetween(30, cy + 24, 12, h - 8);
  g.lineStyle(2.5, C.metalLight, 1);
  g.lineBetween(30, cy - 24, 12, 8);
  g.lineBetween(30, cy + 24, 12, h - 8);
  g.fillStyle(C.outline, 1);
  g.fillCircle(12, 8, 7);
  g.fillCircle(12, h - 8, 7);
  g.fillStyle(C.antennaTip, 1);
  g.fillCircle(12, 8, 4.5);
  g.fillCircle(12, h - 8, 4.5);

  // 다리
  g.fillStyle(C.outline, 1);
  for (const lx of [36, 54]) {
    g.fillRoundedRect(lx - 5, 8, 10, 14, 3);
    g.fillRoundedRect(lx - 5, h - 22, 10, 14, 3);
  }

  // 몸체
  g.fillStyle(C.outline, 1);
  g.fillRoundedRect(16, 14, 66, 64, 24);
  g.fillStyle(C.headBody, 1);
  g.fillRoundedRect(20, 18, 58, 56, 21);
  g.fillStyle(C.headLight, 1);
  g.fillRoundedRect(25, 21, 44, 10, 5);

  // 바이저 (앞쪽)
  g.fillStyle(C.outline, 1);
  g.fillRoundedRect(52, cy - 19, 30, 38, 15);
  g.fillStyle(C.visor, 1);
  g.fillRoundedRect(55, cy - 16, 24, 32, 12);
  g.fillStyle(C.visorLight, 0.9);
  g.fillCircle(64, cy - 7, 4);
  g.fillStyle(0xffffff, 0.95);
  g.fillCircle(70, cy - 9, 2.5);
  g.fillCircle(70, cy + 7, 2.5);

  return { w, h };
}

/** 보스 (2단계에서 월드별로 다듬음). 지금은 머리를 키운 형태 */
export function drawBoss(g: G, bossId: number): Size {
  const w = 128;
  const h = 128;
  const tint = [0x5a4b6e, 0x6e4b4b, 0x4b5f6e, 0x5f6e4b, 0x3e3a5c][(bossId - 1) % 5] ?? C.headBody;
  g.fillStyle(C.outline, 1);
  g.fillRoundedRect(10, 14, 108, 100, 36);
  g.fillStyle(tint, 1);
  g.fillRoundedRect(16, 20, 96, 88, 32);
  g.fillStyle(C.visor, 1);
  g.fillRoundedRect(76, 40, 34, 48, 16);
  g.fillStyle(0xffffff, 0.9);
  g.fillCircle(98, 52, 4);
  return { w, h };
}

export function drawProjectile(g: G, weaponId: string): Size {
  switch (weaponId) {
    case 'laser':
    default: {
      const w = 18;
      const h = 40;
      g.fillStyle(C.laser, 0.3);
      g.fillRoundedRect(0, 0, w, h, 9);
      g.fillStyle(C.laser, 1);
      g.fillRoundedRect(4, 3, 10, 34, 5);
      g.fillStyle(C.laserCore, 1);
      g.fillRoundedRect(7, 6, 4, 26, 2);
      return { w, h };
    }
  }
}

export function drawIcon(g: G, iconId: string): Size {
  switch (iconId) {
    case 'pause': {
      g.fillStyle(0xffffff, 1);
      g.fillRoundedRect(10, 8, 9, 30, 3);
      g.fillRoundedRect(27, 8, 9, 30, 3);
      return { w: 46, h: 46 };
    }
    case 'goldNut': {
      g.fillStyle(C.goldDark, 1);
      g.fillPoints(hexagon(24, 24, 22), true);
      g.fillStyle(C.gold, 1);
      g.fillPoints(hexagon(24, 22, 19), true);
      g.fillStyle(C.goldDark, 1);
      g.fillCircle(24, 22, 8);
      return { w: 48, h: 48 };
    }
    default:
      g.fillStyle(0xffffff, 1);
      g.fillCircle(16, 16, 14);
      return { w: 32, h: 32 };
  }
}

export const debrisKinds = 3;

/** 파편: 0 나사, 1 너트, 2 금속 조각 */
export function drawDebris(g: G, kind: number): Size {
  switch (kind % debrisKinds) {
    case 0: // 나사
      g.fillStyle(C.metalLight, 1);
      g.fillRect(7, 6, 4, 12);
      g.fillStyle(C.metalA, 1);
      g.fillRoundedRect(3, 2, 12, 6, 2);
      return { w: 18, h: 20 };
    case 1: // 너트
      g.fillStyle(C.metalLight, 1);
      g.fillPoints(hexagon(10, 10, 9), true);
      g.fillStyle(C.outline, 1);
      g.fillCircle(10, 10, 3.5);
      return { w: 20, h: 20 };
    default: // 금속 조각
      g.fillStyle(C.metalB, 1);
      g.fillTriangle(2, 16, 10, 2, 18, 12);
      g.fillStyle(C.metalLight, 0.8);
      g.fillTriangle(6, 12, 10, 5, 13, 10);
      return { w: 20, h: 18 };
  }
}

/** 배경: 어두운 남색 + 옅은 격자 + 별 + 월드 소품 */
export function drawBackground(g: G, width: number, height: number, world: number): void {
  // 세로 그라데이션 (띠로 근사)
  const bands = 32;
  const top = { r: (C.bgTop >> 16) & 255, g: (C.bgTop >> 8) & 255, b: C.bgTop & 255 };
  const bot = { r: (C.bgBottom >> 16) & 255, g: (C.bgBottom >> 8) & 255, b: C.bgBottom & 255 };
  for (let i = 0; i < bands; i++) {
    const t = i / (bands - 1);
    const r = Math.round(top.r + (bot.r - top.r) * t);
    const gg = Math.round(top.g + (bot.g - top.g) * t);
    const b = Math.round(top.b + (bot.b - top.b) * t);
    g.fillStyle((r << 16) | (gg << 8) | b, 1);
    g.fillRect(0, Math.floor((height / bands) * i), width, Math.ceil(height / bands) + 1);
  }

  // 격자
  g.lineStyle(1, C.grid, 0.06);
  for (let x = 0; x <= width; x += 60) g.lineBetween(x, 0, x, height);
  for (let y = 0; y <= height; y += 60) g.lineBetween(0, y, width, y);

  // 별
  const rand = rng(1000 + world);
  for (let i = 0; i < 110; i++) {
    g.fillStyle(C.star, 0.25 + rand() * 0.6);
    g.fillCircle(rand() * width, rand() * height, rand() < 0.85 ? 1.2 : 2.2);
  }

  // 월드 1: 멀리 보이는 지구, 아래쪽 달 표면
  g.fillStyle(0x3f6fd8, 0.18);
  g.fillCircle(width - 90, 210, 120);
  g.fillStyle(0x5cf2a6, 0.08);
  g.fillCircle(width - 120, 180, 50);

  g.fillStyle(C.moon, 1);
  g.fillEllipse(width / 2, height + 120, width * 1.6, 360);
  g.fillStyle(C.moonLight, 0.6);
  g.fillEllipse(width / 2, height - 52, width * 1.3, 14);
  const rc = rng(77);
  for (let i = 0; i < 9; i++) {
    const x = rc() * width;
    const y = height - 40 + rc() * 40;
    const r = 8 + rc() * 18;
    g.fillStyle(C.crater, 0.9);
    g.fillEllipse(x, y, r * 2, r * 0.8);
  }
}

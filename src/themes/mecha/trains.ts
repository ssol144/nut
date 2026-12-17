/**
 * 적: 너트 도둑 화물 열차. 위에서 내려다본 모습, 오른쪽(+x)이 진행 방향.
 * 스테이지마다 기관차 모양 · 화물칸 조합 · 칸 순서 · 강조색이 바뀌어 자주 반복되지 않는다.
 *   - 기관차 9종: 한 월드(보스 제외 9판) 안에서는 겹치지 않음
 *   - 화물칸 7종 중 3종 조합 35가지: 35판 동안 같은 조합이 나오지 않음
 *   - 월드마다 몸체 색이 달라서, 같은 기관차가 다시 나와도 다른 열차로 보임
 */
import type { G, Size, StageLook } from '../types';
import { COLORS as C } from './palette';

const HEADS = ['steam', 'drill', 'claw', 'plow', 'radar', 'cannon', 'shield', 'magnet', 'bullet'] as const;
const CARS = ['container', 'tank', 'crate', 'ore', 'nuts', 'barrels', 'pipes'] as const;
type HeadKind = (typeof HEADS)[number];
type CarKind = (typeof CARS)[number];

interface WorldStyle {
  main: number;
  light: number;
  dark: number;
  trim: number;
}

/** 월드 1 달 기지 ~ 5 블랙홀 */
const WORLD_STYLES: WorldStyle[] = [
  { main: 0xa3afc2, light: 0xd4dcea, dark: 0x5d677c, trim: 0xffd15c },
  { main: 0xc8674a, light: 0xeba07f, dark: 0x7d3526, trim: 0xffe0a0 },
  { main: 0x9a7b5c, light: 0xc9a883, dark: 0x5c4532, trim: 0xff9a3c },
  { main: 0x555b68, light: 0x858c99, dark: 0x2a2e36, trim: 0xffcc33 },
  { main: 0x5b3f8f, light: 0x8e6fd0, dark: 0x34205a, trim: 0x49e0ff },
];

const ACCENTS = [0x5cf2a6, 0xff6a78, 0x49e0ff, 0xffd15c, 0xff9a3c, 0xb98bff];

/** 칸 순서 (화물칸 3종의 번호) */
const PATTERNS: number[][] = [
  [0, 1, 2],
  [0, 0, 1, 2],
  [0, 1, 0, 2],
  [0, 1, 2, 2, 1],
  [0, 0, 1, 1, 2, 2],
  [2, 0, 1, 0],
];

/** 7종 중 3종 조합 35가지 */
const COMBOS: [number, number, number][] = (() => {
  const out: [number, number, number][] = [];
  for (let a = 0; a < CARS.length; a++)
    for (let b = a + 1; b < CARS.length; b++) for (let c = b + 1; c < CARS.length; c++) out.push([a, b, c]);
  return out;
})();

export interface TrainLook extends StageLook {
  head: HeadKind;
  cars: CarKind[];
  style: WorldStyle;
  accent: number;
}

export function stageLook(stage: number, world: number, indexInWorld: number): TrainLook {
  const head = HEADS[(indexInWorld - 1 + (world - 1) * 2) % HEADS.length];
  // 11은 35와 서로소 → 35판 연속으로 조합이 모두 다름
  const combo = COMBOS[(stage * 11) % COMBOS.length];
  // 같은 조합이라도 칸 순서를 섞는다
  const rot = stage % 3;
  const cars = [0, 1, 2].map((k) => CARS[combo[(k + rot) % 3]]);
  return {
    key: `s${stage}`,
    carKinds: cars.length,
    pattern: PATTERNS[(stage * 5 + world) % PATTERNS.length],
    head,
    cars,
    style: WORLD_STYLES[(world - 1) % WORLD_STYLES.length],
    accent: ACCENTS[(stage * 5) % ACCENTS.length],
  };
}

// ───────────────────────── 공통 부품 ─────────────────────────

/** 바퀴: 몸체 위아래로 살짝 보이는 검은 바퀴 */
function wheels(g: G, xs: number[], top: number, bottom: number, size = 9): void {
  for (const x of xs) {
    g.fillStyle(C.outline, 1);
    g.fillRoundedRect(x - size / 2 - 2, top - 2, size + 4, 9, 3);
    g.fillRoundedRect(x - size / 2 - 2, bottom - 7, size + 4, 9, 3);
    g.fillStyle(0x7b8496, 1);
    g.fillRect(x - 1.5, top, 3, 5);
    g.fillRect(x - 1.5, bottom - 5, 3, 5);
  }
}

/** 연결 고리 */
function coupler(g: G, x: number, cy: number, w = 8): void {
  g.fillStyle(C.outline, 1);
  g.fillRoundedRect(x, cy - 5, w, 10, 3);
  g.fillStyle(0x7b8496, 1);
  g.fillRect(x + 2, cy - 2, w - 4, 4);
}

/** 테두리가 있는 둥근 상자 */
function box(g: G, x: number, y: number, w: number, h: number, r: number, fill: number, edge = 4): void {
  g.fillStyle(C.outline, 1);
  g.fillRoundedRect(x - edge, y - edge, w + edge * 2, h + edge * 2, r + edge);
  g.fillStyle(fill, 1);
  g.fillRoundedRect(x, y, w, h, r);
  // 입체감: 가장자리는 어둡게, 가운데 줄은 밝게 (진행 방향이 바뀌어 뒤집혀도 같아 보이게 위아래 대칭)
  const band = Math.max(3, h * 0.18);
  const rr = Math.min(r, band / 2);
  g.fillStyle(0x000000, 0.26);
  g.fillRoundedRect(x, y, w, band, rr);
  g.fillRoundedRect(x, y + h - band, w, band, rr);
  g.fillStyle(0xffffff, 0.2);
  g.fillRoundedRect(x + 2, y + h * 0.4, w - 4, h * 0.2, Math.min(r, h * 0.1));
}

function hexNut(g: G, cx: number, cy: number, r: number, color: number, hole: number): void {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  g.fillStyle(color, 1);
  g.fillPoints(pts, true);
  g.fillStyle(hole, 1);
  g.fillCircle(cx, cy, r * 0.38);
}

// ───────────────────────── 화물칸 ─────────────────────────

const CAR_W = 62;
const CAR_H = 58;

export function drawCar(g: G, lookIn: StageLook, kindIndex: number): Size {
  const look = lookIn as TrainLook;
  const kind = look.cars[kindIndex % look.cars.length];
  const s = look.style;
  const cy = CAR_H / 2;
  const x0 = 9;
  const y0 = 10;
  const bw = CAR_W - 18;
  const bh = CAR_H - 20;

  coupler(g, 0, cy);
  coupler(g, CAR_W - 8, cy);
  wheels(g, [x0 + 9, x0 + bw - 9], y0 - 6, y0 + bh + 6);

  switch (kind) {
    case 'container': {
      box(g, x0, y0, bw, bh, 5, look.accent);
      g.fillStyle(C.outline, 0.25);
      for (let x = x0 + 6; x < x0 + bw - 2; x += 7) g.fillRect(x, y0 + 3, 3, bh - 6);
      g.fillStyle(0xffffff, 0.25);
      g.fillRect(x0 + 2, y0 + 2, bw - 4, 5);
      break;
    }
    case 'tank': {
      box(g, x0, y0 + 1, bw, bh - 2, (bh - 2) / 2, s.light);
      g.fillStyle(s.main, 1);
      g.fillRoundedRect(x0 + 3, y0 + bh / 2, bw - 6, bh / 2 - 4, 10);
      g.fillStyle(0xffffff, 0.45);
      g.fillRoundedRect(x0 + 8, y0 + 6, bw - 16, 5, 3);
      g.fillStyle(C.outline, 1);
      g.fillCircle(x0 + bw / 2, cy, 7);
      g.fillStyle(look.accent, 1);
      g.fillCircle(x0 + bw / 2, cy, 4.5);
      break;
    }
    case 'crate': {
      box(g, x0, y0, bw, bh, 3, 0xb07a45);
      g.fillStyle(0x8a5a2e, 1);
      for (let y = y0 + 9; y < y0 + bh; y += 9) g.fillRect(x0, y, bw, 2);
      g.lineStyle(4, 0x6d4422, 1);
      g.lineBetween(x0 + 3, y0 + 3, x0 + bw - 3, y0 + bh - 3);
      g.lineBetween(x0 + bw - 3, y0 + 3, x0 + 3, y0 + bh - 3);
      g.fillStyle(look.accent, 1);
      g.fillRect(x0 + bw / 2 - 3, y0, 6, bh);
      break;
    }
    case 'ore': {
      box(g, x0, y0, bw, bh, 7, s.main);
      g.fillStyle(s.dark, 1);
      g.fillRoundedRect(x0 + 4, y0 + 4, bw - 8, bh - 8, 5);
      const rocks: [number, number, number][] = [
        [12, 12, 8],
        [26, 10, 7],
        [33, 22, 8],
        [16, 26, 7],
        [26, 28, 5],
      ];
      for (const [rx, ry, rr] of rocks) {
        g.fillStyle(0x6b7489, 1);
        g.fillCircle(x0 + rx, y0 + ry, rr);
        g.fillStyle(0xaab3c4, 1);
        g.fillCircle(x0 + rx - 2, y0 + ry - 2, rr * 0.45);
      }
      g.fillStyle(look.accent, 1);
      g.fillCircle(x0 + 20, y0 + 18, 4);
      g.fillCircle(x0 + 35, y0 + 10, 3);
      break;
    }
    case 'nuts': {
      // 훔친 황금 너트를 가득 실은 칸
      box(g, x0, y0, bw, bh, 7, s.main);
      g.fillStyle(s.dark, 1);
      g.fillRoundedRect(x0 + 4, y0 + 4, bw - 8, bh - 8, 5);
      const nuts: [number, number][] = [
        [11, 11],
        [24, 9],
        [34, 15],
        [14, 25],
        [27, 23],
        [36, 29],
        [8, 31],
      ];
      for (const [nx, ny] of nuts) hexNut(g, x0 + nx, y0 + ny, 6.5, C.gold, C.goldDark);
      break;
    }
    case 'barrels': {
      box(g, x0, y0, bw, bh, 5, s.dark);
      for (const [bx, by] of [
        [12, 11],
        [32, 11],
        [12, 27],
        [32, 27],
      ]) {
        g.fillStyle(C.outline, 1);
        g.fillCircle(x0 + bx, y0 + by, 9.5);
        g.fillStyle(look.accent, 1);
        g.fillCircle(x0 + bx, y0 + by, 7.5);
        g.fillStyle(0xffffff, 0.45);
        g.fillCircle(x0 + bx - 2, y0 + by - 2, 2.5);
      }
      break;
    }
    case 'pipes': {
      box(g, x0, y0, bw, bh, 4, s.dark);
      for (const py of [y0 + 7, y0 + bh / 2, y0 + bh - 7]) {
        g.fillStyle(C.outline, 1);
        g.fillRoundedRect(x0 - 2, py - 6, bw + 4, 12, 6);
        g.fillStyle(s.light, 1);
        g.fillRoundedRect(x0, py - 4, bw, 8, 4);
        g.fillStyle(0xffffff, 0.5);
        g.fillRect(x0 + 3, py - 3, bw - 6, 2);
      }
      g.fillStyle(look.accent, 1);
      g.fillRect(x0 + 10, y0 - 1, 5, bh + 2);
      g.fillRect(x0 + bw - 15, y0 - 1, 5, bh + 2);
      break;
    }
  }
  return { w: CAR_W, h: CAR_H };
}

/** 보급 상자 칸: 주황색 + 흰 화살표 (모든 월드 같음) */
export function drawSupplyCar(g: G): Size {
  const style = typeof location !== 'undefined' ? Number(/supply=(\d)/.exec(location.hash)?.[1] ?? 0) : 0;
  if (style === 1) return drawSupplyCards(g);
  if (style === 2) return drawSupplyGift(g);
  if (style === 3) return drawSupplyStar(g);
  if (style === 4) return drawSupplyGiftRed(g);
  const cy = CAR_H / 2;
  coupler(g, 0, cy);
  coupler(g, CAR_W - 8, cy);
  wheels(g, [18, CAR_W - 18], 4, CAR_H - 4);
  box(g, 9, 10, CAR_W - 18, CAR_H - 20, 6, C.supply);
  g.fillStyle(C.supplyLight, 0.7);
  g.fillRoundedRect(12, 12, CAR_W - 24, 7, 3);
  g.fillStyle(0xffffff, 0.95);
  g.fillTriangle(48, cy, 36, cy - 10, 36, cy + 10);
  g.fillRect(18, cy - 4, 19, 8);
  return { w: CAR_W, h: CAR_H };
}

/** 회전한 사각형 (중심, 크기, 각도) */
function rotRect(g: G, cx: number, cy: number, w: number, h: number, a: number, color: number, alpha = 1): void {
  const c = Math.cos(a);
  const sn = Math.sin(a);
  const pts = [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ].map(([x, y]) => ({ x: cx + x * c - y * sn, y: cy + x * sn + y * c }));
  g.fillStyle(color, alpha);
  g.fillPoints(pts, true);
}

function star(g: G, cx: number, cy: number, r: number, color: number, points = 5, inner = 0.45): void {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < points * 2; i++) {
    const rr = i % 2 === 0 ? r : r * inner;
    const a = -Math.PI / 2 + (Math.PI * i) / points;
    pts.push({ x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr });
  }
  g.fillStyle(color, 1);
  g.fillPoints(pts, true);
}

function supplyBase(g: G): void {
  const cy = CAR_H / 2;
  coupler(g, 0, cy);
  coupler(g, CAR_W - 8, cy);
  wheels(g, [18, CAR_W - 18], 4, CAR_H - 4);
  box(g, 9, 10, CAR_W - 18, CAR_H - 20, 6, C.supply);
}

/** 시안 1: 열차 칸 자체가 카드 3장 묶음 (등급 색 테두리, 흰 앞면) */
function drawSupplyCards(g: G): Size {
  const cy = CAR_H / 2;
  coupler(g, 0, cy);
  coupler(g, CAR_W - 8, cy);
  wheels(g, [18, CAR_W - 18], 4, CAR_H - 4);
  const cx = CAR_W / 2;
  const cards: [number, number, number][] = [
    [-9, -0.28, C.rarityCommon],
    [9, 0.28, C.rarityRare],
    [0, 0, C.rarityLegendary],
  ];
  for (const [dx, a, col] of cards) {
    rotRect(g, cx + dx, cy, 34, 44, a, C.outline);
    rotRect(g, cx + dx, cy, 29, 39, a, col);
    rotRect(g, cx + dx, cy, 21, 31, a, 0xffffff);
  }
  star(g, cx, cy - 13, 5, 0xffd23f);
  star(g, cx, cy + 13, 5, 0xffd23f);
  return { w: CAR_W, h: CAR_H };
}

/** 시안 2: 리본·매듭 달린 선물 상자 + 반짝이 */
function drawSupplyGift(g: G): Size {
  supplyBase(g);
  const cx = CAR_W / 2;
  const cy = CAR_H / 2;
  g.fillStyle(0xffffff, 1);
  g.fillRect(cx - 4, 10, 8, CAR_H - 20);
  g.fillRect(9, cy - 4, CAR_W - 18, 8);
  star(g, 15, 15, 4, 0xffffff, 4, 0.3);
  star(g, CAR_W - 15, CAR_H - 15, 4, 0xffffff, 4, 0.3);
  return { w: CAR_W, h: CAR_H };
}

/** 시안 B용: 선물 상자 위에 얹는 리본 매듭 (똑바로 선 그림, 고리 2개 + 꼬리 2개 + 매듭) */
export function drawSupplyBow(g: G, color: number, shade: number): Size {
  const cx = 30;
  const cy = 20;
  // 꼬리
  g.fillStyle(C.outline, 1);
  g.fillTriangle(cx - 3, cy, cx - 15, cy + 20, cx - 5, cy + 22);
  g.fillTriangle(cx + 3, cy, cx + 15, cy + 20, cx + 5, cy + 22);
  g.fillStyle(shade, 1);
  g.fillTriangle(cx - 3, cy + 2, cx - 12, cy + 18, cx - 6, cy + 19);
  g.fillTriangle(cx + 3, cy + 2, cx + 12, cy + 18, cx + 6, cy + 19);
  // 고리
  for (const sgn of [-1, 1]) {
    const pts = [
      { x: cx, y: cy },
      { x: cx + sgn * 24, y: cy - 13 },
      { x: cx + sgn * 26, y: cy + 1 },
      { x: cx + sgn * 20, y: cy + 9 },
    ];
    g.fillStyle(C.outline, 1);
    g.fillPoints(pts.map((q) => ({ x: cx + (q.x - cx) * 1.13, y: cy + (q.y - cy) * 1.3 })), true);
    g.fillStyle(color, 1);
    g.fillPoints(pts, true);
    g.fillStyle(shade, 1);
    g.fillTriangle(cx, cy, cx + sgn * 18, cy - 3, cx + sgn * 16, cy + 6);
  }
  // 매듭
  g.fillStyle(C.outline, 1);
  g.fillRoundedRect(cx - 8, cy - 8, 16, 16, 5);
  g.fillStyle(color, 1);
  g.fillRoundedRect(cx - 5.5, cy - 5.5, 11, 11, 3);
  g.fillStyle(0xffffff, 0.55);
  g.fillRect(cx - 3, cy - 4, 3, 4);
  return { w: 60, h: 46 };
}

/** 시안 B 빨강: 빨간 리본 선물 상자 */
function drawSupplyGiftRed(g: G): Size {
  supplyBase(g);
  const cx = CAR_W / 2;
  const cy = CAR_H / 2;
  g.fillStyle(0xe8364b, 1);
  g.fillRect(cx - 4, 10, 8, CAR_H - 20);
  g.fillRect(9, cy - 4, CAR_W - 18, 8);
  g.fillStyle(0xffffff, 0.35);
  g.fillRect(cx - 4, 10, 2, CAR_H - 20);
  star(g, 15, 15, 4, 0xffffff, 4, 0.3);
  star(g, CAR_W - 15, CAR_H - 15, 4, 0xffffff, 4, 0.3);
  return { w: CAR_W, h: CAR_H };
}

/** 시안 3용: 보급 상자 위에 떠 있는 카드 표시 (똑바로 선 카드 2장 + 금별) */
export function drawSupplyBadge(g: G): Size {
  const cards: [number, number, number][] = [
    [17, -0.3, C.rarityCommon],
    [27, 0.3, C.rarityRare],
  ];
  for (const [x, a, col] of cards) {
    rotRect(g, x, 24, 24, 32, a, C.outline);
    rotRect(g, x, 24, 20, 28, a, col);
    rotRect(g, x, 24, 14, 21, a, 0xffffff);
  }
  star(g, 22, 25, 8, C.outline);
  star(g, 22, 25, 6, 0xffd23f);
  return { w: 44, h: 46 };
}

/** 시안 3: 지금 주황 상자 그대로 (위에 떠 있는 카드 표시는 전투 화면에서 그림) */
function drawSupplyStar(g: G): Size {
  supplyBase(g);
  const cy = CAR_H / 2;
  g.fillStyle(C.supplyLight, 0.7);
  g.fillRoundedRect(12, 12, CAR_W - 24, 7, 3);
  g.fillStyle(0xffffff, 0.95);
  g.fillTriangle(48, cy, 36, cy - 10, 36, cy + 10);
  g.fillRect(18, cy - 4, 19, 8);
  return { w: CAR_W, h: CAR_H };
}

// ───────────────────────── 기관차 ─────────────────────────

const HEAD_W = 104;
const HEAD_H = 84;

/** 바이저 눈 (앞쪽을 보는 귀여운 얼굴) */
function visorFace(g: G, x: number, cy: number, h: number): void {
  g.fillStyle(C.outline, 1);
  g.fillRoundedRect(x - 3, cy - h / 2 - 3, 20, h + 6, 9);
  g.fillStyle(C.visor, 1);
  g.fillRoundedRect(x, cy - h / 2, 14, h, 7);
  g.fillStyle(0xffffff, 0.95);
  g.fillCircle(x + 9, cy - h / 4, 3);
  g.fillCircle(x + 9, cy + h / 4, 3);
  g.fillStyle(C.visorLight, 0.8);
  g.fillRect(x + 2, cy - h / 2 + 3, 3, h - 6);
}

export function drawHead(g: G, lookIn: StageLook): Size {
  const look = lookIn as TrainLook;
  const s = look.style;
  const cy = HEAD_H / 2;
  const bx = 10;
  const bw = 58;
  const by = 14;
  const bh = HEAD_H - 28;
  const front = bx + bw; // 68

  coupler(g, 0, cy, 12);
  wheels(g, [bx + 12, bx + 30, bx + 48], by - 7, by + bh + 7, 10);

  // 앞부분 장치 (몸체보다 먼저 그려 몸체 밑으로 이어지게)
  switch (look.head) {
    case 'steam': {
      // 앞으로 튀어나온 둥근 보일러 + 큰 굴뚝
      box(g, front - 16, cy - 20, 44, 40, 20, s.dark, 4);
      g.fillStyle(look.accent, 1);
      g.fillRect(front + 4, cy - 20, 5, 40);
      g.fillRect(front + 16, cy - 18, 4, 36);
      g.fillStyle(C.outline, 1);
      g.fillCircle(front + 12, cy, 12);
      g.fillStyle(0x3a3f4c, 1);
      g.fillCircle(front + 12, cy, 9);
      g.fillStyle(0x1a1a24, 1);
      g.fillCircle(front + 12, cy, 5);
      break;
    }
    case 'drill': {
      g.fillStyle(C.outline, 1);
      g.fillTriangle(front - 4, cy - 26, front - 4, cy + 26, HEAD_W, cy);
      g.fillStyle(C.drill, 1);
      g.fillTriangle(front, cy - 21, front, cy + 21, HEAD_W - 5, cy);
      g.lineStyle(3, C.drillDark, 1);
      for (let k = 0; k < 3; k++) {
        const x = front + 6 + k * 9;
        const half = 21 * (1 - (x - front) / 31);
        g.lineBetween(x, cy - half, x + 5, cy + half * 0.6);
      }
      break;
    }
    case 'claw': {
      // 큰 집게 2개
      for (const sgn of [-1, 1]) {
        const pts = [
          { x: front - 8, y: cy + sgn * 14 },
          { x: front + 18, y: cy + sgn * 34 },
          { x: front + 36, y: cy + sgn * 12 },
          { x: front + 24, y: cy + sgn * 8 },
          { x: front + 14, y: cy + sgn * 20 },
          { x: front - 4, y: cy + sgn * 4 },
        ];
        g.fillStyle(C.outline, 1);
        g.fillPoints(pts.map((q) => ({ x: q.x + (q.x > front ? 2 : -2), y: q.y + sgn * 2 })), true);
        g.fillStyle(look.accent, 1);
        g.fillPoints(pts, true);
      }
      break;
    }
    case 'plow': {
      g.fillStyle(C.outline, 1);
      g.fillTriangle(front - 4, cy - 34, front - 4, cy + 34, HEAD_W - 4, cy);
      g.fillStyle(look.accent, 1);
      g.fillTriangle(front, cy - 28, front, cy + 28, HEAD_W - 10, cy);
      g.lineStyle(3, C.outline, 0.7);
      for (let k = 1; k <= 3; k++) g.lineBetween(front, cy - 28 + k * 14, front + 22, cy);
      break;
    }
    case 'radar': {
      box(g, front - 6, cy - 14, 22, 28, 12, s.dark, 3);
      break;
    }
    case 'cannon': {
      g.fillStyle(C.outline, 1);
      g.fillCircle(front + 2, cy, 20);
      g.fillStyle(s.dark, 1);
      g.fillCircle(front + 2, cy, 16);
      g.fillStyle(C.outline, 1);
      g.fillRoundedRect(front, cy - 9, 36, 18, 6);
      g.fillStyle(s.light, 1);
      g.fillRoundedRect(front + 2, cy - 6, 32, 12, 5);
      g.fillStyle(C.outline, 1);
      g.fillCircle(front + 33, cy, 7);
      g.fillStyle(look.accent, 1);
      g.fillCircle(front + 33, cy, 3.5);
      break;
    }
    case 'shield': {
      g.lineStyle(16, C.outline, 1);
      g.beginPath();
      g.arc(front - 22, cy, 44, -0.95, 0.95);
      g.strokePath();
      g.lineStyle(10, look.accent, 1);
      g.beginPath();
      g.arc(front - 22, cy, 44, -0.9, 0.9);
      g.strokePath();
      break;
    }
    case 'magnet': {
      g.lineStyle(18, C.outline, 1);
      g.beginPath();
      g.arc(front + 8, cy, 22, -Math.PI / 2, Math.PI / 2);
      g.strokePath();
      g.lineStyle(12, C.visor, 1);
      g.beginPath();
      g.arc(front + 8, cy, 22, -Math.PI / 2, Math.PI / 2);
      g.strokePath();
      g.fillStyle(C.outline, 1);
      g.fillRect(front - 6, cy - 31, 18, 18);
      g.fillRect(front - 6, cy + 13, 18, 18);
      g.fillStyle(0xe8ecf5, 1);
      g.fillRect(front - 4, cy - 29, 14, 14);
      g.fillRect(front - 4, cy + 15, 14, 14);
      break;
    }
    case 'bullet': {
      g.fillStyle(C.outline, 1);
      g.fillEllipse(front + 2, cy, 64, 52);
      g.fillStyle(s.light, 1);
      g.fillEllipse(front + 1, cy, 56, 44);
      g.fillStyle(look.accent, 1);
      g.fillEllipse(front + 14, cy, 22, 10);
      break;
    }
  }

  // 몸체 (운전실): 기관차 종류마다 모서리·지붕 무늬가 다름
  const roundCab = ['steam', 'claw', 'radar', 'magnet', 'bullet'].includes(look.head);
  box(g, bx, by, bw, bh, roundCab ? 22 : 6, s.main);
  const k = HEADS.indexOf(look.head);
  if (k % 3 === 0) {
    // 지붕 가운데 굵은 줄
    g.fillStyle(look.accent, 1);
    g.fillRect(bx + 2, cy - 6, bw - 22, 12);
  } else if (k % 3 === 1) {
    // 경고 줄무늬
    g.fillStyle(look.accent, 1);
    g.fillRect(bx + 3, by + bh - 11, bw - 6, 8);
    g.fillStyle(C.outline, 0.8);
    for (let x = bx + 6; x < bx + bw - 8; x += 10) g.fillTriangle(x, by + bh - 3, x + 5, by + bh - 11, x + 9, by + bh - 11);
  } else {
    // 지붕 패널 2장
    g.fillStyle(s.dark, 1);
    g.fillRoundedRect(bx + 6, by + 6, 16, bh - 12, 4);
    g.fillStyle(look.accent, 1);
    g.fillRoundedRect(bx + 24, by + 6, 10, bh - 12, 4);
  }
  g.fillStyle(s.light, 0.75);
  g.fillRoundedRect(bx + 5, by + 3, bw - 18, 6, 3);

  if (look.head === 'radar') {
    // 지붕 위 큰 레이더 접시
    g.fillStyle(C.outline, 1);
    g.fillCircle(bx + 22, cy, 17);
    g.fillStyle(0xe8ecf5, 1);
    g.fillCircle(bx + 22, cy, 14);
    g.fillStyle(0xb8c2d4, 1);
    g.fillCircle(bx + 22, cy, 8);
    g.fillStyle(look.accent, 1);
    g.fillCircle(bx + 22, cy, 4);
  } else if (look.head !== 'steam') {
    // 굴뚝 (위에서 본 동그라미)
    g.fillStyle(C.outline, 1);
    g.fillCircle(bx + 14, cy, 9);
    g.fillStyle(s.dark, 1);
    g.fillCircle(bx + 14, cy, 6);
    g.fillStyle(0x1a1a24, 1);
    g.fillCircle(bx + 14, cy, 3);
  }

  visorFace(g, front - 18, cy, 30);
  return { w: HEAD_W, h: HEAD_H };
}

// ───────────────────────── 보스 (월드별) ─────────────────────────

const BOSS_W = 140;
const BOSS_H = 120;

/** 보스 공통 운전실: 큰 몸체 + 눈 2개 */
function bossCab(g: G, s: WorldStyle, x: number, w: number, stripe: number): void {
  const cy = BOSS_H / 2;
  wheels(g, [x + 14, x + 36, x + 58, x + 80].filter((wx) => wx < x + w - 6), 8, BOSS_H - 8, 13);
  box(g, x, 16, w, BOSS_H - 32, 26, s.main, 5);
  g.fillStyle(s.light, 0.75);
  g.fillRoundedRect(x + 8, 21, w - 30, 10, 5);
  g.fillStyle(stripe, 1);
  g.fillRect(x + 8, BOSS_H - 34, w - 16, 9);
  for (const ey of [cy - 15, cy + 15]) {
    g.fillStyle(C.outline, 1);
    g.fillCircle(x + w - 18, ey, 12);
    g.fillStyle(C.visor, 1);
    g.fillCircle(x + w - 18, ey, 9);
    g.fillStyle(0xffffff, 0.95);
    g.fillCircle(x + w - 15, ey - 3, 3);
  }
}

export function drawBoss(g: G, world: number): Size {
  const s = WORLD_STYLES[(world - 1) % WORLD_STYLES.length];
  const cy = BOSS_H / 2;
  coupler(g, 0, cy, 14);
  switch (world) {
    case 1: {
      // 굴착 드릴 기관차
      g.fillStyle(C.outline, 1);
      g.fillTriangle(84, cy - 40, 84, cy + 40, BOSS_W, cy);
      g.fillStyle(C.drill, 1);
      g.fillTriangle(89, cy - 34, 89, cy + 34, BOSS_W - 6, cy);
      g.lineStyle(4, C.drillDark, 1);
      for (let k = 0; k < 4; k++) {
        const x = 96 + k * 10;
        const half = 34 * (1 - (x - 89) / 45);
        g.lineBetween(x, cy - half, x + 7, cy + half * 0.6);
      }
      bossCab(g, s, 10, 86, C.hazard);
      g.fillStyle(C.outline, 1);
      for (let x = 20; x < 88; x += 14) g.fillTriangle(x, BOSS_H - 25, x + 7, BOSS_H - 34, x + 13, BOSS_H - 34);
      break;
    }
    case 2: {
      // 전갈 꼬리포 열차: 앞 집게 2개 + 몸 위로 휘어진 꼬리 포
      for (const sgn of [-1, 1]) {
        g.fillStyle(C.outline, 1);
        g.fillEllipse(112, cy + sgn * 34, 50, 26);
        g.fillStyle(s.light, 1);
        g.fillEllipse(112, cy + sgn * 34, 42, 18);
        g.fillStyle(C.outline, 1);
        g.fillTriangle(128, cy + sgn * 28, 140, cy + sgn * 18, 132, cy + sgn * 36);
      }
      bossCab(g, s, 12, 96, s.trim);
      // 꼬리 (위에서 본 마디 고리)
      for (let k = 0; k < 4; k++) {
        const x = 26 + k * 15;
        g.fillStyle(C.outline, 1);
        g.fillCircle(x, cy, 11 - k);
        g.fillStyle(s.dark, 1);
        g.fillCircle(x, cy, 8 - k);
      }
      g.fillStyle(C.outline, 1);
      g.fillTriangle(86, cy - 8, 86, cy + 8, 100, cy);
      g.fillStyle(C.visor, 1);
      g.fillCircle(86, cy, 5);
      break;
    }
    case 3: {
      // 소행성 분쇄 열차: 앞에 톱니 롤러 2개
      for (const ry of [cy - 24, cy + 24]) {
        g.fillStyle(C.outline, 1);
        g.fillCircle(116, ry, 24);
        g.fillStyle(0x8d96a8, 1);
        g.fillCircle(116, ry, 20);
        g.fillStyle(C.outline, 1);
        for (let k = 0; k < 8; k++) {
          const a = (Math.PI / 4) * k;
          g.fillCircle(116 + Math.cos(a) * 20, ry + Math.sin(a) * 20, 4);
        }
        g.fillStyle(s.trim, 1);
        g.fillCircle(116, ry, 6);
      }
      bossCab(g, s, 10, 92, s.trim);
      // 등에 실린 바위
      g.fillStyle(0x6b5a48, 1);
      g.fillCircle(38, cy - 6, 14);
      g.fillCircle(56, cy + 10, 11);
      g.fillStyle(0x9c8670, 1);
      g.fillCircle(35, cy - 9, 6);
      break;
    }
    case 4: {
      // 공장 거신 기관차: 각진 몸체, 경고 줄무늬, 굴뚝 2개, 피스톤 팔
      for (const sgn of [-1, 1]) {
        g.fillStyle(C.outline, 1);
        g.fillRoundedRect(96, cy + sgn * 30 - 8, 40, 16, 5);
        g.fillStyle(0xcfd5df, 1);
        g.fillRoundedRect(98, cy + sgn * 30 - 5, 36, 10, 4);
        g.fillStyle(C.outline, 1);
        g.fillRoundedRect(126, cy + sgn * 30 - 13, 14, 26, 4);
      }
      bossCab(g, s, 8, 100, C.hazard);
      g.fillStyle(C.outline, 1);
      for (let x = 18; x < 100; x += 14) g.fillTriangle(x, BOSS_H - 25, x + 7, BOSS_H - 34, x + 13, BOSS_H - 34);
      for (const sx of [32, 58]) {
        g.fillStyle(C.outline, 1);
        g.fillCircle(sx, cy - 4, 12);
        g.fillStyle(0x2a2e36, 1);
        g.fillCircle(sx, cy - 4, 8);
        g.fillStyle(0x1a1a24, 1);
        g.fillCircle(sx, cy - 4, 4);
      }
      break;
    }
    default: {
      // 차원 전함 열차: 매끈한 보라 선체, 네온 선, 앞쪽 차원 고리
      g.lineStyle(10, C.outline, 1);
      g.strokeCircle(118, cy, 24);
      g.lineStyle(6, s.trim, 1);
      g.strokeCircle(118, cy, 24);
      g.fillStyle(0x1a1030, 1);
      g.fillCircle(118, cy, 18);
      g.fillStyle(0xb98bff, 0.8);
      g.fillCircle(118, cy, 9);
      wheels(g, [24, 48, 72], 8, BOSS_H - 8, 13);
      g.fillStyle(C.outline, 1);
      g.fillEllipse(56, cy, 112, 96);
      g.fillStyle(s.main, 1);
      g.fillEllipse(56, cy, 102, 86);
      g.fillStyle(s.light, 0.7);
      g.fillEllipse(48, cy - 22, 60, 14);
      g.lineStyle(3, s.trim, 1);
      g.lineBetween(16, cy + 18, 92, cy + 18);
      g.lineBetween(22, cy - 4, 70, cy - 4);
      for (const ey of [cy - 15, cy + 15]) {
        g.fillStyle(C.outline, 1);
        g.fillCircle(86, ey, 11);
        g.fillStyle(s.trim, 1);
        g.fillCircle(86, ey, 8);
        g.fillStyle(0xffffff, 0.95);
        g.fillCircle(89, ey - 3, 3);
      }
      break;
    }
  }
  return { w: BOSS_W, h: BOSS_H };
}

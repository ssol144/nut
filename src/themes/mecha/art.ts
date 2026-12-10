/**
 * 우주 메카 테마 그림. 전부 Phaser Graphics로 그린다 (외부 이미지 없음).
 */
import type { G, Size } from '../types';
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

export function drawProjectile(g: G, weaponId: string): Size {
  switch (weaponId) {
    case 'drone': {
      // 주황 삼각형
      g.fillStyle(C.outline, 1);
      g.fillTriangle(20, 0, 40, 36, 0, 36);
      g.fillStyle(C.drone, 1);
      g.fillTriangle(20, 6, 34, 32, 6, 32);
      g.fillStyle(C.droneLight, 1);
      g.fillCircle(20, 23, 4);
      return { w: 40, h: 38 };
    }
    case 'railgun': {
      const w = 26;
      const h = 74;
      g.fillStyle(C.rail, 0.3);
      g.fillRoundedRect(0, 0, w, h, 13);
      g.fillStyle(C.rail, 1);
      g.fillRoundedRect(6, 4, 14, 66, 7);
      g.fillStyle(C.railCore, 1);
      g.fillRoundedRect(10, 8, 6, 58, 3);
      return { w, h };
    }
    case 'chain': {
      g.fillStyle(C.bolt, 0.35);
      g.fillCircle(14, 14, 14);
      g.fillStyle(C.bolt, 1);
      g.fillCircle(14, 14, 8);
      g.fillStyle(C.boltCore, 1);
      g.fillCircle(14, 14, 4);
      return { w: 28, h: 28 };
    }
    case 'frost': {
      g.fillStyle(C.frost, 0.35);
      g.fillCircle(16, 16, 16);
      g.fillStyle(C.frost, 1);
      g.fillPoints(hexagon(16, 16, 10, Math.PI / 6), true);
      g.fillStyle(C.frostCore, 1);
      g.fillCircle(16, 16, 4);
      return { w: 32, h: 32 };
    }
    case 'roller': {
      // 톱니 바퀴 모양 롤러
      const r = 26;
      const c = 28;
      g.fillStyle(C.outline, 1);
      g.fillCircle(c, c, r + 2);
      g.fillStyle(C.rollerDark, 1);
      for (let k = 0; k < 8; k++) {
        const a = (Math.PI / 4) * k;
        g.fillCircle(c + Math.cos(a) * (r - 4), c + Math.sin(a) * (r - 4), 6);
      }
      g.fillStyle(C.roller, 1);
      g.fillCircle(c, c, r - 6);
      g.fillStyle(C.outline, 1);
      g.fillCircle(c, c, 6);
      g.fillStyle(0xffffff, 0.5);
      g.fillCircle(c - 7, c - 7, 4);
      return { w: c * 2, h: c * 2 };
    }
    case 'missile': {
      // 위쪽이 앞인 작은 로켓
      const w = 22;
      const h = 44;
      g.fillStyle(C.missileFlame, 0.8);
      g.fillTriangle(5, 34, 17, 34, 11, 44);
      g.fillStyle(C.outline, 1);
      g.fillRoundedRect(4, 6, 14, 30, 6);
      g.fillTriangle(11, 0, 4, 12, 18, 12);
      g.fillTriangle(0, 36, 4, 24, 4, 36);
      g.fillTriangle(22, 36, 18, 24, 18, 36);
      g.fillStyle(0xf4f7fb, 1);
      g.fillRoundedRect(6, 9, 10, 25, 4);
      g.fillStyle(C.visor, 1);
      g.fillTriangle(11, 3, 7, 11, 15, 11);
      return { w, h };
    }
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

/** 카드·HUD 아이콘 (64×64 기준) */
export function drawIcon(g: G, iconId: string): Size {
  const S = 64;
  const c = S / 2;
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
    case 'coin': {
      g.fillStyle(C.goldDark, 1);
      g.fillCircle(24, 25, 22);
      g.fillStyle(C.gold, 1);
      g.fillCircle(24, 23, 20);
      g.fillStyle(C.goldDark, 1);
      g.fillRoundedRect(19, 12, 10, 22, 3);
      g.fillStyle(C.gold, 1);
      g.fillRoundedRect(22, 15, 4, 16, 2);
      return { w: 48, h: 48 };
    }
    case 'chest':
    case 'chestOpen': {
      const open = iconId === 'chestOpen';
      g.fillStyle(C.outline, 1);
      g.fillRoundedRect(2, 14, 44, 32, 6);
      g.fillStyle(open ? C.gold : C.metalB, 1);
      g.fillRoundedRect(5, 22, 38, 21, 4);
      g.fillStyle(open ? C.goldDark : C.metalDark, 1);
      g.fillRoundedRect(5, open ? 8 : 16, 38, 10, 4);
      g.fillStyle(open ? 0xffffff : C.metalLight, 1);
      g.fillRoundedRect(20, 26, 8, 9, 2);
      return { w: 48, h: 48 };
    }
    case 'lock': {
      g.lineStyle(6, C.metalLight, 1);
      g.beginPath();
      g.arc(24, 20, 10, Math.PI, 0, false);
      g.strokePath();
      g.fillStyle(C.metalLight, 1);
      g.fillRoundedRect(9, 20, 30, 24, 5);
      g.fillStyle(C.outline, 1);
      g.fillCircle(24, 30, 4);
      g.fillRect(22, 30, 4, 8);
      return { w: 48, h: 48 };
    }
    case 'tab.shop': {
      g.fillStyle(0xffffff, 1);
      g.fillRoundedRect(10, 22, 44, 32, 6);
      g.lineStyle(5, 0xffffff, 1);
      g.beginPath();
      g.arc(32, 22, 11, Math.PI, 0, false);
      g.strokePath();
      return { w: S, h: S };
    }
    case 'tab.cards': {
      g.fillStyle(0xffffff, 0.55);
      g.fillRoundedRect(8, 12, 30, 42, 5);
      g.fillStyle(0xffffff, 1);
      g.fillRoundedRect(24, 8, 30, 42, 5);
      return { w: S, h: S };
    }
    case 'tab.battle': {
      g.fillStyle(0xffffff, 1);
      g.fillTriangle(32, 6, 48, 40, 16, 40);
      g.fillRoundedRect(22, 40, 20, 14, 4);
      return { w: S, h: S };
    }
    case 'tab.quest': {
      g.fillStyle(0xffffff, 1);
      g.fillRoundedRect(12, 8, 40, 48, 6);
      g.fillStyle(C.outline, 1);
      for (const y of [20, 31, 42]) g.fillRoundedRect(20, y, 24, 5, 2);
      return { w: S, h: S };
    }
    case 'tab.ranking': {
      g.fillStyle(0xffffff, 1);
      g.fillRect(8, 32, 14, 22);
      g.fillRect(25, 14, 14, 40);
      g.fillRect(42, 24, 14, 30);
      return { w: S, h: S };
    }
    case 'laser': {
      for (const x of [20, 32, 44]) {
        g.fillStyle(C.laser, 0.35);
        g.fillRoundedRect(x - 6, 8, 12, 48, 6);
        g.fillStyle(C.laser, 1);
        g.fillRoundedRect(x - 3, 10, 6, 44, 3);
      }
      return { w: S, h: S };
    }
    case 'drone': {
      g.lineStyle(3, C.drone, 0.5);
      g.strokeCircle(c, c, 22);
      for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
        const x = c + Math.cos(a - Math.PI / 2) * 22;
        const y = c + Math.sin(a - Math.PI / 2) * 22;
        g.fillStyle(C.drone, 1);
        g.fillTriangle(x, y - 9, x + 9, y + 7, x - 9, y + 7);
      }
      return { w: S, h: S };
    }
    case 'railgun': {
      g.fillStyle(C.rail, 0.35);
      g.fillRoundedRect(22, 2, 20, 60, 10);
      g.fillStyle(C.rail, 1);
      g.fillRoundedRect(27, 4, 10, 56, 5);
      g.fillStyle(C.railCore, 1);
      g.fillRoundedRect(30, 6, 4, 52, 2);
      g.lineStyle(3, C.metalLight, 1);
      for (const y of [18, 32, 46]) g.lineBetween(14, y, 50, y);
      return { w: S, h: S };
    }
    case 'chain': {
      g.fillStyle(C.bolt, 1);
      g.fillPoints(
        [
          { x: 36, y: 4 },
          { x: 16, y: 36 },
          { x: 30, y: 36 },
          { x: 24, y: 60 },
          { x: 48, y: 26 },
          { x: 34, y: 26 },
        ],
        true,
      );
      return { w: S, h: S };
    }
    case 'frost': {
      g.lineStyle(5, C.frost, 1);
      for (let k = 0; k < 3; k++) {
        const a = (Math.PI / 3) * k;
        g.lineBetween(c - Math.cos(a) * 24, c - Math.sin(a) * 24, c + Math.cos(a) * 24, c + Math.sin(a) * 24);
      }
      g.fillStyle(C.frostCore, 1);
      g.fillCircle(c, c, 6);
      return { w: S, h: S };
    }
    case 'roller': {
      const r = 22;
      g.fillStyle(C.rollerDark, 1);
      for (let k = 0; k < 8; k++) {
        const a = (Math.PI / 4) * k;
        g.fillCircle(c + Math.cos(a) * (r - 2), c + Math.sin(a) * (r - 2), 6);
      }
      g.fillStyle(C.roller, 1);
      g.fillCircle(c, c, r - 4);
      g.fillStyle(C.outline, 1);
      g.fillCircle(c, c, 5);
      return { w: S, h: S };
    }
    case 'missile': {
      for (const [x, y, rot] of [
        [24, 34, -0.5],
        [42, 28, 0.35],
      ] as const) {
        const cos = Math.cos(rot);
        const sin = Math.sin(rot);
        const pt = (dx: number, dy: number) => ({ x: x + dx * cos - dy * sin, y: y + dx * sin + dy * cos });
        g.fillStyle(C.missileFlame, 0.9);
        g.fillPoints([pt(-5, 14), pt(5, 14), pt(0, 26)], true);
        g.fillStyle(0xf4f7fb, 1);
        g.fillPoints([pt(-6, 14), pt(-6, -8), pt(0, -20), pt(6, -8), pt(6, 14)], true);
        g.fillStyle(C.visor, 1);
        g.fillPoints([pt(-4, -10), pt(0, -18), pt(4, -10)], true);
      }
      return { w: S, h: S };
    }
    case 'pulse': {
      g.fillStyle(C.pulse, 1);
      g.fillCircle(c, c, 8);
      g.lineStyle(5, C.pulse, 0.9);
      g.strokeCircle(c, c, 17);
      g.lineStyle(4, C.pulse, 0.5);
      g.strokeCircle(c, c, 26);
      return { w: S, h: S };
    }
    case 'capsule': {
      // 보급 캡슐: 낙하산에 매달린 세로형 금속 보급 포드 (가운데 너트 표시)
      g.fillStyle(C.supply, 1);
      g.fillRoundedRect(10, 2, 44, 12, { tl: 12, tr: 12, bl: 2, br: 2 });
      g.lineStyle(2, C.metalLight, 0.9);
      g.lineBetween(12, 13, 24, 22);
      g.lineBetween(52, 13, 40, 22);
      g.lineBetween(32, 13, 32, 22);
      g.fillStyle(C.outline, 1);
      g.fillRoundedRect(19, 20, 26, 42, 8);
      g.fillStyle(C.metalLight, 1);
      g.fillRoundedRect(22, 23, 20, 36, 6);
      g.fillStyle(C.supply, 1);
      g.fillRect(22, 28, 20, 5);
      g.fillRect(22, 50, 20, 5);
      g.fillStyle(C.outline, 1);
      g.fillCircle(32, 41, 7);
      g.fillStyle(C.gold, 1);
      g.fillCircle(32, 41, 5);
      g.fillStyle(C.outline, 1);
      g.fillCircle(32, 41, 2);
      return { w: S, h: S };
    }
    case 'smoke': {
      g.fillStyle(0xdfe5f0, 0.85);
      g.fillCircle(16, 18, 12);
      g.fillCircle(28, 14, 10);
      g.fillCircle(26, 24, 9);
      return { w: 40, h: 36 };
    }
    case 'aimArrow': {
      // 오른쪽을 가리키는 화살표 (회전해서 씀)
      g.fillStyle(C.outline, 0.8);
      g.fillTriangle(40, 16, 16, 0, 16, 32);
      g.fillStyle(C.laser, 1);
      g.fillTriangle(36, 16, 19, 5, 19, 27);
      g.fillStyle(C.laser, 0.6);
      g.fillRoundedRect(0, 12, 18, 8, 4);
      return { w: 42, h: 32 };
    }
    case 'common.attack': {
      // 위로 솟는 빨간 화살표 두 개
      g.fillStyle(C.visor, 1);
      g.fillTriangle(c, 6, c + 20, 30, c - 20, 30);
      g.fillRect(c - 7, 28, 14, 28);
      return { w: S, h: S };
    }
    case 'common.rate': {
      g.fillStyle(C.laser, 1);
      for (const y of [10, 28]) {
        g.fillTriangle(c, y, c + 22, y + 22, c + 12, y + 22);
        g.fillTriangle(c, y, c - 22, y + 22, c - 12, y + 22);
        g.fillTriangle(c, y, c + 12, y + 22, c - 12, y + 22);
      }
      return { w: S, h: S };
    }
    case 'common.crit': {
      const pts = [];
      for (let k = 0; k < 16; k++) {
        const a = (Math.PI / 8) * k - Math.PI / 2;
        const r = k % 2 === 0 ? 28 : 12;
        pts.push({ x: c + Math.cos(a) * r, y: c + Math.sin(a) * r });
      }
      g.fillStyle(C.gold, 1);
      g.fillPoints(pts, true);
      g.fillStyle(0xffffff, 0.8);
      g.fillCircle(c, c, 6);
      return { w: S, h: S };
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

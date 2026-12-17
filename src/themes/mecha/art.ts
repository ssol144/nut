/**
 * 우주 메카 테마 그림. 전부 Phaser Graphics로 그린다 (외부 이미지 없음).
 */
import type { G, Size } from '../types';
import { COLORS as C } from './palette';
import { drawSeed } from './seed';
import { drawHamsterFace } from './hamster';


export function hexagon(cx: number, cy: number, r: number, rot = 0): { x: number; y: number }[] {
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

  // 햄스터 (앱 아이콘과 같은 얼굴)
  g.fillStyle(0xd9f1e4, 0.35);
  g.fillCircle(cx, gy, gr);
  drawHamsterFace(g, cx, gy + 3, 19);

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

function drawRoulette(g: G, cx: number, cy: number, r: number): void {
  // 랜덤 보급 룰렛: 금색 테두리 안 4칸 (효과 4가지 색), 위에 빨간 바늘
  const cols = [C.bolt, C.frost, C.blade, C.missileFlame];
  g.fillStyle(C.outline, 1);
  g.fillCircle(cx, cy, r + 3);
  g.fillStyle(C.gacha, 1);
  g.fillCircle(cx, cy, r);
  for (let k = 0; k < 4; k++) {
    g.fillStyle(cols[k], 1);
    g.slice(cx, cy, r - 4, (Math.PI / 2) * k - Math.PI / 4, (Math.PI / 2) * (k + 1) - Math.PI / 4, false);
    g.fillPath();
  }
  g.lineStyle(2, C.outline, 0.8);
  for (let k = 0; k < 4; k++) {
    const a = (Math.PI / 2) * k - Math.PI / 4;
    g.lineBetween(cx, cy, cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
  }
  g.fillStyle(C.outline, 1);
  g.fillCircle(cx, cy, r * 0.28);
  g.fillStyle(C.gacha, 1);
  g.fillCircle(cx, cy, r * 0.18);
  g.fillStyle(C.outline, 1);
  g.fillTriangle(cx - 7, cy - r - 6, cx + 7, cy - r - 6, cx, cy - r + 8);
  g.fillStyle(C.gachaDark, 1);
  g.fillTriangle(cx - 4, cy - r - 4, cx + 4, cy - r - 4, cx, cy - r + 4);
}

/** 플라즈마 칼날 물결 (초승달). 위쪽이 앞 */
function drawBladeWave(g: G, cx: number, cy: number, r: number, half: number, width: number): void {
  const a0 = -Math.PI / 2 - half;
  const a1 = -Math.PI / 2 + half;
  g.lineStyle(width + 6, C.outline, 1);
  g.beginPath();
  g.arc(cx, cy, r, a0, a1);
  g.strokePath();
  g.lineStyle(width, C.blade, 1);
  g.beginPath();
  g.arc(cx, cy, r, a0, a1);
  g.strokePath();
  g.lineStyle(Math.max(2, width * 0.35), C.bladeCore, 1);
  g.beginPath();
  g.arc(cx, cy, r, a0 + 0.08, a1 - 0.08);
  g.strokePath();
}

export function drawProjectile(g: G, weaponId: string): Size {
  switch (weaponId) {
    case 'gacha': {
      drawRoulette(g, 28, 32, 22);
      return { w: 56, h: 58 };
    }
    case 'blade': {
      drawBladeWave(g, 30, 46, 34, 0.9, 8);
      return { w: 60, h: 30 };
    }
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
    case 'hand': {
      // 첫 판 안내: 위를 가리키는 손가락 (흰 장갑)
      g.fillStyle(C.outline, 1);
      g.fillRoundedRect(19, 2, 16, 36, 8);
      g.fillRoundedRect(9, 26, 40, 34, 12);
      g.fillStyle(0xffffff, 1);
      g.fillRoundedRect(22, 5, 10, 32, 5);
      g.fillRoundedRect(12, 29, 34, 28, 10);
      g.fillStyle(C.robotShade, 1);
      g.fillRect(18, 36, 2, 12);
      g.fillRect(28, 38, 2, 12);
      g.fillRect(37, 36, 2, 12);
      return { w: 58, h: 64 };
    }
    case 'gear': {
      // 설정: 톱니바퀴
      g.fillStyle(C.metalLight, 1);
      for (let i = 0; i < 8; i++) {
        const t = (i / 8) * Math.PI * 2;
        g.fillCircle(24 + Math.cos(t) * 16, 24 + Math.sin(t) * 16, 5);
      }
      g.fillCircle(24, 24, 16);
      g.fillStyle(C.outline, 1);
      g.fillCircle(24, 24, 7);
      return { w: 48, h: 48 };
    }
    case 'check': {
      g.fillStyle(0x3cc98a, 1);
      g.fillCircle(24, 24, 20);
      g.lineStyle(6, 0xffffff, 1);
      g.beginPath();
      g.moveTo(14, 25);
      g.lineTo(21, 32);
      g.lineTo(34, 17);
      g.strokePath();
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
    case 'blade': {
      // 비스듬한 초승달 칼날 + 빛 줄기
      const pts = (rOut: number, rIn: number, off: number) => {
        const out: { x: number; y: number }[] = [];
        const n = 16;
        for (let k = 0; k <= n; k++) {
          const a = -Math.PI * 0.85 + (Math.PI * 1.7 * k) / n;
          out.push({ x: c + Math.cos(a) * rOut, y: c + Math.sin(a) * rOut });
        }
        for (let k = n; k >= 0; k--) {
          const a = -Math.PI * 0.85 + (Math.PI * 1.7 * k) / n;
          out.push({ x: c + off + Math.cos(a) * rIn, y: c + Math.sin(a) * rIn });
        }
        // 오른쪽 위로 기울이기
        const rot = -0.6;
        return out.map((p) => ({
          x: c + (p.x - c) * Math.cos(rot) - (p.y - c) * Math.sin(rot),
          y: c + (p.x - c) * Math.sin(rot) + (p.y - c) * Math.cos(rot),
        }));
      };
      g.fillStyle(C.outline, 1);
      g.fillPoints(pts(27, 22, 11), true);
      g.fillStyle(C.blade, 1);
      g.fillPoints(pts(24, 21, 10), true);
      g.fillStyle(C.bladeCore, 1);
      g.fillPoints(pts(21, 20, 9), true);
      g.fillStyle(C.bladeCore, 0.9);
      g.fillCircle(c + 16, c - 18, 3);
      g.fillCircle(c + 22, c - 8, 2);
      return { w: S, h: S };
    }
    case 'gacha': {
      drawRoulette(g, c, c + 4, 23);
      return { w: S, h: S };
    }
    case 'orbital': {
      // 위성에서 내리꽂히는 빨간 빔 + 아래 폭발
      g.fillStyle(C.orbital, 0.35);
      g.fillTriangle(c - 4, 20, c + 4, 20, c + 14, 54);
      g.fillTriangle(c - 4, 20, c + 4, 20, c - 14, 54);
      g.fillStyle(C.orbitalLight, 1);
      g.fillRect(c - 3, 18, 6, 34);
      g.fillStyle(C.orbital, 1);
      g.fillCircle(c, 54, 9);
      g.fillStyle(C.orbitalLight, 1);
      g.fillCircle(c, 54, 4);
      // 위성: 몸통 + 태양 전지판
      g.fillStyle(C.outline, 1);
      g.fillRect(c - 26, 6, 52, 10);
      g.fillRoundedRect(c - 9, 2, 18, 20, 5);
      g.fillStyle(C.frost, 1);
      g.fillRect(c - 24, 8, 14, 6);
      g.fillRect(c + 10, 8, 14, 6);
      g.fillStyle(C.metalLight, 1);
      g.fillRoundedRect(c - 6, 5, 12, 14, 4);
      g.fillStyle(C.orbital, 1);
      g.fillCircle(c, 16, 3);
      return { w: S, h: S };
    }
    case 'blackhole': {
      // 보라 소용돌이 고리 + 검은 중심
      g.fillStyle(C.holeGlow, 0.25);
      g.fillCircle(c, c, 28);
      for (let k = 0; k < 3; k++) {
        g.lineStyle(4, C.holeGlow, 0.95 - k * 0.2);
        g.beginPath();
        g.arc(c, c, 12 + k * 6, k * 2.1, k * 2.1 + 2.4);
        g.strokePath();
      }
      g.fillStyle(C.outline, 1);
      g.fillCircle(c, c, 10);
      g.fillStyle(C.hole, 1);
      g.fillCircle(c, c, 8);
      g.lineStyle(2, C.holeGlow, 1);
      g.strokeCircle(c, c, 9);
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
    case 'seed': {
      drawSeed(g, 24, 24, 40, -Math.PI / 4, 2.5);
      return { w: 48, h: 48 };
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

export const fxKinds = ['spark', 'glow', 'ring', 'shadow'] as const;

/** 타격 연출 그림 (흰색으로 그리고 색은 tint로 입힘) */
export function drawFx(g: G, id: string): Size {
  switch (id) {
    case 'spark': {
      // 네 갈래 별 불꽃
      const c = 16;
      g.fillStyle(0xffffff, 1);
      g.fillTriangle(c - 3, c, c + 3, c, c, 0);
      g.fillTriangle(c - 3, c, c + 3, c, c, 32);
      g.fillTriangle(c, c - 3, c, c + 3, 0, c);
      g.fillTriangle(c, c - 3, c, c + 3, 32, c);
      g.fillCircle(c, c, 4);
      return { w: 32, h: 32 };
    }
    case 'glow': {
      // 가운데가 밝고 바깥으로 옅어지는 빛
      for (let i = 0; i < 16; i++) {
        g.fillStyle(0xffffff, 0.07);
        g.fillCircle(32, 32, 32 - i * 2);
      }
      return { w: 64, h: 64 };
    }
    case 'ring':
      g.lineStyle(5, 0xffffff, 1);
      g.strokeCircle(32, 32, 28);
      g.lineStyle(10, 0xffffff, 0.3);
      g.strokeCircle(32, 32, 26);
      return { w: 64, h: 64 };
    default: {
      // 바닥 그림자 (옅은 타원 여러 겹)
      for (let i = 0; i < 6; i++) {
        g.fillStyle(0xffffff, 0.16);
        g.fillEllipse(48, 16, 96 - i * 10, 32 - i * 4);
      }
      return { w: 96, h: 32 };
    }
  }
}

/** 월드별 배경 색 (10장 표: 달 기지, 화성 사막, 소행성대, 기계 행성, 블랙홀) */
const WORLD_BG = [
  { top: 0x1b2442, bottom: 0x12172a, ground: 0x3a4566, groundLight: 0x4d5a80, groundDark: 0x2c3552, star: 0xdfe8ff },
  { top: 0x3a1f30, bottom: 0x1a1020, ground: 0x7a3a2a, groundLight: 0x9a5236, groundDark: 0x5a2a20, star: 0xffe2cf },
  { top: 0x262036, bottom: 0x13101d, ground: 0x5a4636, groundLight: 0x76604a, groundDark: 0x3e3026, star: 0xe8e0ff },
  { top: 0x1a2a30, bottom: 0x0f171c, ground: 0x3c4a52, groundLight: 0x56666e, groundDark: 0x2a343a, star: 0xcff6ff },
  { top: 0x21103a, bottom: 0x0c0718, ground: 0x2e1d4a, groundLight: 0x46306c, groundDark: 0x1e1232, star: 0xf0dcff },
];

function lerpColor(a: number, b: number, t: number): number {
  const ch = (c: number, s: number) => (c >> s) & 255;
  const m = (s: number) => Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * t);
  return (m(16) << 16) | (m(8) << 8) | m(0);
}

/** 울퉁불퉁한 돌 (소행성, 바위) */
function rock(g: G, x: number, y: number, r: number, rand: () => number, color: number, alpha: number): void {
  const pts: { x: number; y: number }[] = [];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (0.75 + rand() * 0.35);
    pts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr * 0.85 });
  }
  g.fillStyle(color, alpha);
  g.fillPoints(pts, true);
}

/** 톱니바퀴 실루엣 */
function gear(g: G, x: number, y: number, r: number, color: number, alpha: number): void {
  g.fillStyle(color, alpha);
  const teeth = 10;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const tx = x + Math.cos(a) * r;
    const ty = y + Math.sin(a) * r;
    g.fillCircle(tx, ty, r * 0.18);
  }
  g.fillCircle(x, y, r * 0.92);
  g.fillStyle(0x000000, alpha * 0.9);
  g.fillCircle(x, y, r * 0.35);
}

/**
 * 배경: 월드마다 하늘 색, 멀리 보이는 소품, 바닥이 다르다.
 * 적과 숫자가 잘 보이도록 화면 가운데 소품은 아주 흐리게 그린다.
 */
export function drawBackground(g: G, width: number, height: number, world: number): void {
  const W5 = WORLD_BG[(world - 1) % WORLD_BG.length];
  const bands = 32;
  for (let i = 0; i < bands; i++) {
    g.fillStyle(lerpColor(W5.top, W5.bottom, i / (bands - 1)), 1);
    g.fillRect(0, Math.floor((height / bands) * i), width, Math.ceil(height / bands) + 1);
  }

  // 격자
  g.lineStyle(1, C.grid, 0.05);
  for (let x = 0; x <= width; x += 60) g.lineBetween(x, 0, x, height);
  for (let y = 0; y <= height; y += 60) g.lineBetween(0, y, width, y);

  // 별
  const rand = rng(1000 + world);
  for (let i = 0; i < 110; i++) {
    g.fillStyle(W5.star, 0.25 + rand() * 0.55);
    g.fillCircle(rand() * width, rand() * height, rand() < 0.85 ? 1.2 : 2.2);
  }

  const rc = rng(77 + world);
  const groundY = height - 70;

  switch (world) {
    case 2: {
      // 화성: 큰 붉은 태양 노을 + 작은 위성, 모래 언덕 바닥
      g.fillStyle(0xff8a4c, 0.1);
      g.fillCircle(width - 110, 230, 150);
      g.fillStyle(0xffb37a, 0.12);
      g.fillCircle(width - 110, 230, 90);
      g.fillStyle(0xd9b6a0, 0.16);
      g.fillCircle(120, 150, 26);
      // 멀리 흐린 언덕
      g.fillStyle(W5.groundDark, 0.55);
      g.fillEllipse(140, groundY + 20, 520, 150);
      g.fillEllipse(width - 120, groundY + 30, 560, 130);
      g.fillStyle(W5.ground, 1);
      g.fillEllipse(width / 2, height + 110, width * 1.7, 330);
      g.fillStyle(W5.groundLight, 0.55);
      g.fillEllipse(width / 2 - 120, height - 50, width * 0.9, 16);
      for (let i = 0; i < 7; i++) rock(g, rc() * width, height - 30 + rc() * 25, 8 + rc() * 12, rc, W5.groundDark, 0.9);
      break;
    }
    case 3: {
      // 소행성대: 고리 행성 + 화면 가장자리에 떠 있는 바위들
      g.fillStyle(0x9a7ad8, 0.16);
      g.fillCircle(width - 120, 200, 80);
      g.lineStyle(10, 0xd0b8ff, 0.12);
      g.strokeEllipse(width - 120, 200, 260, 60);
      for (let i = 0; i < 14; i++) {
        const left = i % 2 === 0;
        const x = left ? rc() * 90 : width - rc() * 90;
        rock(g, x, 120 + rc() * (height - 320), 10 + rc() * 26, rc, W5.groundLight, 0.22);
      }
      g.fillStyle(W5.ground, 1);
      g.fillEllipse(width / 2, height + 120, width * 1.6, 350);
      g.fillStyle(W5.groundLight, 0.5);
      g.fillEllipse(width / 2, height - 52, width * 1.2, 12);
      for (let i = 0; i < 8; i++) {
        g.fillStyle(W5.groundDark, 0.9);
        g.fillEllipse(rc() * width, height - 36 + rc() * 30, 20 + rc() * 30, 8 + rc() * 6);
      }
      break;
    }
    case 4: {
      // 기계 행성: 양옆 톱니바퀴, 파이프, 깜빡이는 불빛 (정지 그림), 금속 판 바닥
      gear(g, -20, 330, 110, 0x7fa6b8, 0.08);
      gear(g, width + 10, 620, 140, 0x7fa6b8, 0.07);
      gear(g, 40, 900, 70, 0x7fa6b8, 0.08);
      g.fillStyle(0x7fa6b8, 0.08);
      g.fillRect(0, 160, 40, 8);
      g.fillRect(width - 60, 420, 60, 10);
      g.fillRect(width - 22, 420, 10, 300);
      for (let i = 0; i < 12; i++) {
        g.fillStyle(rc() < 0.5 ? 0x5cf2a6 : 0xffd15c, 0.35);
        g.fillCircle(rc() < 0.5 ? rc() * 50 : width - rc() * 50, 140 + rc() * 900, 2.5);
      }
      g.fillStyle(W5.ground, 1);
      g.fillRect(0, groundY, width, height - groundY);
      g.fillStyle(W5.groundLight, 1);
      g.fillRect(0, groundY, width, 6);
      g.lineStyle(2, W5.groundDark, 1);
      for (let x = 0; x < width; x += 90) g.lineBetween(x, groundY + 6, x, height);
      g.fillStyle(W5.groundDark, 1);
      for (let x = 12; x < width; x += 45) g.fillCircle(x, groundY + 18, 3);
      break;
    }
    case 5: {
      // 블랙홀: 소용돌이 원반 + 휘어진 빛줄기, 보라 수정 바닥
      const cx = width - 150;
      const cy = 240;
      const rings = [
        { w: 360, h: 110, c: 0xff9a3c, a: 0.1 },
        { w: 290, h: 88, c: 0xff6ad5, a: 0.12 },
        { w: 220, h: 66, c: 0xb57cff, a: 0.14 },
      ];
      for (const r of rings) {
        g.lineStyle(12, r.c, r.a);
        g.strokeEllipse(cx, cy, r.w, r.h);
      }
      g.fillStyle(0xb57cff, 0.16);
      g.fillCircle(cx, cy, 70);
      g.fillStyle(0x000000, 1);
      g.fillCircle(cx, cy, 52);
      g.lineStyle(2, 0xffd0a0, 0.25);
      g.strokeCircle(cx, cy, 55);
      // 휘어진 별빛
      g.lineStyle(2, W5.star, 0.12);
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.arc(cx, cy, 110 + i * 38, Math.PI * (0.6 + i * 0.05), Math.PI * (1.05 + i * 0.05));
        g.strokePath();
      }
      g.fillStyle(W5.ground, 1);
      g.fillEllipse(width / 2, height + 120, width * 1.6, 350);
      for (let i = 0; i < 9; i++) {
        const x = rc() * width;
        const h = 18 + rc() * 26;
        g.fillStyle(rc() < 0.5 ? 0x8a5cff : 0x5cd8ff, 0.5);
        g.fillTriangle(x, height - 20 - h, x - 8, height - 12, x + 8, height - 12);
      }
      break;
    }
    default: {
      // 달 기지: 멀리 보이는 지구, 돔 기지, 크레이터 바닥
      g.fillStyle(0x3f6fd8, 0.18);
      g.fillCircle(width - 90, 210, 120);
      g.fillStyle(0x5cf2a6, 0.08);
      g.fillCircle(width - 120, 180, 50);
      g.fillStyle(W5.groundLight, 0.5);
      g.fillEllipse(70, groundY + 6, 90, 70);
      g.fillEllipse(140, groundY + 14, 60, 44);
      g.fillStyle(0x9fe8ff, 0.25);
      g.fillCircle(62, groundY - 8, 4);
      g.fillCircle(80, groundY - 2, 4);
      g.fillStyle(W5.ground, 1);
      g.fillEllipse(width / 2, height + 120, width * 1.6, 360);
      g.fillStyle(W5.groundLight, 0.6);
      g.fillEllipse(width / 2, height - 52, width * 1.3, 14);
      for (let i = 0; i < 9; i++) {
        const r = 8 + rc() * 18;
        g.fillStyle(W5.groundDark, 0.9);
        g.fillEllipse(rc() * width, height - 40 + rc() * 40, r * 2, r * 0.8);
      }
    }
  }
}

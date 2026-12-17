/**
 * 무기 8종의 발사·이동·충돌.
 * 수치는 balance.ts, 강화 반영 수치는 core/upgrades.computeStats에서 온다.
 */
import Phaser from 'phaser';
import { BLACKHOLE, BLADE, CHAIN_LIGHTNING, DRONE, FROST, GACHA, LASER, MISSILE, ORBITAL, PULSE, ROLLER, SCREEN } from '../../config/balance';
import { densestPoint } from '../../core/combat';
import { pickGachaEffect } from '../../core/combat';
import { FONT } from '../ui';
import { circlesOverlap, findNearest } from '../../core/combat';
import { theme, TEX } from '../../themes';
import type { WeaponId } from '../../config/weapons';
import type { RobotRef, Target, WeaponHost } from './types';

const W = SCREEN.width;
const H = SCREEN.height;
/** 포구: 로봇 중심에서 조준 방향으로 이만큼 앞 */
const MUZZLE_FORWARD = -LASER.muzzleOffsetY;

interface Shot {
  img: Phaser.GameObjects.Image;
  active: boolean;
  vx: number;
  vy: number;
  /** 롤러: 남은 위아래 반사 수, 미사일: 남은 비행 시간 */
  left: number;
  /** 미사일: 남은 관통 수 */
  pierce: number;
  /** 미사일: 이미 맞힌 마디 index */
  hitSet: Set<number>;
  /** 롤러: 마디별 다음 타격 가능 시각 */
  cooldown: Map<number, number>;
}

/** 관통 기억용 칸 번호 (열차 두 대면 칸 번호가 겹칠 수 있어 열차 번호를 붙임) */
function segKey(t: Target): number {
  return (t.view.train ?? 0) * 100000 + t.view.seg.index;
}

class ShotPool {
  readonly shots: Shot[] = [];

  constructor(scene: Phaser.Scene, key: string, size: number, depth: number) {
    for (let i = 0; i < size; i++) {
      const img = scene.add.image(-200, -200, key).setDepth(depth).setVisible(false);
      this.shots.push({ img, active: false, vx: 0, vy: 0, left: 0, pierce: 0, hitSet: new Set(), cooldown: new Map() });
    }
  }

  spawn(x: number, y: number, vx: number, vy: number, left = 0, rotate = false): Shot | undefined {
    const s = this.shots.find((q) => !q.active);
    if (!s) return undefined;
    s.active = true;
    s.vx = vx;
    s.vy = vy;
    s.left = left;
    s.pierce = 0;
    s.hitSet.clear();
    s.cooldown.clear();
    // 길쭉한 탄(레이저 등)은 날아가는 방향으로 돌림 (그림은 위쪽 기준)
    s.img.setPosition(x, y).setVisible(true).setRotation(rotate ? Math.atan2(vy, vx) + Math.PI / 2 : 0);
    return s;
  }

  kill(s: Shot): void {
    s.active = false;
    s.img.setVisible(false);
  }

  killAll(): void {
    for (const s of this.shots) this.kill(s);
  }
}

interface Pulse {
  x: number;
  y: number;
  r: number;
  max: number;
  hit: Set<number>;
}

/** 플라즈마 블레이드 칼날 물결: 조준 방향 부채꼴 안에서 퍼짐 */
interface BladeWave {
  x: number;
  y: number;
  dir: number;
  half: number;
  r: number;
  hit: Set<number>;
}

/** 블랙홀: 생긴 자리에 머물며 안의 칸을 붙잡고 tick마다 피해 */
interface Hole {
  x: number;
  y: number;
  left: number;
  total: number;
  tickAcc: number;
}

/** 궤도 폭격 예고 (조준 표시 후 폭발) */
interface Strike {
  left: number;
  marks: { x: number; y: number }[];
}

interface Fx {
  kind: 'bolt' | 'ring' | 'blast';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  total: number;
}

export class WeaponSystem {
  private lasers: ShotPool;
  private bolts: ShotPool;
  private frosts: ShotPool;
  private rollers: ShotPool;
  private missiles: ShotPool;
  private pulses: Pulse[] = [];
  private blades: BladeWave[] = [];
  private holes: Hole[] = [];
  private strikes: Strike[] = [];
  private drones: Phaser.GameObjects.Image[] = [];
  private droneCooldown: Map<number, number>[] = [];
  private droneAngle = 0;
  private fx: Fx[] = [];
  private fxG: Phaser.GameObjects.Graphics;

  private laserAcc = 0;
  private muzzleSide = 1;
  private chainAcc = 0;
  private frostAcc = 0;
  private rollerAcc = 0;
  private missileAcc = 0;
  private pulseAcc = 0;
  private bladeAcc = 0;
  private gachaAcc = 0;
  private orbitalAcc = 0;
  private holeAcc = 0;

  private circle = { x: 0, y: 0, r: 0 };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly host: WeaponHost,
    private readonly robot: RobotRef,
  ) {
    this.lasers = new ShotPool(scene, TEX.projectile('laser'), LASER.poolSize, 400);
    this.bolts = new ShotPool(scene, TEX.projectile('chain'), CHAIN_LIGHTNING.poolSize, 402);
    this.frosts = new ShotPool(scene, TEX.projectile('frost'), FROST.poolSize, 402);
    this.rollers = new ShotPool(scene, TEX.projectile('roller'), ROLLER.poolSize, 403);
    this.missiles = new ShotPool(scene, TEX.projectile('missile'), MISSILE.poolSize, 404);
    this.fxG = scene.add.graphics().setDepth(450);
    // 드론은 1번 로봇만. 최대 개수만큼 미리 만든다
    if (robot.index === 0) {
      for (let i = 0; i < 12; i++) {
        this.drones.push(scene.add.image(-200, -200, TEX.projectile('drone')).setDepth(420).setVisible(false));
        this.droneCooldown.push(new Map());
      }
    }
  }

  /** 이 로봇의 피해 배율과 스킬 카드 레벨 배율을 곱해 전투 화면에 피해 요청 */
  private hit(t: Target, base: number, weapon: WeaponId): void {
    this.host.hitTarget(t, base * this.robot.damageScale * this.host.cardMul(weapon), weapon);
  }

  /** 포구 위치와 조준 방향 (단위 벡터) */
  private muzzle(): { x: number; y: number; dx: number; dy: number; angle: number } {
    const p = this.robot.pos();
    const angle = this.host.aimAngle(p.x, p.y);
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    return { x: p.x + dx * MUZZLE_FORWARD, y: p.y + dy * MUZZLE_FORWARD, dx, dy, angle };
  }

  /** 판이 끝나면 화면의 탄을 모두 치움 */
  clear(): void {
    for (const p of [this.lasers, this.bolts, this.frosts, this.rollers, this.missiles]) p.killAll();
    this.pulses.length = 0;
    this.blades.length = 0;
    this.holes.length = 0;
    this.strikes.length = 0;
    for (const d of this.drones) d.setVisible(false);
    this.fx.length = 0;
    this.fxG.clear();
  }

  /** 게임 시간 dt초 진행 */
  update(dt: number): void {
    this.updateLaser(dt);
    if (this.host.has('drone') && this.drones.length > 0) this.updateDrones(dt);
    if (this.host.has('chain')) this.fireChain(dt);
    if (this.host.has('frost')) this.fireFrost(dt);
    if (this.host.has('roller')) this.fireRoller(dt);
    if (this.host.has('missile')) this.fireMissiles(dt);
    if (this.host.has('pulse')) this.firePulse(dt);
    if (this.host.has('blade')) this.fireBlade(dt);
    // 랜덤 보급은 1번 로봇만 (효과가 로봇 수만큼 겹치지 않게)
    if (this.host.has('gacha') && this.robot.index === 0) this.fireGacha(dt);
    // 궤도 폭격도 화면 전체 효과라 1번 로봇만
    if (this.host.has('orbital') && this.robot.index === 0) this.fireOrbital(dt);
    if (this.host.has('blackhole')) this.fireHole(dt);
    this.moveBolts(dt);
    this.moveFrosts(dt);
    this.moveRollers(dt);
    this.moveMissiles(dt);
    this.updatePulses(dt);
    this.updateBlades(dt);
    this.updateStrikes(dt);
    this.updateHoles(dt);
  }

  /** 실제 시간 기준 연출 (번개 선, 냉각 고리) */
  updateFx(realDt: number): void {
    const g = this.fxG;
    g.clear();
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.life -= realDt;
      if (f.life <= 0) {
        this.fx.splice(i, 1);
        continue;
      }
      const a = f.life / f.total;
      if (f.kind === 'bolt') {
        drawBolt(g, f.x1, f.y1, f.x2, f.y2, a);
      } else if (f.kind === 'blast') {
        g.fillStyle(theme.palette.hex.blast, 0.35 * a);
        g.fillCircle(f.x1, f.y1, f.x2 * (1.1 - a * 0.4));
        g.lineStyle(3, theme.palette.hex.blast, a);
        g.strokeCircle(f.x1, f.y1, f.x2 * (1.1 - a * 0.4));
      } else {
        g.lineStyle(4, theme.palette.hex.frostTint, a);
        g.strokeCircle(f.x1, f.y1, f.x2 * (1.2 - a * 0.4));
      }
    }
    // 충격파 고리
    for (const p of this.pulses) {
      const a = 1 - p.r / p.max;
      g.lineStyle(PULSE.thickness * 0.6, theme.palette.hex.pulse, 0.25 * a + 0.05);
      g.strokeCircle(p.x, p.y, p.r);
      g.lineStyle(3, theme.palette.hex.pulse, 0.5 + 0.5 * a);
      g.strokeCircle(p.x, p.y, p.r);
    }
    // 블레이드 칼날 물결
    for (const b of this.blades) {
      const a = 1 - b.r / BLADE.range;
      g.lineStyle(BLADE.thickness, theme.palette.hex.blade, 0.25 + 0.35 * a);
      g.beginPath();
      g.arc(b.x, b.y, b.r, b.dir - b.half, b.dir + b.half);
      g.strokePath();
      g.lineStyle(5, theme.palette.hex.hitFlash, 0.4 + 0.6 * a);
      g.beginPath();
      g.arc(b.x, b.y, b.r, b.dir - b.half * 0.92, b.dir + b.half * 0.92);
      g.strokePath();
    }
    // 블랙홀: 검은 원 + 보라 소용돌이 고리
    const P = theme.palette.hex;
    for (const h of this.holes) {
      const grow = Math.min(1, (h.total - h.left) / 0.25) * Math.min(1, h.left / 0.25);
      const r = BLACKHOLE.radius * (0.3 + 0.7 * grow);
      g.fillStyle(P.holeGlow, 0.18 * grow);
      g.fillCircle(h.x, h.y, r);
      const spin = (h.total - h.left) * 5;
      for (let k = 0; k < 3; k++) {
        g.lineStyle(4, P.holeGlow, 0.7 * grow);
        g.beginPath();
        g.arc(h.x, h.y, r * (0.45 + k * 0.2), spin + k * 2.1, spin + k * 2.1 + 2.2);
        g.strokePath();
      }
      g.fillStyle(P.hole, 1);
      g.fillCircle(h.x, h.y, r * 0.3);
      g.lineStyle(3, P.holeGlow, grow);
      g.strokeCircle(h.x, h.y, r * 0.3);
    }
    // 궤도 폭격 조준 표시: 빨간 십자 원이 좁혀짐
    for (const st of this.strikes) {
      const a = st.left / ORBITAL.warnTime;
      g.lineStyle(3, P.warning, 0.9);
      for (const m of st.marks) {
        const r = 14 + 26 * a;
        g.strokeCircle(m.x, m.y, r);
        g.lineBetween(m.x - r - 6, m.y, m.x - r + 6, m.y);
        g.lineBetween(m.x + r - 6, m.y, m.x + r + 6, m.y);
        g.lineBetween(m.x, m.y - r - 6, m.x, m.y - r + 6);
        g.lineBetween(m.x, m.y + r - 6, m.x, m.y + r + 6);
      }
    }
  }

  // ───────────────────────── 공통 ─────────────────────────

  /** 원과 겹치는 살아있는 목표 중 가장 가까운 것 */
  private firstHit(x: number, y: number, r: number, skip?: (t: Target) => boolean): Target | undefined {
    const c = this.circle;
    c.x = x;
    c.y = y;
    c.r = r;
    let best: Target | undefined;
    let bestDist = Infinity;
    for (const t of this.host.targets) {
      if (!t.view.seg.alive || (skip && skip(t))) continue;
      if (!circlesOverlap(c, t)) continue;
      const d = (t.x - x) ** 2 + (t.y - y) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    return best;
  }

  private offscreen(s: Shot, margin = 60): boolean {
    const { x, y } = s.img;
    return y < -margin || y > H + margin || x < -margin || x > W + margin;
  }

  // ───────────────────────── 레이저 ─────────────────────────

  private updateLaser(dt: number): void {
    const st = this.host.stats.laser;
    this.laserAcc += dt;
    const interval = 1 / st.fireRate;
    if (this.laserAcc >= interval && this.robot.index === 0) this.host.sfx('shoot');
    while (this.laserAcc >= interval) {
      this.laserAcc -= interval;
      this.muzzleSide *= -1;
      const m = this.muzzle();
      // 양팔 번갈아 발사: 조준 방향에 수직으로 좌우
      const px = -m.dy;
      const py = m.dx;
      // 중앙형 자동 조준: 양팔·연발 탄이 모두 조준한 칸으로 모이게 (평행하게 쏘면 작은 칸은 한쪽 팔 탄이 빗나감)
      const aim = this.host.aimTarget();
      for (let i = 0; i < st.streams; i++) {
        const off = LASER.muzzleOffsetX * this.muzzleSide + (i - (st.streams - 1) / 2) * LASER.streamGap;
        const sx = m.x + px * off;
        const sy = m.y + py * off;
        let dx = m.dx;
        let dy = m.dy;
        if (aim) {
          const len = Math.hypot(aim.x - sx, aim.y - sy);
          if (len > aim.r) {
            dx = (aim.x - sx) / len;
            dy = (aim.y - sy) / len;
          }
        }
        const shot = this.lasers.spawn(sx, sy, dx * LASER.bulletSpeed, dy * LASER.bulletSpeed, 0, true);
        if (shot) shot.pierce = st.pierce;
      }
    }
    for (const s of this.lasers.shots) {
      if (!s.active) continue;
      s.img.x += s.vx * dt;
      s.img.y += s.vy * dt;
      if (this.offscreen(s, 40)) {
        this.lasers.kill(s);
        continue;
      }
      const t = this.firstHit(s.img.x, s.img.y, LASER.bulletRadius, (q) => s.hitSet.has(segKey(q)));
      if (t) {
        // 관통 카드: 맞힌 칸은 기억하고 남은 관통 수만큼 계속 날아감
        const dmg = LASER.damage * LASER.pierceFalloff ** s.hitSet.size;
        if (s.pierce > 0) {
          s.pierce--;
          s.hitSet.add(segKey(t));
        } else this.lasers.kill(s);
        this.hit(t, dmg, 'laser');
      }
    }
  }

  // ───────────────────────── 드론 ─────────────────────────

  private updateDrones(dt: number): void {
    const st = this.host.stats.drone;
    const n = Math.min(st.count, this.drones.length);
    this.droneAngle = (this.droneAngle + st.angularSpeed * dt) % (Math.PI * 2);
    const { x: cx, y: cy } = this.robot.pos();
    const radius = this.host.layoutKind === 'center' ? DRONE.orbitRadiusCenter : DRONE.orbitRadiusBottom;
    for (let i = 0; i < this.drones.length; i++) {
      const img = this.drones[i];
      if (i >= n) {
        img.setVisible(false);
        continue;
      }
      const a = this.droneAngle + (Math.PI * 2 * i) / n;
      const x = cx + Math.cos(a) * radius;
      const y = cy + Math.sin(a) * radius;
      img.setPosition(x, y).setRotation(a + Math.PI).setVisible(true);

      const cd = this.droneCooldown[i];
      const now = this.host.now;
      const t = this.firstHit(x, y, DRONE.radius, (q) => (cd.get(q.view.seg.index) ?? 0) > now);
      if (t) {
        cd.set(t.view.seg.index, now + DRONE.hitCooldown);
        this.hit(t, DRONE.damage, 'drone');
      }
    }
  }

  // ───────────────────────── 전기 체인 ─────────────────────────

  private fireChain(dt: number): void {
    const st = this.host.stats.chain;
    this.chainAcc += dt;
    if (this.chainAcc >= st.interval) {
      this.chainAcc -= st.interval;
      const m = this.muzzle();
      this.bolts.spawn(m.x, m.y, m.dx * CHAIN_LIGHTNING.speed, m.dy * CHAIN_LIGHTNING.speed);
    }
  }

  private moveBolts(dt: number): void {
    for (const s of this.bolts.shots) {
      if (!s.active) continue;
      s.img.x += s.vx * dt;
      s.img.y += s.vy * dt;
      if (this.offscreen(s)) {
        this.bolts.kill(s);
        continue;
      }
      const t = this.firstHit(s.img.x, s.img.y, CHAIN_LIGHTNING.radius);
      if (!t) continue;
      this.bolts.kill(s);
      this.chainFrom(t);
    }
  }

  /** 맞은 마디에서 가까운 마디로 차례로 튕김 */
  private chainFrom(first: Target): void {
    const targets = this.host.targets;
    const hitIdx = new Set<number>();
    let cur = first;
    hitIdx.add(targets.indexOf(first));
    this.hit(cur, CHAIN_LIGHTNING.damage, 'chain');
    for (let b = 0; b < this.host.stats.chain.bounces; b++) {
      // 이미 죽은 마디도 후보에서 빼기
      targets.forEach((q, i) => {
        if (!q.view.seg.alive) hitIdx.add(i);
      });
      const ni = findNearest(cur.x, cur.y, targets, CHAIN_LIGHTNING.bounceRange, hitIdx);
      if (ni < 0) break;
      const next = targets[ni];
      this.fx.push({
        kind: 'bolt',
        x1: cur.x,
        y1: cur.y,
        x2: next.x,
        y2: next.y,
        life: CHAIN_LIGHTNING.boltShowTime,
        total: CHAIN_LIGHTNING.boltShowTime,
      });
      hitIdx.add(ni);
      this.hit(next, CHAIN_LIGHTNING.damage, 'chain');
      cur = next;
    }
  }

  // ───────────────────────── 냉각 빔 ─────────────────────────

  private fireFrost(dt: number): void {
    const st = this.host.stats.frost;
    this.frostAcc += dt;
    if (this.frostAcc >= st.interval) {
      this.frostAcc -= st.interval;
      const m = this.muzzle();
      this.frosts.spawn(m.x, m.y, m.dx * FROST.speed, m.dy * FROST.speed);
    }
  }

  private moveFrosts(dt: number): void {
    for (const s of this.frosts.shots) {
      if (!s.active) continue;
      s.img.x += s.vx * dt;
      s.img.y += s.vy * dt;
      s.img.rotation += 6 * dt;
      if (this.offscreen(s)) {
        this.frosts.kill(s);
        continue;
      }
      const t = this.firstHit(s.img.x, s.img.y, FROST.radius);
      if (!t) continue;
      this.frosts.kill(s);
      this.hit(t, FROST.damage, 'frost');
      this.host.slowAround(t.x, t.y, FROST.areaRadius, this.host.stats.frost.slow, FROST.duration);
      this.fx.push({ kind: 'ring', x1: t.x, y1: t.y, x2: FROST.areaRadius, y2: 0, life: 0.35, total: 0.35 });
    }
  }

  // ───────────────────────── 롤러 폭탄 ─────────────────────────

  private fireRoller(dt: number): void {
    const st = this.host.stats.roller;
    this.rollerAcc += dt;
    if (this.rollerAcc >= st.interval) {
      this.rollerAcc -= st.interval;
      const m = this.muzzle();
      const a = m.angle + (Math.random() * 2 - 1) * ROLLER.spread;
      // 중앙형은 사방 벽에서 튕기며 오래 돈다
      const bounces = st.bounces + (this.host.layoutKind === 'center' ? ROLLER.centerExtraBounces : 0);
      this.rollers.spawn(m.x, m.y, Math.cos(a) * ROLLER.speed, Math.sin(a) * ROLLER.speed, bounces);
    }
  }

  private moveRollers(dt: number): void {
    const r = ROLLER.radius;
    for (const s of this.rollers.shots) {
      if (!s.active) continue;
      const img = s.img;
      img.x += s.vx * dt;
      img.y += s.vy * dt;
      img.rotation += (s.vx >= 0 ? 1 : -1) * 8 * dt;

      // 좌우 벽은 항상 반사
      if (img.x < r && s.vx < 0) s.vx = -s.vx;
      if (img.x > W - r && s.vx > 0) s.vx = -s.vx;
      // 위·아래 끝은 반사 횟수만큼
      if (img.y < ROLLER.topY && s.vy < 0 && s.left > 0) {
        s.vy = -s.vy;
        s.left--;
      } else if (img.y > this.host.rollerBottom && s.vy > 0 && s.left > 0) {
        s.vy = -s.vy;
        s.left--;
      }
      if (img.y < -r * 2 || img.y > H + r * 2) {
        this.rollers.kill(s);
        continue;
      }

      const now = this.host.now;
      const t = this.firstHit(img.x, img.y, r, (q) => (s.cooldown.get(q.view.seg.index) ?? 0) > now);
      if (t) {
        s.cooldown.set(t.view.seg.index, now + ROLLER.hitCooldown);
        this.hit(t, ROLLER.damage, 'roller');
      }
    }
  }
  // ───────────────────────── 유도 미사일 ─────────────────────────

  private fireMissiles(dt: number): void {
    const st = this.host.stats.missile;
    this.missileAcc += dt;
    if (this.missileAcc < st.interval) return;
    this.missileAcc -= st.interval;
    const m = this.muzzle();
    for (let i = 0; i < st.count; i++) {
      // 부채꼴로 퍼져 나간 뒤 목표를 향해 꺾인다
      const k = st.count === 1 ? 0 : i / (st.count - 1) - 0.5;
      const a = m.angle + k * MISSILE.spread * 2;
      const s = this.missiles.spawn(m.x, m.y, Math.cos(a) * MISSILE.speed, Math.sin(a) * MISSILE.speed, MISSILE.lifetime, true);
      if (s) s.pierce = st.pierce;
    }
  }

  private moveMissiles(dt: number): void {
    const targets = this.host.targets;
    for (const s of this.missiles.shots) {
      if (!s.active) continue;
      s.left -= dt;
      if (s.left <= 0) {
        this.missiles.kill(s);
        continue;
      }
      const img = s.img;
      // 가장 가까운 칸 쪽으로 방향을 튼다
      let best: Target | undefined;
      let bestD = Infinity;
      for (const t of targets) {
        if (!t.view.seg.alive || s.hitSet.has(segKey(t))) continue;
        const d = (t.x - img.x) ** 2 + (t.y - img.y) ** 2;
        if (d < bestD) {
          bestD = d;
          best = t;
        }
      }
      if (best) {
        const cur = Math.atan2(s.vy, s.vx);
        const want = Math.atan2(best.y - img.y, best.x - img.x);
        let diff = want - cur;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turn = Math.max(-MISSILE.turnRate * dt, Math.min(MISSILE.turnRate * dt, diff));
        const na = cur + turn;
        s.vx = Math.cos(na) * MISSILE.speed;
        s.vy = Math.sin(na) * MISSILE.speed;
        img.setRotation(na + Math.PI / 2);
      }
      img.x += s.vx * dt;
      img.y += s.vy * dt;
      if (this.offscreen(s, 120)) {
        this.missiles.kill(s);
        continue;
      }
      const t = this.firstHit(img.x, img.y, MISSILE.radius, (q) => s.hitSet.has(segKey(q)));
      if (!t) continue;
      // 관통: 맞힌 칸은 기억하고, 남은 관통 수가 있으면 다음 가까운 칸으로 다시 쫓아감
      s.hitSet.add(segKey(t));
      s.pierce--;
      if (s.pierce <= 0) this.missiles.kill(s);
      this.hit(t, MISSILE.damage, 'missile');
      // 주변 폭발
      const r2 = MISSILE.blastRadius;
      for (const q of targets) {
        if (q === t || !q.view.seg.alive) continue;
        if ((q.x - t.x) ** 2 + (q.y - t.y) ** 2 <= (r2 + q.r) ** 2) this.hit(q, MISSILE.blastDamage, 'missile');
      }
      this.fx.push({ kind: 'blast', x1: t.x, y1: t.y, x2: r2, y2: 0, life: 0.3, total: 0.3 });
      this.host.burst(t.x, t.y, r2, 'missile');
    }
  }

  // ───────────────────────── 충격파 ─────────────────────────

  private firePulse(dt: number): void {
    const st = this.host.stats.pulse;
    this.pulseAcc += dt;
    if (this.pulseAcc < st.interval) return;
    this.pulseAcc -= st.interval;
    const p = this.robot.pos();
    this.pulses.push({ x: p.x, y: p.y, r: 0, max: st.radius, hit: new Set() });
  }

  private updatePulses(dt: number): void {
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const p = this.pulses[i];
      p.r += PULSE.speed * dt;
      for (const t of this.host.targets) {
        if (!t.view.seg.alive || p.hit.has(t.view.seg.index)) continue;
        const d = Math.hypot(t.x - p.x, t.y - p.y);
        if (Math.abs(d - p.r) <= PULSE.thickness / 2 + t.r) {
          p.hit.add(t.view.seg.index);
          this.hit(t, PULSE.damage, 'pulse');
        }
      }
      if (p.r >= p.max) this.pulses.splice(i, 1);
    }
  }
  // ───────────────────────── 플라즈마 블레이드 ─────────────────────────

  private fireBlade(dt: number): void {
    const st = this.host.stats.blade;
    this.bladeAcc += dt;
    if (this.bladeAcc < st.interval) return;
    this.bladeAcc -= st.interval;
    const p = this.robot.pos();
    const dir = this.host.aimAngle(p.x, p.y);
    this.blades.push({ x: p.x, y: p.y, dir, half: (st.angle * Math.PI) / 360, r: 0, hit: new Set() });
  }

  private updateBlades(dt: number): void {
    for (let i = this.blades.length - 1; i >= 0; i--) {
      const b = this.blades[i];
      b.r += BLADE.speed * dt;
      for (const t of this.host.targets) {
        if (!t.view.seg.alive || b.hit.has(t.view.seg.index)) continue;
        const d = Math.hypot(t.x - b.x, t.y - b.y);
        if (Math.abs(d - b.r) > BLADE.thickness / 2 + t.r) continue;
        let diff = Math.atan2(t.y - b.y, t.x - b.x) - b.dir;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        // 칸 반지름만큼 각도 여유 (부채꼴 끝에 걸친 칸도 맞게)
        if (Math.abs(diff) > b.half + Math.atan2(t.r, Math.max(1, d))) continue;
        b.hit.add(t.view.seg.index);
        this.hit(t, BLADE.damage, 'blade');
      }
      if (b.r >= BLADE.range) this.blades.splice(i, 1);
    }
  }

  // ───────────────────────── 궤도 폭격 ─────────────────────────

  private fireOrbital(dt: number): void {
    this.orbitalAcc += dt;
    const interval = this.host.stats.orbital.interval;
    if (this.orbitalAcc < interval) return;
    this.orbitalAcc -= interval;
    // 예고: 화면 안 칸마다 조준 표시 (너무 많으면 앞쪽 12칸만 그림)
    const marks = this.host.targets.filter((t) => t.view.seg.alive).slice(0, 12).map((t) => ({ x: t.x, y: t.y }));
    this.strikes.push({ left: ORBITAL.warnTime, marks });
    this.host.sfx('boss');
  }

  private updateStrikes(dt: number): void {
    for (let i = this.strikes.length - 1; i >= 0; i--) {
      const st = this.strikes[i];
      st.left -= dt;
      if (st.left > 0) continue;
      this.strikes.splice(i, 1);
      // 폭발 순간 화면 안에 살아있는 모든 칸 (예고 뒤 들어온 칸 포함)
      for (const t of [...this.host.targets]) {
        if (!t.view.seg.alive) continue;
        const type = t.view.seg.type;
        const mul = type === 'head' || type === 'boss' ? ORBITAL.headMul : 1;
        this.fx.push({ kind: 'blast', x1: t.x, y1: t.y, x2: 46, y2: 0, life: 0.35, total: 0.35 });
        this.host.burst(t.x, t.y, 46, 'orbital');
        this.hit(t, ORBITAL.damage * mul, 'orbital');
      }
      this.host.flash();
    }
  }

  // ───────────────────────── 블랙홀 탄 ─────────────────────────

  private fireHole(dt: number): void {
    this.holeAcc += dt;
    const st = this.host.stats.blackhole;
    if (this.holeAcc < st.interval) return;
    const alive = this.host.targets.filter((t) => t.view.seg.alive);
    if (alive.length === 0) {
      // 화면에 칸이 없으면 기다렸다가 나오면 바로 쏨
      this.holeAcc = st.interval;
      return;
    }
    this.holeAcc -= st.interval;
    const p = densestPoint(alive, BLACKHOLE.radius);
    this.holes.push({ x: p.x, y: p.y, left: st.duration, total: st.duration, tickAcc: 0 });
  }

  private updateHoles(dt: number): void {
    for (let i = this.holes.length - 1; i >= 0; i--) {
      const h = this.holes[i];
      h.left -= dt;
      h.tickAcc += dt;
      const tick = h.tickAcc >= BLACKHOLE.tick;
      if (tick) h.tickAcc -= BLACKHOLE.tick;
      for (const t of this.host.targets) {
        if (!t.view.seg.alive) continue;
        if ((t.x - h.x) ** 2 + (t.y - h.y) ** 2 > (BLACKHOLE.radius + t.r) ** 2) continue;
        // 붙잡힘: 짧은 감속을 계속 걸어 블랙홀이 있는 동안만 느려짐
        this.host.slowAround(t.x, t.y, 1, BLACKHOLE.slow, 0.15);
        if (tick) this.hit(t, BLACKHOLE.dps * BLACKHOLE.tick, 'blackhole');
      }
      if (h.left <= 0) this.holes.splice(i, 1);
    }
  }

  // ───────────────────────── 랜덤 보급 ─────────────────────────

  private fireGacha(dt: number): void {
    this.gachaAcc += dt;
    const interval = this.host.stats.gacha.interval;
    if (this.gachaAcc < interval) return;
    this.gachaAcc -= interval;
    const effect = pickGachaEffect(Math.random());
    const p = this.robot.pos();
    this.host.sfx('levelup');
    this.showGachaLabel(p.x, p.y, effect);
    switch (effect) {
      case 0: {
        // 번개 폭풍: 화면 안 살아있는 칸 중 무작위 n개
        const alive = this.host.targets.filter((t) => t.view.seg.alive);
        for (let k = 0; k < GACHA.boltCount && alive.length > 0; k++) {
          const t = alive.splice(Math.floor(Math.random() * alive.length), 1)[0];
          this.fx.push({ kind: 'bolt', x1: p.x, y1: p.y - 40, x2: t.x, y2: t.y, life: 0.3, total: 0.3 });
          this.hit(t, GACHA.boltDamage, 'gacha');
        }
        break;
      }
      case 1:
        this.host.freezeAll(GACHA.freezeTime);
        break;
      case 2:
        this.host.boostDamage(GACHA.boostMul, GACHA.boostTime);
        break;
      default: {
        // 미사일 폭격: 사방으로 퍼진 뒤 가까운 칸을 쫓아감 (유도 미사일 관통 수 그대로)
        const pierce = this.host.stats.missile.pierce;
        for (let k = 0; k < GACHA.missileCount; k++) {
          const a = -Math.PI / 2 + (k / (GACHA.missileCount - 1) - 0.5) * Math.PI * 1.2;
          const s = this.missiles.spawn(p.x, p.y, Math.cos(a) * MISSILE.speed, Math.sin(a) * MISSILE.speed, MISSILE.lifetime, true);
          if (s) s.pierce = pierce;
        }
      }
    }
  }

  /** 로봇 위에 룰렛 + 효과 이름이 잠깐 떠오름 */
  private showGachaLabel(x: number, y: number, effect: number): void {
    const P = theme.palette;
    const icon = this.scene.add.image(x, y - 80, TEX.projectile('gacha')).setDepth(460);
    const label = this.scene.add
      .text(x, y - 128, theme.text.gachaEffects[effect] ?? '', {
        fontFamily: FONT,
        fontSize: '30px',
        fontStyle: '900',
        color: P.css.gold,
        stroke: P.css.numberStroke,
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(461);
    label.x = Phaser.Math.Clamp(x, label.width / 2 + 10, W - label.width / 2 - 10);
    this.scene.tweens.add({ targets: icon, angle: 360 * 2, duration: 450, ease: 'Cubic.easeOut' });
    this.scene.tweens.add({
      targets: [icon, label],
      y: '-=36',
      alpha: 0,
      delay: GACHA.labelTime * 600,
      duration: GACHA.labelTime * 400,
      onComplete: () => {
        icon.destroy();
        label.destroy();
      },
    });
  }
}

/** 지그재그 번개 선 */


function drawBolt(g: Phaser.GameObjects.Graphics, x1: number, y1: number, x2: number, y2: number, alpha: number): void {
  const steps = 6;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const pts: { x: number; y: number }[] = [{ x: x1, y: y1 }];
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const j = (Math.random() * 2 - 1) * 12;
    pts.push({ x: x1 + dx * t + nx * j, y: y1 + dy * t + ny * j });
  }
  pts.push({ x: x2, y: y2 });
  g.lineStyle(8, theme.palette.hex.bolt, 0.35 * alpha);
  g.strokePoints(pts, false);
  g.lineStyle(3, theme.palette.hex.hitFlash, alpha);
  g.strokePoints(pts, false);
}

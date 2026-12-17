/** 시안 4: 슬라임 표정 시트로 움직이는 전투 장면. #mock4 (bg=N, plainbg) */
import Phaser from 'phaser';
import { CHAIN, PATH, PLAYER, SCREEN } from '../config/balance';
import { buildStage } from '../config/stages';
import { buildLayout } from '../core/layouts';
import { ChainPath } from '../core/chainPath';
import { theme, TEX } from '../themes';
import { ensureWorldTextures } from './BootScene';
import { Fx } from './battle/Fx';
import { FONT } from './ui';

const W = SCREEN.width;
const H = SCREEN.height;
const T = theme.text;
const FACES = ['idle', 'blink', 'hurt', 'furious', 'dead', 'carry'] as const;
type Face = (typeof FACES)[number];

interface Seg {
  i: number;
  hp: number;
  max: number;
  color: string;
  head: boolean;
  supply: boolean;
  d: number; // 경로 거리
  img: Phaser.GameObjects.Image;
  flash: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  pill: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  size: number;
  hurtT: number;
  hurtCd: number;
  blinkAt: number;
  blinkT: number;
  phase: number;
}

export class Mock4Scene extends Phaser.Scene {
  private segs: Seg[] = [];
  private path!: ReturnType<typeof buildLayout>['path'];
  private headD = 0;
  private t = 0;
  private hero!: Phaser.GameObjects.Image;
  private heroX = W / 2;
  private shots: { img: Phaser.GameObjects.Image; vx: number; vy: number }[] = [];
  private lay = 'rows';
  private heroY: number = PLAYER.y;
  private fireCd = 0;
  private fx!: Fx;
  private rnd = new Phaser.Math.RandomDataGenerator(['slime']);
  private speed = 60;

  constructor() {
    super('Mock4');
  }

  preload(): void {
    const race = /race=(\w+)/.exec(window.location.hash)?.[1] ?? 'slime';
    for (const c of ['c0', 'c1', 'c2']) for (const f of FACES) this.load.image(`s-${c}-${f}`, `m4/${race}_${c}_${f}.png`);
    for (let i = 0; i < 12; i++) this.load.image('m3-bg' + i, `m3/bg${i}.png`);
    this.load.image('m3-hero', 'm3/hero.png');
    for (const k of ['bolt', 'boom', 'star', 'seed', 'nut', 'house1', 'smoke']) this.load.image('m2-' + k, `m2/${k}.png`);
  }

  create(): void {
    const hash = window.location.hash;
    this.lay = /lay=(\w+)/.exec(hash)?.[1] ?? 'rows';
    const stage = buildStage(this.lay === 'cols' ? 3 : this.lay === 'spiral' ? 5 : 13, { withSupply: true });
    const bgi = /bg=(\d+)/.exec(hash)?.[1] ?? '0';
    if (hash.includes('codebg')) {
      ensureWorldTextures(this, stage.world);
      this.add.image(0, 0, TEX.background(stage.world)).setOrigin(0, 0);
    } else {
      this.add.image(0, 0, 'm3-bg' + bgi).setOrigin(0, 0);
      const sh = this.add.graphics();
      for (let i = 0; i < (Number(bgi) >= 8 ? 0 : 30); i++) {
        sh.fillStyle(0x1b1030, 0.012 * (30 - i));
        sh.fillRect(0, i * 26, W, 26);
      }
    }
    (PATH as { rows: number }).rows = 7;
    const layout = buildLayout(stage);
    this.path = layout.path;
    if (this.lay === 'wave') {
      // 물결 모양으로 곧장 내려오기 (새 경로 시안)
      const pts: { x: number; y: number }[] = [];
      for (let y = -400; y <= 900; y += 6) pts.push({ x: 360 + 250 * Math.sin((y + 400) / 150), y });
      this.path = new ChainPath(pts) as typeof this.path;
    }
    if (this.lay === 'spiral') this.heroY = 695;
    this.fx = new Fx(this);

    // 창고
    if (hash.includes('lay=spiral')) this.add.image(W / 2, 695 + 70, 'm2-house1').setScale(0.7).setDepth(3);
    else this.add.image(W / 2, H - 6, 'm2-house1').setOrigin(0.5, 1).setScale(1.2).setDepth(3);
    for (let i = 0; i < 22; i++) {
      const x = this.rnd.between(30, W - 30);
      if (Math.abs(x - W / 2) < 90) continue;
      this.add.image(x, this.rnd.between(H - 40, H - 8), i % 5 ? 'm2-seed' : 'm2-nut').setScale(0.4).setRotation(this.rnd.frac() * 6).setDepth(4);
    }
    const dl = layout.defense.kind === 'line' ? layout.defense.y : 0;
    const dg = this.add.graphics().setDepth(2);
    dg.lineStyle(3, 0xff4d6d, 0.6);
    if (layout.defense.kind === 'circle') {
      const c = layout.defense;
      for (let a = 0; a < Math.PI * 2; a += 0.16) dg.lineBetween(c.x + Math.cos(a) * c.r, c.y + Math.sin(a) * c.r, c.x + Math.cos(a + 0.09) * c.r, c.y + Math.sin(a + 0.09) * c.r);
    } else for (let x = 0; x < W; x += 28) dg.lineBetween(x, dl, x + 16, dl);

    // 행렬: 색 3가지를 2칸씩 번갈아
    const n = 40;
    this.headD = this.path.length * (this.lay === 'spiral' ? 0.66 : this.lay === 'wave' ? 0.62 : this.lay === 'cols' ? 0.42 : 0.5);
    const cols = ['c0', 'c0', 'c1', 'c1', 'c2', 'c2'];
    stage.segments.slice(0, n).forEach((sg, i) => {
      const head = i === 0;
      const supply = sg.type === 'supply';
      const size = head ? 128 : supply ? 84 : 76;
      const color = head ? 'c0' : cols[(i - 1) % cols.length];
      const d = 200 - i;
      const shadow = this.add.image(0, 0, 'fx-shadow').setAlpha(0.8).setDepth(d - 0.5).setScale(size / 46, size / 100);
      const img = this.add.image(0, 0, `s-${color}-idle`).setOrigin(0.5, 1).setDepth(d);
      const flash = this.add.image(0, 0, `s-${color}-idle`).setOrigin(0.5, 1).setDepth(d + 0.1).setTintFill(0xffffff).setAlpha(0);
      const pill = this.add.graphics().setDepth(390);
      const label = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: head ? '24px' : '17px', fontStyle: '900', color: '#ffffff' }).setOrigin(0.5).setDepth(391);
      const max = head ? 180 : Math.round(sg.hp * 1.2);
      this.segs.push({
        i, hp: max, max, color, head, supply, d: this.headD - i * CHAIN.spacing * 1.25, img, flash, shadow, pill, label, size,
        hurtT: 0, hurtCd: 0, blinkAt: this.rnd.realInRange(0.3, 3.5), blinkT: 0, phase: this.rnd.frac() * 6,
      });
    });
    if (true) {
      const h = this.segs[0];
      this.add.image(0, 0, 'fx-glow').setName('headglow').setTint(0xff4d6d).setScale(2.4).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD).setDepth(h.img.depth - 0.6);
    }

    this.hero = this.add.image(W / 2, this.heroY - 4, 'm3-hero').setScale(0.6).setDepth(500);
    this.add.image(W / 2, this.heroY + 58, 'fx-shadow').setName('heroshadow').setScale(2.2, 1).setAlpha(0.7).setDepth(3);

    // 상단 바
    this.add.rectangle(0, 0, W, 100, 0x140c26, 0.5).setOrigin(0, 0).setDepth(900);
    this.add.text(W / 2, 32, '2-3 화성 사막 보급로', { fontFamily: FONT, fontSize: '28px', fontStyle: '800', color: '#ffffff' }).setOrigin(0.5).setDepth(910);

    (window as unknown as { __mock4: boolean }).__mock4 = true;
  }

  private faceOf(s: Seg): Face {
    if (s.hurtT > 0) return 'hurt';
    if (this.dash() > 0.5 && (s.head || s.i < 6)) return 'furious';
    if (s.blinkT > 0) return 'blink';
    if (s.supply) return 'carry';
    return s.head ? 'furious' : 'idle';
  }

  /** 2.6~3.8초 돌진 */
  private dash(): number {
    const a = 2.6;
    const b = 3.8;
    if (this.t < a || this.t > b) return 0;
    return Math.sin(((this.t - a) / (b - a)) * Math.PI);
  }

  update(_time: number, deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.t += dt;
    const spd = this.speed * (1 + 1.4 * this.dash());
    this.headD += spd * dt;

    // 살아있는 칸끼리 간격 맞추기 (빈자리 따라잡기)
    const alive = this.segs.filter((s) => s.hp > 0);
    alive.forEach((s, k) => {
      if (k === 0) {
        s.d = this.headD;
        return;
      }
      const prev = alive[k - 1];
      const gap = k === 1 && prev.head ? CHAIN.spacing * 1.25 : CHAIN.spacing * 1.25;
      const target = prev.d - gap;
      const extra = Math.max(0, target - s.d);
      s.d += spd * dt + Math.min(extra, (CHAIN.catchUpPull * extra + CHAIN.catchUpMinExtra) * dt);
    });

    let front: Seg | undefined;
    for (const s of alive) {
      const p = this.path.poseAt(s.d);
      s.hurtT = Math.max(0, s.hurtT - dt);
      s.hurtCd = Math.max(0, s.hurtCd - dt);
      s.blinkAt -= dt;
      if (s.blinkAt <= 0) {
        s.blinkT = 0.14;
        s.blinkAt = this.rnd.realInRange(1.8, 4);
      }
      s.blinkT = Math.max(0, s.blinkT - dt);
      const hop = Math.abs(Math.sin(this.t * (spd / 9) + s.phase));
      const lift = hop * (s.head ? 6 : 9);
      let sx = 1 + 0.07 * (1 - hop) - 0.03 * hop;
      let sy = 1 - 0.07 * (1 - hop) + 0.04 * hop;
      if (s.hurtT > 0) {
        sx = 1.18;
        sy = 0.84;
      }
      const face = this.faceOf(s);
      const key = `s-${s.color}-${face}`;
      const src = this.textures.get(`s-${s.color}-idle`).getSourceImage();
      const sc = s.size / src.width;
      const baseY = p.y + s.size * 0.42;
      s.img.setTexture(key).setPosition(p.x, baseY - lift).setScale(sc * sx, sc * sy);
      s.flash.setTexture(key).setPosition(p.x, baseY - lift).setScale(sc * sx, sc * sy).setAlpha(s.hurtT > 0.07 ? 0.7 : 0);
      s.shadow.setPosition(p.x + 3, baseY + 2).setScale((s.size / 46) * (1 - hop * 0.2), s.size / 110);
      const top = baseY - lift - s.size * 0.98 * sy - 4;
      const label = T.formatNumber(Math.ceil(s.hp));
      const fs = s.head ? 24 : 17;
      const tw = label.length * fs * 0.62 + 14;
      s.pill.clear();
      s.pill.fillStyle(s.head ? 0xb0203c : 0x1a1030, 0.82);
      s.pill.fillRoundedRect(p.x - tw / 2, top - fs * 0.7, tw, fs * 1.4, fs * 0.7);
      s.pill.lineStyle(2, 0xffffff, 0.9);
      s.pill.strokeRoundedRect(p.x - tw / 2, top - fs * 0.7, tw, fs * 1.4, fs * 0.7);
      s.label.setText(label).setPosition(p.x, top);
      if (s.head) (this.children.getByName('headglow') as Phaser.GameObjects.Image).setPosition(p.x, baseY - s.size * 0.45 - lift);
      if (!front || p.y > this.path.poseAt(front.d).y + 20 || (Math.abs(p.y - this.path.poseAt(front.d).y) < 20 && s.d > front.d)) front = s;
    }

    // 주인공: 가장 아래쪽 칸 밑으로 이동
    const target =
      this.lay === 'rows' || !front ? W / 2 + Math.sin(this.t * 0.8 - 0.6) * 250 : this.path.poseAt(front.d).x + Math.sin(this.t * 2.2) * 45;
    if (this.lay !== 'spiral') this.heroX += (Phaser.Math.Clamp(target, 90, W - 90) - this.heroX) * Math.min(1, dt * 4);
    this.hero.setX(this.heroX);
    (this.children.getByName('heroshadow') as Phaser.GameObjects.Image).setX(this.heroX);

    // 발사
    this.fireCd -= dt;
    if (this.fireCd <= 0) {
      this.fireCd = 0.11;
      let ang = -Math.PI / 2;
      if (this.lay === 'spiral' && alive.length) {
        let best = alive[0];
        for (const q of alive) if (q.d > best.d) best = q;
        const bp = this.path.poseAt(best.d);
        ang = Math.atan2(bp.y - this.heroY, bp.x - this.heroX);
        this.hero.setFlipX(Math.cos(ang) < 0);
      }
      for (const ax of [-30, 30]) {
        const ox = -Math.sin(ang) * ax;
        const oy = Math.cos(ang) * ax;
        const img = this.add.image(this.heroX + ox + Math.cos(ang) * 70, this.heroY + oy + Math.sin(ang) * 70, 'm2-bolt').setRotation(ang).setScale(0.85).setDepth(410);
        this.shots.push({ img, vx: Math.cos(ang) * 1100, vy: Math.sin(ang) * 1100 });
      }
    }
    for (const sh of [...this.shots]) {
      const b = sh.img;
      b.x += sh.vx * dt;
      b.y += sh.vy * dt;
      let hit: Seg | undefined;
      for (const s of alive) {
        if (s.hp <= 0) continue;
        const p = this.path.poseAt(s.d);
        const cy = p.y + s.size * 0.42 - s.size * 0.45;
        if (Math.hypot(b.x - p.x, b.y - cy) < s.size * 0.45) {
          hit = s;
          break;
        }
      }
      if (hit || b.y < -40 || b.y > H + 40 || b.x < -40 || b.x > W + 40) {
        this.shots.splice(this.shots.indexOf(sh), 1);
        b.destroy();
      }
      if (!hit) continue;
      const crit = this.rnd.frac() < 0.15;
      const dmg = crit ? 18 : 9;
      hit.hp -= dmg;
      if (hit.hurtCd <= 0) {
        hit.hurtT = 0.14;
        hit.hurtCd = 0.32;
      }
      const p = this.path.poseAt(hit.d);
      this.fx.hit(b.x, b.y);
      this.pop(b.x + this.rnd.between(-12, 12), b.y - 20, String(dmg), crit);
      if (hit.hp <= 0) this.kill(hit, p.x, p.y);
    }
  }

  private pop(x: number, y: number, s: string, crit: boolean): void {
    const t = this.add
      .text(x, y, s, { fontFamily: FONT, fontSize: '24px', fontStyle: '900', color: crit ? '#ffd23f' : '#ffffff', stroke: '#1a1030', strokeThickness: 6 })
      .setOrigin(0.5)
      .setScale(crit ? 1.9 : 1.3)
      .setDepth(800);
    this.tweens.add({ targets: t, y: y - 50, alpha: 0, duration: 600, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }

  private kill(s: Seg, x: number, y: number): void {
    s.hp = 0;
    for (const o of [s.img, s.flash, s.shadow, s.pill, s.label]) o.setVisible(false);
    const src = this.textures.get(`s-${s.color}-idle`).getSourceImage();
    const sc = s.size / src.width;
    const dead = this.add.image(x, y + s.size * 0.42, `s-${s.color}-dead`).setOrigin(0.5, 1).setScale(sc).setDepth(460);
    const dir = this.rnd.pick([-1, 1]);
    this.tweens.add({ targets: dead, x: x + dir * 90, angle: dir * 160, alpha: 0, duration: 650, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: dead, y: y - 70, duration: 280, ease: 'Quad.easeOut', yoyo: true, onComplete: () => dead.destroy() });
    const boom = this.add.image(x, y, 'm2-boom').setScale(0.5).setBlendMode(Phaser.BlendModes.SCREEN).setDepth(455);
    this.tweens.add({ targets: boom, scale: 1.1, alpha: 0, duration: 380, onComplete: () => boom.destroy() });
    this.fx.explode(x, y, s.head);
    for (let k = 0; k < 4; k++) {
      const a = this.rnd.realInRange(0, Math.PI * 2);
      const c = this.add.image(x, y, k % 2 ? 'm2-seed' : 'm2-nut').setScale(0.4).setDepth(456);
      this.tweens.add({ targets: c, x: x + Math.cos(a) * 70, y: y + Math.sin(a) * 60, angle: 200, alpha: 0, duration: 700, ease: 'Cubic.easeOut', onComplete: () => c.destroy() });
    }
  }
}

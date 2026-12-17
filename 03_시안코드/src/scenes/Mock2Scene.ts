/** 시안 2: 사용자가 준 그림(햄스터 시트·몬스터 시트)으로 전투 화면 합성. #mock2 / #mock2-boss, st= */
import Phaser from 'phaser';
import { CHAIN, PLAYER, SCREEN } from '../config/balance';
import { buildStage } from '../config/stages';
import { buildLayout } from '../core/layouts';
import { theme, TEX } from '../themes';
import { ensureWorldTextures } from './BootScene';
import { Fx } from './battle/Fx';
import { drawBolt } from './battle/WeaponSystem';
import { FONT } from './ui';

const W = SCREEN.width;
const H = SCREEN.height;
const P = theme.palette;
const T = theme.text;
const KEYS = ['hero', 'hero2', 'boss', 'boss2', 'head', 'chest', 'fire', 'bolt', 'snow', 'zap', 'ring', 'ice', 'star', 'seed', 'smoke', 'coin', 'nut', 'boom', 'house0', 'house1', 'house2'];

export class Mock2Scene extends Phaser.Scene {
  constructor() {
    super('Mock2');
  }

  preload(): void {
    for (const k of KEYS) this.load.image('m2-' + k, 'm2/' + k + '.png');
    for (let i = 0; i < 19; i++) this.load.image('m2-s' + i, `m2/s${i}.png`);
    for (let i = 0; i < 8; i++) this.load.image('m2-r' + i, `m2/r${i}.png`);
  }

  create(): void {
    const hash = window.location.hash;
    const boss = hash.includes('boss');
    const id = Number(/st=(\d+)/.exec(hash)?.[1] ?? (boss ? 30 : 13));
    const stage = buildStage(id, { withSupply: true });
    ensureWorldTextures(this, stage.world);
    this.add.image(0, 0, TEX.background(stage.world)).setOrigin(0, 0);
    // 그림이 밝은 파스텔이라 배경을 살짝 밝힘
    this.add.rectangle(0, 0, W, H, 0x6a5cff, 0.12).setOrigin(0, 0);
    const layout = buildLayout(stage);
    const path = layout.path;
    const fx = new Fx(this);

    // 창고: 치즈 집 + 양옆 집, 해바라기씨 더미
    const base = H - 6;
    this.add.image(W / 2, base, 'm2-house1').setOrigin(0.5, 1).setScale(1.25).setDepth(3);
    this.add.image(120, base + 4, 'm2-house0').setOrigin(0.5, 1).setScale(0.95).setDepth(3);
    this.add.image(W - 110, base + 4, 'm2-house2').setOrigin(0.5, 1).setScale(1.0).setDepth(3);
    const rnd = new Phaser.Math.RandomDataGenerator(['seed']);
    for (let i = 0; i < 26; i++) {
      const x = rnd.between(40, W - 40);
      if (Math.abs(x - W / 2) < 90) continue;
      this.add
        .image(x, rnd.between(H - 40, H - 8), i % 5 === 0 ? 'm2-nut' : 'm2-seed')
        .setScale(0.38 + rnd.frac() * 0.15)
        .setRotation(rnd.frac() * 6)
        .setDepth(4);
    }
    const dl = layout.defense.kind === 'line' ? layout.defense.y : 0;
    const dg = this.add.graphics().setDepth(2);
    dg.lineStyle(3, P.hex.danger, 0.5);
    for (let x = 0; x < W; x += 28) dg.lineBetween(x, dl, x + 16, dl);

    // 행렬
    const n = 44;
    const front = path.length * (boss ? Number(/fr=([\d.]+)/.exec(hash)?.[1] ?? 0.4) : 0.62);
    const pos: { x: number; y: number }[] = [];
    const pick = boss ? (i: number) => 'm2-r' + (i % 8) : (i: number) => 'm2-s' + ((i * 7) % 19);
    stage.segments.slice(0, n).forEach((seg, i) => {
      const pose = path.poseAt(front - i * CHAIN.spacing - (boss && i > 0 ? 60 : 0));
      pos.push(pose);
      if (i === 3) return; // 막 부서진 칸
      const isHead = i === 0;
      const supply = seg.type === 'supply';
      const key = isHead ? (boss ? 'm2-boss' : 'm2-head') : supply ? 'm2-chest' : pick(i);
      const size = isHead ? (boss ? 190 : 84) : 58;
      const tex = this.textures.get(key).getSourceImage();
      const sc = size / Math.max(tex.width, tex.height);
      const d = 200 - i;
      this.add.image(pose.x + 4, pose.y + size * 0.42, 'fx-shadow').setScale(size / 52, size / 110).setAlpha(0.7).setDepth(d - 0.5);
      const img = this.add.image(pose.x, pose.y, key).setScale(sc).setDepth(d);
      if (i >= 18 && i <= 22) img.setTint(0x9fdcff); // 얼어붙은 칸
      const hp = Math.round(seg.hp * (i === 0 ? 0.6 : 1));
      this.add
        .text(pose.x, pose.y + size * 0.3, boss && isHead ? T.formatNumber(124000) : T.formatNumber(hp), {
          fontFamily: FONT,
          fontSize: isHead ? (boss ? '34px' : '26px') : '20px',
          fontStyle: '900',
          color: P.css.numberText,
          stroke: P.css.numberStroke,
          strokeThickness: isHead ? 7 : 5,
        })
        .setOrigin(0.5)
        .setDepth(400 - i * 0.01);
    });
    if (boss) {
      // 보스 체력 바
      const b = pos[0];
      this.add.rectangle(b.x, b.y - 112, 190, 16, 0x221a33).setDepth(399).setStrokeStyle(3, 0xffffff);
      this.add.rectangle(b.x - 92, b.y - 112, 184 * 0.42, 10, 0xff4d6d).setOrigin(0, 0.5).setDepth(399);
    }

    // 주인공: 로봇 탄 햄스터
    const target = boss ? pos[0] : pos[3];
    const rx = Phaser.Math.Clamp(target.x + 10, 110, W - 110);
    this.add.image(rx + 4, PLAYER.y + 62, 'fx-shadow').setScale(2.4, 1.1).setAlpha(0.8).setDepth(3);
    this.add.image(rx, PLAYER.y, 'm2-hero').setScale(0.85).setDepth(500);

    // 레이저: 파란 탄을 세로로
    for (const ax of [-56, 56]) {
      for (let y = PLAYER.y - 90; y > target.y + 40; y -= 88) {
        this.add
          .image(rx + ax, y, 'm2-bolt')
          .setRotation(-Math.PI / 2)
          .setScale(0.9)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(410);
      }
    }

    // 번개: 칸 5에서 튕김
    const fg = this.add.graphics().setDepth(450).setBlendMode(Phaser.BlendModes.ADD);
    const chain = [boss ? 9 : 5];
    for (let k = 0; k < 3; k++) {
      const c = pos[chain[chain.length - 1]];
      let best = -1;
      let bd = 1e9;
      pos.forEach((q, i) => {
        if (i === 3 || i === 0 || chain.includes(i) || Math.abs(i - chain[chain.length - 1]) < 2) return;
        const d = Math.hypot(q.x - c.x, q.y - c.y);
        if (d < bd) [bd, best] = [d, i];
      });
      chain.push(best);
    }
    for (let k = 0; k + 1 < chain.length; k++) {
      const a = pos[chain[k]];
      const b = pos[chain[k + 1]];
      drawBolt(fg, a.x, a.y, b.x, b.y, 1);
      this.add.image(b.x + 14, b.y - 18, 'm2-zap').setScale(0.9).setDepth(452);
      fx.zap(b.x, b.y);
    }

    // 미사일: 불꽃탄 2발
    for (const ti of boss ? [0, 6] : [8, 12]) {
      const mt = pos[ti];
      const mx = mt.x + (ti % 2 ? -80 : 80);
      const my = mt.y + 120;
      const ma = Math.atan2(mt.y - my, mt.x - mx);
      for (let i = 1; i <= 4; i++) {
        this.add
          .image(mx - Math.cos(ma) * i * 16, my - Math.sin(ma) * i * 16, 'm2-smoke')
          .setScale(0.16 + i * 0.03)
          .setAlpha(0.5 - i * 0.08)
          .setDepth(405);
      }
      this.add.image(mx, my, 'm2-fire').setRotation(ma + Math.PI).setScale(0.8).setDepth(407);
    }

    // 냉각: 칸 20 주변
    const fz = pos[20];
    fx.frost(fz.x, fz.y);
    this.add.image(fz.x, fz.y - 6, 'm2-ice').setScale(0.9).setAlpha(0.9).setDepth(451);
    for (const [dx, dy] of [[-40, -30], [44, -14], [-10, 38]]) this.add.image(fz.x + dx, fz.y + dy, 'm2-snow').setScale(0.6).setDepth(452);

    // 막 부서진 칸 3: 폭발 그림 + 별 + 코인
    const ex = pos[3];
    this.add.image(ex.x, ex.y, 'm2-boom').setScale(1.15).setBlendMode(Phaser.BlendModes.SCREEN).setDepth(453);
    this.add.image(ex.x + 30, ex.y - 30, 'm2-star').setScale(0.6).setBlendMode(Phaser.BlendModes.ADD).setDepth(454);
    for (let k = 0; k < 4; k++) {
      const a = (Math.PI * 2 * k) / 4 + 0.4;
      this.add.image(ex.x + Math.cos(a) * 52, ex.y + Math.sin(a) * 46, k % 2 ? 'm2-nut' : 'm2-seed').setScale(0.4).setRotation(a).setDepth(455);
    }
    if (boss) {
      const b = pos[0];
      this.add.image(b.x - 62, b.y + 58, 'm2-boom').setScale(0.7).setBlendMode(Phaser.BlendModes.SCREEN).setDepth(453);
      for (const [dx, dy] of [[-30, 70], [40, 66], [6, 80]]) fx.hit(b.x + dx, b.y + dy);
    } else fx.explode(ex.x, ex.y, false);
    for (const i of [2, 4, 1]) fx.hit(pos[i].x, pos[i].y + 6);

    // 피해 숫자
    const pops: [number, number, string, boolean][] = boss
      ? [
          [pos[0].x - 105, pos[0].y + 10, '1,240', true],
          [pos[0].x + 100, pos[0].y + 30, '310', false],
          [fz.x + 12, fz.y - 44, '18', false],
          [pos[chain[1]].x, pos[chain[1]].y - 36, '24', false],
        ]
      : [
          [ex.x - 20, ex.y - 44, '31', false],
          [ex.x + 26, ex.y - 76, '62', true],
          [pos[2].x, pos[2].y - 38, '31', false],
          [pos[4].x + 10, pos[4].y - 36, '31', false],
          [fz.x + 12, fz.y - 44, '18', false],
          [pos[chain[1]].x, pos[chain[1]].y - 36, '24', false],
        ];
    for (const [x, y, s, crit] of pops) {
      this.add
        .text(x, y, s, {
          fontFamily: FONT,
          fontSize: '24px',
          fontStyle: '900',
          color: crit ? P.css.critText : P.css.damageText,
          stroke: P.css.numberStroke,
          strokeThickness: 6,
        })
        .setOrigin(0.5)
        .setScale(crit ? 2.0 : 1.45)
        .setDepth(800);
    }

    // 상단 바
    this.add.rectangle(0, 0, W, 100, P.hex.overlay, 0.55).setOrigin(0, 0).setDepth(900);
    this.add
      .text(W / 2, 32, T.stageName(stage.id, stage.world, stage.indexInWorld, stage.isBoss), {
        fontFamily: FONT,
        fontSize: '28px',
        fontStyle: '800',
        color: P.css.hudText,
      })
      .setOrigin(0.5)
      .setDepth(910);

    this.time.delayedCall(Number(/ms=(\d+)/.exec(hash)?.[1] ?? 90), () => {
      this.tweens.pauseAll();
      fx.freeze();
      (window as unknown as { __mock: boolean }).__mock = true;
    });
  }
}

/** 시안 화면: 같은 장면을 지금 그림(#mock-plain)과 바꾼 그림(#mock)으로 그려 비교 */
import Phaser from 'phaser';
import { CHAIN, PLAYER, SCREEN } from '../config/balance';
import { buildStage } from '../config/stages';
import { buildLayout } from '../core/layouts';
import { theme, TEX } from '../themes';
import { ensureStageTextures, ensureWorldTextures } from './BootScene';
import { Fx } from './battle/Fx';
import { drawBolt } from './battle/WeaponSystem';
import { FONT } from './ui';

const W = SCREEN.width;
const H = SCREEN.height;
const P = theme.palette;
const T = theme.text;

export class MockScene extends Phaser.Scene {
  constructor() {
    super('Mock');
  }

  create(): void {
    const plain = window.location.hash.includes('plain');
    const id = Number(/st=(\d+)/.exec(window.location.hash)?.[1] ?? 21);
    const stage = buildStage(id, { withSupply: true });
    ensureWorldTextures(this, stage.world);
    this.add.image(0, 0, TEX.background(stage.world)).setOrigin(0, 0);
    const look = theme.stageLook(stage.id, stage.world, stage.indexInWorld);
    ensureStageTextures(this, look);
    const layout = buildLayout(stage);
    const path = layout.path;
    const fx = new Fx(this);

    if (!plain) {
      // 깊이감: 아래쪽 노을빛 + 먼 언덕 실루엣
      const g = this.add.graphics().setDepth(1);
      for (let i = 0; i < 40; i++) {
        g.fillStyle(0x8a4fd8, 0.012 * i);
        g.fillRect(0, H * 0.5 + i * 12, W, 12);
      }
      g.fillStyle(0x1b1236, 0.85);
      g.fillEllipse(140, 1150, 520, 220);
      g.fillEllipse(600, 1170, 560, 200);
      g.fillStyle(0x2a1d52, 0.9);
      g.fillEllipse(560, 1120, 160, 120);
      g.fillRect(540, 1040, 40, 80);
    }
    this.add.image(W / 2, H, TEX.warehouse).setOrigin(0.5, 1).setDepth(2);
    const dl = layout.defense.kind === 'line' ? layout.defense.y : 0;
    const dg = this.add.graphics().setDepth(2);
    dg.lineStyle(3, P.hex.danger, 0.55);
    for (let x = 0; x < W; x += 28) dg.lineBetween(x, dl, x + 16, dl);

    // 열차 배치
    const n = 44;
    const front = path.length * 0.62;
    const pos: { x: number; y: number }[] = [];
    stage.segments.slice(0, n).forEach((seg, i) => {
      const pose = path.poseAt(front - i * CHAIN.spacing);
      pos.push(pose);
      const isHead = i === 0;
      const pat = look.pattern;
      const key = isHead ? TEX.head(look.key) : seg.type === 'supply' ? TEX.supply : TEX.segment(look.key, pat[(i - 1) % pat.length]);
      if (i === 3) return; // 막 부서진 칸
      if (!plain) this.add.image(pose.x + 7, pose.y + 12, 'fx-shadow').setScale(isHead ? 1.4 : 1.1).setAlpha(0.9).setDepth(5);
      this.add.image(pose.x, pose.y, key).setRotation(pose.angle).setScale(plain ? 1 : isHead ? 1.12 : 1.18).setDepth(200 - i);
      const hp = Math.round(seg.hp * (i === 0 ? 0.6 : 1));
      this.add
        .text(pose.x, pose.y, T.formatNumber(hp), {
          fontFamily: FONT,
          fontSize: isHead ? '28px' : '22px',
          fontStyle: '900',
          color: P.css.numberText,
          stroke: P.css.numberStroke,
          strokeThickness: isHead ? 7 : 6,
        })
        .setOrigin(0.5)
        .setDepth(400 - i * 0.01);
    });

    // 로봇
    const rx = pos[3].x + 10;
    if (!plain) this.add.image(rx + 6, PLAYER.y + 58, 'fx-shadow').setScale(1.4, 1).setDepth(3);
    this.add.image(rx, PLAYER.y, TEX.player).setDepth(500);

    // 레이저 두 줄 (양팔)
    for (const ax of [-40, 40]) {
      for (let y = PLAYER.y - 90; y > pos[3].y + 20; y -= 95) {
        const img = this.add.image(rx + ax * 0.9, y, TEX.projectile('laser')).setDepth(410);
        if (!plain) img.setBlendMode(Phaser.BlendModes.ADD);
      }
    }

    // 번개: 칸 14 → 15 → 25
    const fg = this.add.graphics().setDepth(450);
    if (!plain) fg.setBlendMode(Phaser.BlendModes.ADD);
    // 칸 5에서 가까운 칸으로 차례로 튕김 (바로 옆 칸 말고 위 줄)
    const chain = [5];
    for (let k = 0; k < 3; k++) {
      const c = pos[chain[chain.length - 1]];
      let best = -1;
      let bd = 1e9;
      pos.forEach((q, i) => {
        if (i === 3 || chain.includes(i) || Math.abs(i - chain[chain.length - 1]) < 2) return;
        const d = Math.hypot(q.x - c.x, q.y - c.y);
        if (d < bd) [bd, best] = [d, i];
      });
      chain.push(best);
    }
    for (let k = 0; k + 1 < chain.length; k++) {
      const a = pos[chain[k]];
      const b = pos[chain[k + 1]];
      if (plain) {
        fg.lineStyle(8, P.hex.bolt, 0.35);
        fg.lineBetween(a.x, a.y, b.x, b.y);
        fg.lineStyle(3, P.hex.hitFlash, 1);
        fg.lineBetween(a.x, a.y, b.x, b.y);
      } else {
        drawBolt(fg, a.x, a.y, b.x, b.y, 1);
        fx.zap(b.x, b.y);
      }
    }

    // 미사일 (칸 8 쪽으로)
    const mt = pos[8];
    const mx = mt.x + 70;
    const my = mt.y + 110;
    const ma = Math.atan2(mt.y - my, mt.x - mx);
    if (!plain) {
      for (let i = 1; i <= 7; i++) {
        this.add
          .image(mx - Math.cos(ma) * i * 13, my - Math.sin(ma) * i * 13, 'fx-glow')
          .setTint(0xb8c2d6)
          .setScale(0.22 + i * 0.035)
          .setAlpha(0.55 - i * 0.06)
          .setDepth(405);
      }
      this.add.image(mx, my, 'fx-glow').setTint(0xff9a3c).setScale(0.35).setBlendMode(Phaser.BlendModes.ADD).setDepth(406);
    }
    this.add.image(mx, my, TEX.projectile('missile')).setRotation(ma + Math.PI / 2).setDepth(407);

    // 냉각: 칸 20 주변
    const fz = pos[20];
    if (plain) {
      fg.lineStyle(4, P.hex.frostTint, 0.8);
      fg.strokeCircle(fz.x, fz.y, 70);
    } else {
      fx.frost(fz.x, fz.y);
    }

    // 막 부서진 칸 3: 폭발
    const ex = pos[3];
    if (plain) {
      fg.fillStyle(P.hex.blast, 0.35);
      fg.fillCircle(ex.x, ex.y, 40);
      fg.lineStyle(3, P.hex.blast, 1);
      fg.strokeCircle(ex.x, ex.y, 40);
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI * 2 * k) / 6;
        this.add.image(ex.x + Math.cos(a) * 34, ex.y + Math.sin(a) * 34, TEX.debris(k % 3)).setDepth(452).setRotation(a);
      }
    } else {
      fx.explode(ex.x, ex.y, false);
      for (const i of [2, 4, 1]) fx.hit(pos[i].x, pos[i].y + 6);
    }

    // 피해 숫자
    const pops: [number, number, string, boolean][] = [
      [ex.x - 20, ex.y - 40, '31', false],
      [ex.x + 22, ex.y - 70, '62', true],
      [pos[2].x, pos[2].y - 36, '31', false],
      [pos[4].x + 10, pos[4].y - 34, '31', false],
      [fz.x + 12, fz.y - 40, '18', false],
      [pos[chain[1]].x, pos[chain[1]].y - 34, '24', false],
      [pos[chain[2]].x, pos[chain[2]].y - 34, '24', false],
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
        .setScale(plain ? (crit ? 1.4 : 1) : crit ? 2.0 : 1.45)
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

    this.time.delayedCall(Number(/ms=(\d+)/.exec(window.location.hash)?.[1] ?? 90), () => {
      this.tweens.pauseAll();
      fx.freeze();
      (window as unknown as { __mock: boolean }).__mock = true;
    });
  }
}

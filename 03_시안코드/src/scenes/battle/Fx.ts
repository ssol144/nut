/**
 * 시안: 빛 번짐(더하기 합성) 이펙트. 맞을 때 불꽃, 부서질 때 폭발·섬광·충격 고리, 냉각 물보라.
 */
import Phaser from 'phaser';

const ADD = Phaser.BlendModes.ADD;

function makeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('fx-glow')) return;
  const g = scene.add.graphics();
  // 부드러운 빛 덩어리 (가운데 흰색 → 바깥 투명)
  const R = 64;
  for (let i = 24; i >= 1; i--) {
    const t = i / 24;
    g.fillStyle(0xffffff, 0.06 + (1 - t) * 0.1);
    g.fillCircle(R, R, R * t);
  }
  g.generateTexture('fx-glow', R * 2, R * 2);
  g.clear();
  // 길쭉한 불꽃 조각
  g.fillStyle(0xffffff, 0.5);
  g.fillEllipse(16, 5, 32, 10);
  g.fillStyle(0xffffff, 1);
  g.fillEllipse(16, 5, 22, 5);
  g.generateTexture('fx-spark', 32, 10);
  g.clear();
  // 고리
  g.lineStyle(10, 0xffffff, 0.35);
  g.strokeCircle(64, 64, 56);
  g.lineStyle(5, 0xffffff, 1);
  g.strokeCircle(64, 64, 56);
  g.generateTexture('fx-ring', 128, 128);
  g.clear();
  // 물보라 덩어리
  for (let i = 10; i >= 1; i--) {
    g.fillStyle(0xffffff, 0.12);
    g.fillCircle(24, 24, 2.4 * i);
  }
  g.generateTexture('fx-mist', 48, 48);
  g.clear();
  // 그림자
  for (let i = 8; i >= 1; i--) {
    g.fillStyle(0x000000, 0.1);
    g.fillEllipse(40, 24, 10 * i, 6 * i);
  }
  g.generateTexture('fx-shadow', 80, 48);
  g.destroy();
}

export class Fx {
  private glows: Phaser.GameObjects.Image[] = [];
  private rings: Phaser.GameObjects.Image[] = [];
  private sparks: Phaser.GameObjects.Particles.ParticleEmitter;
  private fire: Phaser.GameObjects.Particles.ParticleEmitter;
  private mist: Phaser.GameObjects.Particles.ParticleEmitter;
  private gi = 0;
  private ri = 0;

  constructor(private readonly scene: Phaser.Scene) {
    makeTextures(scene);
    for (let i = 0; i < 48; i++) this.glows.push(scene.add.image(-500, -500, 'fx-glow').setBlendMode(ADD).setDepth(460).setVisible(false));
    for (let i = 0; i < 16; i++) this.rings.push(scene.add.image(-500, -500, 'fx-ring').setBlendMode(ADD).setDepth(461).setVisible(false));
    this.sparks = scene.add.particles(0, 0, 'fx-spark', {
      speed: { min: 260, max: 620 },
      angle: { min: 0, max: 360 },
      lifespan: { min: 160, max: 340 },
      scale: { start: 1.1, end: 0.2 },
      alpha: { start: 1, end: 0 },
      rotate: 0,
      tint: [0xfff3b0, 0xffd15c, 0xffffff],
      blendMode: ADD,
      emitting: false,
    });
    // 날아가는 방향으로 불꽃 조각을 돌림
    this.sparks.ops.rotate.onEmit = (p) => (p ? Phaser.Math.RadToDeg(Math.atan2(p.velocityY, p.velocityX)) : 0);
    this.sparks.ops.rotate.onUpdate = (p) => Phaser.Math.RadToDeg(Math.atan2(p.velocityY, p.velocityX));
    this.sparks.setDepth(462);
    this.fire = scene.add.particles(0, 0, 'fx-glow', {
      speed: { min: 40, max: 200 },
      angle: { min: 0, max: 360 },
      lifespan: { min: 280, max: 520 },
      scale: { start: 0.7, end: 0.1 },
      alpha: { start: 0.9, end: 0 },
      tint: [0xff9a3c, 0xffd15c, 0xff6a3c],
      blendMode: ADD,
      emitting: false,
    });
    this.fire.setDepth(459);
    this.mist = scene.add.particles(0, 0, 'fx-mist', {
      speed: { min: 60, max: 260 },
      angle: { min: 0, max: 360 },
      lifespan: { min: 350, max: 700 },
      scale: { start: 0.9, end: 3.0 },
      alpha: { start: 0.95, end: 0 },
      tint: [0xffffff, 0xd8f6ff, 0xaee9ff],
      emitting: false,
    });
    this.mist.setDepth(458);
  }

  private glow(x: number, y: number, color: number, from: number, to: number, ms: number, alpha = 1): void {
    const img = this.glows[this.gi++ % this.glows.length];
    this.scene.tweens.killTweensOf(img);
    img.setPosition(x, y).setTint(color).setScale(from).setAlpha(alpha).setVisible(true);
    this.scene.tweens.add({ targets: img, scale: to, alpha: 0, duration: ms, ease: 'Cubic.Out', onComplete: () => img.setVisible(false) });
  }

  private ring(x: number, y: number, color: number, to: number, ms: number): void {
    const img = this.rings[this.ri++ % this.rings.length];
    this.scene.tweens.killTweensOf(img);
    img.setPosition(x, y).setTint(color).setScale(0.15).setAlpha(1).setVisible(true);
    this.scene.tweens.add({ targets: img, scale: to, alpha: 0, duration: ms, ease: 'Cubic.Out', onComplete: () => img.setVisible(false) });
  }

  /** 탄이 맞은 자리: 노란 불꽃 + 작은 빛 */
  hit(x: number, y: number, color = 0xffd15c): void {
    this.glow(x, y, color, 0.25, 0.75, 180);
    this.sparks.explode(4, x, y);
  }

  /** 칸이 부서질 때: 흰 섬광 + 주황 불덩이 + 충격 고리 + 불꽃 */
  explode(x: number, y: number, big = false): void {
    const k = big ? 1.8 : 1;
    this.glow(x, y, 0xffffff, 0.3 * k, 1.3 * k, 160);
    this.glow(x, y, 0xff9a3c, 0.6 * k, 1.8 * k, 420, 0.9);
    this.ring(x, y, 0xffd15c, 1.1 * k, 360);
    this.fire.explode(big ? 14 : 7, x, y);
    this.sparks.explode(big ? 22 : 10, x, y);
  }

  /** 냉각: 흰 물보라 구름 + 청록 빛 */
  frost(x: number, y: number): void {
    this.mist.explode(30, x, y);
    this.glow(x, y, 0x7fe8ff, 0.6, 2.2, 420, 0.9);
    this.glow(x, y, 0xffffff, 0.3, 1.2, 260, 0.9);
    this.ring(x, y, 0xaee9ff, 1.5, 420);
  }

  /** 시안 캡처용: 지금 모습 그대로 멈춤 */
  freeze(): void {
    for (const e of [this.sparks, this.fire, this.mist]) e.pause();
  }

  /** 번개 끝점 섬광 */
  zap(x: number, y: number): void {
    this.glow(x, y, 0x9cf0ff, 0.3, 0.9, 200);
    this.sparks.explode(3, x, y);
  }
}

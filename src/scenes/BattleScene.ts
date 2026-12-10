/**
 * 전투 화면 (1단계 시제품).
 * 게임 규칙은 core/, 수치는 config/, 그림·문구는 themes/에서 가져온다.
 */
import Phaser from 'phaser';
import { CHAIN, FX, LASER, PATH, PLAYER, SCREEN, SURGE } from '../config/balance';
import { buildStage, type StageDef } from '../config/stages';
import { Chain, type Segment } from '../core/chain';
import { Surge, surgeParamsForStage } from '../core/surge';
import { buildZigzagPath, type ChainPath } from '../core/chainPath';
import { computeDamage, findHit, type Circle } from '../core/combat';
import { theme, TEX } from '../themes';

type State = 'ready' | 'playing' | 'paused' | 'ended';

interface SegView {
  seg: Segment;
  sprite: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  shownHp: number;
  flashUntil: number;
  radius: number;
}

interface Bullet {
  img: Phaser.GameObjects.Image;
  active: boolean;
}

interface Popup {
  text: Phaser.GameObjects.Text;
  life: number;
  active: boolean;
}

const W = SCREEN.width;
const H = SCREEN.height;
const T = theme.text;
const P = theme.palette;
const FONT = '"Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", system-ui, sans-serif';

export class BattleScene extends Phaser.Scene {
  private stage!: StageDef;
  private path!: ChainPath;
  private chain!: Chain;
  private views: SegView[] = [];
  private player!: Phaser.GameObjects.Image;
  private bullets: Bullet[] = [];
  private popups: Popup[] = [];
  private debris: Phaser.GameObjects.Particles.ParticleEmitter[] = [];
  private state: State = 'ready';
  private fireAcc = 0;
  private muzzleSide = 1;
  private dragStartX = 0;
  private playerStartX = 0;
  private dragging = false;
  private elapsed = 0;
  private surge!: Surge;
  private surgeMark!: Phaser.GameObjects.Text;
  private surgeVisual: 'none' | 'warn' | 'surge' = 'none';
  private surgeTinted?: SegView;

  private progressText!: Phaser.GameObjects.Text;
  private progressBar!: Phaser.GameObjects.Rectangle;
  private pauseBtn!: Phaser.GameObjects.Container;
  private overlay?: Phaser.GameObjects.Container;
  private targets: (Circle & { view: SegView })[] = [];

  constructor() {
    super('Battle');
  }

  init(data: { stage?: number }): void {
    this.stage = buildStage(data.stage ?? 1, { withSupply: false });
    this.state = 'ready';
    this.views = [];
    this.bullets = [];
    this.popups = [];
    this.debris = [];
    this.fireAcc = 0;
    this.elapsed = 0;
    this.dragging = false;
    this.overlay = undefined;
  }

  create(): void {
    this.add.image(0, 0, TEX.background(this.stage.world)).setOrigin(0, 0);

    this.path = buildZigzagPath({
      left: PATH.left,
      right: PATH.right,
      topY: PATH.topY,
      bottomY: PATH.bottomY,
      rows: PATH.rows,
      arcSteps: PATH.arcSteps,
      endY: PATH.defenseY,
      entryY: PATH.entryY,
    });
    this.drawTrack();

    this.chain = new Chain(this.stage.segments, {
      spacing: CHAIN.spacing,
      catchUpPull: CHAIN.catchUpPull,
      catchUpMinExtra: CHAIN.catchUpMinExtra,
      startDistance: CHAIN.startDistance,
    });
    this.createSegments();

    this.player = this.add.image(W / 2, PLAYER.y, TEX.player).setDepth(500);
    this.createBullets();
    this.createPopups();
    this.createDebris();
    this.createHud();
    this.surge = new Surge(surgeParamsForStage(this.stage.id, SURGE));
    this.surgeMark = this.add
      .text(0, 0, T.ui.surgeMark, {
        fontFamily: FONT,
        fontSize: '44px',
        fontStyle: '900',
        color: P.css.danger,
        stroke: P.css.numberStroke,
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(700)
      .setVisible(false);
    this.surgeVisual = 'none';
    this.surgeTinted = undefined;
    this.layoutSegments();

    this.setupInput();
    this.setupAutoPause();
    this.showReadyOverlay();
  }

  // ───────────────────────── 생성 ─────────────────────────

  private drawTrack(): void {
    const g = this.add.graphics().setDepth(1);
    g.lineStyle(CHAIN.segmentRadius * 2 + 6, P.hex.track, 0.05);
    g.strokePoints(this.path.points, false);
    g.lineStyle(2, P.hex.track, 0.13);
    g.strokePoints(this.path.points, false);

    // 방어선
    const y = PATH.defenseY;
    g.lineStyle(3, P.hex.danger, 0.55);
    for (let x = 0; x < W; x += 28) g.lineBetween(x, y, x + 16, y);
    const end = this.path.points[this.path.points.length - 1];
    g.fillStyle(P.hex.danger, 0.18);
    g.fillCircle(end.x, end.y, 34);
    g.fillStyle(P.hex.danger, 0.5);
    g.fillCircle(end.x, end.y, 12);
  }

  private createSegments(): void {
    const total = this.chain.total;
    for (const seg of this.chain.segments) {
      const isHead = seg.type === 'head' || seg.type === 'boss';
      const key =
        seg.type === 'head'
          ? TEX.head
          : seg.type === 'boss'
            ? TEX.boss(this.stage.world)
            : seg.type === 'supply'
              ? TEX.supply
              : TEX.segment(seg.index % 2);
      const sprite = this.add.image(0, 0, key).setDepth(10 + (total - seg.index));
      const label = this.add
        .text(0, 0, T.formatNumber(seg.hp), {
          fontFamily: FONT,
          fontSize: isHead ? '28px' : '22px',
          fontStyle: '900',
          color: P.css.numberText,
          stroke: P.css.numberStroke,
          strokeThickness: isHead ? 7 : 6,
        })
        .setOrigin(0.5)
        .setDepth(200 + (total - seg.index));
      const view: SegView = {
        seg,
        sprite,
        label,
        shownHp: seg.hp,
        flashUntil: 0,
        radius: isHead ? CHAIN.headRadius : CHAIN.segmentRadius,
      };
      this.fitLabel(view);
      this.views.push(view);
    }
  }

  /** 숫자가 마디보다 넓으면 글씨를 줄여 옆 마디 숫자와 겹치지 않게 한다 */
  private fitLabel(v: SegView): void {
    v.label.setScale(1);
    const maxW = v.radius * 2 + 2;
    if (v.label.width > maxW) v.label.setScale(maxW / v.label.width);
  }

  private createBullets(): void {
    for (let i = 0; i < LASER.poolSize; i++) {
      const img = this.add.image(-100, -100, TEX.projectile('laser')).setDepth(400).setVisible(false);
      this.bullets.push({ img, active: false });
    }
  }

  private createPopups(): void {
    for (let i = 0; i < FX.damagePopupPool; i++) {
      const text = this.add
        .text(0, 0, '', {
          fontFamily: FONT,
          fontSize: '20px',
          fontStyle: '900',
          color: P.css.damageText,
          stroke: P.css.numberStroke,
          strokeThickness: 5,
        })
        .setOrigin(0.5)
        .setDepth(600)
        .setVisible(false);
      this.popups.push({ text, life: 0, active: false });
    }
  }

  private createDebris(): void {
    for (let k = 0; k < theme.debrisKinds; k++) {
      const em = this.add.particles(0, 0, TEX.debris(k), {
        speed: { min: 140, max: 360 },
        angle: { min: 0, max: 360 },
        rotate: { min: 0, max: 360 },
        lifespan: { min: 350, max: 650 },
        gravityY: 700,
        scale: { start: 1, end: 0.5 },
        alpha: { start: 1, end: 0 },
        emitting: false,
      });
      em.setDepth(450);
      this.debris.push(em);
    }
  }

  private createHud(): void {
    const bar = this.add.rectangle(0, 0, W, 100, P.hex.overlay, 0.55).setOrigin(0, 0).setDepth(900);
    bar.setInteractive(); // 상단 바를 눌러도 드래그가 시작되지 않게

    // 일시정지 버튼
    const btnBg = this.add.circle(0, 0, 32, P.hex.button, 1).setStrokeStyle(3, P.hex.buttonEdge, 0.8);
    const icon = this.add.image(0, 0, TEX.icon('pause'));
    this.pauseBtn = this.add.container(58, 52, [btnBg, icon]).setDepth(910);
    this.pauseBtn.setSize(76, 76).setInteractive({ useHandCursor: true });
    this.pauseBtn.on('pointerdown', () => {
      if (this.state === 'playing') this.pause(false);
    });

    const name = T.stageName(this.stage.id, this.stage.world, this.stage.indexInWorld, this.stage.isBoss);
    this.add
      .text(W / 2, 36, name, { fontFamily: FONT, fontSize: '28px', fontStyle: '800', color: P.css.hudText })
      .setOrigin(0.5)
      .setDepth(910);

    const barW = 260;
    this.add.rectangle(W / 2 - barW / 2, 74, barW, 12, 0xffffff, 0.12).setOrigin(0, 0.5).setDepth(910);
    this.progressBar = this.add
      .rectangle(W / 2 - barW / 2, 74, 1, 12, P.hex.panelEdge, 1)
      .setOrigin(0, 0.5)
      .setDepth(911);
    this.progressText = this.add
      .text(W / 2 + barW / 2 + 14, 74, '', { fontFamily: FONT, fontSize: '22px', fontStyle: '800', color: P.css.hudText })
      .setOrigin(0, 0.5)
      .setDepth(910);
    this.updateProgress();
  }

  // ───────────────────────── 입력 ─────────────────────────

  private setupInput(): void {
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.length > 0 && this.state === 'playing') return; // HUD 버튼 등
      if (this.state === 'ready') {
        this.startBattle();
      } else if (this.state === 'paused' && over.length === 0) {
        this.resume();
      }
      if (this.state === 'playing') {
        this.dragging = true;
        this.dragStartX = p.x;
        this.playerStartX = this.player.x;
      }
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.dragging || !p.isDown || this.state !== 'playing') return;
      const x = this.playerStartX + (p.x - this.dragStartX) * PLAYER.dragRatio;
      this.player.x = Phaser.Math.Clamp(x, PLAYER.edgeMargin, W - PLAYER.edgeMargin);
    });
    const stop = () => {
      this.dragging = false;
    };
    this.input.on('pointerup', stop);
    this.input.on('pointerupoutside', stop);
  }

  /** 앱이 백그라운드로 가거나 화면이 꺼지면 즉시 일시정지 */
  private setupAutoPause(): void {
    const onHide = () => {
      if (this.state === 'playing') this.pause(true);
    };
    const onVisibility = () => {
      if (document.hidden) onHide();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onHide);
    window.addEventListener('pagehide', onHide);
    this.game.events.on(Phaser.Core.Events.HIDDEN, onHide);
    this.game.events.on(Phaser.Core.Events.BLUR, onHide);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onHide);
      window.removeEventListener('pagehide', onHide);
      this.game.events.off(Phaser.Core.Events.HIDDEN, onHide);
      this.game.events.off(Phaser.Core.Events.BLUR, onHide);
    });
  }

  // ───────────────────────── 상태 전환 ─────────────────────────

  private startBattle(): void {
    this.closeOverlay();
    this.state = 'playing';
  }

  private pause(auto: boolean): void {
    this.state = 'paused';
    this.dragging = false;
    this.showPauseOverlay(auto);
  }

  private resume(): void {
    this.closeOverlay();
    this.state = 'playing';
  }

  private endBattle(cleared: boolean): void {
    this.state = 'ended';
    this.dragging = false;
    for (const b of this.bullets) this.killBullet(b);
    this.time.delayedCall(cleared ? 500 : 300, () => this.showResultOverlay(cleared));
  }

  // ───────────────────────── 매 프레임 ─────────────────────────

  update(time: number, deltaMs: number): void {
    // 프레임이 크게 끊겨도 한 번에 너무 멀리 가지 않게 제한
    const dt = Math.min(deltaMs, 50) / 1000;
    this.updatePopups(dt);
    this.updateFlashes(time);
    if (this.state !== 'playing') return;

    this.elapsed += dt;
    const inSafeZone = this.chain.frontRatio(this.path.length) >= SURGE.safeZoneRatio;
    this.surge.update(dt, inSafeZone);
    this.chain.update(dt, this.stage.speed * this.surge.multiplier);
    this.layoutSegments();
    this.updateSurgeVisual(time);
    this.fire(dt);
    this.moveBullets(dt, time);

    if (this.chain.isCleared()) {
      this.endBattle(true);
    } else if (this.chain.hasBreached(this.path.length)) {
      this.endBattle(false);
    }
  }

  private layoutSegments(): void {
    this.targets.length = 0;
    for (const v of this.views) {
      if (!v.seg.alive) continue;
      const pose = this.path.poseAt(v.seg.d);
      v.sprite.setPosition(pose.x, pose.y).setRotation(pose.angle);
      v.label.setPosition(pose.x, pose.y);
      // 화면에 들어온 마디만 맞을 수 있다
      if (pose.y > -v.radius) this.targets.push({ x: pose.x, y: pose.y, r: v.radius, view: v });
    }
  }

  /** 돌진 예고: 맨 앞 마디 위 "!" + 빨간 깜빡임. 돌진 중: 맨 앞 마디 붉게 */
  private updateSurgeVisual(time: number): void {
    const front = this.views.find((v) => v.seg.alive);
    const phase = this.surge.phase;
    const next = this.surge.warning ? 'warn' : phase === 'rampUp' || phase === 'hold' ? 'surge' : 'none';
    if (next === 'surge' && this.surgeVisual !== 'surge') this.cameras.main.shake(120, 0.004);
    this.surgeVisual = next;

    const t = this.surgeTinted;
    if (t && (t !== front || next === 'none')) {
      if (t.flashUntil === 0) t.sprite.clearTint();
      this.surgeTinted = undefined;
    }
    if (!front || next === 'none') {
      this.surgeMark.setVisible(false);
      return;
    }
    this.surgeMark.setVisible(next === 'warn');
    this.surgeMark.setPosition(front.sprite.x, front.sprite.y - front.radius - 30);
    if (front.flashUntil === 0) {
      const blinkOn = next === 'surge' || Math.floor(time / 100) % 2 === 0;
      if (blinkOn) front.sprite.setTint(P.hex.danger);
      else front.sprite.clearTint();
      this.surgeTinted = front;
    }
  }

  private fire(dt: number): void {
    this.fireAcc += dt;
    const interval = 1 / LASER.fireRate;
    while (this.fireAcc >= interval) {
      this.fireAcc -= interval;
      const b = this.bullets.find((x) => !x.active);
      if (!b) break;
      this.muzzleSide *= -1;
      b.active = true;
      b.img
        .setPosition(this.player.x + LASER.muzzleOffsetX * this.muzzleSide, this.player.y + LASER.muzzleOffsetY)
        .setVisible(true);
    }
  }

  private moveBullets(dt: number, time: number): void {
    const circle: Circle = { x: 0, y: 0, r: LASER.bulletRadius };
    for (const b of this.bullets) {
      if (!b.active) continue;
      b.img.y -= LASER.bulletSpeed * dt;
      if (b.img.y < -40) {
        this.killBullet(b);
        continue;
      }
      circle.x = b.img.x;
      circle.y = b.img.y;
      const hit = findHit(circle, this.targets);
      if (hit < 0) continue;
      this.killBullet(b);
      const view = this.targets[hit].view;
      this.hitSegment(view, computeDamage(LASER.damage), time);
      if (!view.seg.alive) this.targets.splice(hit, 1);
    }
  }

  private hitSegment(v: SegView, dmg: number, time: number): void {
    const destroyed = this.chain.damage(v.seg, dmg);
    this.showPopup(v.sprite.x + Phaser.Math.Between(-14, 14), v.sprite.y - 22, dmg);
    if (destroyed) {
      this.breakSegment(v);
      this.updateProgress();
      return;
    }
    if (v.seg.hp !== v.shownHp) {
      v.shownHp = v.seg.hp;
      v.label.setText(T.formatNumber(v.seg.hp));
      this.fitLabel(v);
    }
    v.sprite.setTintFill(P.hex.hitFlash);
    v.flashUntil = time + FX.hitFlashMs;
  }

  private breakSegment(v: SegView): void {
    const { x, y } = v.sprite;
    v.sprite.setVisible(false);
    v.label.setVisible(false);
    const isHead = v.seg.type === 'head' || v.seg.type === 'boss';
    const count = isHead ? FX.headDebrisPerBreak : FX.debrisPerBreak;
    for (let i = 0; i < count; i++) {
      this.debris[i % this.debris.length].explode(1, x, y);
    }
    if (isHead) this.cameras.main.shake(180, 0.006);
  }

  private updateFlashes(time: number): void {
    for (const v of this.views) {
      if (v.flashUntil !== 0 && time >= v.flashUntil) {
        v.flashUntil = 0;
        v.sprite.clearTint();
      }
    }
  }

  private killBullet(b: Bullet): void {
    b.active = false;
    b.img.setVisible(false);
  }

  private showPopup(x: number, y: number, dmg: number): void {
    const p = this.popups.find((q) => !q.active) ?? this.popups[0];
    p.active = true;
    p.life = FX.damagePopupMs / 1000;
    p.text.setText(T.formatNumber(dmg)).setPosition(x, y).setAlpha(1).setVisible(true);
  }

  private updatePopups(dt: number): void {
    const total = FX.damagePopupMs / 1000;
    for (const p of this.popups) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.text.setVisible(false);
        continue;
      }
      p.text.y -= 60 * dt;
      p.text.setAlpha(Math.min(1, (p.life / total) * 1.6));
    }
  }

  private updateProgress(): void {
    const pct = this.chain.progressPercent();
    this.progressText.setText(`${pct}%`);
    this.progressBar.width = Math.max(1, (260 * this.chain.destroyedCount) / this.chain.total);
  }

  // ───────────────────────── 오버레이 ─────────────────────────

  private closeOverlay(): void {
    this.overlay?.destroy(true);
    this.overlay = undefined;
  }

  private makeOverlay(panelH: number): Phaser.GameObjects.Container {
    this.closeOverlay();
    const dim = this.add.rectangle(0, 0, W, H, P.hex.overlay, 0.6).setOrigin(0, 0);
    const panel = this.add
      .rectangle(W / 2, H / 2, 560, panelH, P.hex.panel, 0.96)
      .setStrokeStyle(4, P.hex.panelEdge, 0.7);
    const c = this.add.container(0, 0, [dim, panel]).setDepth(1000);
    this.overlay = c;
    return c;
  }

  private addText(
    c: Phaser.GameObjects.Container,
    y: number,
    s: string,
    size: number,
    color: string,
    weight = '800',
  ): Phaser.GameObjects.Text {
    const t = this.add
      .text(W / 2, y, s, {
        fontFamily: FONT,
        fontSize: `${size}px`,
        fontStyle: weight,
        color,
        align: 'center',
        stroke: P.css.numberStroke,
        strokeThickness: size >= 40 ? 8 : 0,
      })
      .setOrigin(0.5);
    c.add(t);
    return t;
  }

  private addButton(c: Phaser.GameObjects.Container, x: number, y: number, label: string, onTap: () => void): void {
    const bg = this.add.rectangle(0, 0, 230, 86, P.hex.button, 1).setStrokeStyle(4, P.hex.buttonEdge, 0.9);
    const t = this.add
      .text(0, 0, label, { fontFamily: FONT, fontSize: '30px', fontStyle: '800', color: P.css.title })
      .setOrigin(0.5);
    const btn = this.add.container(x, y, [bg, t]).setSize(230, 86).setInteractive({ useHandCursor: true });
    btn.on('pointerdown', () => btn.setScale(0.95));
    btn.on('pointerout', () => btn.setScale(1));
    btn.on('pointerup', () => {
      btn.setScale(1);
      onTap();
    });
    c.add(btn);
  }

  private showReadyOverlay(): void {
    const c = this.makeOverlay(440);
    const top = H / 2 - 220;
    this.addText(c, top + 80, T.gameTitle, 64, P.css.title, '900');
    this.addText(
      c,
      top + 165,
      T.stageName(this.stage.id, this.stage.world, this.stage.indexInWorld, this.stage.isBoss),
      32,
      P.css.hudText,
    );
    this.addText(c, top + 240, T.ui.dragHint, 28, P.css.subText, '700');
    const tap = this.addText(c, top + 340, T.ui.tapToStart, 32, P.css.good, '800');
    this.tweens.add({ targets: tap, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });
  }

  private showPauseOverlay(auto: boolean): void {
    const c = this.makeOverlay(420);
    const top = H / 2 - 210;
    this.addText(c, top + 80, auto ? T.ui.autoPaused : T.ui.paused, 48, P.css.title, '900');
    this.addText(c, top + 160, T.ui.tapToResume, 28, P.css.subText, '700');
    this.addButton(c, W / 2 - 125, top + 300, T.ui.resume, () => this.resume());
    this.addButton(c, W / 2 + 125, top + 300, T.ui.retry, () => this.scene.restart({ stage: this.stage.id }));
  }

  private showResultOverlay(cleared: boolean): void {
    const c = this.makeOverlay(460);
    const top = H / 2 - 230;
    this.addText(c, top + 85, cleared ? T.ui.cleared : T.ui.defeated, 56, cleared ? P.css.good : P.css.danger, '900');
    if (!cleared) this.addText(c, top + 150, T.ui.defeatedSub, 26, P.css.subText, '700');
    this.addText(c, top + 220, `${T.ui.survival} ${this.chain.progressPercent()}%`, 40, P.css.title, '900');
    this.addText(
      c,
      top + 275,
      `${this.chain.destroyedCount} / ${this.chain.total} · ${Math.round(this.elapsed)}초`,
      26,
      P.css.subText,
      '700',
    );
    this.addButton(c, W / 2, top + 375, T.ui.retry, () => this.scene.restart({ stage: this.stage.id }));
  }
}

/**
 * 전투 화면.
 * 게임 규칙은 core/, 수치는 config/, 그림·문구는 themes/에서 가져온다.
 * 무기 처리는 battle/WeaponSystem.ts, 3장 선택 창은 UpgradeOverlay.ts.
 */
import Phaser from 'phaser';
import {
  BOSS,
  CHAIN,
  CRIT_MULTIPLIER,
  FX,
  HAPTICS,
  MAX_FRAME,
  PLAYER,
  PUSH_BACK,
  ROLLER,
  SCREEN,
  SIM_STEP,
  SPEED_2X,
  STAGE_FORMULA,
  SURGE,
} from '../config/balance';
import { buildStage, type StageDef } from '../config/stages';
import { FIRST_WAVE_WEAPONS, type WeaponId } from '../config/weapons';
import { Chain } from '../core/chain';
import type { ChainPath } from '../core/chainPath';
import { buildLayout, type Layout, type LayoutKind } from '../core/layouts';
import { findInRadius, rollDamage } from '../core/combat';
import { Surge, surgeParamsForStage } from '../core/surge';
import {
  addXp,
  applyCard,
  computeStats,
  drawCards,
  newBuild,
  xpForSegment,
  xpToNext,
  type BuildStats,
  type CardId,
  type RunBuild,
  type XpState,
} from '../core/upgrades';
import { vibrate } from '../platform/haptics';
import { theme, TEX } from '../themes';
import { ensureWorldTextures } from './BootScene';
import { devState } from './battle/devState';
import type { SegView, Target, TintKey, WeaponHost } from './battle/types';
import { WeaponSystem } from './battle/WeaponSystem';
import { showDevMenu } from './DevMenu';
import { FONT } from './ui';
import { showUpgradeOverlay } from './UpgradeOverlay';

type State = 'ready' | 'playing' | 'paused' | 'picking' | 'ended';
type PickReason = 'levelUp' | 'supply';

interface Popup {
  text: Phaser.GameObjects.Text;
  life: number;
  active: boolean;
}

const W = SCREEN.width;
const H = SCREEN.height;
const T = theme.text;
const P = theme.palette;
const HUD_H = 100;
const BAR_W = 260;
/** 2단계에서는 1차 무기 6종이 모두 카드로 등장. 3단계에서 해금 조건을 적용한다 */
const AVAILABLE: readonly WeaponId[] = FIRST_WAVE_WEAPONS;

export class BattleScene extends Phaser.Scene implements WeaponHost {
  private stage!: StageDef;
  private path!: ChainPath;
  private chain!: Chain;
  private views: SegView[] = [];
  private layout!: Layout;
  /** 로봇들. [0]이 조종하는 로봇 */
  private robots: Phaser.GameObjects.Image[] = [];
  private player!: Phaser.GameObjects.Image;
  private weapons: WeaponSystem[] = [];
  private popups: Popup[] = [];
  private debris: Phaser.GameObjects.Particles.ParticleEmitter[] = [];
  private state: State = 'ready';
  private dragStartX = 0;
  private playerStartX = 0;
  private dragging = false;
  private speedMul = 1;

  // 판 안 성장
  private build: RunBuild = newBuild();
  stats: BuildStats = computeStats(newBuild());
  private xp: XpState = { level: 1, xp: 0 };
  private pickQueue: PickReason[] = [];

  // 돌진·보스
  private surge!: Surge;
  private surgeMark!: Phaser.GameObjects.Text;
  private prevSurgePhase = 'wait';
  private surgeBadge!: Phaser.GameObjects.Text;
  private rageTriggered = false;

  // WeaponHost
  readonly targets: Target[] = [];
  now = 0;

  // HUD
  private progressText!: Phaser.GameObjects.Text;
  private progressBar!: Phaser.GameObjects.Rectangle;
  private xpBar!: Phaser.GameObjects.Rectangle;
  private levelText!: Phaser.GameObjects.Text;
  private speedText!: Phaser.GameObjects.Text;
  private fpsText!: Phaser.GameObjects.Text;
  private weaponIcons: Phaser.GameObjects.GameObject[] = [];
  private overlay?: Phaser.GameObjects.Container;
  private overlayTitle?: Phaser.GameObjects.Text;
  private devMenu?: Phaser.GameObjects.Container;
  private titleTaps: number[] = [];

  constructor() {
    super('Battle');
  }

  init(data: { stage?: number }): void {
    this.stage = buildStage(data.stage ?? 1, { withSupply: true });
    this.state = 'ready';
    this.views = [];
    this.popups = [];
    this.debris = [];
    this.targets.length = 0;
    this.now = 0;
    this.dragging = false;
    this.overlay = undefined;
    this.overlayTitle = undefined;
    this.devMenu = undefined;
    this.build = newBuild();
    this.stats = computeStats(this.build);
    this.xp = { level: 1, xp: 0 };
    this.pickQueue = [];
    this.prevSurgePhase = 'wait';
    this.rageTriggered = false;
    this.weaponIcons = [];
    this.titleTaps = [];
    this.robots = [];
    this.weapons = [];
  }

  create(): void {
    ensureWorldTextures(this, this.stage.world);
    this.add.image(0, 0, TEX.background(this.stage.world)).setOrigin(0, 0);

    this.layout = buildLayout(this.stage);
    this.path = this.layout.path;
    this.drawDefense();

    this.chain = new Chain(this.stage.segments, {
      spacing: CHAIN.spacing,
      catchUpPull: CHAIN.catchUpPull,
      catchUpMinExtra: CHAIN.catchUpMinExtra,
      startDistance: CHAIN.startDistance,
    });
    this.createSegments();

    this.layout.robots.forEach((slot, i) => {
      const img = this.add.image(slot.x, slot.y, TEX.player).setDepth(500 - i);
      if (i > 0) img.setScale(0.85);
      this.robots.push(img);
      this.weapons.push(
        new WeaponSystem(this, this, { index: i, damageScale: slot.damageScale, pos: () => ({ x: img.x, y: img.y }) }),
      );
    });
    this.player = this.robots[0];
    this.createPopups();
    this.createDebris();
    this.createHud();

    this.surge = new Surge(surgeParamsForStage(this.stage.id, SURGE));
    this.surgeMark = this.add
      .text(0, 0, T.ui.surgeMark, {
        fontFamily: FONT,
        fontSize: '52px',
        fontStyle: '900',
        color: P.css.danger,
        stroke: P.css.numberStroke,
        strokeThickness: 9,
      })
      .setOrigin(0.5)
      .setDepth(700)
      .setVisible(false);
    this.surgeBadge = this.add
      .text(14, HUD_H + 22, '', {
        fontFamily: FONT,
        fontSize: '24px',
        fontStyle: '900',
        color: P.css.danger,
        stroke: P.css.numberStroke,
        strokeThickness: 6,
      })
      .setOrigin(0, 0.5)
      .setDepth(906)
      .setVisible(false);
    this.layoutSegments();

    this.setupInput();
    this.setupAutoPause();
    this.showReadyOverlay();
  }

  // ───────────────────────── WeaponHost ─────────────────────────

  get layoutKind(): LayoutKind {
    return this.layout.kind;
  }

  get rollerBottom(): number {
    return this.layout.kind === 'bottom' ? PLAYER.y : H - ROLLER.radius;
  }

  /** 하단형: 항상 위. 중앙형: 화면에 보이는 마디 중 가장 앞선(방어선에 가장 가까운) 마디 */
  aimAngle(x: number, y: number): number {
    if (this.layout.aim === 'up') return -Math.PI / 2;
    const t = this.targets.find((q) => q.view.seg.alive);
    return t ? Math.atan2(t.y - y, t.x - x) : -Math.PI / 2;
  }

  has(w: WeaponId): boolean {
    return this.build.weapons.includes(w);
  }

  hitTarget(t: Target, baseDamage: number): void {
    const v = t.view;
    if (!v.seg.alive || this.state !== 'playing') return;
    const { amount, crit } = rollDamage(baseDamage, this.stats.damageMul, this.stats.critChance, CRIT_MULTIPLIER);
    const destroyed = this.chain.damage(v.seg, amount);
    this.showPopup(t.x + Phaser.Math.Between(-14, 14), t.y - 22, amount, crit);
    if (destroyed) {
      this.onDestroyed(v);
      return;
    }
    this.refreshLabel(v);
    v.flashUntil = this.time.now + FX.hitFlashMs;
    if (v.seg.type === 'boss' && !this.rageTriggered && v.seg.hp <= v.seg.maxHp * BOSS.rageAt) {
      this.rageTriggered = true;
      this.surge.trigger(BOSS.ragePeak, BOSS.rageHold, BOSS.rageWarn);
      this.showBanner(T.ui.bossRage, P.css.danger);
      vibrate(HAPTICS.boss);
    }
  }

  slowAround(x: number, y: number, radius: number, slow: number, duration: number): void {
    for (const i of findInRadius(x, y, radius, this.targets)) {
      const v = this.targets[i].view;
      this.chain.applySlow(v.seg, slow, duration);
    }
  }

  // ───────────────────────── 생성 ─────────────────────────

  /** 방어선(하단형) 또는 방어 원(중앙형)만 그린다. 경로는 미리 보여주지 않는다 */
  private drawDefense(): void {
    const g = this.add.graphics().setDepth(1);
    g.lineStyle(3, P.hex.danger, 0.55);
    const d = this.layout.defense;
    if (d.kind === 'line') {
      for (let x = 0; x < W; x += 28) g.lineBetween(x, d.y, x + 16, d.y);
      return;
    }
    const n = 40;
    for (let i = 0; i < n; i += 2) {
      const a0 = (Math.PI * 2 * i) / n;
      const a1 = (Math.PI * 2 * (i + 1)) / n;
      g.beginPath();
      g.arc(d.x, d.y, d.r, a0, a1);
      g.strokePath();
    }
    g.fillStyle(P.hex.danger, 0.05);
    g.fillCircle(d.x, d.y, d.r);
  }

  private createSegments(): void {
    const total = this.chain.total;
    for (const seg of this.chain.segments) {
      const isBoss = seg.type === 'boss';
      const isHead = seg.type === 'head' || isBoss;
      const key =
        seg.type === 'head'
          ? TEX.head
          : isBoss
            ? TEX.boss(this.stage.world)
            : seg.type === 'supply'
              ? TEX.supply
              : TEX.segment(seg.index % 2);
      const sprite = this.add.image(0, 0, key).setDepth(10 + (total - seg.index));
      const label = this.add
        .text(0, 0, T.formatNumber(seg.hp), {
          fontFamily: FONT,
          fontSize: isBoss ? '34px' : isHead ? '28px' : '22px',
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
        radius: isBoss ? BOSS.radius : isHead ? CHAIN.headRadius : CHAIN.segmentRadius,
        tint: 'none',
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

  private refreshLabel(v: SegView): void {
    const hp = Math.ceil(v.seg.hp);
    if (hp === v.shownHp) return;
    v.shownHp = hp;
    v.label.setText(T.formatNumber(hp));
    this.fitLabel(v);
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
    const bar = this.add.rectangle(0, 0, W, HUD_H, P.hex.overlay, 0.55).setOrigin(0, 0).setDepth(900);
    bar.setInteractive(); // 상단 바를 눌러도 드래그가 시작되지 않게

    // 일시정지 버튼
    const btnBg = this.add.circle(0, 0, 32, P.hex.button, 1).setStrokeStyle(3, P.hex.buttonEdge, 0.8);
    const icon = this.add.image(0, 0, TEX.icon('pause'));
    const pauseBtn = this.add.container(58, 50, [btnBg, icon]).setDepth(910);
    pauseBtn.setSize(76, 76).setInteractive({ useHandCursor: true });
    pauseBtn.on('pointerdown', () => {
      if (this.state === 'playing') this.pause(false);
    });

    // 배속 버튼
    const spBg = this.add.circle(0, 0, 32, P.hex.button, 1).setStrokeStyle(3, P.hex.buttonEdge, 0.8);
    this.speedText = this.add
      .text(0, 0, T.ui.speed1x, { fontFamily: FONT, fontSize: '26px', fontStyle: '900', color: P.css.title })
      .setOrigin(0.5);
    const speedBtn = this.add.container(W - 58, 50, [spBg, this.speedText]).setDepth(910);
    speedBtn.setSize(76, 76).setInteractive({ useHandCursor: true });
    speedBtn.on('pointerdown', () => {
      this.speedMul = this.speedMul === 1 ? SPEED_2X : 1;
      this.speedText.setText(this.speedMul === 1 ? T.ui.speed1x : T.ui.speed2x);
      spBg.setFillStyle(this.speedMul === 1 ? P.hex.button : P.hex.rarity.epic, 1);
    });
    this.speedText.setText(this.speedMul === 1 ? T.ui.speed1x : T.ui.speed2x);
    spBg.setFillStyle(this.speedMul === 1 ? P.hex.button : P.hex.rarity.epic, 1);

    const name = T.stageName(this.stage.id, this.stage.world, this.stage.indexInWorld, this.stage.isBoss);
    this.add
      .text(W / 2, 32, name, { fontFamily: FONT, fontSize: '28px', fontStyle: '800', color: P.css.hudText })
      .setOrigin(0.5)
      .setDepth(910);

    const bx = W / 2 - BAR_W / 2 - 20;
    this.add.rectangle(bx, 70, BAR_W, 12, 0xffffff, 0.12).setOrigin(0, 0.5).setDepth(910);
    this.progressBar = this.add.rectangle(bx, 70, 1, 12, P.hex.panelEdge, 1).setOrigin(0, 0.5).setDepth(911);
    this.progressText = this.add
      .text(bx + BAR_W + 12, 70, '', { fontFamily: FONT, fontSize: '22px', fontStyle: '800', color: P.css.hudText })
      .setOrigin(0, 0.5)
      .setDepth(910);

    // 경험치 바 (상단 바 바로 아래)
    this.add.rectangle(0, HUD_H, W, 8, 0x000000, 0.4).setOrigin(0, 0).setDepth(905);
    this.xpBar = this.add.rectangle(0, HUD_H, 1, 8, P.hex.xpBar, 1).setOrigin(0, 0).setDepth(906);
    this.levelText = this.add
      .text(W - 14, HUD_H + 20, '', {
        fontFamily: FONT,
        fontSize: '22px',
        fontStyle: '900',
        color: P.css.good,
        stroke: P.css.numberStroke,
        strokeThickness: 5,
      })
      .setOrigin(1, 0.5)
      .setDepth(906);

    this.fpsText = this.add
      .text(W - 14, HUD_H + 48, '', {
        fontFamily: FONT,
        fontSize: '20px',
        fontStyle: '800',
        color: P.css.gold,
        stroke: P.css.numberStroke,
        strokeThickness: 4,
      })
      .setOrigin(1, 0.5)
      .setDepth(906)
      .setVisible(devState.showFps);

    this.updateProgress();
    this.updateXpBar();
    this.updateWeaponIcons();
  }

  /** 화면 아래: 장착한 무기 아이콘 */
  private updateWeaponIcons(): void {
    for (const o of this.weaponIcons) o.destroy();
    this.weaponIcons = [];
    this.build.weapons.forEach((w, i) => {
      const x = 36 + i * 52;
      const y = H - 30;
      const bg = this.add.circle(x, y, 22, P.hex.panel, 0.85).setStrokeStyle(3, P.hex.rarity.common, 0.6).setDepth(905);
      const ic = this.add.image(x, y, TEX.icon(w)).setScale(0.56).setDepth(906);
      this.weaponIcons.push(bg, ic);
    });
  }

  // ───────────────────────── 입력 ─────────────────────────

  private setupInput(): void {
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (this.devMenu) return;
      if (this.state === 'ready') {
        if (this.overlayTitle && over.includes(this.overlayTitle)) return;
        this.startBattle();
      } else if (this.state === 'paused') {
        if (over.length === 0) this.resume();
        return;
      } else if (this.state === 'playing' && over.length > 0) {
        return; // HUD 버튼 등
      }
      if (this.state === 'playing' && this.layout.kind === 'bottom') {
        this.dragging = true;
        this.dragStartX = p.x;
        this.playerStartX = this.player.x;
      }
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.dragging || !p.isDown || this.state !== 'playing') return;
      const x = this.playerStartX + (p.x - this.dragStartX) * PLAYER.dragRatio;
      this.player.x = Phaser.Math.Clamp(x, PLAYER.edgeMargin, W - PLAYER.edgeMargin);
      this.syncRobots();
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
    if (this.stage.isBoss) {
      this.showBanner(`${T.ui.bossWarning}\n${T.bossNames[this.stage.world - 1] ?? ''}`, P.css.danger, BOSS.introTime);
      vibrate(HAPTICS.boss);
    }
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
    for (const w of this.weapons) w.clear();
    if (!cleared) vibrate(HAPTICS.defeat);
    this.time.delayedCall(cleared ? 500 : 300, () => this.showResultOverlay(cleared));
  }

  /** 거울 로봇은 1번 로봇과 좌우 반대 위치 */
  private syncRobots(): void {
    this.layout.robots.forEach((slot, i) => {
      if (slot.mode === 'mirror') this.robots[i].x = W - this.player.x;
    });
  }

  private restart(stage: number): void {
    this.scene.restart({ stage });
  }

  /** 다른 스테이지로 이동. 주소(#stage번호)도 바꿔서 새로고침해도 그 스테이지로 시작 */
  private goToStage(stage: number): void {
    try {
      window.location.hash = `stage${stage}`;
    } catch {
      // 주소를 바꿀 수 없는 환경이면 무시
    }
    this.restart(stage);
  }

  // ───────────────────────── 매 프레임 ─────────────────────────

  update(time: number, deltaMs: number): void {
    const realDt = Math.min(deltaMs / 1000, MAX_FRAME);
    this.updatePopups(realDt);
    for (const w of this.weapons) w.updateFx(realDt);
    if (devState.showFps) this.fpsText.setText(`FPS ${Math.round(this.game.loop.actualFps)}`);

    if (this.state === 'playing') {
      // 배속을 반영한 게임 시간을 잘게 나눠 진행 (탄이 마디를 뚫고 지나가지 않게)
      const total = realDt * this.speedMul;
      const n = Math.max(1, Math.ceil(total / SIM_STEP));
      const dt = total / n;
      for (let i = 0; i < n && this.state === 'playing'; i++) this.step(dt);
      if (this.state === 'playing' && this.pickQueue.length > 0) this.openPick();
    }
    this.updateSurgeVisual();
    this.updateTints(time);
  }

  private step(dt: number): void {
    this.now += dt;
    const inSafeZone = this.chain.frontRatio(this.path.length) >= SURGE.safeZoneRatio;
    this.surge.update(dt, inSafeZone);
    this.chain.update(dt, this.stage.speed * this.surge.multiplier);
    this.layoutSegments();
    for (const w of this.weapons) w.update(dt);

    if (this.chain.isCleared()) {
      this.endBattle(true);
    } else if (this.chain.hasBreached(this.path.length)) {
      if (devState.invincible) {
        this.chain.pushBack(PUSH_BACK);
        this.showBanner(T.ui.invincible, P.css.gold, 0.8);
      } else {
        this.endBattle(false);
      }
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
      const r = v.radius;
      if (pose.y > -r && pose.y < H + r && pose.x > -r && pose.x < W + r)
        this.targets.push({ x: pose.x, y: pose.y, r, view: v });
    }
  }

  private onDestroyed(v: SegView): void {
    const { x, y } = v.sprite;
    v.sprite.setVisible(false);
    v.label.setVisible(false);
    const isHead = v.seg.type === 'head' || v.seg.type === 'boss';
    const count = isHead ? FX.headDebrisPerBreak : FX.debrisPerBreak;
    for (let i = 0; i < count; i++) this.debris[i % this.debris.length].explode(1, x, y);
    if (isHead) this.cameras.main.shake(180, 0.006);
    this.updateProgress();

    const r = addXp(this.xp, xpForSegment(v.seg.type));
    this.xp = r.state;
    for (let i = 0; i < r.levelsGained; i++) this.pickQueue.push('levelUp');
    if (v.seg.type === 'supply') {
      this.pickQueue.unshift('supply');
      vibrate(HAPTICS.supply);
    }
    this.updateXpBar();
  }

  // ───────────────────────── 3장 선택 ─────────────────────────

  private openPick(): void {
    const reason = this.pickQueue.shift();
    if (!reason) return;
    const cards = drawCards(this.build, AVAILABLE);
    if (cards.length === 0) {
      this.pickQueue.length = 0; // 더 강화할 것이 없음
      return;
    }
    this.state = 'picking';
    this.dragging = false;
    const c = showUpgradeOverlay(this, {
      title: reason === 'supply' ? T.ui.supplyBox : T.ui.levelUp,
      cards,
      build: this.build,
      onPick: (card: CardId) => {
        this.build = applyCard(this.build, card);
        this.stats = computeStats(this.build);
        this.updateWeaponIcons();
        c.destroy(true);
        this.state = 'playing';
        if (this.pickQueue.length > 0) this.openPick();
      },
    });
  }

  // ───────────────────────── 연출 ─────────────────────────

  /** 돌진 예고 "!" 위치와 돌진 시작 흔들림 */
  private updateSurgeVisual(): void {
    const phase = this.surge.phase;
    if (phase === 'rampUp' && this.prevSurgePhase !== 'rampUp') this.cameras.main.shake(120, 0.004);
    this.prevSurgePhase = phase;
    const mult = this.surge.multiplier;
    const showBadge = (phase === 'rampUp' || phase === 'hold' || phase === 'rampDown') && mult > 1.05;
    this.surgeBadge.setVisible(showBadge && this.state !== 'ended');
    if (showBadge) this.surgeBadge.setText(`${T.ui.speedUp} ×${mult.toFixed(1)}`);
    const front = this.views.find((v) => v.seg.alive);
    if (!front || !this.surge.warning || this.state === 'ended') {
      this.surgeMark.setVisible(false);
      return;
    }
    this.surgeMark.setVisible(true).setPosition(front.sprite.x, front.sprite.y - front.radius - 34);
  }

  /** 마디 색: 맞음(흰색) > 돌진(빨강, 예고 중엔 깜빡임) > 감속(하늘색) > 기본 */
  private updateTints(time: number): void {
    const front = this.views.find((v) => v.seg.alive);
    const phase = this.surge.phase;
    const surging = phase === 'rampUp' || phase === 'hold' || (this.surge.warning && Math.floor(time / 100) % 2 === 0);
    for (const v of this.views) {
      if (!v.seg.alive) continue;
      let key: TintKey = 'none';
      if (time < v.flashUntil) key = 'flash';
      else if (v === front && surging) key = 'danger';
      else if (v.seg.slowLeft > 0) key = 'frost';
      if (key === v.tint) continue;
      v.tint = key;
      if (key === 'flash') v.sprite.setTintFill(P.hex.hitFlash);
      else if (key === 'danger') v.sprite.setTint(P.hex.danger);
      else if (key === 'frost') v.sprite.setTint(P.hex.frostTint);
      else v.sprite.clearTint();
    }
  }

  private showPopup(x: number, y: number, dmg: number, crit: boolean): void {
    let p = this.popups.find((q) => !q.active);
    if (!p) {
      // 가장 오래된 것을 재사용
      p = this.popups.reduce((a, b) => (a.life < b.life ? a : b));
    }
    p.active = true;
    p.life = FX.damagePopupMs / 1000;
    p.text
      .setText(T.formatNumber(Math.max(1, Math.round(dmg))))
      .setColor(crit ? P.css.critText : P.css.damageText)
      .setScale(crit ? 1.4 : 1)
      .setPosition(x, y)
      .setAlpha(1)
      .setVisible(true);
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

  private showBanner(text: string, color: string, seconds = 1.6): void {
    const t = this.add
      .text(W / 2, H * 0.42, text, {
        fontFamily: FONT,
        fontSize: '56px',
        fontStyle: '900',
        color,
        align: 'center',
        stroke: P.css.numberStroke,
        strokeThickness: 10,
      })
      .setOrigin(0.5)
      .setDepth(950)
      .setScale(0.7);
    this.tweens.add({ targets: t, scale: 1, duration: 180, ease: 'Back.Out' });
    this.tweens.add({ targets: t, alpha: 0, delay: seconds * 1000, duration: 300, onComplete: () => t.destroy() });
  }

  private updateProgress(): void {
    this.progressText.setText(`${this.chain.progressPercent()}%`);
    this.progressBar.width = Math.max(1, (BAR_W * this.chain.destroyedCount) / this.chain.total);
  }

  private updateXpBar(): void {
    this.xpBar.width = Math.max(1, (W * this.xp.xp) / xpToNext(this.xp.level));
    this.levelText.setText(`${T.ui.level} ${this.xp.level}`);
  }

  // ───────────────────────── 오버레이 ─────────────────────────

  private closeOverlay(): void {
    this.overlay?.destroy(true);
    this.overlay = undefined;
    this.overlayTitle = undefined;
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

  /** 제목을 5번 빠르게 누르면 개발자 메뉴 */
  private makeDevTrigger(title: Phaser.GameObjects.Text, inBattle: boolean): void {
    this.overlayTitle = title;
    title.setInteractive();
    title.on('pointerdown', () => {
      const t = this.time.now;
      this.titleTaps = this.titleTaps.filter((x) => t - x < 2000);
      this.titleTaps.push(t);
      if (this.titleTaps.length >= 5) {
        this.titleTaps = [];
        this.openDevMenu(inBattle);
      }
    });
  }

  private openDevMenu(inBattle: boolean): void {
    if (this.devMenu) return;
    const close = () => {
      this.devMenu?.destroy(true);
      this.devMenu = undefined;
    };
    this.devMenu = showDevMenu(this, {
      stage: this.stage.id,
      inBattle,
      onStart: (stage) => this.goToStage(stage),
      onLevelUp: () => {
        this.pickQueue.push('levelUp');
        close();
      },
      onSurge: () => {
        this.surge.trigger(this.surge.p.peak, this.surge.p.holdTime, this.surge.p.warnTime);
        close();
      },
      onKillAll: () => {
        for (const v of this.views) {
          if (!v.seg.alive) continue;
          this.chain.damage(v.seg, Number.MAX_SAFE_INTEGER);
          v.sprite.setVisible(false);
          v.label.setVisible(false);
        }
        this.updateProgress();
        close();
      },
      onClose: close,
      onToggle: () => this.fpsText.setVisible(devState.showFps),
    });
  }

  private showReadyOverlay(): void {
    const c = this.makeOverlay(440);
    const top = H / 2 - 220;
    const title = this.addText(c, top + 80, T.gameTitle, 64, P.css.title, '900');
    this.makeDevTrigger(title, false);
    this.addText(
      c,
      top + 165,
      T.stageName(this.stage.id, this.stage.world, this.stage.indexInWorld, this.stage.isBoss),
      32,
      P.css.hudText,
    );
    this.addText(c, top + 240, this.layout.kind === 'bottom' ? T.ui.dragHint : T.ui.autoAimHint, 28, P.css.subText, '700');
    const tap = this.addText(c, top + 340, T.ui.tapToStart, 32, P.css.good, '800');
    this.tweens.add({ targets: tap, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });
  }

  private showPauseOverlay(auto: boolean): void {
    const c = this.makeOverlay(420);
    const top = H / 2 - 210;
    const title = this.addText(c, top + 80, auto ? T.ui.autoPaused : T.ui.paused, 48, P.css.title, '900');
    this.makeDevTrigger(title, true);
    this.addText(c, top + 160, T.ui.tapToResume, 28, P.css.subText, '700');
    this.addButton(c, W / 2 - 125, top + 300, T.ui.resume, () => this.resume());
    this.addButton(c, W / 2 + 125, top + 300, T.ui.retry, () => this.restart(this.stage.id));
  }

  private showResultOverlay(cleared: boolean): void {
    const c = this.makeOverlay(560);
    const top = H / 2 - 280;
    this.addText(c, top + 85, cleared ? T.ui.cleared : T.ui.defeated, 56, cleared ? P.css.good : P.css.danger, '900');
    if (!cleared) this.addText(c, top + 150, T.ui.defeatedSub, 26, P.css.subText, '700');
    this.addText(c, top + 220, `${T.ui.survival} ${this.chain.progressPercent()}%`, 40, P.css.title, '900');
    this.addText(
      c,
      top + 275,
      `${this.chain.destroyedCount} / ${this.chain.total} · ${Math.round(this.now)}초 · ${T.ui.level} ${this.xp.level}`,
      26,
      P.css.subText,
      '700',
    );
    // 이번 판 빌드
    const n = this.build.weapons.length;
    this.build.weapons.forEach((w, i) => {
      const x = W / 2 + (i - (n - 1) / 2) * 92;
      c.add(this.add.circle(x, top + 360, 38, P.hex.button, 1).setStrokeStyle(3, P.hex.buttonEdge, 0.6));
      c.add(this.add.image(x, top + 360, TEX.icon(w)).setScale(0.9));
    });
    const hasNext = cleared && this.stage.id < STAGE_FORMULA.stagesPerWorld * STAGE_FORMULA.worlds;
    if (hasNext) {
      this.addButton(c, W / 2 - 125, top + 470, T.ui.retry, () => this.restart(this.stage.id));
      this.addButton(c, W / 2 + 125, top + 470, T.ui.nextStage, () => this.goToStage(this.stage.id + 1));
    } else {
      this.addButton(c, W / 2, top + 470, T.ui.retry, () => this.restart(this.stage.id));
    }
  }
}

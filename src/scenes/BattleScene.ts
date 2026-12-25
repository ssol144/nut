/**
 * 전투 화면.
 * 게임 규칙은 core/, 수치는 config/, 그림·문구는 themes/에서 가져온다.
 * 무기 처리는 battle/WeaponSystem.ts, 3장 선택 창은 UpgradeOverlay.ts.
 */
import { playMusic, setMusicPaused } from '../platform/music';
import Phaser from 'phaser';
import {
  AIM,
  BOSS,
  CARD_WEIGHT,
  CHAIN,
  CRIT_MULTIPLIER,
  LOW_SPEC,
  TUTORIAL,
  DEFENSE_FX,
  ENDLESS,
  FX,
  SUPPLY_FX,
  HAPTICS,
  MAX_FRAME,
  PLAYER,
  PUSH_BACK,
  RAID,
  REVIVE,
  ROLLER,
  SCREEN,
  SIM_STEP,
  SPEED_2X,
  SURGE,
  OPENING,
} from '../config/balance';
import { buildStage, type StageDef } from '../config/stages';
import type { WeaponId } from '../config/weapons';
import { Chain, type Segment } from '../core/chain';
import { applyEndlessResult, endlessSegments, endlessSpeedMul, endlessStageDef } from '../core/endless';
import type { ChainPath } from '../core/chainPath';
import { applyRaidRunLocal, raidEscortHp, raidPathVariant, raidSegments, raidStageDef } from '../core/raid';
import { buildLayout, type Layout, type LayoutKind } from '../core/layouts';
import { splitSegments } from '../core/twin';
import { findInRadius, rollDamage } from '../core/combat';
import { Surge, openingMul, surgeParamsForStage } from '../core/surge';
import {
  addXp,
  applyCard,
  cardWeapon,
  computeStats,
  isNewWeaponCard,
  drawCards,
  rareWeight,
  newBuild,
  xpForSegment,
  xpToNext,
  type BuildStats,
  type CardId,
  type RunBuild,
  type XpState,
} from '../core/upgrades';
import { canRevive, cardDamageMul, freeRefreshesLeft, refreshPrice, spendNuts } from '../core/economy';
import { applyRunResult, applyUnlocks, emptyRunRewards } from '../core/progression';
import { createDefaultSave, unlockedWeapons } from '../core/save';
import { vibrate } from '../platform/haptics';
import { now } from '../platform/clock';
import { playSound } from '../platform/sound';
import { getSave, updateSave } from '../platform/storage';
import { theme, TEX } from '../themes';
import type { EnemyArt, StageLook } from '../themes/types';
import { ensureStageTextures, ensureWorldTextures, type SimOptions } from './BootScene';
import { devState } from './battle/devState';
import type { SegView, Target, TintKey, WeaponHost } from './battle/types';
import { WeaponSystem } from './battle/WeaponSystem';
import { showDevMenu } from './DevMenu';
import { submitEndlessRun, submitStageRun } from '../online/leaderboard';
import { submitRaidDamage, type RaidRun } from '../online/raid';
import type { ResultData } from './ResultScene';
import { addPanel, buttonSkin, FONT } from './ui';
import { showUpgradeOverlay } from './UpgradeOverlay';

type State = 'ready' | 'playing' | 'paused' | 'picking' | 'reviving' | 'ended';
type PickReason = 'levelUp' | 'supply';

interface Popup {
  text: Phaser.GameObjects.Text;
  life: number;
  active: boolean;
  /** 튀어나온 뒤 돌아갈 크기 */
  scale: number;
}

const W = SCREEN.width;
const H = SCREEN.height;
const T = theme.text;
const P = theme.palette;
const HUD_H = 100;
const BAR_W = 260;

export class BattleScene extends Phaser.Scene implements WeaponHost {
  private stage!: StageDef;
  private path!: ChainPath;
  private chain!: Chain;
  /** 8-2 열차 두 대 판이면 2개, 아니면 1개. trains[0]이 this.chain·this.path */
  private trains: { chain: Chain; path: ChainPath; speedMul: number }[] = [];
  private views: SegView[] = [];
  private layout!: Layout;
  /** 이번 스테이지 열차 모양 */
  private look!: StageLook;
  /** 9단계: 그림 파일로 그린 적 (없으면 코드 그림 열차) */
  private art?: EnemyArt;
  /** 중앙형 직접 조준: 손가락 쪽 각도. 손을 떼도 유지하고, null이면 자동 조준 */
  private manualAim: number | null = null;
  private aimDragging = false;
  private aimBtnBg?: Phaser.GameObjects.Rectangle;
  private aimBtnText?: Phaser.GameObjects.Text;
  private aimArrows: Phaser.GameObjects.Image[] = [];
  private smoke?: Phaser.GameObjects.Particles.ParticleEmitter;
  /** 로봇들. [0]이 조종하는 로봇 */
  private robots: Phaser.GameObjects.Image[] = [];
  private robotShadows: Phaser.GameObjects.Image[] = [];
  /** 타격 연출: 불꽃, 빛 번짐, 충격파 고리 (저사양 모드에선 없음) */
  private sparkEm?: Phaser.GameObjects.Particles.ParticleEmitter;
  private glowEm?: Phaser.GameObjects.Particles.ParticleEmitter;
  /** 파괴·폭발 빛과 고리: 크기가 매번 달라 파티클 대신 미리 만든 그림을 돌려 씀 */
  private flares: Phaser.GameObjects.Image[] = [];
  private player!: Phaser.GameObjects.Image;
  private weapons: WeaponSystem[] = [];
  private popups: Popup[] = [];
  private debris: Phaser.GameObjects.Particles.ParticleEmitter[] = [];
  private state: State = 'ready';
  /** 스킬 카드 레벨에 따른 무기별 피해 배율 (판 시작 시 고정) */
  private cardMuls: Partial<Record<WeaponId, number>> = {};
  private refreshCount = 0;
  /** 개발용 자동 전투 (#sim). 있으면 저장하지 않고 결과를 window.__sim 에 남김 */
  private sim: SimOptions | null = null;
  /** 무한 모드 (5-6장) */
  private endless = false;
  private score = 0;
  private deadSincePrune = 0;
  /** 공동 레이드 (13장): 보스 + 끝없는 호위칸, 90초 동안 보스에게 넣은 피해를 기록 */
  private raid: RaidRun | null = null;
  private raidDamage = 0;
  /** 보스 피해를 경험치로 바꾸고 남은 양 */
  private raidXpCarry = 0;
  private raidEscortHp = 1;
  /** 이번 레이드 판에서 연 카드 선택 수 (RAID.maxPicks까지) */
  private raidPicks = 0;
  /** 지키는 대상 그림 (창고·너트 더미). 열차가 가까우면 들썩이고, 지면 너트가 빨려 감 */
  private guarded: (Phaser.GameObjects.Image | Phaser.GameObjects.Text)[] = [];
  private guardedBaseX: number[] = [];
  /** 저사양 모드: 파편·피해 숫자 줄이고 연기 끔 */
  private lowSpec = false;
  private popupCount = 0;
  /** 첫 판 안내 (손가락) */
  private tutorial?: Phaser.GameObjects.Container;
  private firstRun = false;
  private revivesUsed = 0;
  private dragStartX = 0;
  private playerStartX = 0;
  private dragging = false;
  private speedMul = 1;
  /** 이번 판에 카드로 나올 수 있는 무기 (해금된 무기) */
  private available: WeaponId[] = ['laser'];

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
  /** 랜덤 보급 공격력 증가가 끝나는 게임 시각 */
  private boostUntil = 0;
  private boostMul = 1;

  // HUD
  private progressText!: Phaser.GameObjects.Text;
  private progressBar!: Phaser.GameObjects.Rectangle;
  private xpBar!: Phaser.GameObjects.Rectangle;
  private levelText!: Phaser.GameObjects.Text;
  private speedText!: Phaser.GameObjects.Text;
  private fpsText!: Phaser.GameObjects.Text;
  private weaponIcons: Phaser.GameObjects.GameObject[] = [];
  private overlay?: Phaser.GameObjects.Container;
  private devMenu?: Phaser.GameObjects.Container;
  private titleTaps: number[] = [];

  constructor() {
    super('Battle');
  }

  init(data: { stage?: number; sim?: SimOptions; endless?: boolean; raid?: RaidRun }): void {
    this.sim = data.sim ?? null;
    this.raid = data.raid ?? null;
    if (this.sim?.raidLevel) {
      // 개발용 측정: 끝없이 버티는 보스로 90초 피해를 잰다
      const level = this.sim.raidLevel;
      this.raid = { groupId: '', week: '', bossWorld: Math.ceil(level / 10), level, bossHp: 1e15, maxHp: 1e15 };
    }
    this.raidDamage = 0;
    this.raidXpCarry = 0;
    this.raidPicks = 0;
    // 개발용 측정: 무한 모드 체력 증가율 바꿔 보기
    if (this.sim?.endlessGrowth) (ENDLESS as { hpGrowth: number }).hpGrowth = this.sim.endlessGrowth;
    if (this.sim?.endlessHpMul) (ENDLESS as { normalHpMul: number }).normalHpMul = this.sim.endlessHpMul;
    this.endless = data.endless === true;
    this.score = 0;
    this.deadSincePrune = 0;
    this.stage = this.raid
      ? raidStageDef(this.raid, this.raid.bossHp)
      : this.endless
      ? endlessStageDef()
      : buildStage(data.stage ?? 1, {
          withSupply: true,
          hpGrowth: data.sim?.hpGrowth,
          perIndexHp: data.sim?.perIndexHp,
          hpMul: data.sim?.hpMul,
        });
    this.state = 'ready';
    this.views = [];
    this.popups = [];
    this.debris = [];
    this.targets.length = 0;
    this.now = 0;
    this.boostUntil = 0;
    this.boostMul = 1;
    this.dragging = false;
    this.overlay = undefined;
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
    this.manualAim = null;
    this.aimDragging = false;
    this.aimBtnBg = undefined;
    this.aimBtnText = undefined;
    this.aimArrows = [];
    this.smoke = undefined;
    this.guarded = [];
    this.guardedBaseX = [];
    const save = getSave();
    this.available = unlockedWeapons(save);
    this.cardMuls = {};
    for (const w of this.available) this.cardMuls[w] = cardDamageMul(save.cards[w]?.level ?? 1);
    this.refreshCount = 0;
    this.revivesUsed = 0;
    this.speedMul = save.settings.speed2x ? SPEED_2X : 1;
    this.lowSpec = save.settings.lowSpec;
    this.popupCount = 0;
    this.tutorial = undefined;
    this.firstRun = !save.tutorialDone && !data.sim && !this.raid;
    if (this.raid) this.raidEscortHp = raidEscortHp(this.raid.level);
    if (this.sim) {
      // 그 스테이지에 도달했을 때 해금돼 있을 무기, 모든 카드 같은 레벨
      // 무한 모드는 50스테이지를 깬 뒤에 열리므로 50 클리어 기준
      const reached = this.raid ? this.raid.level : this.stage.id;
      const cleared = this.sim.endless ? reached : reached - 1;
      const fake = applyUnlocks({ ...createDefaultSave(), clearedStage: cleared }).save;
      this.available = unlockedWeapons(fake);
      // w=: 지정한 무기를 처음부터 장착 (해금 여부와 상관없이)
      for (const w of this.sim.weapons ?? []) {
        if (!this.available.includes(w)) this.available.push(w);
        this.build = applyCard(this.build, `new:${w}`);
      }
      this.stats = computeStats(this.build);
      this.cardMuls = {};
      for (const w of this.available) this.cardMuls[w] = cardDamageMul(this.sim.cardLevel);
      this.speedMul = this.sim.speed;
    }
  }

  create(): void {
    playMusic(this.stage.isBoss || this.raid ? 'boss' : 'battle');
    ensureWorldTextures(this, this.stage.world);
    ensureWorldTextures(this, this.bossWorld);
    const bossBg = (this.stage.isBoss && !this.endless) || !!this.raid;
    this.add
      .image(0, 0, bossBg && this.textures.exists(TEX.bossBackground) ? TEX.bossBackground : TEX.background(this.bossWorld))
      .setOrigin(0, 0);
    // 그림 배경은 밝아서 적·숫자가 묻히지 않게 살짝 어둡게
    if (P.battleDim > 0) this.add.rectangle(0, 0, W, H, 0x000000, P.battleDim).setOrigin(0, 0);
    this.art = theme.enemyArt?.(this.stage.world, this.stage.indexInWorld, this.endless ? 'endless' : this.raid ? 'raid' : 'stage');

    this.look = theme.stageLook(this.stage.id, this.stage.world, this.stage.indexInWorld);
    ensureStageTextures(this, this.look);
    this.layout = buildLayout(this.stage, this.raid ? raidPathVariant(this.raid.bossWorld) : undefined);
    this.path = this.layout.path;
    this.drawDefense();

    const chainOpts = {
      spacing: CHAIN.spacing,
      catchUpPull: CHAIN.catchUpPull,
      catchUpMinExtra: CHAIN.catchUpMinExtra,
      startDistance: CHAIN.startDistance,
      leadGap: this.stage.isBoss || this.raid ? BOSS.followGap : 0,
    };
    const twin = !this.endless && !this.raid ? this.layout.twin : undefined;
    if (twin) {
      // 8-2 열차 두 대: 칸을 반씩 나눠 왼쪽·오른쪽 경로로
      const parts = splitSegments(this.stage.segments);
      this.trains = parts.map((specs, k) => ({
        chain: new Chain(specs, chainOpts),
        path: twin.paths[k],
        speedMul: twin.speedMuls[k],
      }));
    } else {
      this.trains = [{ chain: new Chain(this.stage.segments, chainOpts), path: this.path, speedMul: 1 }];
    }
    this.chain = this.trains[0].chain;
    this.path = this.trains[0].path;
    this.trains.forEach((t, k) => this.createSegments(t.chain.segments, k));

    this.layout.robots.forEach((slot, i) => {
      const img = this.add.image(slot.x, slot.y, TEX.player).setDepth(500 - i);
      if (i > 0) img.setScale(0.85);
      if (!this.lowSpec)
        this.robotShadows.push(
          this.add
            .image(slot.x, slot.y + FX.robotShadowY * img.scale, TEX.fx('shadow'))
            .setTint(P.hex.shadow)
            .setAlpha(Math.min(1, FX.shadowAlpha * 2.2))
            .setScale(FX.robotShadowScale * img.scale)
            .setDepth(490 - i),
        );
      this.robots.push(img);
      this.weapons.push(
        new WeaponSystem(this, this, { index: i, damageScale: slot.damageScale, pos: () => ({ x: img.x, y: img.y }) }),
      );
    });
    this.player = this.robots[0];
    if (this.layout.kind === 'center') {
      this.aimArrows = this.robots.map((r) => this.add.image(r.x, r.y, TEX.icon('aimArrow')).setDepth(505));
      this.createAimButton();
    }
    this.smoke = this.add.particles(0, 0, TEX.icon('smoke'), {
      speed: { min: 20, max: 60 },
      angle: { min: 0, max: 360 },
      lifespan: 700,
      frequency: 70,
      scale: { start: 0.6, end: 1.6 },
      alpha: { start: 0.8, end: 0 },
      emitting: false,
    });
    this.smoke.setDepth(300);
    this.createPopups();
    this.createDebris();
    this.createImpactFx();
    this.createHud();

    const surgeStage = this.raid ? this.raid.level : this.endless ? ENDLESS.startStage : this.stage.id;
    this.surge = new Surge(surgeParamsForStage(surgeStage, SURGE));
    this.surgeMark = this.add
      .text(0, 0, T.ui.surgeMark, {
        fontFamily: FONT,
        fontSize: '40px',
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
    if (this.sim) this.startBattle();
  }

  // ───────────────────────── WeaponHost ─────────────────────────

  get layoutKind(): LayoutKind {
    return this.layout.kind;
  }

  get rollerBottom(): number {
    return this.layout.kind === 'bottom' ? PLAYER.y : H - ROLLER.centerBottomMargin;
  }

  /**
   * 하단형: 항상 위.
   * 중앙형: 직접 조준(손가락 쪽, 뗀 뒤에도 유지)이면 그 방향,
   * 자동 조준이면 화면에 보이는 칸 중 가장 앞선(방어선에 가장 가까운) 칸.
   */
  aimAngle(x: number, y: number): number {
    if (this.layout.aim === 'up') return -Math.PI / 2;
    if (this.manualAim !== null) return this.manualAim;
    const t = this.targets.find((q) => q.view.seg.alive);
    return t ? Math.atan2(t.y - y, t.x - x) : -Math.PI / 2;
  }

  aimTarget(): Target | undefined {
    if (this.layout.aim === 'up' || this.manualAim !== null) return undefined;
    return this.targets.find((q) => q.view.seg.alive);
  }

  has(w: WeaponId): boolean {
    return this.build.weapons.includes(w);
  }

  sfx(id: string): void {
    playSound(id);
  }

  cardMul(w: WeaponId): number {
    return this.cardMuls[w] ?? 1;
  }

  hitTarget(t: Target, baseDamage: number, weapon?: WeaponId): void {
    const v = t.view;
    if (!v.seg.alive || this.state !== 'playing') return;
    // 타격 불꽃·하얀 번쩍임: 같은 칸은 hitFlashMs + hitFlashGapMs에 한 번만
    // (계속 맞는 보스·머리가 하얀 덩어리로만 보이지 않게, 연사 무기가 화면을 덮지 않게)
    const flashNow = this.time.now >= v.flashReadyAt;
    if (this.sparkEm && flashNow) {
      const tint = (weapon && P.hex.impact[weapon]) ?? P.hex.hitFlash;
      const hx = t.x + Phaser.Math.Between(-10, 10);
      const hy = t.y + Phaser.Math.Between(-10, 10);
      this.sparkEm.setParticleTint(tint);
      this.sparkEm.explode(FX.sparkPerHit, hx, hy);
      this.glowEm?.setParticleTint(tint);
      this.glowEm?.explode(1, hx, hy);
    }
    const boost = this.now < this.boostUntil ? this.boostMul : 1;
    const { amount, crit } = rollDamage(baseDamage, this.stats.damageMul * boost, this.stats.critChance, CRIT_MULTIPLIER);
    const before = v.seg.hp;
    const destroyed = this.chainOf(v).damage(v.seg, amount);
    if (this.raid && v.seg.type === 'boss') this.onRaidBossHit(before - v.seg.hp);
    this.showPopup(t.x + Phaser.Math.Between(-14, 14), t.y - 22, amount, crit);
    if (destroyed) {
      this.onDestroyed(v);
      return;
    }
    this.refreshLabel(v);
    if (flashNow) {
      v.flashUntil = this.time.now + FX.hitFlashMs;
      v.flashReadyAt = v.flashUntil + FX.hitFlashGapMs;
    }
    if (v.seg.type === 'boss' && !this.raid && !this.rageTriggered && v.seg.hp <= v.seg.maxHp * BOSS.rageAt) {
      this.rageTriggered = true;
      this.surge.trigger(BOSS.ragePeak, BOSS.rageHold, BOSS.rageWarn);
      this.showBanner(T.ui.bossRage, P.css.danger);
      playSound('boss');
      vibrate(HAPTICS.boss);
    }
  }

  freezeAll(duration: number): void {
    for (const t of this.trains) t.chain.freeze(duration);
  }

  private chainOf(v: SegView): Chain {
    return this.trains[v.train ?? 0].chain;
  }

  /** 부순 칸 수·전체 칸 수 (열차 두 대면 합) */
  private destroyedTotal(): number {
    return this.trains.reduce((n, t) => n + t.chain.destroyedCount, 0);
  }

  private segmentTotal(): number {
    return this.trains.reduce((n, t) => n + t.chain.total, 0);
  }

  /** 방어선에 가장 가까운 열차의 진행 비율 */
  private maxFrontRatio(): number {
    return Math.max(...this.trains.map((t) => t.chain.frontRatio(t.path.length)));
  }

  /** 열차마다 맨 앞 살아있는 칸 (가장 앞선 열차 먼저) */
  private frontViews(): SegView[] {
    const order = this.trains
      .map((t, k) => ({ k, r: t.chain.frontRatio(t.path.length) }))
      .sort((a, b) => b.r - a.r);
    const out: SegView[] = [];
    for (const { k } of order) {
      const v = this.views.find((q) => (q.train ?? 0) === k && q.seg.alive);
      if (v) out.push(v);
    }
    return out;
  }

  private pushBackAll(distance: number): void {
    for (const t of this.trains) t.chain.pushBack(distance);
  }

  burst(x: number, y: number, radius: number, weapon: WeaponId): void {
    if (this.lowSpec) return;
    const tint = P.hex.impact[weapon] ?? P.hex.breakGlow;
    const s = (radius / 32) * FX.blastRingScale;
    this.flare('glow', x, y, tint, s * 1.2, 220);
    this.flare('ring', x, y, tint, s, 300);
  }

  /** 빛 번짐·고리 하나: 작게 시작해 커지며 사라짐 */
  private flare(kind: 'glow' | 'ring', x: number, y: number, tint: number, scale: number, ms: number): void {
    if (this.lowSpec) return;
    const key = TEX.fx(kind);
    let img = this.flares.find((f) => !f.visible && f.texture.key === key);
    if (!img) {
      if (this.flares.length >= FX.flarePool) return;
      img = this.add.image(0, 0, key).setBlendMode(Phaser.BlendModes.ADD).setDepth(kind === 'ring' ? 453 : 452);
      this.flares.push(img);
    }
    img.setPosition(x, y).setTint(tint).setScale(scale * 0.25).setAlpha(kind === 'glow' ? 0.7 : 1).setVisible(true);
    this.tweens.add({
      targets: img,
      scale,
      alpha: 0,
      duration: ms,
      ease: 'Cubic.easeOut',
      onComplete: () => img!.setVisible(false),
    });
  }

  flash(): void {
    if (getSave().settings.lowSpec) return;
    const r = this.add.rectangle(0, 0, W, H, 0xffffff, 0.32).setOrigin(0, 0).setDepth(470);
    this.tweens.add({ targets: r, alpha: 0, duration: 260, onComplete: () => r.destroy() });
  }

  boostDamage(mul: number, duration: number): void {
    this.boostMul = Math.max(this.now < this.boostUntil ? this.boostMul : 1, mul);
    this.boostUntil = Math.max(this.boostUntil, this.now + duration);
  }

  slowAround(x: number, y: number, radius: number, slow: number, duration: number): void {
    for (const i of findInRadius(x, y, radius, this.targets)) {
      const v = this.targets[i].view;
      this.chainOf(v).applySlow(v.seg, slow, duration);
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
      // 지켜야 할 창고 (글자 없이 그림만, 5-3 뒤 사용자 결정)
      this.guarded = [this.add.image(W / 2, H, TEX.warehouse).setOrigin(0.5, 1).setDepth(2)];
      return;
    }
    this.guarded = [this.add.image(d.x, d.y + 42, TEX.nutPile).setScale(0.85).setDepth(2)];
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

  /** 칸 그림·숫자의 겹침 순서: 앞 칸이 위. 무한 모드는 칸 번호가 끝없이 커지므로 작은 간격으로 */
  private segDepth(index: number, label: boolean): number {
    if (this.endless || this.raid) return (label ? 299 : 199) - index * 1e-4;
    return (label ? 200 : 10) + (this.chain.total - index);
  }

  private createSegments(segs: Segment[], train = 0): void {
    for (const seg of segs) {
      const isBoss = seg.type === 'boss';
      const isHead = seg.type === 'head' || isBoss;
      const pat = this.look.pattern;
      const art = isBoss ? undefined : this.art;
      const key = art
        ? seg.type === 'head'
          ? art.head
          : seg.type === 'supply'
            ? art.supply
            : art.body[(seg.index - 1) % art.body.length]
        : seg.type === 'head'
          ? TEX.head(this.look.key)
          : isBoss
            ? TEX.boss(this.bossWorld)
            : seg.type === 'supply'
              ? TEX.supply
              : TEX.segment(this.look.key, pat[(seg.index - 1) % pat.length]);
      const sprite = this.add.image(0, 0, key).setDepth(this.segDepth(seg.index, false));
      const upright = art?.style === 'critter' || (!!art && seg.type === 'supply');
      const baseTint = art && seg.type === 'normal' ? art.tint : undefined;
      let artSize = 0;
      if (art) {
        artSize = seg.type === 'head' ? art.headSize : seg.type === 'supply' ? art.supplySize : art.bodySize;
        sprite.setScale(artSize / Math.max(sprite.width, sprite.height));
        if (seg.type === 'head') sprite.setOrigin(1 - art.headFront, 0.5);
        if (baseTint !== undefined) sprite.setTint(baseTint);
      }
      // 그림자는 모든 칸보다 아래 (앞 칸 위에 뒤 칸 그림자가 겹치지 않게)
      const shadow = this.lowSpec
        ? undefined
        : this.add
            .image(0, 0, key)
            .setTintFill(P.hex.shadow)
            .setAlpha(FX.shadowAlpha)
            .setDepth(this.endless || this.raid ? 150 : 5);
      if (art) shadow?.setScale(sprite.scaleX).setOrigin(sprite.originX, sprite.originY);
      else if (seg.type === 'supply') {
        sprite.setScale(SUPPLY_FX.carScale);
        shadow?.setScale(SUPPLY_FX.carScale);
      }
      const badge =
        seg.type === 'supply' && !art
          ? this.add.image(0, 0, TEX.supplyBow).setDepth(this.segDepth(seg.index, true) - 0.5)
          : undefined;
      // 9단계: 앞 칸과 잇는 연결고리 (머리 뒤 칸마다 하나, 칸 그림 아래)
      const link =
        art?.link && seg.type !== 'head' && !isBoss
          ? this.add.image(0, 0, art.link).setDepth(this.endless || this.raid ? 160 : 7).setVisible(false)
          : undefined;
      const plate = upright && art?.style === 'critter';
      const aura =
        seg.type === 'supply'
          ? this.add
              .image(0, 0, TEX.fx('glow'))
              .setTint(P.hex.supplyGlow)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setDepth(this.segDepth(seg.index, false) - 0.5)
          : undefined;
      const label = this.add
        .text(0, 0, T.formatNumber(seg.hp), {
          fontFamily: FONT,
          fontSize: isBoss ? '34px' : plate ? (isHead ? '19px' : '16px') : isHead ? '28px' : '22px',
          fontStyle: '900',
          color: P.css.numberText,
          stroke: P.css.numberStroke,
          strokeThickness: plate ? 4 : isHead ? 7 : 6,
          ...(plate ? { backgroundColor: P.css.hpPlate, padding: { x: 5, y: 1 } } : {}),
        })
        .setOrigin(0.5)
        .setDepth(this.segDepth(seg.index, true));
      const view: SegView = {
        seg,
        sprite,
        shadow,
        aura,
        badge,
        label,
        shownHp: seg.hp,
        flashUntil: 0,
        flashReadyAt: 0,
        radius: isBoss ? BOSS.radius : isHead ? CHAIN.headRadius : CHAIN.segmentRadius,
        tint: 'none',
        train,
        link,
        upright,
        labelDy: plate ? artSize * 0.46 : 0,
        ...(art?.front && seg.type !== 'supply' ? { sideKey: key, frontKey: art.front, artSize } : {}),
        baseTint,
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
      this.popups.push({ text, life: 0, active: false, scale: 1 });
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

  /** 타격 연출 파티클 (가산 합성으로 빛나게). 저사양 모드에선 만들지 않음 */
  private createImpactFx(): void {
    if (this.lowSpec) return;
    const ADD = Phaser.BlendModes.ADD;
    this.sparkEm = this.add
      .particles(0, 0, TEX.fx('spark'), {
        speed: { min: 120, max: 300 },
        angle: { min: 0, max: 360 },
        rotate: { min: 0, max: 90 },
        lifespan: { min: 140, max: 260 },
        scale: { start: 0.9, end: 0.1 },
        alpha: { start: 1, end: 0 },
        blendMode: ADD,
        emitting: false,
      })
      .setDepth(455);
    this.glowEm = this.add
      .particles(0, 0, TEX.fx('glow'), {
        speed: 0,
        lifespan: 150,
        scale: { start: FX.hitGlowScale * 0.4, end: FX.hitGlowScale },
        alpha: { start: 0.9, end: 0 },
        blendMode: ADD,
        emitting: false,
      })
      .setDepth(452);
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
      const on = this.speedMul !== 1;
      updateSave((sv) => ({ ...sv, settings: { ...sv.settings, speed2x: on } }));
      this.speedText.setText(this.speedMul === 1 ? T.ui.speed1x : T.ui.speed2x);
      spBg.setFillStyle(this.speedMul === 1 ? P.hex.button : P.hex.rarity.epic, 1);
    });
    this.speedText.setText(this.speedMul === 1 ? T.ui.speed1x : T.ui.speed2x);
    spBg.setFillStyle(this.speedMul === 1 ? P.hex.button : P.hex.rarity.epic, 1);

    const name = this.stageTitle();
    this.add
      .text(W / 2, 32, name, { fontFamily: FONT, fontSize: '28px', fontStyle: '800', color: P.css.hudText })
      .setOrigin(0.5)
      .setDepth(910);

    const bx = W / 2 - BAR_W / 2 - 20;
    const barBg = this.add.rectangle(bx, 70, BAR_W, 12, 0xffffff, 0.12).setOrigin(0, 0.5).setDepth(910);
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

    if (this.endless || this.raid) {
      // 진행률 대신 점수 (레이드: 남은 시간·보스 피해)
      barBg.setVisible(false);
      this.progressBar.setVisible(false);
      this.progressText.setPosition(W / 2, 70).setOrigin(0.5).setColor(P.css.gold);
    }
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
        if (over.length > 0) return; // 제목(개발자 메뉴), 로비로 버튼
        this.startBattle();
        // 중앙형: 시작하려고 누른 손가락은 조준으로 치지 않음 → 자동 조준으로 시작 (v0.10.6 사용자 요청)
        if (this.layout.kind === 'center') return;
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
      } else if (this.state === 'playing') {
        // 중앙형: 손가락이 있는 쪽을 조준하고, 손을 떼도 그 방향을 유지한다
        this.aimDragging = true;
        this.aimAt(p.x, p.y);
      }
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.aimDragging && p.isDown && this.state === 'playing') {
        this.aimAt(p.x, p.y);
        return;
      }
      if (!this.dragging || !p.isDown || this.state !== 'playing') return;
      // 실제로 끌어서 움직이면 첫 판 안내를 닫는다
      if (Math.abs(p.x - this.dragStartX) > 24) this.hideTutorial();
      const x = this.playerStartX + (p.x - this.dragStartX) * PLAYER.dragRatio;
      this.player.x = Phaser.Math.Clamp(x, PLAYER.edgeMargin, W - PLAYER.edgeMargin);
      this.syncRobots();
    });
    const stop = () => {
      this.dragging = false;
      this.aimDragging = false;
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
    if (this.firstRun && this.layout.kind === 'bottom') this.showTutorial();
    if (this.stage.isBoss) {
      this.showBanner(`${this.raid ? T.raid.bossAppears : T.ui.bossWarning}\n${T.bossNames[this.bossWorld - 1] ?? ''}`, P.css.danger, BOSS.introTime);
      playSound('boss');
      vibrate(HAPTICS.boss);
    }
  }

  private pause(auto: boolean): void {
    this.state = 'paused';
    this.dragging = false;
    setMusicPaused(true);
    this.showPauseOverlay(auto);
  }

  private resume(): void {
    this.closeOverlay();
    this.state = 'playing';
    setMusicPaused(false);
  }

  private endBattle(cleared: boolean): void {
    this.state = 'ended';
    setMusicPaused(true);
    this.dragging = false;
    for (const w of this.weapons) w.clear();
    playSound(cleared || this.raid ? 'clear' : 'defeat');
    if (!cleared && !this.raid) {
      vibrate(HAPTICS.defeat);
      if (!this.sim) this.stealNuts();
    }
    const destroyed = this.destroyedTotal();
    const total = this.segmentTotal();
    if (this.sim) {
      (window as unknown as { __sim: unknown }).__sim = {
        stage: this.stage.id,
        cardLevel: this.sim.cardLevel,
        cleared,
        percent: Math.floor((destroyed / total) * 100),
        seconds: Math.round(this.now),
        level: this.xp.level,
        weapons: [...this.build.weapons],
        score: this.score,
        destroyed,
        raidDamage: Math.round(this.raidDamage),
      };
      return;
    }
    if (this.raid) {
      const run = this.raid;
      updateSave((sv) => applyRaidRunLocal(sv, destroyed, now()));
      submitRaidDamage(run, this.raidDamage);
      const data: ResultData = {
        stage: this.stage.id,
        cleared,
        destroyed,
        total: destroyed,
        seconds: Math.round(this.now),
        level: this.xp.level,
        weapons: [...this.build.weapons],
        rewards: emptyRunRewards(),
        raid: { run, damage: Math.round(this.raidDamage), killed: cleared },
      };
      this.time.delayedCall(cleared ? 1200 : 700, () => this.scene.start('Result', data));
      return;
    }
    if (this.endless) {
      let er!: NonNullable<ResultData['endless']>;
      updateSave((sv) => {
        const r = applyEndlessResult(sv, { score: this.score, destroyed }, now());
        er = r.rewards;
        return r.save;
      });
      submitEndlessRun();
      const data: ResultData = {
        stage: this.stage.id,
        cleared: false,
        destroyed,
        total: destroyed,
        seconds: Math.round(this.now),
        level: this.xp.level,
        weapons: [...this.build.weapons],
        rewards: emptyRunRewards(),
        endless: er,
      };
      this.time.delayedCall(DEFENSE_FX.defeatDelayMs, () => this.scene.start('Result', data));
      return;
    }
    let rewards!: ResultData['rewards'];
    updateSave((sv) => {
      const r = applyRunResult(
        sv,
        { stage: this.stage.id, isBoss: this.stage.isBoss, destroyed, total, cleared },
        Math.random,
        now(),
      );
      rewards = r.rewards;
      return this.firstRun ? { ...r.save, tutorialDone: true } : r.save;
    });
    submitStageRun([...this.build.weapons]);
    const data: ResultData = {
      stage: this.stage.id,
      cleared,
      destroyed,
      total,
      seconds: Math.round(this.now),
      level: this.xp.level,
      weapons: [...this.build.weapons],
      rewards,
    };
    this.time.delayedCall(cleared ? 700 : DEFENSE_FX.defeatDelayMs, () => this.scene.start('Result', data));
  }

  /** 거울 로봇은 1번 로봇과 좌우 반대 위치. 그림자도 따라감 */
  private syncRobots(): void {
    this.layout.robots.forEach((slot, i) => {
      if (slot.mode === 'mirror') this.robots[i].x = W - this.player.x;
      this.robotShadows[i]?.setX(this.robots[i].x);
    });
  }

  /** stage를 주지 않으면 같은 판 (무한 모드면 무한 모드) */
  private restart(stage?: number): void {
    if (stage === undefined) this.scene.restart(this.endless ? { endless: true } : { stage: this.stage.id });
    else this.scene.restart({ stage });
  }

  private goToLobby(): void {
    this.scene.start('Lobby', this.endless ? {} : { stage: this.stage.id });
  }

  // ───────────────────────── 공동 레이드 (13장) ─────────────────────────

  /** 보스 그림·배경 월드 (레이드는 주마다 바뀌는 보스) */
  private get bossWorld(): number {
    return this.raid ? this.raid.bossWorld : this.stage.world;
  }

  /** 보스에게 실제로 깎은 체력만 기록. 호위칸 1칸 체력만큼 깎을 때마다 호위칸 1칸 경험치 */
  private onRaidBossHit(dealt: number): void {
    if (dealt <= 0) return;
    this.raidDamage += dealt;
    this.raidXpCarry += dealt * RAID.bossXpPerEscortHp;
    // 호위칸 체력이 시간에 따라 오르므로 보스 경험치 기준도 같이 오른다
    this.raidEscortHp = raidEscortHp(this.raid?.level ?? 1, this.now);
    let gained = 0;
    while (this.raidXpCarry >= this.raidEscortHp) {
      this.raidXpCarry -= this.raidEscortHp;
      const r = addXp(this.xp, xpForSegment('normal'));
      this.xp = r.state;
      gained += r.levelsGained;
    }
    for (let i = 0; i < gained; i++) this.pickQueue.push('levelUp');
    this.updateXpBar();
    this.updateProgress();
  }

  private topUpRaid(): void {
    if (!this.raid || this.chain.aliveCount >= RAID.keepAlive) return;
    let specs = raidSegments(this.chain.nextSegmentIndex, RAID.batch, this.raid.level, 0, this.now);
    // 카드 선택을 다 쓰면 보급 상자는 더 나오지 않는다 (부숴도 카드가 없으므로)
    if (this.raidPicks >= RAID.maxPicks) specs = specs.map((sp) => (sp.type === 'supply' ? { ...sp, type: 'normal' } : sp));
    const added = this.chain.append(specs);
    this.createSegments(added);
  }

  // ───────────────────────── 무한 모드 ─────────────────────────

  /** 살아있는 칸이 줄면 꼬리 뒤에 새 칸 (지금 시간 기준 체력) */
  private topUpEndless(): void {
    if (this.chain.aliveCount >= ENDLESS.keepAlive) return;
    const added = this.chain.append(endlessSegments(this.chain.nextSegmentIndex, ENDLESS.batch, this.now));
    this.createSegments(added);
  }

  /** 부서진 칸의 그림을 지워 오래 해도 느려지지 않게 */
  private pruneEndless(): void {
    this.deadSincePrune = 0;
    const dead = new Set(this.chain.prune());
    if (dead.size === 0) return;
    this.views = this.views.filter((v) => {
      if (!dead.has(v.seg)) return true;
      v.sprite.destroy();
      v.shadow?.destroy();
      v.aura?.destroy();
      v.badge?.destroy();
      v.link?.destroy();
      v.label.destroy();
      return false;
    });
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
    this.updateGuarded(time);
    this.updateAim();
    this.updateTints(time);
  }

  private step(dt: number): void {
    this.now += dt;
    const inSafeZone = this.maxFrontRatio() >= SURGE.safeZoneRatio;
    this.surge.update(dt, inSafeZone);
    const endlessMul = this.endless ? endlessSpeedMul(this.now) : 1;
    const opening = !this.raid && (OPENING.variants as readonly string[]).includes(this.layout.variant);
    const openMul = opening ? openingMul(this.now, OPENING) : 1;
    for (const t of this.trains)
      t.chain.update(dt, this.stage.speed * t.speedMul * this.surge.multiplier * endlessMul * openMul);
    if (this.endless) this.topUpEndless();
    if (this.raid) this.topUpRaid();
    this.layoutSegments();
    if (this.sim) this.simMove(dt);
    for (const w of this.weapons) w.update(dt);
    if (this.state !== 'playing') return;
    if (this.endless && this.deadSincePrune >= ENDLESS.pruneEvery) this.pruneEndless();
    if (this.raid && this.deadSincePrune >= RAID.pruneEvery) this.pruneEndless();

    if (this.raid) {
      if (this.now >= RAID.runSeconds) {
        this.endBattle(false);
      } else if (this.chain.hasBreached(this.path.length)) {
        // 레이드는 지지 않는다: 열차를 뒤로 밀어낸다
        this.chain.pushBack(RAID.pushBack);
        this.showBanner(T.raid.pushedBack, P.css.gold, 0.9);
        this.layoutSegments();
      }
      if (Math.floor(this.now * 4) !== Math.floor((this.now - dt) * 4)) this.updateProgress();
      return;
    }
    // 열차 두 대면 둘 다 부숴야 클리어, 하나라도 방어선에 닿으면 패배
    if (!this.endless && this.trains.every((t) => t.chain.isCleared())) {
      this.endBattle(true);
    } else if (this.trains.some((t) => t.chain.hasBreached(t.path.length))) {
      if (devState.invincible) {
        this.pushBackAll(PUSH_BACK);
        this.showBanner(T.ui.invincible, P.css.gold, 0.8);
      } else if (this.revivesUsed < REVIVE.perRun && !this.sim) {
        this.showReviveOverlay();
      } else {
        this.endBattle(false);
      }
    }
  }

  // ───────────────────────── 첫 판 안내 (14장) ─────────────────────────

  /** 손가락이 로봇 아래에서 좌우로 움직이며 "끌어서 이동"을 보여준다 */
  private showTutorial(): void {
    const y = this.player.y + 70;
    const c = this.add.container(0, 0).setDepth(960);
    const text = this.add
      .text(W / 2, this.player.y - 190, T.ui.tutorialDrag, {
        fontFamily: FONT,
        fontSize: '30px',
        fontStyle: '900',
        color: P.css.title,
        align: 'center',
        stroke: P.css.numberStroke,
        strokeThickness: 7,
      })
      .setOrigin(0.5);
    const hand = this.add.image(this.player.x - TUTORIAL.handSwingPx, y, TEX.icon('hand')).setScale(1.3);
    c.add([text, hand]);
    this.tweens.add({
      targets: hand,
      x: this.player.x + TUTORIAL.handSwingPx,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.InOut',
    });
    this.tutorial = c;
    this.time.delayedCall(TUTORIAL.handSeconds * 1000, () => this.hideTutorial());
  }

  private hideTutorial(): void {
    if (!this.tutorial) return;
    const c = this.tutorial;
    this.tutorial = undefined;
    this.tweens.add({ targets: c, alpha: 0, duration: 300, onComplete: () => c.destroy(true) });
  }

  // ───────────────────────── 너트 창고 연출 ─────────────────────────

  /** 열차 머리가 경로 끝 가까이 오면 창고가 덜덜 떤다 */
  private updateGuarded(time: number): void {
    if (this.guarded.length === 0) return;
    if (this.guardedBaseX.length === 0) this.guardedBaseX = this.guarded.map((o) => o.x);
    const near =
      this.state !== 'ended' && this.maxFrontRatio() >= DEFENSE_FX.shakeFromRatio;
    const dx = near ? Math.sin(time * 0.06) * DEFENSE_FX.shakePx : 0;
    this.guarded.forEach((o, i) => (o.x = this.guardedBaseX[i] + dx));
  }

  /** 패배: 창고의 해바라기씨가 열차 머리 쪽으로 빨려 간다 */
  private stealNuts(): void {
    const front = this.views.find((v) => v.seg.alive);
    const src = this.guarded[0];
    if (!front || !src) return;
    const tx = front.sprite.x;
    const ty = front.sprite.y;
    for (let i = 0; i < DEFENSE_FX.stolenNuts; i++) {
      const x = src.x + Phaser.Math.Between(-120, 120);
      const y = src.y - (this.layout.kind === 'bottom' ? 50 : 0) + Phaser.Math.Between(-20, 20);
      const n = this.add.image(x, y, TEX.icon('seed')).setScale(0.6).setRotation(Math.random() * Math.PI * 2).setDepth(950);
      this.tweens.add({
        targets: n,
        x: tx,
        y: ty,
        scale: 0.25,
        angle: 360,
        delay: i * 35,
        duration: 420,
        ease: 'Cubic.In',
        onComplete: () => n.destroy(),
      });
    }
  }

  // ───────────────────────── 자동 전투 (#sim) ─────────────────────────

  /** 무난한 플레이어처럼: 새 무기 > 공격력 > 가진 무기 강화 > 나머지 */
  private simChoose(cards: CardId[]): CardId {
    const score = (c: CardId) => (isNewWeaponCard(c) ? 3 : c === 'common.attack' ? 2 : cardWeapon(c) ? 1 : 0);
    return [...cards].sort((a, b) => score(b) - score(a))[0];
  }

  /** 하단형: 가장 앞선 칸 아래로 이동 (손가락 속도 정도) */
  private simMove(dt: number): void {
    if (this.layout.kind !== 'bottom') return;
    // 열차 두 대면 방어선에 더 가까운 열차의 맨 앞 칸 아래로
    const fronts = this.frontViews();
    const t =
      this.targets.find((q) => q.view === fronts[0]) ??
      this.targets.find((q) => fronts.includes(q.view)) ??
      this.targets.find((q) => q.view.seg.alive);
    if (!t) return;
    const maxStep = 900 * dt;
    const dx = Phaser.Math.Clamp(t.x - this.player.x, -maxStep, maxStep);
    this.player.x = Phaser.Math.Clamp(this.player.x + dx, PLAYER.edgeMargin, W - PLAYER.edgeMargin);
    this.syncRobots();
  }

  // ───────────────────────── 부활 (8-2) ─────────────────────────

  private showReviveOverlay(): void {
    this.state = 'reviving';
    this.dragging = false;
    vibrate(HAPTICS.defeat);
    const c = this.makeOverlay(520);
    const top = H / 2 - 260;
    this.addText(c, top + 80, T.ui.reviveTitle, 44, P.css.title, '900');
    this.addText(c, top + 150, T.ui.reviveDesc, 26, P.css.subText, '700');
    const owned = getSave().goldNuts;
    const ok = canRevive(getSave(), this.revivesUsed);
    const price = this.addText(c, top + 240, `${T.formatNumber(REVIVE.price)}`, 40, P.css.gold, '900');
    const nut = this.add.image(price.x - price.width / 2 - 34, price.y, TEX.icon('goldNut')).setScale(0.7);
    c.add(nut);
    this.addText(c, top + 300, `${T.ui.owned} ${T.formatNumber(owned)}`, 22, P.css.subText, '700');
    const warn = this.addText(c, top + 470, ok ? '' : T.ui.notEnoughNuts, 24, P.css.danger, '800');
    this.addButton(c, W / 2 - 125, top + 400, T.ui.revive, () => {
      if (this.state !== 'reviving') return;
      let paid = false;
      updateSave((sv) => {
        if (!canRevive(sv, this.revivesUsed)) return sv;
        const next = spendNuts(sv, REVIVE.price);
        if (!next) return sv;
        paid = true;
        return next;
      });
      if (!paid) {
        warn.setText(T.ui.notEnoughNuts);
        this.tweens.add({ targets: warn, scale: 1.15, duration: 90, yoyo: true });
        return;
      }
      this.revivesUsed++;
      this.pushBackAll(REVIVE.pushBack);
      playSound('revive');
      this.layoutSegments();
      this.closeOverlay();
      this.state = 'playing';
      this.showBanner(T.ui.revived, P.css.gold, 1.0);
    });
    this.addButton(c, W / 2 + 125, top + 400, T.ui.giveUp, () => {
      if (this.state !== 'reviving') return;
      this.closeOverlay();
      this.endBattle(false);
    });
  }

  private layoutSegments(): void {
    this.targets.length = 0;
    for (const v of this.views) {
      if (!v.seg.alive) continue;
      const pose = this.trains[v.train ?? 0].path.poseAt(v.seg.d);
      if (v.upright) {
        // 2안 적: 돌지 않고 가는 쪽(왼쪽·오른쪽)을 봄. 위아래로 갈 때는 보던 쪽 그대로
        const c = Math.cos(pose.angle);
        if (v.frontKey && v.sideKey && v.artSize) {
          // 아래로 내려올 때는 정면 그림 (흔들리지 않게 들어갈 때·나올 때 기준을 다르게)
          const s = Math.sin(pose.angle);
          const front = v.facingFront ? s > 0.5 : s > 0.8;
          if (front !== !!v.facingFront) {
            v.facingFront = front;
            const k = front ? v.frontKey : v.sideKey;
            v.sprite.setTexture(k);
            v.sprite.setScale(v.artSize / Math.max(v.sprite.width, v.sprite.height));
            v.shadow?.setTexture(k).setScale(v.sprite.scaleX);
          }
        }
        const flip = v.facingFront ? false : c < -0.2 ? true : c > 0.2 ? false : v.sprite.flipX;
        v.sprite.setPosition(pose.x, pose.y).setRotation(0).setFlipX(flip);
        v.shadow?.setPosition(pose.x + FX.shadowDx, pose.y + FX.shadowDy).setRotation(0).setFlipX(flip);
      } else {
        // 열차는 길을 따라 돌고, 왼쪽으로 갈 때 뒤집혀 보이지 않게 위아래를 뒤집음
        const flip = !!this.art && Math.cos(pose.angle) < 0;
        v.sprite.setPosition(pose.x, pose.y).setRotation(pose.angle).setFlipY(flip);
        v.shadow?.setPosition(pose.x + FX.shadowDx, pose.y + FX.shadowDy).setRotation(pose.angle).setFlipY(flip);
      }
      if (v.aura) {
        // 보급 상자: 금빛이 숨 쉬듯 커졌다 작아짐 (부수면 카드가 나온다는 표시)
        const k = 0.5 + 0.5 * Math.sin((this.time.now / SUPPLY_FX.pulseMs) * Math.PI * 2);
        v.badge
          ?.setPosition(pose.x, pose.y - SUPPLY_FX.bowY)
          .setRotation(Math.sin((this.time.now / SUPPLY_FX.pulseMs) * Math.PI) * SUPPLY_FX.bowSway);
        v.aura.setPosition(pose.x, pose.y).setScale(SUPPLY_FX.auraScale * (1 + SUPPLY_FX.auraPulse * k)).setAlpha(SUPPLY_FX.auraAlpha * (0.7 + 0.3 * k));
      }
      v.label.setPosition(pose.x, pose.y + (v.labelDy ?? 0));
      // 화면에 들어온 마디만 맞을 수 있다
      const r = v.radius;
      if (pose.y > -r && pose.y < H + r && pose.x > -r && pose.x < W + r)
        this.targets.push({ x: pose.x, y: pose.y, r, view: v });
    }
    this.layoutLinks();
  }

  /** 9단계: 살아 있는 칸과 바로 앞 칸 사이에 연결고리 (멀리 떨어지면 숨김) */
  private layoutLinks(): void {
    if (!this.art?.link) return;
    const prev: (SegView | undefined)[] = [];
    const maxGap = CHAIN.spacing * 1.6;
    for (const v of this.views) {
      const t = v.train ?? 0;
      if (!v.seg.alive) {
        v.link?.setVisible(false);
        continue;
      }
      const p = prev[t];
      prev[t] = v;
      if (!v.link) continue;
      if (!p) {
        v.link.setVisible(false);
        continue;
      }
      const dx = p.sprite.x - v.sprite.x;
      const dy = p.sprite.y - v.sprite.y;
      const d = Math.hypot(dx, dy);
      if (d > maxGap || d < 1) {
        v.link.setVisible(false);
        continue;
      }
      v.link
        .setVisible(true)
        .setPosition(v.sprite.x + dx / 2, v.sprite.y + dy / 2)
        .setRotation(Math.atan2(dy, dx))
        .setDisplaySize(d, Math.min(14, v.link.height));
    }
  }

  /** 보급 상자를 부수면 카드 3장이 튀어나와 위로 날아감 */
  private supplyBurst(x: number, y: number): void {
    this.flare('glow', x, y, P.hex.supplyGlow, SUPPLY_FX.burstGlowScale, 320);
    this.flare('ring', x, y, P.hex.supplyGlow, SUPPLY_FX.burstRingScale, 380);
    P.hex.supplyCards.forEach((col, i) => {
      const a = (i - 1) * SUPPLY_FX.cardSpread;
      const card = this.add
        .rectangle(x, y, SUPPLY_FX.cardW, SUPPLY_FX.cardH, 0xffffff)
        .setStrokeStyle(5, col)
        .setDepth(460)
        .setRotation(a)
        .setScale(0.4);
      this.tweens.add({
        targets: card,
        x: x + Math.sin(a) * SUPPLY_FX.cardFly,
        y: y - Math.cos(a) * SUPPLY_FX.cardFly,
        scale: 1,
        rotation: a * 1.8,
        duration: SUPPLY_FX.cardMs,
        ease: 'Back.easeOut',
        onComplete: () =>
          this.tweens.add({ targets: card, alpha: 0, duration: 200, onComplete: () => card.destroy() }),
      });
    });
  }

  private onDestroyed(v: SegView): void {
    const { x, y } = v.sprite;
    v.sprite.setVisible(false);
    v.shadow?.setVisible(false);
    v.aura?.setVisible(false);
    v.badge?.setVisible(false);
    v.label.setVisible(false);
    if (v.seg.type === 'supply') this.supplyBurst(x, y);
    const isHead = v.seg.type === 'head' || v.seg.type === 'boss';
    // 부서지는 순간: 빛 번짐 + 충격파 고리 (머리·보스는 더 크게)
    const big = isHead ? FX.headBreakMul : 1;
    this.flare('glow', x, y, P.hex.breakGlow, FX.breakGlowScale * big, 200);
    this.flare('ring', x, y, P.hex.breakGlow, FX.breakRingScale * big, 300);
    if (isHead) this.flare('ring', x, y, P.hex.hitFlash, FX.breakRingScale * big * 0.6, 220);
    const full = isHead ? FX.headDebrisPerBreak : FX.debrisPerBreak;
    const count = this.lowSpec ? Math.max(1, Math.round(full * LOW_SPEC.debrisMul)) : full;
    playSound(isHead ? 'bigBreak' : 'break');
    for (let i = 0; i < count; i++) this.debris[i % this.debris.length].explode(1, x, y);
    if (isHead) this.cameras.main.shake(180, 0.006);
    if (this.endless) {
      this.score += v.seg.maxHp;
      this.deadSincePrune++;
    }
    if (this.raid) {
      this.deadSincePrune++;
      if (v.seg.type === 'boss' && this.state === 'playing') {
        // 그룹 보스 처치! (이번 판이 마지막 체력을 깎음)
        this.showBanner(T.raid.killedBanner, P.css.gold, 1.2);
        vibrate(HAPTICS.boss);
        this.endBattle(true);
        return;
      }
    }
    this.updateProgress();

    const r = addXp(this.xp, xpForSegment(v.seg.type));
    this.xp = r.state;
    for (let i = 0; i < r.levelsGained; i++) this.pickQueue.push('levelUp');
    if (v.seg.type === 'supply') {
      this.pickQueue.unshift('supply');
      vibrate(HAPTICS.supply);
      playSound('supply');
    }
    this.updateXpBar();
  }

  // ───────────────────────── 3장 선택 ─────────────────────────

  private openPick(): void {
    const reason = this.pickQueue.shift();
    if (!reason) return;
    if (this.raid) {
      // 레이드는 한 판 카드 선택 횟수에 상한 (호위칸이 끝없이 나와 카드만 계속 고르게 되므로)
      if (this.raidPicks >= RAID.maxPicks) {
        this.pickQueue.length = 0;
        return;
      }
      this.raidPicks++;
    }
    this.showPick(reason);
  }

  /** refreshed: 새로고침으로 다시 뽑는 중 (특별 카드 후보) */
  private showPick(reason: PickReason, refreshed = false): void {
    const favored = CARD_WEIGHT.centerFavored as readonly string[];
    const center = this.layout.kind === 'center';
    const special = reason === 'supply' || refreshed;
    const cards = drawCards(this.build, this.available, Math.random, undefined, (card) => {
      const w = cardWeapon(card);
      const base = center && w && favored.includes(w) ? CARD_WEIGHT.centerBonus : 1;
      return base * rareWeight(card, special);
    });
    if (cards.length === 0) {
      // 더 강화할 것이 없음 (레벨업은 특별 카드만 남았을 수 있어 다음 보급 상자 선택은 그대로 진행)
      if (this.pickQueue.length > 0) this.openPick();
      return;
    }
    if (this.sim) {
      this.build = applyCard(this.build, this.simChoose(cards));
      this.stats = computeStats(this.build);
      this.updateWeaponIcons();
      return;
    }
    this.state = 'picking';
    this.dragging = false;
    playSound('levelUp');
    const c = showUpgradeOverlay(this, {
      hint: this.firstRun ? T.ui.tutorialPick : undefined,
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
      refresh: {
        price: refreshPrice(this.refreshCount),
        freeLeft: freeRefreshesLeft(this.refreshCount),
        owned: getSave().goldNuts,
        onRefresh: () => {
          const cost = refreshPrice(this.refreshCount);
          let paid = false;
          updateSave((sv) => {
            const next = spendNuts(sv, cost);
            if (!next) return sv;
            paid = true;
            return next;
          });
          c.destroy(true);
          if (paid) this.refreshCount++;
          this.showPick(reason, paid || refreshed);
        },
      },
    });
  }

  // ───────────────────────── 연출 ─────────────────────────

  /** 돌진 예고 "!" 위치와 돌진 시작 흔들림 */
  private updateSurgeVisual(): void {
    const phase = this.surge.phase;
    if (phase === 'rampUp' && this.prevSurgePhase !== 'rampUp') {
      this.cameras.main.shake(120, 0.004);
      if (this.state === 'playing') playSound('surge');
    }
    this.prevSurgePhase = phase;
    const mult = this.surge.multiplier;
    const showBadge = (phase === 'rampUp' || phase === 'hold' || phase === 'rampDown') && mult > 1.05;
    this.surgeBadge.setVisible(showBadge && this.state !== 'ended');
    if (showBadge) this.surgeBadge.setText(`${T.ui.speedUp} ×${mult.toFixed(1)}`);
    const front = this.frontViews()[0];
    // 예고·가속 중에는 기관차 굴뚝에서 연기
    if (this.smoke) {
      const puff = !!front && this.state === 'playing' && (this.surge.warning || phase === 'rampUp');
      if (puff && front) this.smoke.setPosition(front.sprite.x, front.sprite.y);
      this.smoke.emitting = puff && !this.lowSpec;
    }
    if (!front || !this.surge.warning || this.state === 'ended') {
      this.surgeMark.setVisible(false);
      return;
    }
    this.surgeMark.setVisible(true).setPosition(front.sprite.x, front.sprite.y - front.radius - 34);
  }

  /** 손가락 위치 쪽으로 직접 조준. 로봇 바로 위를 누르면 방향이 흔들리므로 무시 */
  private aimAt(px: number, py: number): void {
    const dx = px - this.player.x;
    const dy = py - this.player.y;
    if (Math.hypot(dx, dy) < AIM.minFingerDist) return;
    this.manualAim = Math.atan2(dy, dx);
    this.hideTutorial();
    this.refreshAimButton();
  }

  /** 중앙형 조준 버튼: 자동 조준 ↔ 고정 조준(지금 방향 유지) */
  private createAimButton(): void {
    const w = AIM.buttonW;
    const h = AIM.buttonH;
    this.aimBtnBg = this.add.rectangle(0, 0, w, h, P.hex.button, 1).setStrokeStyle(3, P.hex.buttonEdge, 0.8);
    this.aimBtnText = this.add
      .text(0, 0, '', { fontFamily: FONT, fontSize: '24px', fontStyle: '900', color: P.css.title })
      .setOrigin(0.5);
    const btn = this.add.container(W - w / 2 - 16, H - h / 2 - 12, [this.aimBtnBg, this.aimBtnText]).setDepth(910);
    btn.setSize(w, h).setInteractive({ useHandCursor: true });
    btn.on('pointerdown', () => {
      if (this.state !== 'playing') return;
      this.manualAim = this.manualAim === null ? this.aimAngle(this.player.x, this.player.y) : null;
      this.refreshAimButton();
    });
    this.refreshAimButton();
  }

  private refreshAimButton(): void {
    const auto = this.manualAim === null;
    this.aimBtnText?.setText(auto ? T.ui.aimAuto : T.ui.aimHold);
    this.aimBtnBg?.setFillStyle(auto ? P.hex.button : P.hex.rarity.epic, 1);
  }

  /** 중앙형 조준 화살표 (직접 조준이면 진하게) */
  private updateAim(): void {
    if (this.layout.kind !== 'center') return;
    const manual = this.manualAim !== null;
    this.robots.forEach((r, i) => {
      const arrow = this.aimArrows[i];
      if (!arrow) return;
      const a = this.aimAngle(r.x, r.y);
      arrow
        .setPosition(r.x + Math.cos(a) * AIM.arrowRadius, r.y + Math.sin(a) * AIM.arrowRadius)
        .setRotation(a)
        .setVisible(this.state !== 'ended')
        .setAlpha((manual ? 1 : 0.55) * (i === 0 ? 1 : 0.6));
    });
  }

  /** 마디 색: 맞음(흰색) > 돌진(빨강, 예고 중엔 깜빡임) > 감속(하늘색) > 기본 */
  private updateTints(time: number): void {
    const fronts = this.frontViews();
    const phase = this.surge.phase;
    const surging = phase === 'rampUp' || phase === 'hold' || (this.surge.warning && Math.floor(time / 100) % 2 === 0);
    for (const v of this.views) {
      if (!v.seg.alive) continue;
      let key: TintKey = 'none';
      if (time < v.flashUntil) key = 'flash';
      else if (surging && fronts.includes(v)) key = 'danger';
      else if (v.seg.slowLeft > 0) key = 'frost';
      if (key === v.tint) continue;
      v.tint = key;
      if (key === 'flash') v.sprite.setTintFill(P.hex.hitFlash);
      else if (key === 'danger') v.sprite.setTint(P.hex.danger);
      else if (key === 'frost') v.sprite.setTint(P.hex.frostTint);
      else if (v.baseTint !== undefined) v.sprite.setTint(v.baseTint);
      else v.sprite.clearTint();
    }
  }

  private showPopup(x: number, y: number, dmg: number, crit: boolean): void {
    if (this.lowSpec && !crit && this.popupCount++ % LOW_SPEC.popupEvery !== 0) return;
    let p = this.popups.find((q) => !q.active);
    if (!p) {
      // 가장 오래된 것을 재사용
      p = this.popups.reduce((a, b) => (a.life < b.life ? a : b));
    }
    p.active = true;
    p.scale = crit ? 1.4 : 1;
    p.life = FX.damagePopupMs / 1000;
    p.text
      .setText(T.formatNumber(Math.max(1, Math.round(dmg))))
      .setColor(crit ? P.css.critText : P.css.damageText)
      .setScale((crit ? 1.4 : 1) * FX.popupPunch)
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
      // 처음 잠깐 크게 튀어나왔다가 원래 크기로
      const age = total - p.life;
      const k = Math.min(1, age / (FX.popupPunchMs / 1000));
      p.text.setScale(p.scale * (FX.popupPunch + (1 - FX.popupPunch) * k));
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

  private stageTitle(): string {
    if (this.raid) return T.raid.battleTitle(T.bossNames[this.bossWorld - 1] ?? '');
    if (this.endless) return T.ui.endlessName;
    return T.stageName(this.stage.id, this.stage.world, this.stage.indexInWorld, this.stage.isBoss);
  }

  private updateProgress(): void {
    if (this.raid) {
      const left = Math.max(0, Math.ceil(RAID.runSeconds - this.now));
      this.progressText.setText(T.raid.hud(left, T.formatNumber(Math.round(this.raidDamage))));
      return;
    }
    if (this.endless) {
      this.progressText.setText(T.ui.endlessScore(T.formatNumber(this.score)));
      return;
    }
    const destroyed = this.destroyedTotal();
    const total = this.segmentTotal();
    this.progressText.setText(`${Math.floor((destroyed / total) * 100)}%`);
    this.progressBar.width = Math.max(1, (BAR_W * destroyed) / total);
  }

  private updateXpBar(): void {
    this.xpBar.width = Math.max(1, (W * this.xp.xp) / xpToNext(this.xp.level));
    this.levelText.setText(`${T.ui.level} ${this.xp.level}`);
  }

  // ───────────────────────── 오버레이 ─────────────────────────

  private closeOverlay(): void {
    this.overlay?.destroy(true);
    this.overlay = undefined;
  }

  private makeOverlay(panelH: number): Phaser.GameObjects.Container {
    this.closeOverlay();
    const dim = this.add.rectangle(0, 0, W, H, P.hex.overlay, 0.6).setOrigin(0, 0);
    const panel = addPanel(this, W / 2, H / 2, 560, panelH, { solid: true, fillAlpha: 0.96, stroke: 4, edgeAlpha: 0.7 });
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
    const skin = buttonSkin(this, P.hex.button, 230, 86);
    const bg = skin ?? this.add.rectangle(0, 0, 230, 86, P.hex.button, 1).setStrokeStyle(4, P.hex.buttonEdge, 0.9);
    const t = this.add
      .text(0, 0, label, {
        fontFamily: FONT,
        fontSize: '30px',
        fontStyle: '800',
        color: P.css.title,
        stroke: P.css.numberStroke,
        strokeThickness: skin ? 5 : 0,
      })
      .setOrigin(0.5);
    const btn = this.add.container(x, y, [bg, t]).setSize(230, 86).setInteractive({ useHandCursor: true });
    btn.on('pointerdown', () => btn.setScale(0.95));
    btn.on('pointerout', () => btn.setScale(1));
    btn.on('pointerup', () => {
      btn.setScale(1);
      playSound('button');
      onTap();
    });
    c.add(btn);
  }

  /** 제목을 5번 빠르게 누르면 개발자 메뉴 */
  private makeDevTrigger(title: Phaser.GameObjects.Text, inBattle: boolean): void {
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
      onStart: (stage) => this.restart(stage),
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
          this.chainOf(v).damage(v.seg, Number.MAX_SAFE_INTEGER);
          v.sprite.setVisible(false);
          v.shadow?.setVisible(false);
          v.aura?.setVisible(false);
          v.badge?.setVisible(false);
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
    const c = this.makeOverlay(420);
    const top = H / 2 - 210;
    const title = this.addText(c, top + 70, T.gameTitle, 64, P.css.title, '900');
    this.makeDevTrigger(title, false);
    this.addText(
      c,
      top + 145,
      this.stageTitle(),
      32,
      P.css.hudText,
    );
    this.addText(c, top + 200, this.raid ? T.raid.story(RAID.runSeconds) : T.ui.story, 26, P.css.gold, '800');
    this.addText(c, top + 252, this.layout.kind === 'bottom' ? T.ui.dragHint : T.ui.autoAimHint, 24, P.css.subText, '700');
    const tap = this.addText(c, top + 340, T.ui.tapToStart, 32, P.css.good, '800');
    this.tweens.add({ targets: tap, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });
  }

  private showPauseOverlay(auto: boolean): void {
    const c = this.makeOverlay(520);
    const top = H / 2 - 260;
    const title = this.addText(c, top + 80, auto ? T.ui.autoPaused : T.ui.paused, 48, P.css.title, '900');
    this.makeDevTrigger(title, true);
    this.addText(c, top + 160, T.ui.tapToResume, 28, P.css.subText, '700');
    this.addButton(c, W / 2, top + 280, T.ui.resume, () => this.resume());
    if (this.raid) {
      // 레이드는 다시 하기가 없다 (도전 횟수). 그만하면 지금까지 피해를 기록
      this.addButton(c, W / 2, top + 400, T.raid.stop, () => {
        if (this.state !== 'paused') return;
        this.closeOverlay();
        this.endBattle(false);
      });
      return;
    }
    this.addButton(c, W / 2 - 125, top + 400, T.ui.retry, () => this.restart());
    this.addButton(c, W / 2 + 125, top + 400, T.ui.lobby, () => this.goToLobby());
  }
}

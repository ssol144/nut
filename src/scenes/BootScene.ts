/**
 * 테마의 그리기 함수로 텍스처를 한 번 만들어 둔다.
 */
import Phaser from 'phaser';
import { MAX_WEAPONS, SCREEN, STAGE_FORMULA } from '../config/balance';
import { ALL_WEAPONS, type WeaponId } from '../config/weapons';
import { maxPlayableStage } from '../core/save';
import { initAuth, isGuest } from '../online/auth';
import { isOnlineConfigured } from '../online/firebase';
import { getSave } from '../platform/storage';
import { routeAfterLogin } from './ProfileScene';
import { theme, TEX } from '../themes';
import type { G, Size, StageLook } from '../themes/types';

/** 주소 끝에 #stage5 처럼 붙이면 로비를 건너뛰고 그 스테이지로 바로 시작 (테스트용). 없으면 0 */
/**
 * 개발용 자동 전투 (난이도 측정): #sim=38,lv=10,spd=8  (무한 모드: #sim=endless,lv=16, 레이드 90초 피해: #sim=raid,st=20,lv=7)
 * 화면 없이 돌리는 대신 실제 전투를 자동으로 빠르게 진행하고 결과를 window.__sim 에 남긴다.
 */
export interface SimOptions {
  stage: number;
  cardLevel: number;
  speed: number;
  hpGrowth?: number;
  /** 체력 전체 배수 (hm=) */
  hpMul?: number;
  perIndexHp?: number;
  endless?: boolean;
  /** 무한 모드 체력 증가율 시험값 (eg=1.3) */
  endlessGrowth?: number;
  /** 무한 모드 시작 칸 체력 배수 시험값 (em=1.5) */
  endlessHpMul?: number;
  /** 레이드 레벨 (st=) */
  raidLevel?: number;
  /** 처음부터 장착할 무기 (w=blade+gacha). 무기 시험·밸런스 측정용 */
  weapons?: WeaponId[];
}
export function simFromHash(): SimOptions | null {
  const h = window.location.hash;
  if (!h.startsWith('#sim=')) return null;
  const kv: Record<string, string> = {};
  h.slice(1).split(',').forEach((part) => {
    const [k, v] = part.split('=');
    kv[k] = v;
  });
  const endless = kv.sim === 'endless';
  const raidLevel = kv.sim === 'raid' ? Number(kv.st ?? 1) : undefined;
  const stage = endless ? STAGE_FORMULA.stagesPerWorld * STAGE_FORMULA.worlds : raidLevel ?? Number(kv.sim);
  if (!(stage >= 1)) return null;
  return {
    endless,
    endlessGrowth: kv.eg ? Number(kv.eg) : undefined,
    endlessHpMul: kv.em ? Number(kv.em) : undefined,
    raidLevel,
    stage,
    cardLevel: Number(kv.lv ?? 1),
    speed: Number(kv.spd ?? 8),
    hpGrowth: kv.hp ? Number(kv.hp) : undefined,
    perIndexHp: kv.pi ? Number(kv.pi) : undefined,
    hpMul: kv.hm ? Number(kv.hm) : undefined,
    weapons: kv.w
      ? kv.w
          .split('+')
          .filter((x): x is WeaponId => (ALL_WEAPONS as readonly string[]).includes(x) && x !== 'laser')
          .slice(0, MAX_WEAPONS - 1)
      : undefined,
  };
}

export function stageFromHash(): number {
  const m = /^#stage(\d+)$/.exec(window.location.hash);
  const n = m ? Number(m[1]) : 0;
  return Number.isInteger(n) && n >= 1 && n <= STAGE_FORMULA.stagesPerWorld * STAGE_FORMULA.worlds ? n : 0;
}

/** 월드별 배경·보스 텍스처를 없을 때만 만든다 (월드가 바뀔 때 전투 화면에서도 부름) */
export function ensureWorldTextures(scene: Phaser.Scene, world: number): void {
  if (!scene.textures.exists(TEX.boss(world))) {
    const g = scene.add.graphics();
    const size = theme.drawBoss(g, world);
    g.generateTexture(TEX.boss(world), Math.ceil(size.w), Math.ceil(size.h));
    g.destroy();
  }
  if (!scene.textures.exists(TEX.background(world))) {
    const bg = scene.add.graphics();
    theme.drawBackground(bg, SCREEN.width, SCREEN.height, world);
    bg.generateTexture(TEX.background(world), SCREEN.width, SCREEN.height);
    bg.destroy();
  }
}

/** 스테이지별 열차(머리·화물칸) 텍스처를 없을 때만 만든다 */
export function ensureStageTextures(scene: Phaser.Scene, look: StageLook): void {
  const make = (key: string, draw: (g: G) => Size) => {
    if (scene.textures.exists(key)) return;
    const g = scene.add.graphics();
    const size = draw(g);
    g.generateTexture(key, Math.ceil(size.w), Math.ceil(size.h));
    g.destroy();
  };
  make(TEX.head(look.key), (g) => theme.drawHead(g, look));
  for (let k = 0; k < look.carKinds; k++) make(TEX.segment(look.key, k), (g) => theme.drawSegment(g, look, k));
}

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  /** 9단계: 사용자가 준 그림 파일을 먼저 불러온다 */
  preload(): void {
    const imgs = theme.images?.() ?? {};
    for (const [key, url] of Object.entries(imgs)) this.load.image(key, url);
  }

  create(): void {
    const hashStage = stageFromHash();
    const save = getSave();
    const stage = hashStage || maxPlayableStage(save);
    const world = Math.ceil(stage / STAGE_FORMULA.stagesPerWorld);
    const make = (key: string, draw: (g: G) => Size) => {
      if (this.textures.exists(key)) return;
      const g = this.add.graphics();
      const size = draw(g);
      g.generateTexture(key, Math.ceil(size.w), Math.ceil(size.h));
      g.destroy();
    };

    make(TEX.player, (g) => theme.drawPlayer(g));
    make(TEX.supply, (g) => theme.drawSupply(g));
    make(TEX.supplyBow, (g) => theme.drawSupplyBow(g));
    make(TEX.warehouse, (g) => theme.drawWarehouse(g));
    make(TEX.nutPile, (g) => theme.drawNutPile(g));
    for (const w of ALL_WEAPONS) {
      make(TEX.projectile(w), (g) => theme.drawProjectile(g, w));
      make(TEX.icon(w), (g) => theme.drawIcon(g, w));
    }
    const icons = ['pause', 'common.attack', 'common.rate', 'common.crit', 'goldNut', 'seed', 'coin', 'chest', 'chestOpen', 'lock', 'smoke', 'aimArrow', 'capsule', 'gear', 'check', 'hand'];
    for (const tab of ['shop', 'cards', 'battle', 'quest', 'ranking']) icons.push(`tab.${tab}`);
    for (const id of icons) {
      make(TEX.icon(id), (g) => theme.drawIcon(g, id));
    }
    for (let k = 0; k < theme.debrisKinds; k++) make(TEX.debris(k), (g) => theme.drawDebris(g, k));
    for (const id of theme.fxKinds) make(TEX.fx(id), (g) => theme.drawFx(g, id));

    ensureWorldTextures(this, world);

    const sim = simFromHash();
    if (sim) {
      ensureWorldTextures(this, Math.ceil(sim.stage / STAGE_FORMULA.stagesPerWorld));
      this.scene.start('Battle', { stage: sim.stage, sim, endless: sim.endless });
    } else if (window.location.hash === '#gallery') this.scene.start('Gallery', { world: 1 });
    else if (window.location.hash.startsWith('#appicon')) this.scene.start('AppIcon');
    else if (hashStage) this.scene.start('Battle', { stage });
    else if (!isOnlineConfigured()) this.scene.start('Lobby', { stage });
    else {
      // 이전 로그인 상태를 되살린 뒤 (최대 4초) 로그인 화면 또는 로비로
      void initAuth().then((acc) => {
        // 로비 선택 스테이지는 기록을 맞춘 뒤 로비가 직접 정한다
        if (acc) void routeAfterLogin(this, 'Lobby', {});
        else if (isGuest()) this.scene.start('Lobby', { stage });
        else this.scene.start('Login', { next: 'Lobby', nextData: {} });
      });
    }
  }
}

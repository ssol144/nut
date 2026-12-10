/**
 * 테마의 그리기 함수로 텍스처를 한 번 만들어 둔다.
 */
import Phaser from 'phaser';
import { SCREEN, STAGE_FORMULA } from '../config/balance';
import { FIRST_WAVE_WEAPONS } from '../config/weapons';
import { maxPlayableStage } from '../core/save';
import { getSave } from '../platform/storage';
import { theme, TEX } from '../themes';
import type { G, Size } from '../themes/types';

/** 주소 끝에 #stage5 처럼 붙이면 로비를 건너뛰고 그 스테이지로 바로 시작 (테스트용). 없으면 0 */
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

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const hashStage = stageFromHash();
    const save = getSave();
    const stage = hashStage || maxPlayableStage(save);
    const world = Math.ceil(stage / STAGE_FORMULA.stagesPerWorld);
    const make = (key: string, draw: (g: G) => Size) => {
      const g = this.add.graphics();
      const size = draw(g);
      g.generateTexture(key, Math.ceil(size.w), Math.ceil(size.h));
      g.destroy();
    };

    make(TEX.player, (g) => theme.drawPlayer(g));
    make(TEX.segment(0), (g) => theme.drawSegment(g, 'normal', 0));
    make(TEX.segment(1), (g) => theme.drawSegment(g, 'normal', 1));
    make(TEX.supply, (g) => theme.drawSegment(g, 'supply', 0));
    make(TEX.head, (g) => theme.drawHead(g));
    for (const w of FIRST_WAVE_WEAPONS) {
      make(TEX.projectile(w), (g) => theme.drawProjectile(g, w));
      make(TEX.icon(w), (g) => theme.drawIcon(g, w));
    }
    const icons = ['pause', 'common.attack', 'common.rate', 'common.crit', 'goldNut', 'coin', 'chest', 'chestOpen', 'lock'];
    for (const tab of ['shop', 'cards', 'battle', 'quest', 'ranking']) icons.push(`tab.${tab}`);
    for (const id of icons) {
      make(TEX.icon(id), (g) => theme.drawIcon(g, id));
    }
    for (let k = 0; k < theme.debrisKinds; k++) make(TEX.debris(k), (g) => theme.drawDebris(g, k));

    ensureWorldTextures(this, world);

    if (hashStage) this.scene.start('Battle', { stage });
    else this.scene.start('Lobby', { stage });
  }
}

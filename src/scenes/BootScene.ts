/**
 * 테마의 그리기 함수로 텍스처를 한 번 만들어 둔다.
 */
import Phaser from 'phaser';
import { SCREEN, STAGE_FORMULA } from '../config/balance';
import { theme, TEX } from '../themes';
import type { G, Size } from '../themes/types';

/** 시제품 테스트용: 주소 끝에 #stage5 처럼 붙이면 그 스테이지로 시작 (2단계에서 개발자 메뉴로 대체) */
function stageFromHash(): number {
  const m = /^#stage(\d+)$/.exec(window.location.hash);
  const n = m ? Number(m[1]) : 1;
  return Number.isInteger(n) && n >= 1 && n <= STAGE_FORMULA.stagesPerWorld * STAGE_FORMULA.worlds ? n : 1;
}

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const stage = stageFromHash();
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
    make(TEX.boss(world), (g) => theme.drawBoss(g, world));
    make(TEX.projectile('laser'), (g) => theme.drawProjectile(g, 'laser'));
    make(TEX.icon('pause'), (g) => theme.drawIcon(g, 'pause'));
    for (let k = 0; k < theme.debrisKinds; k++) make(TEX.debris(k), (g) => theme.drawDebris(g, k));

    const bg = this.add.graphics();
    theme.drawBackground(bg, SCREEN.width, SCREEN.height, world);
    bg.generateTexture(TEX.background(world), SCREEN.width, SCREEN.height);
    bg.destroy();

    this.scene.start('Battle', { stage });
  }
}

/**
 * 개발용 열차 도감 (주소 끝에 #gallery). 스테이지별 기관차·화물칸 조합과 보스 5종을 한 화면에 보여준다.
 * 화면을 누르면 다음 월드로 넘어간다.
 */
import Phaser from 'phaser';
import { SCREEN, STAGE_FORMULA } from '../config/balance';
import { buildStage } from '../config/stages';
import { theme, TEX } from '../themes';
import { ensureStageTextures, ensureWorldTextures } from './BootScene';
import { FONT } from './ui';

const W = SCREEN.width;
const P = theme.palette;

export class GalleryScene extends Phaser.Scene {
  private world = 1;

  constructor() {
    super('Gallery');
  }

  init(data: { world?: number }): void {
    this.world = data.world ?? 1;
  }

  create(): void {
    ensureWorldTextures(this, this.world);
    this.add.image(0, 0, TEX.background(this.world)).setOrigin(0, 0);
    this.add
      .text(W / 2, 40, `${theme.text.worldNames[this.world - 1]} (${this.world})`, {
        fontFamily: FONT,
        fontSize: '30px',
        fontStyle: '900',
        color: P.css.title,
      })
      .setOrigin(0.5);
    const per = STAGE_FORMULA.stagesPerWorld;
    for (let i = 1; i <= per; i++) {
      const id = (this.world - 1) * per + i;
      const st = buildStage(id);
      const y = 70 + i * 112;
      this.add.text(16, y, `${st.world}-${i}`, { fontFamily: FONT, fontSize: '22px', fontStyle: '800', color: P.css.subText }).setOrigin(0, 0.5);
      const look = theme.stageLook(id, st.world, i);
      ensureStageTextures(this, look);
      // 꼬리 → 머리 순서로 오른쪽을 향해 배치
      let x = W - 70;
      if (st.isBoss) {
        this.add.image(x - 10, y, TEX.boss(st.world));
        x -= 120;
      } else {
        this.add.image(x, y, TEX.head(look.key));
        x -= 84;
      }
      for (let k = 0; k < 8; k++) {
        const idx = look.pattern[k % look.pattern.length];
        this.add.image(x, y, k === 4 ? TEX.supply : TEX.segment(look.key, idx));
        x -= 56;
      }
    }
    this.input.once('pointerup', () => this.scene.restart({ world: (this.world % STAGE_FORMULA.worlds) + 1 }));
  }
}

/**
 * 개발자 메뉴 (14장). 타이틀을 5번 누르면 열린다.
 * 코인·황금 너트 지급, 하루/주 넘기기, 데이터 초기화는 경제·저장이 생기는 3단계에서 추가한다.
 */
import Phaser from 'phaser';
import { SCREEN, STAGE_FORMULA } from '../config/balance';
import { theme } from '../themes';
import { devState } from './battle/devState';
import { FONT } from './ui';

const W = SCREEN.width;
const H = SCREEN.height;
const T = theme.text;
const P = theme.palette;
const MAX_STAGE = STAGE_FORMULA.stagesPerWorld * STAGE_FORMULA.worlds;

export interface DevMenuOptions {
  stage: number;
  /** 전투 중(일시정지)에 열었는지. 즉시 레벨업 등은 전투 중에만 의미가 있다 */
  inBattle: boolean;
  onStart: (stage: number) => void;
  onLevelUp: () => void;
  onSurge: () => void;
  onKillAll: () => void;
  onClose: () => void;
  onToggle: () => void;
}

function button(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  label: string,
  onTap: () => void,
): Phaser.GameObjects.Container {
  const bg = scene.add.rectangle(0, 0, w, 72, P.hex.button, 1).setStrokeStyle(3, P.hex.buttonEdge, 0.8);
  const t = scene.add
    .text(0, 0, label, { fontFamily: FONT, fontSize: '26px', fontStyle: '800', color: P.css.title })
    .setOrigin(0.5);
  const c = scene.add.container(x, y, [bg, t]).setSize(w, 72).setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => c.setScale(0.95));
  c.on('pointerout', () => c.setScale(1));
  c.on('pointerup', () => {
    c.setScale(1);
    onTap();
  });
  return c;
}

export function showDevMenu(scene: Phaser.Scene, o: DevMenuOptions): Phaser.GameObjects.Container {
  const c = scene.add.container(0, 0).setDepth(1300);
  const dim = scene.add.rectangle(0, 0, W, H, P.hex.overlay, 0.8).setOrigin(0, 0).setInteractive();
  const panel = scene.add.rectangle(W / 2, H / 2, 620, 900, P.hex.panel, 1).setStrokeStyle(4, P.hex.warning, 0.8);
  c.add([dim, panel]);

  const top = H / 2 - 450;
  c.add(
    scene.add
      .text(W / 2, top + 60, T.dev.title, { fontFamily: FONT, fontSize: '40px', fontStyle: '900', color: P.css.danger })
      .setOrigin(0.5),
  );

  // 스테이지 선택
  let stage = o.stage;
  const stageText = scene.add
    .text(W / 2, top + 150, '', { fontFamily: FONT, fontSize: '34px', fontStyle: '900', color: P.css.title })
    .setOrigin(0.5);
  const refresh = () => stageText.setText(`${T.dev.stage} ${stage}`);
  refresh();
  c.add(stageText);
  const step = (d: number) => () => {
    stage = Phaser.Math.Clamp(stage + d, 1, MAX_STAGE);
    refresh();
  };
  c.add([
    button(scene, W / 2 - 225, top + 235, 120, '−10', step(-10)),
    button(scene, W / 2 - 80, top + 235, 120, '−1', step(-1)),
    button(scene, W / 2 + 80, top + 235, 120, '+1', step(1)),
    button(scene, W / 2 + 225, top + 235, 120, '+10', step(10)),
    button(scene, W / 2, top + 325, 520, T.dev.start, () => o.onStart(stage)),
  ]);

  const onOff = (v: boolean) => (v ? T.dev.on : T.dev.off);
  const inv = button(scene, W / 2, top + 435, 520, '', () => {
    devState.invincible = !devState.invincible;
    invLabel();
    o.onToggle();
  });
  const invLabel = () => (inv.list[1] as Phaser.GameObjects.Text).setText(`${T.dev.invincible}: ${onOff(devState.invincible)}`);
  invLabel();
  const fps = button(scene, W / 2, top + 520, 520, '', () => {
    devState.showFps = !devState.showFps;
    fpsLabel();
    o.onToggle();
  });
  const fpsLabel = () => (fps.list[1] as Phaser.GameObjects.Text).setText(`${T.dev.fps}: ${onOff(devState.showFps)}`);
  fpsLabel();
  c.add([inv, fps]);

  if (o.inBattle) {
    c.add([
      button(scene, W / 2 - 135, top + 625, 250, T.dev.levelUp, o.onLevelUp),
      button(scene, W / 2 + 135, top + 625, 250, T.dev.surge, o.onSurge),
      button(scene, W / 2, top + 710, 520, T.dev.killAll, o.onKillAll),
    ]);
  }
  c.add(button(scene, W / 2, top + 820, 520, T.dev.close, o.onClose));
  return c;
}

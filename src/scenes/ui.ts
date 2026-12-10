/** 화면 공통: 글꼴, 버튼, 글자 */
import Phaser from 'phaser';
import { theme } from '../themes';

/** 시스템 글꼴만 사용, 외부 파일 없음 */
export const FONT = '"Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", system-ui, sans-serif';

const P = theme.palette;

export interface ButtonOpts {
  w?: number;
  h?: number;
  size?: number;
  fill?: number;
  edge?: number;
  color?: string;
}

/** 누르면 살짝 작아지는 버튼. 손을 뗄 때 실행 */
export function makeButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onTap: () => void,
  o: ButtonOpts = {},
): Phaser.GameObjects.Container {
  const w = o.w ?? 230;
  const h = o.h ?? 86;
  const bg = scene.add.rectangle(0, 0, w, h, o.fill ?? P.hex.button, 1).setStrokeStyle(4, o.edge ?? P.hex.buttonEdge, 0.9);
  const t = scene.add
    .text(0, 0, label, { fontFamily: FONT, fontSize: `${o.size ?? 30}px`, fontStyle: '800', color: o.color ?? P.css.title })
    .setOrigin(0.5);
  const btn = scene.add.container(x, y, [bg, t]).setSize(w, h).setInteractive({ useHandCursor: true });
  btn.on('pointerdown', () => btn.setScale(0.95));
  btn.on('pointerout', () => btn.setScale(1));
  btn.on('pointerup', () => {
    btn.setScale(1);
    onTap();
  });
  return btn;
}

export function buttonLabel(btn: Phaser.GameObjects.Container): Phaser.GameObjects.Text {
  return btn.list[1] as Phaser.GameObjects.Text;
}

export function makeText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  s: string,
  size: number,
  color: string,
  weight = '800',
  stroke = size >= 40,
): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, s, {
      fontFamily: FONT,
      fontSize: `${size}px`,
      fontStyle: weight,
      color,
      align: 'center',
      stroke: P.css.numberStroke,
      strokeThickness: stroke ? Math.max(4, Math.round(size / 7)) : 0,
    })
    .setOrigin(0.5);
}

/** 화면 가운데 잠깐 떴다 사라지는 안내 */
export function toast(scene: Phaser.Scene, s: string, y = scene.scale.height * 0.5): void {
  const t = makeText(scene, scene.scale.width / 2, y, s, 30, P.css.title, '800', true).setDepth(2000);
  scene.tweens.add({ targets: t, y: y - 40, alpha: 0, delay: 700, duration: 500, onComplete: () => t.destroy() });
}

/** 같은 물체를 짧은 시간에 5번 누르면 실행 (개발자 메뉴 입구) */
export function onFiveTaps(scene: Phaser.Scene, obj: Phaser.GameObjects.GameObject, fn: () => void): void {
  let taps: number[] = [];
  obj.setInteractive();
  obj.on('pointerdown', () => {
    const t = scene.time.now;
    taps = taps.filter((x) => t - x < 2000);
    taps.push(t);
    if (taps.length >= 5) {
      taps = [];
      fn();
    }
  });
}

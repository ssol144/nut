/**
 * 개발용 앱 아이콘 내보내기 (주소 끝에 #appicon, 5-3).
 * 테마의 아이콘 그림을 큰 PNG(base64)로 만들어 window.__appIcon 에 남기고 화면에 미리 보여준다.
 * scripts/make-app-icons.mjs 가 이 값을 읽어 안드로이드·웹 아이콘 파일을 만든다.
 */
import Phaser from 'phaser';
import { SCREEN } from '../config/balance';
import { theme } from '../themes';

const SIZE = 1024;

export class AppIconScene extends Phaser.Scene {
  constructor() {
    super('AppIcon');
  }

  create(): void {
    // #appicon=2 처럼 번호를 붙이면 그 시안 (없으면 확정 시안)
    const m = /^#appicon=(\d+)$/.exec(window.location.hash);
    const variant = m ? Number(m[1]) : undefined;
    const bg = this.add.graphics();
    theme.drawAppIconBackground(bg, SIZE, variant);
    bg.generateTexture('appicon-bg', SIZE, SIZE);
    bg.destroy();
    const fg = this.add.graphics();
    theme.drawAppIconForeground(fg, SIZE, variant);
    fg.generateTexture('appicon-fg', SIZE, SIZE);
    fg.destroy();

    (window as unknown as { __appIcon: unknown }).__appIcon = {
      size: SIZE,
      bgColor: theme.appIconBg(variant),
      bg: this.textures.getBase64('appicon-bg'),
      fg: this.textures.getBase64('appicon-fg'),
    };

    // 미리보기: 적응형 아이콘처럼 원으로 자른 모습
    const s = 0.5;
    const x = SCREEN.width / 2;
    const y = SCREEN.height / 2;
    this.add.image(x, y, 'appicon-bg').setScale(s);
    this.add.image(x, y, 'appicon-fg').setScale(s);
    const mask = this.make.graphics({}, false).fillCircle(x, y, (SIZE * s * 0.92) / 2);
    this.cameras.main.setBackgroundColor(theme.appIconBg(variant));
    this.children.list.forEach((o) => (o as Phaser.GameObjects.Image).setMask(mask.createGeometryMask()));
  }
}

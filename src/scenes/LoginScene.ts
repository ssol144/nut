/**
 * 로그인 화면 (4장, 12-1장): Google로 로그인 / 로그인 없이 하기.
 * Firebase 설정이 없거나, 이미 로그인했거나, "로그인 없이 하기"를 고른 적이 있으면 Boot에서 건너뛴다.
 */
import { playMusic } from '../platform/music';
import Phaser from 'phaser';
import { SCREEN } from '../config/balance';
import { setGuest, signInWithGoogle } from '../online/auth';
import { theme, TEX } from '../themes';
import { ensureWorldTextures } from './BootScene';
import { routeAfterLogin } from './ProfileScene';
import { buttonLabel, FONT, makeButton, makeText, toast, addBackground } from './ui';

const W = SCREEN.width;
const H = SCREEN.height;
const T = theme.text;
const P = theme.palette;

export class LoginScene extends Phaser.Scene {
  private next: { scene: string; data?: object } = { scene: 'Lobby' };
  private busy = false;

  constructor() {
    super('Login');
  }

  init(data: { next?: string; nextData?: object }): void {
    this.next = { scene: data.next ?? 'Lobby', data: data.nextData };
    this.busy = false;
  }

  create(): void {
    playMusic('menu');
    ensureWorldTextures(this, 1);
    addBackground(this);
    this.add.rectangle(0, 0, W, H, P.hex.overlay, 0.45).setOrigin(0, 0);
    makeText(this, W / 2, 330, T.gameTitle, 84, P.css.title, '900');
    this.add.image(W / 2, 520, TEX.player).setScale(1.6);
    this.add
      .text(W / 2, 700, T.login.subtitle, {
        fontFamily: FONT,
        fontSize: '28px',
        fontStyle: '800',
        color: P.css.subText,
        align: 'center',
        wordWrap: { width: 600, useAdvancedWrap: true },
      })
      .setOrigin(0.5);

    const google = makeButton(this, W / 2, 840, T.login.google, () => void this.login(google), {
      w: 480,
      h: 104,
      size: 34,
      fill: P.hex.rarity.epic,
      edge: 0xffffff,
    });
    makeButton(this, W / 2, 980, T.login.guest, () => {
      if (this.busy) return;
      setGuest(true);
      this.go();
    }, { w: 480, h: 90, size: 30 });
    makeText(this, W / 2, 1060, T.login.guestDesc, 22, P.css.subText, '700', false);
  }

  private async login(btn: Phaser.GameObjects.Container): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const label = buttonLabel(btn);
    label.setText(T.login.working);
    try {
      const acc = await signInWithGoogle();
      if (acc) await routeAfterLogin(this, this.next.scene, this.next.data);
      // acc가 null이면 페이지 이동 방식으로 넘어간 것 (돌아오면 Boot가 처리)
    } catch (e) {
      const code = (e as { code?: string }).code ?? '';
      const cancelled = code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request';
      // 실패 원인을 짧게 같이 보여줌 (앱에서 설정 문제를 찾기 위해)
      const detail = (code || String((e as { message?: string }).message ?? '')).slice(0, 40);
      toast(this, cancelled ? T.login.cancelled : detail ? `${T.login.failed}\n(${detail})` : T.login.failed, undefined, 4000);
      console.warn('login failed', code, e);
    } finally {
      if (this.scene.isActive()) label.setText(T.login.google);
      this.busy = false;
    }
  }

  private go(): void {
    this.scene.start(this.next.scene, this.next.data);
  }
}

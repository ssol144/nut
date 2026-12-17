/**
 * 설정 화면 (4장): 효과음, 진동, 저사양 모드, 백업 코드(복사·복원), 버전.
 * 계정(닉네임·로그인·로그아웃)과 친구 그룹 줄은 Firebase 설정이 있을 때만 보인다.
 */
import Phaser from 'phaser';
import { ONLINE, SCREEN } from '../config/balance';
import { APP_VERSION } from '../config/version';
import { decodeBackup, encodeBackup } from '../core/backup';
import type { SaveData } from '../core/save';
import { currentAccount, setGuest, signOutAccount } from '../online/auth';
import { flush, stopCloudSave } from '../online/cloudSave';
import { isOnlineConfigured } from '../online/firebase';
import { clearRankingCache } from '../online/leaderboard';
import { cachedGroupInfo, cachedProfile, clearProfileCache, loadGroup } from '../online/groups';
import { getSave, setSave, updateSave } from '../platform/storage';
import { theme, TEX } from '../themes';
import { ensureWorldTextures } from './BootScene';
import { showTextDialog } from './textDialog';
import { buttonLabel, FONT, makeButton, makeText, toast } from './ui';

const W = SCREEN.width;
const H = SCREEN.height;
const T = theme.text;
const P = theme.palette;

type ToggleKey = 'sound' | 'vibration' | 'lowSpec';

export class SettingsScene extends Phaser.Scene {
  private back = 'Lobby';
  private busy = false;
  private confirm?: Phaser.GameObjects.Container;

  constructor() {
    super('Settings');
  }

  init(data: { back?: string }): void {
    this.back = data.back ?? 'Lobby';
    this.busy = false;
    this.confirm = undefined;
  }

  create(): void {
    ensureWorldTextures(this, 1);
    this.add.image(0, 0, TEX.background(1)).setOrigin(0, 0);
    this.add.rectangle(0, 0, W, H, P.hex.overlay, 0.55).setOrigin(0, 0);
    makeText(this, W / 2, 110, T.settings.title, 52, P.css.title, '900');

    this.toggleRow(205, 'sound', T.settings.sound);
    this.toggleRow(305, 'vibration', T.settings.vibration);
    this.toggleRow(405, 'lowSpec', T.settings.lowSpec, T.settings.lowSpecDesc);

    // 백업 코드
    this.add.rectangle(W / 2, 590, 640, 250, P.hex.panel, 0.95).setStrokeStyle(3, P.hex.panelEdge, 1);
    makeText(this, W / 2, 498, T.settings.backup, 30, P.css.title, '900', false);
    this.add
      .text(W / 2, 556, T.settings.backupDesc, {
        fontFamily: FONT,
        fontSize: '21px',
        fontStyle: '700',
        color: P.css.subText,
        align: 'center',
        wordWrap: { width: 580, useAdvancedWrap: true },
      })
      .setOrigin(0.5);
    makeButton(this, W / 2 - 150, 652, T.settings.copyCode, () => void this.copyCode(), { w: 270, h: 76, size: 28 });
    makeButton(this, W / 2 + 150, 652, T.settings.restore, () => void this.restore(), { w: 270, h: 76, size: 28 });

    if (isOnlineConfigured()) {
      this.accountRow(790);
      if (currentAccount()) this.groupRow(900);
    }

    makeButton(this, W / 2, 1060, T.settings.close, () => this.scene.start(this.back), { w: 420, h: 96, size: 34 });
    makeText(this, W / 2, 1200, T.settings.version(APP_VERSION), 22, P.css.subText, '700', false);
  }

  /** 계정: 닉네임(또는 로그인 안 함) + 변경·로그아웃 / 로그인 */
  private accountRow(y: number): void {
    this.add.rectangle(W / 2, y, 640, 100, P.hex.panel, 0.95).setStrokeStyle(3, P.hex.panelEdge, 1);
    const acc = currentAccount();
    const nick = cachedProfile()?.nickname;
    makeText(this, W / 2 - 296, y - 20, T.settings.account, 22, P.css.subText, '800', false).setOrigin(0, 0.5);
    makeText(this, W / 2 - 296, y + 18, acc ? nick || T.settings.loggedInAs(acc.name) : T.settings.guest, 24, P.css.title, '800', false).setOrigin(0, 0.5);
    if (acc) {
      makeButton(this, W / 2 + 120, y, T.settings.change, () => this.scene.start('Profile', { mode: 'nickname', nextData: { back: this.back } }), { w: 110, h: 64, size: 24 });
      makeButton(this, W / 2 + 245, y, T.settings.logout, () => void this.toggleLogin(), { w: 130, h: 64, size: 24 });
    } else {
      makeButton(this, W / 2 + 230, y, T.settings.login, () => void this.toggleLogin(), { w: 140, h: 64, size: 26 });
    }
  }

  /** 친구 그룹: 코드·인원 + 보기 / 그룹 없음 + 참가 */
  private groupRow(y: number): void {
    this.add.rectangle(W / 2, y, 640, 100, P.hex.panel, 0.95).setStrokeStyle(3, P.hex.panelEdge, 1);
    makeText(this, W / 2 - 296, y - 20, T.settings.group, 22, P.css.subText, '800', false).setOrigin(0, 0.5);
    const p = cachedProfile();
    const g = cachedGroupInfo();
    const line = !p ? T.settings.offline : p.groupId && g ? T.settings.groupOf(g.code, g.memberUids.length) : T.settings.groupNone;
    const txt = makeText(this, W / 2 - 296, y + 18, line, 24, P.css.title, '800', false).setOrigin(0, 0.5);
    // 최신 인원으로 다시 읽기
    if (p?.groupId) {
      void loadGroup(p.groupId)
        .then((fresh) => {
          if (fresh && txt.active) txt.setText(T.settings.groupOf(fresh.code, fresh.memberUids.length));
        })
        .catch(() => null);
    }
    // 8-3 전체 그룹: 이미 들어가 있으면 버튼 없음
    if (p && p.groupId !== ONLINE.globalGroupId) {
      makeButton(this, W / 2 + 230, y, T.settings.groupJoin, () => {
        if (p.nickname) this.scene.start('Profile', { mode: 'group', nextData: { back: this.back } });
        else this.scene.start('Profile', { mode: 'setup', next: 'Settings', nextData: { back: this.back } });
      }, { w: 140, h: 64, size: 26 });
    }
  }

  private async toggleLogin(): Promise<void> {
    if (this.busy) return;
    if (currentAccount()) {
      this.busy = true;
      try {
        await flush().catch(() => null);
        stopCloudSave();
        await signOutAccount();
        clearProfileCache();
        clearRankingCache();
        setGuest(true);
        toast(this, T.settings.loggedOut);
      } finally {
        this.busy = false;
      }
      this.scene.restart({ back: this.back });
    } else {
      setGuest(false);
      this.scene.start('Login', { next: 'Settings', nextData: { back: this.back } });
    }
  }

  private toggleRow(y: number, key: ToggleKey, label: string, desc?: string): void {
    this.add.rectangle(W / 2, y, 640, 90, P.hex.panel, 0.95).setStrokeStyle(3, P.hex.panelEdge, 1);
    this.add
      .text(W / 2 - 296, desc ? y - 16 : y, label, { fontFamily: FONT, fontSize: '30px', fontStyle: '800', color: P.css.title })
      .setOrigin(0, 0.5);
    if (desc) {
      this.add
        .text(W / 2 - 296, y + 22, desc, { fontFamily: FONT, fontSize: '18px', fontStyle: '700', color: P.css.subText })
        .setOrigin(0, 0.5);
    }
    const b = makeButton(this, W / 2 + 230, y, '', () => {
      updateSave((s) => ({ ...s, settings: { ...s.settings, [key]: !s.settings[key] } }));
      paint();
    }, { w: 140, h: 64, size: 26 });
    const paint = () => {
      const on = getSave().settings[key];
      buttonLabel(b).setText(on ? T.settings.on : T.settings.off);
      (b.list[0] as Phaser.GameObjects.Rectangle).setFillStyle(on ? P.hex.rarity.common : P.hex.button, 1);
    };
    paint();
  }

  private async copyCode(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const code = await encodeBackup(getSave());
      let ok = false;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(code);
          ok = true;
        }
      } catch {
        ok = false;
      }
      if (ok) toast(this, T.settings.copied);
      else await showTextDialog({ title: T.settings.copyManual, value: code, readOnly: true, okLabel: T.settings.close });
    } finally {
      this.busy = false;
    }
  }

  private async restore(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const text = await showTextDialog({
        title: T.settings.restoreTitle,
        placeholder: T.settings.restorePlaceholder,
        okLabel: T.settings.apply,
        cancelLabel: T.settings.cancel,
      });
      if (text === null || text.trim() === '') return;
      const data = await decodeBackup(text);
      if (!data) {
        toast(this, T.settings.restoreBad);
        return;
      }
      this.askConfirm(data);
    } finally {
      this.busy = false;
    }
  }

  /** 덮어쓰기 전에 한 번 더 확인 */
  private askConfirm(data: SaveData): void {
    this.confirm?.destroy(true);
    const c = this.add.container(0, 0).setDepth(1000);
    c.add(this.add.rectangle(0, 0, W, H, P.hex.overlay, 0.75).setOrigin(0, 0).setInteractive());
    c.add(this.add.rectangle(W / 2, H / 2, 600, 360, P.hex.panel, 1).setStrokeStyle(4, P.hex.danger, 0.9));
    c.add(
      this.add
        .text(W / 2, H / 2 - 70, T.settings.restoreConfirm, {
          fontFamily: FONT,
          fontSize: '28px',
          fontStyle: '800',
          color: P.css.title,
          align: 'center',
          wordWrap: { width: 520, useAdvancedWrap: true },
        })
        .setOrigin(0.5),
    );
    c.add(
      makeButton(this, W / 2 - 135, H / 2 + 95, T.settings.cancel, () => {
        c.destroy(true);
        this.confirm = undefined;
      }, { w: 240, h: 84 }),
    );
    c.add(
      makeButton(this, W / 2 + 135, H / 2 + 95, T.settings.apply, () => {
        setSave(data);
        c.destroy(true);
        this.confirm = undefined;
        toast(this, T.settings.restoreDone);
      }, { w: 240, h: 84, fill: P.hex.rarity.epic, edge: 0xffffff }),
    );
    this.confirm = c;
  }
}

/**
 * 닉네임·친구 그룹 화면 (4장 로그인, 12-1·12-2장).
 * mode
 *   setup    : 첫 로그인. 닉네임 → 그룹(만들기 / 코드로 참가 / 나중에)
 *   nickname : 설정에서 닉네임 바꾸기
 *   group    : 설정에서 그룹 보기·참가·나가기
 */
import Phaser from 'phaser';
import { ONLINE, SCREEN } from '../config/balance';
import { cleanNickname, nicknameError } from '../core/profile';
import { currentAccount } from '../online/auth';
import { applyStartupSync, planStartupSync } from '../online/cloudSave';
import {
  cachedGroupInfo,
  cachedProfile,
  createGroup,
  joinGroup,
  leaveGroup,
  loadGroup,
  loadProfile,
  saveNickname,
  type GroupInfo,
} from '../online/groups';
import { clearRankingCache, syncMyBoardEntries } from '../online/leaderboard';
import { theme, TEX } from '../themes';
import { ensureWorldTextures } from './BootScene';
import { showTextDialog } from './textDialog';
import { buttonLabel, FONT, makeButton, makeText, toast } from './ui';

const W = SCREEN.width;
const H = SCREEN.height;
const T = theme.text.profile;
const P = theme.palette;

type Mode = 'setup' | 'nickname' | 'group';

interface ProfileData {
  mode?: Mode;
  /** 닉네임 화면에 처음부터 띄울 안내 */
  message?: string;
  next?: string;
  nextData?: object;
}

export function errorText(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  return T.errors[code] ?? T.errors.default;
}

/**
 * 로그인된 상태에서 다음 화면 정하기: 닉네임이 없으면 닉네임·그룹 설정, 있으면 next로.
 * 서버에 닿지 않으면 (오프라인) 그냥 next로 간다.
 */
export async function routeAfterLogin(scene: Phaser.Scene, next: string, nextData?: object): Promise<void> {
  const acc = currentAccount();
  if (!acc) {
    scene.scene.start(next, nextData);
    return;
  }
  try {
    const p = await loadProfile(acc.uid);
    if (p.groupId) await loadGroup(p.groupId).catch(() => null);
    // 로컬·클라우드 기록 맞추기 (11-2장)
    const plan = planStartupSync();
    if (plan?.decision === 'ask') {
      scene.scene.start('Sync', { plan, next, nextData });
      return;
    }
    if (plan) await applyStartupSync(plan);
  } catch (e) {
    console.warn('profile load failed', e);
    scene.scene.start(next, nextData);
    return;
  }
  await routeProfile(scene, next, nextData);
}

/** 기록을 맞춘 뒤: 닉네임이 없거나 등록 전이면 닉네임 화면, 아니면 next */
export async function routeProfile(scene: Phaser.Scene, next: string, nextData?: object): Promise<void> {
  const acc = currentAccount();
  const p = cachedProfile();
  if (!acc || !p) {
    scene.scene.start(next, nextData);
    return;
  }
  if (!p.nickname) {
    scene.scene.start('Profile', { mode: 'setup', next, nextData });
    return;
  }
  if (!p.nickKey) {
    // 전체 닉네임 목록에 아직 없는 이름 (이전 버전) → 등록. 다른 사람이 먼저 쓰면 바꾸게 한다
    try {
      await saveNickname(acc.uid, p.nickname);
    } catch (e) {
      if ((e as { code?: string }).code === 'name-taken') {
        scene.scene.start('Profile', { mode: 'setup', next, nextData, message: errorText(e) });
        return;
      }
    }
  }
  scene.scene.start(next, nextData);
}

export class ProfileScene extends Phaser.Scene {
  private mode: Mode = 'setup';
  private next = 'Lobby';
  private nextData?: object;
  private busy = false;
  private nick = '';
  private message = '';
  private layer?: Phaser.GameObjects.Container;

  constructor() {
    super('Profile');
  }

  init(data: ProfileData): void {
    this.mode = data.mode ?? 'setup';
    this.next = data.next ?? (this.mode === 'setup' ? 'Lobby' : 'Settings');
    this.nextData = data.nextData;
    this.message = data.message ?? '';
    this.busy = false;
    this.nick = cachedProfile()?.nickname ?? '';
    if (!this.nick && this.mode === 'setup') this.nick = defaultNick(currentAccount()?.name ?? '');
  }

  create(): void {
    ensureWorldTextures(this, 1);
    this.add.image(0, 0, TEX.background(1)).setOrigin(0, 0);
    this.add.rectangle(0, 0, W, H, P.hex.overlay, 0.55).setOrigin(0, 0);
    if (this.mode === 'group') {
      this.drawGroupStep();
      const gid = cachedProfile()?.groupId;
      // 최신 멤버로 다시 그림
      if (gid) void loadGroup(gid).then(() => this.scene.isActive() && !this.busy && this.drawGroupStep()).catch(() => null);
    } else this.drawNickStep(this.message);
  }

  private uid(): string {
    return currentAccount()?.uid ?? '';
  }

  private clear(): Phaser.GameObjects.Container {
    this.layer?.destroy(true);
    this.layer = this.add.container(0, 0);
    return this.layer;
  }

  private finish(): void {
    this.scene.start(this.next, this.nextData);
  }

  // ── 닉네임 ──

  private drawNickStep(message = ''): void {
    const c = this.clear();
    c.add(makeText(this, W / 2, 220, T.nickTitle, 52, P.css.title, '900'));
    c.add(
      this.add
        .text(W / 2, 310, T.nickDesc, { fontFamily: FONT, fontSize: '26px', fontStyle: '700', color: P.css.subText, align: 'center' })
        .setOrigin(0.5),
    );
    const box = makeButton(this, W / 2, 480, this.nick || T.nickTap, () => void this.editNick(box), {
      w: 520,
      h: 120,
      size: 44,
      fill: P.hex.panel,
    });
    c.add(box);
    const err = makeText(this, W / 2, 580, message, 24, P.css.danger, '800', false);
    c.add(err);
    const ok = makeButton(this, W / 2, 760, this.mode === 'setup' ? T.next : T.save, () => void this.submitNick(ok, err), {
      w: 420,
      h: 100,
      size: 36,
      fill: P.hex.rarity.epic,
      edge: 0xffffff,
    });
    c.add(ok);
    if (this.mode !== 'setup') c.add(makeButton(this, W / 2, 900, T.cancel, () => this.finish(), { w: 300, h: 84 }));
  }

  private async editNick(box: Phaser.GameObjects.Container): Promise<void> {
    if (this.busy) return;
    const v = await showTextDialog({
      title: T.nickDialog,
      value: this.nick,
      placeholder: T.nickPlaceholder,
      okLabel: T.save,
      cancelLabel: T.cancel,
      singleLine: true,
      maxLength: ONLINE.nicknameMax + 4,
    });
    if (v === null || !this.scene.isActive()) return;
    this.nick = cleanNickname(v);
    buttonLabel(box).setText(this.nick || T.nickTap);
  }

  private async submitNick(btn: Phaser.GameObjects.Container, err: Phaser.GameObjects.Text): Promise<void> {
    if (this.busy) return;
    const bad = nicknameError(this.nick);
    if (bad) {
      err.setText(T.nickError[bad]);
      return;
    }
    this.busy = true;
    const label = buttonLabel(btn);
    const old = label.text;
    label.setText(T.working);
    try {
      await saveNickname(this.uid(), this.nick);
      clearRankingCache();
      err.setText('');
      if (this.mode === 'setup') {
        this.busy = false;
        if (cachedProfile()?.groupId) this.finish();
        else this.drawGroupStep();
        return;
      }
      toast(this, T.saved);
      this.time.delayedCall(600, () => this.finish());
    } catch (e) {
      err.setText(errorText(e));
      label.setText(old);
    }
    this.busy = false;
  }

  // ── 그룹 ──

  private drawGroupStep(): void {
    const g = cachedGroupInfo();
    if (cachedProfile()?.groupId && g) {
      this.drawGroupInfo(g, false);
      return;
    }
    const c = this.clear();
    c.add(makeText(this, W / 2, 220, T.groupTitle, 52, P.css.title, '900'));
    c.add(
      this.add
        .text(W / 2, 340, T.groupDesc, {
          fontFamily: FONT,
          fontSize: '26px',
          fontStyle: '700',
          color: P.css.subText,
          align: 'center',
          wordWrap: { width: 600, useAdvancedWrap: true },
        })
        .setOrigin(0.5),
    );
    const err = makeText(this, W / 2, 470, '', 24, P.css.danger, '800', false);
    c.add(err);
    const mk = makeButton(this, W / 2, 580, T.create, () => void this.doCreate(mk, err), {
      w: 460,
      h: 100,
      size: 34,
      fill: P.hex.rarity.epic,
      edge: 0xffffff,
    });
    const jn = makeButton(this, W / 2, 710, T.join, () => void this.doJoin(jn, err), { w: 460, h: 100, size: 34 });
    c.add([mk, jn]);
    c.add(
      makeButton(this, W / 2, 860, this.mode === 'setup' ? T.later : T.close, () => this.finish(), { w: 300, h: 80, size: 28 }),
    );
  }

  private async doCreate(btn: Phaser.GameObjects.Container, err: Phaser.GameObjects.Text): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const label = buttonLabel(btn);
    const old = label.text;
    label.setText(T.working);
    try {
      const g = await createGroup(this.uid(), cachedProfile()?.nickname ?? this.nick);
      toast(this, T.created);
      clearRankingCache();
      void syncMyBoardEntries();
      this.busy = false;
      this.drawGroupInfo(g, true);
      return;
    } catch (e) {
      err.setText(errorText(e));
      label.setText(old);
    }
    this.busy = false;
  }

  private async doJoin(btn: Phaser.GameObjects.Container, err: Phaser.GameObjects.Text): Promise<void> {
    if (this.busy) return;
    const code = await showTextDialog({
      title: T.codeDialog,
      placeholder: T.codePlaceholder,
      okLabel: T.join,
      cancelLabel: T.cancel,
      singleLine: true,
      maxLength: 10,
    });
    if (code === null || code.trim() === '' || !this.scene.isActive()) return;
    this.busy = true;
    const label = buttonLabel(btn);
    const old = label.text;
    label.setText(T.working);
    try {
      const g = await joinGroup(this.uid(), cachedProfile()?.nickname ?? this.nick, code);
      toast(this, T.joined(g.memberUids.length));
      clearRankingCache();
      void syncMyBoardEntries();
      this.busy = false;
      this.drawGroupInfo(g, false);
      return;
    } catch (e) {
      err.setText(errorText(e));
      label.setText(old);
    }
    this.busy = false;
  }

  /** 그룹 코드와 멤버 목록 */
  private drawGroupInfo(g: GroupInfo, justCreated: boolean): void {
    const c = this.clear();
    c.add(makeText(this, W / 2, 160, T.groupTitle, 52, P.css.title, '900'));
    c.add(makeText(this, W / 2, 250, T.yourCode, 26, P.css.subText, '800', false));
    c.add(this.add.rectangle(W / 2, 330, 460, 110, P.hex.panel, 0.95).setStrokeStyle(4, P.hex.gold, 1));
    c.add(makeText(this, W / 2, 330, g.code, 64, P.css.gold, '900'));
    c.add(makeText(this, W / 2, 420, T.shareHint, 22, P.css.subText, '700', false));
    c.add(makeButton(this, W / 2, 500, T.copyCode, () => void this.copy(g.code), { w: 300, h: 76, size: 28 }));

    const names = g.memberUids.map((u) => g.names[u] ?? '?');
    c.add(makeText(this, W / 2, 600, T.members(names.length), 28, P.css.title, '900', false));
    c.add(
      this.add
        .text(W / 2, 640, names.join('  ·  '), {
          fontFamily: FONT,
          fontSize: '26px',
          fontStyle: '800',
          color: P.css.title,
          align: 'center',
          wordWrap: { width: 600, useAdvancedWrap: true },
          lineSpacing: 10,
        })
        .setOrigin(0.5, 0),
    );

    const doneLabel = this.mode === 'setup' ? T.start : T.close;
    c.add(
      makeButton(this, W / 2, 960, doneLabel, () => this.finish(), {
        w: 420,
        h: 100,
        size: 36,
        fill: justCreated || this.mode === 'setup' ? P.hex.rarity.epic : P.hex.button,
        edge: 0xffffff,
      }),
    );
    if (this.mode === 'group') {
      c.add(makeButton(this, W / 2, 1100, T.leave, () => this.askLeave(), { w: 300, h: 76, size: 26, fill: P.hex.danger }));
    }
  }

  private async copy(code: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(code);
      toast(this, T.copied);
    } catch {
      await showTextDialog({ title: T.yourCode, value: code, readOnly: true, okLabel: T.close, singleLine: true });
    }
  }

  private askLeave(): void {
    if (this.busy) return;
    const c = this.add.container(0, 0).setDepth(1000);
    c.add(this.add.rectangle(0, 0, W, H, P.hex.overlay, 0.75).setOrigin(0, 0).setInteractive());
    c.add(this.add.rectangle(W / 2, H / 2, 600, 360, P.hex.panel, 1).setStrokeStyle(4, P.hex.danger, 0.9));
    c.add(
      this.add
        .text(W / 2, H / 2 - 70, T.leaveConfirm, {
          fontFamily: FONT,
          fontSize: '28px',
          fontStyle: '800',
          color: P.css.title,
          align: 'center',
          wordWrap: { width: 520, useAdvancedWrap: true },
        })
        .setOrigin(0.5),
    );
    c.add(makeButton(this, W / 2 - 135, H / 2 + 95, T.cancel, () => c.destroy(true), { w: 240, h: 84 }));
    c.add(
      makeButton(this, W / 2 + 135, H / 2 + 95, T.leave, () => {
        c.destroy(true);
        void this.doLeave();
      }, { w: 240, h: 84, fill: P.hex.danger, edge: 0xffffff, size: 26 }),
    );
  }

  private async doLeave(): Promise<void> {
    this.busy = true;
    try {
      await leaveGroup(this.uid());
      toast(this, T.left);
      clearRankingCache();
      this.busy = false;
      this.drawGroupStep();
      return;
    } catch (e) {
      toast(this, errorText(e));
    }
    this.busy = false;
  }
}

/** 구글 이름에서 닉네임 후보 (쓸 수 있는 글자만, 8자까지) */
function defaultNick(name: string): string {
  const s = [...name.replace(/[^가-힣A-Za-z0-9_]/g, '')].slice(0, ONLINE.nicknameMax).join('');
  return nicknameError(s) ? '' : s;
}

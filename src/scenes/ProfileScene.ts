/**
 * 닉네임·친구 그룹 화면 (4장 로그인, 12-1·12-2장).
 * mode
 *   setup    : 첫 로그인. 닉네임 → 전체 그룹에 자동 참가 (8-3)
 *   nickname : 설정에서 닉네임 바꾸기
 *   group    : 전체 그룹에 참가 (예전 기록이 다른 그룹에 있거나 참가에 실패했을 때)
 */
import Phaser from 'phaser';
import { ONLINE, SCREEN } from '../config/balance';
import { cleanNickname, nicknameError } from '../core/profile';
import { currentAccount } from '../online/auth';
import { applyStartupSync, planStartupSync } from '../online/cloudSave';
import { cachedProfile, ensureGlobalGroup, loadGroup, loadProfile, saveNickname } from '../online/groups';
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
  // 전체 그룹 (8-3): 아직 안 들어갔으면 넣는다. 실패해도 진행 (오프라인 등)
  if (p.groupId !== ONLINE.globalGroupId) {
    try {
      await ensureGlobalGroup(acc.uid, cachedProfile()?.nickname ?? p.nickname);
      clearRankingCache();
    } catch (e) {
      console.warn('global group join failed', e);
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
    if (this.mode === 'group') void this.joinAll();
    else this.drawNickStep(this.message);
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
        void this.joinAll();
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

  // ── 전체 그룹 (8-3 사용자 결정: 그룹 코드 없이 모든 사람이 한 랭킹) ──

  /** 전체 그룹에 넣고 다음 화면으로. 실패하면 알리고 그대로 진행 (다음 로그인 때 다시 시도) */
  private async joinAll(): Promise<void> {
    const c = this.clear();
    c.add(makeText(this, W / 2, H / 2, T.joining, 32, P.css.title, '800'));
    this.busy = true;
    try {
      await ensureGlobalGroup(this.uid(), cachedProfile()?.nickname ?? this.nick);
      clearRankingCache();
      void syncMyBoardEntries();
    } catch (e) {
      toast(this, errorText(e));
      await new Promise((r) => this.time.delayedCall(1200, r));
    }
    this.busy = false;
    this.finish();
  }
}

/** 구글 이름에서 닉네임 후보 (쓸 수 있는 글자만, 8자까지) */
function defaultNick(name: string): string {
  const s = [...name.replace(/[^가-힣A-Za-z0-9_]/g, '')].slice(0, ONLINE.nicknameMax).join('');
  return nicknameError(s) ? '' : s;
}

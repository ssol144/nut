/**
 * 개발자 메뉴 (14장). 타이틀을 5번 누르면 열린다 (로비, 전투 준비·일시정지 화면).
 * 하루/주 넘기기는 일일 초기화가 생기는 3-3단계에서 추가한다.
 */
import Phaser from 'phaser';
import { DEV, SCREEN, STAGE_FORMULA } from '../config/balance';
import { applyUnlocks } from '../core/progression';
import { addDevOffset } from '../platform/clock';
import { resetSave, updateSave } from '../platform/storage';
import { theme } from '../themes';
import { devState } from './battle/devState';
import { buttonLabel, FONT, makeButton, toast } from './ui';

const W = SCREEN.width;
const H = SCREEN.height;
const T = theme.text;
const P = theme.palette;
const MAX_STAGE = STAGE_FORMULA.stagesPerWorld * STAGE_FORMULA.worlds;

export interface DevMenuOptions {
  stage: number;
  /** 전투 중(일시정지)에 열었는지. 즉시 레벨업 등은 전투 중에만 보인다 */
  inBattle: boolean;
  onStart: (stage: number) => void;
  onLevelUp?: () => void;
  onSurge?: () => void;
  onKillAll?: () => void;
  onClose: () => void;
  onToggle?: () => void;
  /** 코인 지급, 초기화 등으로 저장 데이터가 바뀌었을 때 */
  onDataChanged?: () => void;
}

export function showDevMenu(scene: Phaser.Scene, o: DevMenuOptions): Phaser.GameObjects.Container {
  const c = scene.add.container(0, 0).setDepth(1300);
  const dim = scene.add.rectangle(0, 0, W, H, P.hex.overlay, 0.8).setOrigin(0, 0).setInteractive();
  const panelH = o.inBattle ? 1065 : 885;
  const top = H / 2 - panelH / 2;
  const panel = scene.add.rectangle(W / 2, H / 2, 620, panelH, P.hex.panel, 1).setStrokeStyle(4, P.hex.warning, 0.8);
  c.add([dim, panel]);
  const btn = (x: number, y: number, w: number, label: string, fn: () => void) =>
    makeButton(scene, x, y, label, fn, { w, h: 72, size: 26, edge: P.hex.buttonEdge });
  const L = W / 2 - 135;
  const R = W / 2 + 135;
  const changed = () => o.onDataChanged?.();

  c.add(
    scene.add
      .text(W / 2, top + 60, T.dev.title, { fontFamily: FONT, fontSize: '40px', fontStyle: '900', color: P.css.danger })
      .setOrigin(0.5),
  );

  // 스테이지 선택
  let stage = o.stage;
  const stageText = scene.add
    .text(W / 2, top + 135, '', { fontFamily: FONT, fontSize: '34px', fontStyle: '900', color: P.css.title })
    .setOrigin(0.5);
  const refresh = () => stageText.setText(`${T.dev.stage} ${stage}`);
  refresh();
  c.add(stageText);
  const step = (d: number) => () => {
    stage = Phaser.Math.Clamp(stage + d, 1, MAX_STAGE);
    refresh();
  };
  c.add([
    btn(W / 2 - 225, top + 215, 120, '−10', step(-10)),
    btn(W / 2 - 80, top + 215, 120, '−1', step(-1)),
    btn(W / 2 + 80, top + 215, 120, '+1', step(1)),
    btn(W / 2 + 225, top + 215, 120, '+10', step(10)),
    btn(W / 2, top + 300, 520, T.dev.start, () => o.onStart(stage)),
  ]);

  const onOff = (v: boolean) => (v ? T.dev.on : T.dev.off);
  const inv = btn(L, top + 395, 250, '', () => {
    devState.invincible = !devState.invincible;
    invLabel();
    o.onToggle?.();
  });
  const invLabel = () => buttonLabel(inv).setText(`${T.dev.invincible}: ${onOff(devState.invincible)}`);
  invLabel();
  const fps = btn(R, top + 395, 250, '', () => {
    devState.showFps = !devState.showFps;
    fpsLabel();
    o.onToggle?.();
  });
  const fpsLabel = () => buttonLabel(fps).setText(`${T.dev.fps}: ${onOff(devState.showFps)}`);
  fpsLabel();
  c.add([inv, fps]);

  // 저장 데이터
  c.add([
    btn(L, top + 480, 250, `${T.dev.giveCoins}${T.formatNumber(DEV.giveCoins)}`, () => {
      updateSave((s) => ({ ...s, coins: s.coins + DEV.giveCoins }));
      toast(scene, T.dev.done);
      changed();
    }),
    btn(R, top + 480, 250, `${T.dev.giveNuts}${T.formatNumber(DEV.giveNuts)}`, () => {
      updateSave((s) => ({ ...s, goldNuts: s.goldNuts + DEV.giveNuts }));
      toast(scene, T.dev.done);
      changed();
    }),
    btn(L, top + 565, 250, T.dev.unlockAll, () => {
      updateSave((s) => applyUnlocks({ ...s, clearedStage: Math.max(s.clearedStage, MAX_STAGE - 1) }).save);
      toast(scene, T.dev.done);
      changed();
    }),
  ]);
  let armed = false;
  const reset = btn(R, top + 565, 250, T.dev.resetData, () => {
    if (!armed) {
      armed = true;
      buttonLabel(reset).setText(T.dev.resetConfirm).setFontSize(20).setColor(P.css.danger);
      return;
    }
    armed = false;
    resetSave();
    buttonLabel(reset).setText(T.dev.resetData).setFontSize(26).setColor(P.css.title);
    toast(scene, T.dev.done);
    changed();
  });
  c.add(reset);
  // 하루 넘기기: 기기 시간을 24시간 앞당긴 것처럼 (일일 상점·퀘스트 초기화 확인용)
  c.add(
    btn(W / 2, top + 650, 520, T.dev.nextDay, () => {
      addDevOffset(DEV.dayMs);
      toast(scene, T.dev.done);
      changed();
    }),
  );

  if (o.inBattle) {
    if (o.onLevelUp) c.add(btn(L, top + 755, 250, T.dev.levelUp, o.onLevelUp));
    if (o.onSurge) c.add(btn(R, top + 755, 250, T.dev.surge, o.onSurge));
    if (o.onKillAll) c.add(btn(W / 2, top + 840, 520, T.dev.killAll, o.onKillAll));
  }
  c.add(btn(W / 2, top + panelH - 80, 520, T.dev.close, o.onClose));
  return c;
}

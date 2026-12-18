/** 화면 공통: 글꼴, 버튼, 글자 */
import Phaser from 'phaser';
import { anyCardUpgradable } from '../core/economy';
import { anyQuestClaimable } from '../core/quests';
import { dayKey } from '../core/time';
import { cachedProfile } from '../online/groups';
import { now } from '../platform/clock';
import { playSound } from '../platform/sound';
import { getSave } from '../platform/storage';
import { theme, TEX } from '../themes';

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
  // 이 버튼 위에서 눌렀다가 뗄 때만 실행 (다른 곳에서 누른 손을 여기서 떼면 무시)
  let pressed = false;
  btn.on('pointerdown', () => {
    pressed = true;
    btn.setScale(0.95);
  });
  btn.on('pointerout', () => {
    pressed = false;
    btn.setScale(1);
  });
  btn.on('pointerup', () => {
    btn.setScale(1);
    if (!pressed) return;
    pressed = false;
    playSound('button');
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
export function toast(scene: Phaser.Scene, s: string, y = scene.scale.height * 0.5, holdMs = 700): void {
  const t = makeText(scene, scene.scale.width / 2, y, s, 30, P.css.title, '800', true).setDepth(2000);
  scene.tweens.add({ targets: t, y: y - 40, alpha: 0, delay: holdMs, duration: 500, onComplete: () => t.destroy() });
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

// ── 화면 공통: 상단 화폐 표시, 하단 탭 ──

/** 화면 배경 그림 + 글씨가 잘 보이게 덮는 검은 막 (9단계 그림 배경은 밝음) */
export function addBackground(scene: Phaser.Scene, key: string): Phaser.GameObjects.Image {
  const img = scene.add.image(0, 0, key).setOrigin(0, 0);
  const dim = theme.palette.menuDim;
  if (dim > 0) scene.add.rectangle(0, 0, scene.scale.width, scene.scale.height, 0x000000, dim).setOrigin(0, 0);
  return img;
}

/**
 * 9조각 테두리: 그림의 네 모서리는 그대로(× scale), 변은 늘려서 w×h 상자를 감싼다.
 * Phaser NineSlice는 WebGL 전용이라 캔버스에서도 되게 이미지 9장으로 만든다. 그림이 없으면 undefined
 */
export function addFrame(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  slice: number,
  scale = 1,
): Phaser.GameObjects.Container | undefined {
  if (!scene.textures.exists(key)) return undefined;
  const tex = scene.textures.get(key);
  const src = tex.getSourceImage() as { width: number; height: number };
  const sw = src.width;
  const sh = src.height;
  const xs = [0, slice, sw - slice, sw];
  const ys = [0, slice, sh - slice, sh];
  const c = slice * scale;
  const dx = [-w / 2, -w / 2 + c, w / 2 - c, w / 2];
  const dy = [-h / 2, -h / 2 + c, h / 2 - c, h / 2];
  const parts: Phaser.GameObjects.Image[] = [];
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 3; i++) {
      if (i === 1 && j === 1) continue;
      const name = `s${slice}-${i}${j}`;
      if (!tex.has(name)) tex.add(name, 0, xs[i], ys[j], xs[i + 1] - xs[i], ys[j + 1] - ys[j]);
      parts.push(
        scene.add
          .image(dx[i], dy[j], key, name)
          .setOrigin(0, 0)
          .setDisplaySize(Math.max(1, dx[i + 1] - dx[i]), Math.max(1, dy[j + 1] - dy[j])),
      );
    }
  return scene.add.container(0, 0, parts);
}

export const TOP_BAR_H = 96;
export const TAB_BAR_H = 112;

/** 상단 바: 닉네임, 코인, 황금 너트. refresh()로 숫자를 새로 그린다 */
export function createTopBar(scene: Phaser.Scene, title?: string): { refresh: () => void } {
  const W = scene.scale.width;
  const T = theme.text;
  scene.add.rectangle(0, 0, W, TOP_BAR_H, P.hex.overlay, 0.6).setOrigin(0, 0).setDepth(50);
  scene.add
    .text(24, TOP_BAR_H / 2, title ?? (cachedProfile()?.nickname || T.lobby.guestName), { fontFamily: FONT, fontSize: '28px', fontStyle: '800', color: P.css.title })
    .setOrigin(0, 0.5)
    .setDepth(51);
  const pill = (x: number, icon: string) => {
    scene.add.rectangle(x, TOP_BAR_H / 2, 170, 52, P.hex.panel, 0.95).setStrokeStyle(2, P.hex.buttonEdge, 0.4).setDepth(51);
    scene.add.image(x - 62, TOP_BAR_H / 2, TEX.icon(icon)).setScale(0.75).setDepth(52);
    return scene.add
      .text(x + 66, TOP_BAR_H / 2, '', { fontFamily: FONT, fontSize: '28px', fontStyle: '900', color: P.css.gold })
      .setOrigin(1, 0.5)
      .setDepth(52);
  };
  // 설정 (톱니바퀴): 닫으면 지금 화면으로 돌아온다
  const gear = scene.add.image(262, TOP_BAR_H / 2, TEX.icon('gear')).setScale(0.85).setDepth(52);
  gear.setInteractive({ useHandCursor: true });
  gear.on('pointerdown', () => gear.setScale(0.75));
  gear.on('pointerout', () => gear.setScale(0.85));
  gear.on('pointerup', () => scene.scene.start('Settings', { back: scene.scene.key }));
  const coin = pill(W - 296, 'coin');
  const nut = pill(W - 106, 'goldNut');
  const refresh = () => {
    const s = getSave();
    coin.setText(T.formatNumber(s.coins));
    nut.setText(T.formatNumber(s.goldNuts));
  };
  refresh();
  return { refresh };
}

export type TabId = 'shop' | 'cards' | 'battle' | 'quest' | 'ranking';

/** 받을 것·할 것이 있는 탭 (빨간 점) */
export function tabBadges(): Partial<Record<TabId, boolean>> {
  const s = getSave();
  return { cards: anyCardUpgradable(s), quest: anyQuestClaimable(s, dayKey(now())) };
}

/** 하단 탭 5개. 화면 이동은 탭이 직접 한다. 빨간 점은 저장 데이터로 계산 */
export function createTabBar(scene: Phaser.Scene, active: TabId): void {
  const badges = tabBadges();
  const W = scene.scale.width;
  const H = scene.scale.height;
  const T = theme.text;
  const y0 = H - TAB_BAR_H;
  scene.add.rectangle(0, y0, W, TAB_BAR_H, P.hex.overlay, 0.85).setOrigin(0, 0).setDepth(50);
  const tabs: { id: TabId; scene?: string }[] = [
    { id: 'shop', scene: 'Shop' },
    { id: 'cards', scene: 'Cards' },
    { id: 'battle', scene: 'Lobby' },
    { id: 'quest', scene: 'Quest' },
    { id: 'ranking', scene: 'Ranking' },
  ];
  const tw = W / tabs.length;
  tabs.forEach((t, i) => {
    const x = tw * i + tw / 2;
    const on = t.id === active;
    const hit = scene.add.rectangle(x, y0 + TAB_BAR_H / 2, tw, TAB_BAR_H, P.hex.button, on ? 0.8 : 0.001).setDepth(51);
    hit.setInteractive({ useHandCursor: true });
    scene.add.image(x, y0 + 42, TEX.icon(`tab.${t.id}`)).setScale(0.6).setAlpha(on ? 1 : 0.55).setDepth(52);
    scene.add
      .text(x, y0 + 86, T.lobby.tabs[t.id], { fontFamily: FONT, fontSize: '22px', fontStyle: '800', color: on ? P.css.title : P.css.subText })
      .setOrigin(0.5)
      .setDepth(52);
    if (badges[t.id]) scene.add.circle(x + 26, y0 + 22, 9, P.hex.danger, 1).setStrokeStyle(2, 0xffffff, 1).setDepth(53);
    hit.on('pointerup', () => {
      if (on) return;
      if (t.scene) scene.scene.start(t.scene);
      else toast(scene, T.lobby.comingSoon);
    });
  });
}

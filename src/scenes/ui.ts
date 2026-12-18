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

/** 테마 글꼴(9-4 뒤 주아) → 없는 글자는 기기 글꼴 */
export const FONT =
  (theme.font ? `"${theme.font.family}", ` : '') + '"Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", system-ui, sans-serif';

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
  const fill = o.fill ?? P.hex.button;
  const skin = buttonSkin(scene, fill, w, h);
  const bg = skin ?? scene.add.rectangle(0, 0, w, h, fill, 1).setStrokeStyle(4, o.edge ?? P.hex.buttonEdge, 0.9);
  const t = scene.add
    .text(0, 0, label, {
      fontFamily: FONT,
      fontSize: `${o.size ?? 30}px`,
      fontStyle: '800',
      color: o.color ?? P.css.title,
      // 9-4 그림 버튼은 밝은 파스텔이라 글씨에 진한 테두리
      stroke: P.css.numberStroke,
      strokeThickness: skin ? Math.max(4, Math.round((o.size ?? 30) / 6)) : 0,
    })
    .setOrigin(0.5);
  const btn = scene.add.container(x, y, [bg, t]).setSize(w, h).setInteractive({ useHandCursor: true });
  btn.setData('btnSize', [w, h]);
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

/**
 * 9-4 버튼 그림 (UI 키트): 주 행동(영웅 주황) → 주황, 기본 → 파랑, 켜짐(희귀 보라) → 보라, 꺼짐·못 누름(판 색) → 회색,
 * 초록(가능)·빨강(위험)은 파랑·주황 그림에 색을 곱함. 그림이 없으면 undefined (코드 사각형)
 */
export function buttonSkin(scene: Phaser.Scene, fill: number, w: number, h: number): Phaser.GameObjects.Container | undefined {
  const H = P.hex;
  const pick: [string, number?] =
    fill === H.rarity.epic
      ? ['btn-orange']
      : fill === H.rarity.rare
        ? ['btn-purple']
        : fill === H.panel
          ? ['btn-gray']
          : fill === H.rarity.common
            ? ['btn-blue', P.btnGoodTint]
            : fill === H.danger
              ? ['btn-orange', P.btnDangerTint]
              : ['btn-blue'];
  const slice = 50;
  const scale = Math.min(0.62, (h / 2 / slice) * 0.96);
  const f = addFrame(scene, TEX.ui(pick[0]), w, h, slice, scale, true);
  if (f && pick[1] !== undefined) for (const part of f.list as Phaser.GameObjects.Image[]) part.setTint(pick[1]);
  return f;
}

/** 버튼 바탕색 바꾸기 (켜기·끄기 버튼). 그림 버튼이면 그림을 바꿈 */
export function setButtonFill(btn: Phaser.GameObjects.Container, fill: number): void {
  const old = btn.list[0] as Phaser.GameObjects.GameObject;
  if (old instanceof Phaser.GameObjects.Rectangle) {
    old.setFillStyle(fill, 1);
    return;
  }
  const [w, h] = btn.getData('btnSize') as [number, number];
  const skin = buttonSkin(btn.scene, fill, w, h);
  if (!skin) return;
  old.destroy();
  btn.addAt(skin, 0);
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

/** 메뉴 화면 배경 (9-4 격납고 그림, 없으면 월드 1 배경) */
export function menuBackgroundKey(scene: Phaser.Scene): string {
  return scene.textures.exists(TEX.menuBackground) ? TEX.menuBackground : TEX.background(1);
}

/** 화면 배경 그림 + 글씨가 잘 보이게 덮는 검은 막 (9단계 그림 배경은 밝음) */
export function addBackground(scene: Phaser.Scene, key: string = menuBackgroundKey(scene)): Phaser.GameObjects.Image {
  const img = scene.add.image(0, 0, key).setOrigin(0, 0).setDisplaySize(scene.scale.width, scene.scale.height);
  const dim = theme.palette.menuDim;
  if (dim > 0) scene.add.rectangle(0, 0, scene.scale.width, scene.scale.height, 0x000000, dim).setOrigin(0, 0);
  return img;
}

/**
 * 9조각 테두리: 그림의 네 모서리는 그대로(× scale), 변은 늘려서 w×h 상자를 감싼다. center면 가운데도 늘려 채움 (버튼).
 * Phaser NineSlice는 WebGL 전용이라 캔버스에서도 되게 이미지 9장으로 만든다. 그림이 없으면 undefined
 */
export function addFrame(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  slice: number,
  scale = 1,
  center = false,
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
      if (i === 1 && j === 1 && !center) continue;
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

export interface PanelOpts {
  /** 빛나는 판 (받을 것·내 줄·오늘처럼 눈에 띄어야 할 칸) */
  glow?: boolean;
  /** 판 그림에 곱하는 색 (등급 색·위험 등) */
  tint?: number;
  /** 창: 판 그림 안쪽이 반투명이라 진한 바탕을 깔아 글씨가 읽히게 */
  solid?: boolean;
  /** 그림이 없을 때 코드 사각형: 바탕 진하기, 테두리 색·굵기·진하기 */
  fillAlpha?: number;
  edge?: number;
  stroke?: number;
  edgeAlpha?: number;
}

/**
 * 9-4 칸·창: UI 키트의 판 그림(9조각). (x, y)가 가운데인 컨테이너를 돌려줌.
 * 그림이 없으면 예전처럼 남색 사각형 + 테두리
 */
export function addPanel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, o: PanelOpts = {}): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y);
  const key = TEX.ui(o.glow ? 'panel-on' : 'panel');
  if (!scene.textures.exists(key)) {
    c.add(
      scene.add
        .rectangle(0, 0, w, h, P.hex.panel, o.fillAlpha ?? 0.95)
        .setStrokeStyle(o.stroke ?? 3, o.edge ?? P.hex.panelEdge, o.edgeAlpha ?? 1),
    );
    return c;
  }
  // 빛나는 판은 둘레 빛(그림 13px)만큼 크게 그려 안쪽 판 크기를 맞춤
  const slice = o.glow ? 69 : 56;
  const scale = Math.min(0.5, (Math.min(w, h) / 2 / slice) * 0.9);
  const pad = o.glow ? 26 * scale : 0;
  // 창은 그림 가운데(밝은 반투명)를 빼고 진한 바탕을 깖
  if (o.solid) c.add(scene.add.rectangle(0, 0, w - 16, h - 16, P.hex.panel, 0.96));
  const f = addFrame(scene, key, w + pad, h + pad, slice, scale, !o.solid);
  if (f) {
    if (o.tint !== undefined) for (const part of f.list as Phaser.GameObjects.Image[]) part.setTint(o.tint);
    c.add(f);
  }
  return c;
}

export const TOP_BAR_H = 96;
export const TAB_BAR_H = 112;

/** 상단 바: 닉네임, 코인, 황금 너트. refresh()로 숫자를 새로 그린다 */
export function createTopBar(scene: Phaser.Scene, title?: string): { refresh: () => void } {
  const W = scene.scale.width;
  const T = theme.text;
  // 9-4 상단 바 그림 (없으면 반투명 사각형)
  if (scene.textures.exists(TEX.ui('topbar')))
    scene.add.image(W / 2, TOP_BAR_H / 2, TEX.ui('topbar')).setDisplaySize(W + 8, TOP_BAR_H + 6).setDepth(50);
  else scene.add.rectangle(0, 0, W, TOP_BAR_H, P.hex.overlay, 0.6).setOrigin(0, 0).setDepth(50);
  scene.add
    .text(24, TOP_BAR_H / 2, title ?? (cachedProfile()?.nickname || T.lobby.guestName), {
      fontFamily: FONT,
      fontSize: '28px',
      fontStyle: '800',
      color: P.css.title,
      stroke: P.css.numberStroke,
      strokeThickness: 5,
    })
    .setOrigin(0, 0.5)
    .setDepth(51);
  const pill = (x: number, icon: string) => {
    if (scene.textures.exists(TEX.ui('pill'))) scene.add.image(x, TOP_BAR_H / 2, TEX.ui('pill')).setDisplaySize(176, 60).setDepth(51);
    else scene.add.rectangle(x, TOP_BAR_H / 2, 170, 52, P.hex.panel, 0.95).setStrokeStyle(2, P.hex.buttonEdge, 0.4).setDepth(51);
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
  const skin = scene.textures.exists(TEX.ui('tabbar'));
  // 9-4 하단 탭 그림: 5칸 칸막이가 그려져 있어 9조각 없이 화면 폭에 맞춤
  if (skin) scene.add.image(W / 2, y0 + TAB_BAR_H / 2, TEX.ui('tabbar')).setDisplaySize(W + 8, TAB_BAR_H + 4).setDepth(50);
  else scene.add.rectangle(0, y0, W, TAB_BAR_H, P.hex.overlay, 0.85).setOrigin(0, 0).setDepth(50);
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
    const hit = scene.add.rectangle(x, y0 + TAB_BAR_H / 2, tw, TAB_BAR_H, P.hex.button, on && !skin ? 0.8 : 0.001).setDepth(51);
    if (on && skin) scene.add.image(x, y0 + TAB_BAR_H / 2 - 4, TEX.ui('tab-on')).setDisplaySize(tw - 4, TAB_BAR_H + 14).setDepth(51);
    hit.setInteractive({ useHandCursor: true });
    scene.add.image(x, y0 + 42, TEX.icon(`tab.${t.id}`)).setScale(0.6).setAlpha(on ? 1 : skin ? 0.85 : 0.55).setDepth(52);
    scene.add
      .text(x, y0 + 86, T.lobby.tabs[t.id], {
        fontFamily: FONT,
        fontSize: '22px',
        fontStyle: '800',
        color: on || skin ? P.css.title : P.css.subText,
        stroke: P.css.numberStroke,
        strokeThickness: skin ? 4 : 0,
      })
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

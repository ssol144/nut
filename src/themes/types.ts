/**
 * 테마 공통 인터페이스. 화면에 보이는 그림·색·이름은 전부 테마가 제공한다.
 * 그리는 함수는 (0,0)을 왼쪽 위로 하는 상자 안에 그리고, 그 상자 크기를 돌려준다.
 * 마디·머리 그림은 오른쪽(+x)을 진행 방향으로 그린다 (화면에서 경로 방향으로 회전함).
 */
import type Phaser from 'phaser';

export type G = Phaser.GameObjects.Graphics;

export interface Size {
  w: number;
  h: number;
}

export interface Palette {
  /** CSS 색 문자열 */
  css: {
    hudText: string;
    numberText: string;
    numberStroke: string;
    damageText: string;
    critText: string;
    title: string;
    subText: string;
    danger: string;
    good: string;
  };
  /** Phaser 색 숫자 */
  hex: {
    bg: number;
    track: number;
    danger: number;
    panel: number;
    panelEdge: number;
    button: number;
    buttonEdge: number;
    hitFlash: number;
    overlay: number;
  };
}

export interface ThemeText {
  gameTitle: string;
  weaponNames: Record<string, string>;
  worldNames: string[];
  /** 예: "1-3 달 기지 외곽" */
  stageName(stage: number, world: number, indexInWorld: number, isBoss: boolean): string;
  bossNames: string[];
  ui: {
    tapToStart: string;
    dragHint: string;
    paused: string;
    autoPaused: string;
    tapToResume: string;
    resume: string;
    retry: string;
    cleared: string;
    defeated: string;
    defeatedSub: string;
    survival: string;
    progress: string;
    /** 돌진 예고 표시 */
    surgeMark: string;
  };
  /** 큰 수를 한국식 단위로 줄임 (12,500 → 1.2만) */
  formatNumber(n: number): string;
}

export type SegmentArtType = 'normal' | 'supply';

export interface Theme {
  id: string;
  palette: Palette;
  text: ThemeText;
  drawPlayer(g: G): Size;
  /** variant: 0/1 회색 두 톤 번갈아 */
  drawSegment(g: G, type: SegmentArtType, variant: number): Size;
  drawHead(g: G): Size;
  drawBoss(g: G, bossId: number): Size;
  drawProjectile(g: G, weaponId: string): Size;
  drawIcon(g: G, iconId: string): Size;
  /** 파괴 파편 (나사, 너트, 금속 조각 등) */
  debrisKinds: number;
  drawDebris(g: G, kind: number): Size;
  drawBackground(g: G, width: number, height: number, world: number): void;
}

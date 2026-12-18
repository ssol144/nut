/**
 * 현재 테마 선택. 스킨을 추가하면 여기서 바꾼다.
 */
import { mechaTheme } from './mecha';
import type { Theme } from './types';

export type { Theme } from './types';

export const theme: Theme = mechaTheme;

/** 테마가 만든 텍스처 이름 (BootScene에서 생성) */
export const TEX = {
  player: 'tex-player',
  /** 스테이지 모양(look.key)별 화물칸·머리 */
  segment: (lookKey: string, kind: number) => `tex-seg-${lookKey}-${kind}`,
  supply: 'tex-seg-supply',
  supplyBow: 'tex-supply-bow',
  head: (lookKey: string) => `tex-head-${lookKey}`,
  boss: (id: number) => `tex-boss-${id}`,
  projectile: (weaponId: string) => `tex-proj-${weaponId}`,
  icon: (id: string) => `tex-icon-${id}`,
  debris: (kind: number) => `tex-debris-${kind}`,
  fx: (id: string) => `tex-fx-${id}`,
  background: (world: number) => `tex-bg-${world}`,
  /** 보스판·레이드 배경 (그림이 없으면 월드 배경) */
  bossBackground: 'tex-bg-boss',
  /** 9단계 카드 테두리 그림 (등급별, 가운데가 빈 9조각용) */
  cardFrame: (rarity: string) => `tex-frame-${rarity}`,
  /** 9-4 메뉴 화면 배경 (그림이 없으면 월드 1 배경) */
  menuBackground: 'tex-bg-menu',
  /** 9-4 화면 UI 조각 (btn-orange·btn-blue·btn-purple·btn-gray·panel·panel-on·topbar·tab-on·tabbar·pill) */
  ui: (name: string) => `tex-ui-${name}`,
  warehouse: 'tex-warehouse',
  nutPile: 'tex-nut-pile',
} as const;

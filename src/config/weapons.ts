/**
 * 무기 정의: id와 규칙만 둔다. 이름·그림은 테마에 있다.
 * 수치는 balance.ts에서 가져온다.
 */
/** 지금 게임에 있는 무기 (6장 1차 무기 + 2.6단계에서 더한 충격파·유도 미사일. 레일건은 5단계 뒤 유도 미사일 관통으로 합침) */
export const FIRST_WAVE_WEAPONS = ['laser', 'drone', 'missile', 'pulse', 'chain', 'frost', 'roller'] as const;
/** 7단계에서 더한 2차 무기 (6장). 7-1: 블레이드·랜덤 보급, 7-2: 궤도 폭격·블랙홀 탄 */
export const SECOND_WAVE_WEAPONS = ['blade', 'gacha', 'orbital', 'blackhole'] as const;
/** 게임에 있는 모든 무기 (카드 화면 순서) */
export const ALL_WEAPONS = [...FIRST_WAVE_WEAPONS, ...SECOND_WAVE_WEAPONS] as const;
export type WeaponId = (typeof ALL_WEAPONS)[number];

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

/** 해금 조건 (3단계 판 밖 성장에서 사용) */
export type UnlockRule =
  | { kind: 'default' }
  | { kind: 'world'; world: number }
  | { kind: 'stage'; stage: number }
  | { kind: 'endless' };

export interface WeaponDef {
  id: WeaponId;
  rarity: Rarity;
  /** 항상 장착되는 기본 무기인지 */
  always: boolean;
  unlock: UnlockRule;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  laser: { id: 'laser', rarity: 'common', always: true, unlock: { kind: 'default' } },
  drone: { id: 'drone', rarity: 'rare', always: false, unlock: { kind: 'default' } },
  missile: { id: 'missile', rarity: 'rare', always: false, unlock: { kind: 'default' } },
  pulse: { id: 'pulse', rarity: 'epic', always: false, unlock: { kind: 'default' } },
  chain: { id: 'chain', rarity: 'rare', always: false, unlock: { kind: 'world', world: 1 } },
  frost: { id: 'frost', rarity: 'epic', always: false, unlock: { kind: 'world', world: 2 } },
  roller: { id: 'roller', rarity: 'epic', always: false, unlock: { kind: 'world', world: 3 } },
  blade: { id: 'blade', rarity: 'epic', always: false, unlock: { kind: 'world', world: 4 } },
  gacha: { id: 'gacha', rarity: 'epic', always: false, unlock: { kind: 'world', world: 5 } },
  orbital: { id: 'orbital', rarity: 'legendary', always: false, unlock: { kind: 'stage', stage: 50 } },
  /** 무한 모드 최고 점수 기준은 balance.ts BLACKHOLE.unlockScore */
  blackhole: { id: 'blackhole', rarity: 'legendary', always: false, unlock: { kind: 'endless' } },
};

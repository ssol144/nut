/**
 * 무기 정의: id와 규칙만 둔다. 이름·그림은 테마에 있다.
 * 수치는 balance.ts에서 가져온다.
 * (1단계 시제품: 레이저만 사용. 나머지는 2단계에서 추가)
 */
export type WeaponId = 'laser' | 'drone' | 'railgun' | 'chain' | 'frost' | 'roller';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface WeaponDef {
  id: WeaponId;
  rarity: Rarity;
  /** 항상 장착되는 기본 무기인지 */
  always: boolean;
}

export const WEAPONS: Record<'laser', WeaponDef> = {
  laser: { id: 'laser', rarity: 'common', always: true },
};

import type Phaser from 'phaser';
import type { Segment } from '../../core/chain';
import type { WeaponId } from '../../config/weapons';
import type { LayoutKind } from '../../core/layouts';
import type { BuildStats } from '../../core/upgrades';

export type TintKey = 'none' | 'flash' | 'danger' | 'frost';

export interface SegView {
  seg: Segment;
  sprite: Phaser.GameObjects.Image;
  /** 입체감용 그림자 (같은 그림을 어둡게, 저사양 모드에선 없음) */
  shadow?: Phaser.GameObjects.Image;
  /** 보급 상자 칸의 금빛 (부수면 카드가 나온다는 표시) */
  aura?: Phaser.GameObjects.Image;
  /** 보급 상자 위 리본 매듭 (늘 똑바로 섬) */
  badge?: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  /** 9단계: 앞 칸과 이어 주는 연결고리 그림 */
  link?: Phaser.GameObjects.Image;
  /** 9단계: 2안 적은 돌지 않고 가는 쪽을 봄 (숫자는 그림 아래) */
  upright?: boolean;
  /** 2안 적: 옆모습·정면 텍스처와 그릴 크기 (내려올 때 정면) */
  sideKey?: string;
  frontKey?: string;
  artSize?: number;
  facingFront?: boolean;
  /** 숫자를 그림 중심에서 아래로 얼마나 내릴지 */
  labelDy?: number;
  /** 칸 그림에 늘 곱하는 색 (없으면 원래 색) */
  baseTint?: number;
  shownHp: number;
  flashUntil: number;
  /** 다음 번쩍임·타격 불꽃을 띄울 수 있는 시각 */
  flashReadyAt: number;
  radius: number;
  tint: TintKey;
  /** 8-2 열차 두 대: 몇 번째 열차의 칸인지 (없으면 0) */
  train?: number;
}

/** 이번 프레임에 맞을 수 있는 마디 (화면 안, 원형 충돌) */
export interface Target {
  x: number;
  y: number;
  r: number;
  view: SegView;
}

/** 무기가 전투 화면에 요청하는 것들 */
export interface WeaponHost {
  readonly targets: Target[];
  readonly stats: BuildStats;
  /** 전투 시작 후 흐른 게임 시간 (초, 배속 반영) */
  readonly now: number;
  readonly layoutKind: LayoutKind;
  /** 롤러가 아래에서 반사되는 y */
  readonly rollerBottom: number;
  /** (x, y)에 있는 로봇의 조준 방향 (라디안). 하단형은 항상 위 */
  aimAngle(x: number, y: number): number;
  /** 중앙형 자동 조준 중이면 조준하는 칸 (양팔 탄이 이 칸으로 모이게), 아니면 없음 */
  aimTarget(): Target | undefined;
  has(weapon: WeaponId): boolean;
  /** 스킬 카드 레벨에 따른 무기 피해 배율 */
  cardMul(weapon: WeaponId): number;
  /** 효과음 */
  sfx(id: string): void;
  /** 피해를 주고 연출까지 처리 */
  hitTarget(t: Target, baseDamage: number, weapon?: WeaponId): void;
  /** 폭발 연출 (미사일 폭발, 궤도 폭격): 빛 번짐 + 충격파 고리 */
  burst(x: number, y: number, radius: number, weapon: WeaponId): void;
  /** (x, y) 반경 안 마디를 느리게 */
  slowAround(x: number, y: number, radius: number, slow: number, duration: number): void;
  /** 랜덤 보급: 열차 전체를 잠깐 멈춤 */
  freezeAll(duration: number): void;
  /** 궤도 폭격: 화면이 잠깐 하얗게 번쩍임 */
  flash(): void;
  /** 랜덤 보급: 모든 무기 피해를 잠깐 올림 */
  boostDamage(mul: number, duration: number): void;
}

/** 무기를 쏘는 로봇 하나 */
export interface RobotRef {
  index: number;
  damageScale: number;
  pos(): { x: number; y: number };
}

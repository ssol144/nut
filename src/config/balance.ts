/**
 * 모든 밸런스·경제 수치는 이 파일에만 둔다.
 * 다른 파일에서 숫자를 직접 쓰지 말고 여기서 가져온다.
 * (1단계 시제품: 전투에 필요한 값만 있음. 경제 수치는 3단계에서 추가)
 */

/** 기준 해상도 (세로) */
export const SCREEN = {
  width: 720,
  height: 1280,
} as const;

/** 지그재그 경로 모양 */
export const PATH = {
  /** 경로 좌우 끝 x (U턴 반원 중심이 이 위치) */
  left: 80,
  right: 640,
  /** 화면 위 바깥 진입 시작 y. 여기서 세로로 내려와 첫 줄로 꺾인다 */
  entryY: -80,
  /** 첫 줄 y (상단 HUD 아래) */
  topY: 160,
  /** 마지막 줄 y */
  bottomY: 880,
  /** 가로 줄 수 (U턴 수 = 줄 수 − 1) */
  rows: 8,
  /** 반원 U턴을 몇 개의 직선으로 근사할지 (클수록 매끄러움) */
  arcSteps: 24,
  /** 방어선 y. 마지막 줄 끝에서 여기까지 내려오면 패배 */
  defenseY: 965,
} as const;

/** 행렬(지네) 공통 */
export const CHAIN = {
  /** 마디 사이 기본 간격 (경로 거리, px) */
  spacing: 54,
  /** 빈자리를 따라잡을 때 속도 배수 */
  catchUpMultiplier: 3,
  /** 시작할 때 머리가 경로 위 어디에 있을지 (px). 0이면 경로 시작점 */
  startDistance: 60,
  /** 충돌 반지름 */
  segmentRadius: 25,
  headRadius: 33,
} as const;

/** 스테이지 생성 공식 (10장) */
export const STAGE_FORMULA = {
  baseSegments: 30,
  segmentsPerStage: 2,
  maxSegments: 90,
  baseHp: 10,
  hpGrowth: 1.12,
  /** 마디 i번째 체력 = 기본 체력 × (1 + perIndexHp × i) */
  perIndexHp: 0.05,
  headHpMultiplier: 8,
  bossHpMultiplier: 40,
  baseSpeed: 40,
  speedPerStage: 0.8,
  maxSpeed: 110,
  /** n번째 마디마다 보급 상자 (2단계부터 사용) */
  supplyEvery: 12,
  stagesPerWorld: 10,
  worlds: 5,
} as const;

/** 주인공 */
export const PLAYER = {
  y: 1110,
  /** 좌우 이동 한계 (화면 가장자리에서 떨어진 거리) */
  edgeMargin: 50,
  /** 드래그 이동 배율 (1 = 손가락 움직인 만큼) */
  dragRatio: 1.15,
} as const;

/** 무기 수치 (1단계: 레이저만) */
export const LASER = {
  damage: 1,
  /** 초당 발사 수 */
  fireRate: 9,
  bulletSpeed: 1500,
  bulletRadius: 7,
  /** 양팔 포구 간격의 절반 (번갈아 발사) */
  muzzleOffsetX: 40,
  muzzleOffsetY: -38,
  /** 화면에 동시에 있을 수 있는 최대 탄 수 (오브젝트 풀 크기) */
  poolSize: 60,
} as const;

/** 연출 */
export const FX = {
  hitFlashMs: 60,
  damagePopupPool: 24,
  damagePopupMs: 450,
  debrisPerBreak: 7,
  headDebrisPerBreak: 16,
} as const;

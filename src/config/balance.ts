/**
 * 모든 밸런스·경제 수치는 이 파일에만 둔다.
 * 다른 파일에서 숫자를 직접 쓰지 말고 여기서 가져온다.
 * (경제 수치는 3단계에서 차례로 추가)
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

/**
 * 배치 (5-7장). 하단형: 주인공 아래·위로 사격·좌우 이동. 중앙형: 주인공 가운데 고정·자동 조준.
 */
export const LAYOUT = {
  /** 월드 안에서 중앙형이 되는 번호 */
  centerIndices: [5, 10],
  /** 월드별 로봇 수 (월드 1~5) */
  robotsByWorld: [1, 1, 1, 2, 3],
  /** 추가 로봇의 피해 배율 (2번, 3번) */
  extraRobotDamage: [0.6, 0.4],
  /** 하단형 3번 로봇: 가운데 고정, 주인공보다 이만큼 위 */
  thirdRobotOffsetY: -90,
} as const;

/** 하단형 세로 기둥 경로 */
export const COLUMN_PATH = {
  /** 홀수. 7개면 경로 길이가 가로 줄 경로와 비슷해짐 */
  columns: 7,
  left: 80,
  right: 640,
  /** 위·아래 U턴이 반지름(기둥 간격/2 ≈ 47)만큼 불룩하므로 HUD·방어선과 떨어지게 */
  topY: 170,
  bottomY: 860,
} as const;

/**
 * 8-1 하단형 새 경로 (왼쪽 기준, 좌우 반전으로 오른쪽 판도 만듦). 길이는 가로 지그재그와 ±10% 안.
 * side: 화면 왼쪽 벽 중간에서 가로로 튀어나와 지그재그로 내려옴
 * climb: 왼쪽 벽 아래쪽에서 나와 지그재그로 거슬러 올라간 뒤, 오른쪽 끝을 따라 방어선까지 내리꽂음
 * dive: 왼쪽 위에서 바닥 근처까지 쭉 내려왔다가 다시 올라가, 오른쪽 넓은 칸을 지그재그로 내려옴
 */
export const SIDE_PATH = { entryX: -80, left: 80, right: 640, topY: 250, bottomY: 880, rows: 8 } as const;
/** 8-3 사용자 요청 "옆 빈 공간이 남는다": 줄을 내리꽂는 기둥 바로 옆까지 넓힘 (right 540 → 585, 기둥 670 → 688) */
export const CLIMB_PATH = { entryX: -80, left: 80, right: 585, bottomY: 880, topY: 240, rows: 9, dropX: 688, cornerRadius: 50 } as const;
/**
 * 8-2 열차 두 대 (사용자 결정 "추천안대로"): 월드 4·5의 3·6·8번째 판 (보스·중앙형 판 제외).
 * 처음엔 월드 3도 2판이었으나, 로봇 1대로 양쪽 열차를 오가며 막기 너무 어려워 사용자 결정으로 뺌.
 * 칸 수·체력 합은 한 대일 때와 같고 반씩 나눈다. 두 열차는 화면 왼쪽 절반·오른쪽 절반에서 겹치지 않게 내려온다.
 * 경로가 짧은 만큼 속도를 낮춰 방어선까지 걸리는 시간은 한 대일 때와 같다.
 * outer/inner = 왼쪽 열차 줄의 바깥·안쪽 끝 x (오른쪽 열차는 좌우 반전).
 * 등장: top = 가운데 틈 위에서 내려옴, wall = 화면 옆 벽에서 튀어나옴, colOut·colIn = 세로로 쭉 내려왔다 올라감.
 */
export type TwinEntryId = 'top' | 'wall' | 'colOut' | 'colIn';
export const TWIN = {
  indicesByWorld: { 4: [3, 6, 8], 5: [3, 6, 8] } as Record<number, readonly number[]>,
  outer: 70,
  inner: 280,
  topY: 180,
  bottomY: 880,
  rows: 9,
  wallX: -80,
  /**
   * 속도 추가 배수. 1이면 방어선까지 걸리는 시간이 한 대일 때와 같음.
   * 자동 전투 측정 결과에 맞춰 조정 (CLAUDE.md 17장 8-2).
   */
  speedBoost: 1.6,
  /**
   * 세로형 (8-2 뒤 사용자 요청 "위에서 아래로 쭉 내려왔다가 다시 올라가는 경로도"):
   * 위쪽 절반에서 기둥 3개를 내려갔다 올라갔다 내려간 뒤, 아래쪽 절반은 가로 지그재그.
   * colOut = 바깥쪽 기둥부터, colIn = 가운데 쪽 기둥부터.
   * 기둥을 방어선까지 내리면 머리가 로봇 쪽으로 곧장 내려와 레이저가 머리만 맞혀 아무것도 못 부숨 (측정 0~2%)
   */
  colTopY: 200,
  colBottomY: 480,
  columns: 3,
  colRowsTopY: 560,
  colRows: 5,
  colCornerRadius: 40,
  /**
   * 판마다 돌리는 (왼쪽, 오른쪽) 등장 조합. 두 대 판 6개가 모두 다름
   */
  pairs: [
    ['top', 'wall'],
    ['colIn', 'top'],
    ['colOut', 'colIn'],
    ['wall', 'top'],
    ['colIn', 'wall'],
    ['wall', 'wall'],
  ] as readonly (readonly [TwinEntryId, TwinEntryId])[],
} as const;

export const DIVE_PATH = {
  diveX: 80,
  climbX: 170,
  bottomY: 840,
  topY: 180,
  rowsLeft: 290,
  rowsRight: 640,
  rowsBottomY: 880,
  rows: 8,
  cornerRadius: 45,
} as const;

/** 중앙형: 바깥에서 안으로 감기는 둥근 사각 나선 */
export const CENTER = {
  x: 360,
  y: 695,
  /** 바깥 바퀴 반폭·반높이 */
  halfW: 300,
  halfH: 505,
  /** 바퀴 사이 간격 */
  gap: 110,
  /** 모서리 둥글기 */
  cornerRadius: 55,
  /** 방어 원 반지름 (머리가 여기 닿으면 패배) */
  defenseRadius: 150,
  /** 진입로 시작 (화면 위 바깥) */
  entryY: -80,
  /** 추가 로봇 배치 반지름 (중앙형) */
  robotRing: 80,
} as const;

/** 행렬(지네) 공통 */
export const CHAIN = {
  /** 마디 사이 기본 간격 (경로 거리, px) */
  spacing: 54,
  /**
   * 스프링 따라잡기: 따라잡기 속도 = 현재 속도 + pull × (벌어진 거리 − 간격) + minExtra
   * pull 10, minExtra 60 → 1칸(54px) 빈자리가 약 0.23초에 메워짐
   */
  catchUpPull: 10,
  catchUpMinExtra: 60,
  /** 시작할 때 머리가 경로 위 어디에 있을지 (px). 0이면 경로 시작점 */
  startDistance: 60,
  /** 충돌 반지름 */
  segmentRadius: 25,
  headRadius: 33,
} as const;

/**
 * 돌진 (5-2-1장). 스테이지 n의 값 = 시작값 + 스테이지당 변화 × (n − 1)
 * 스테이지 1: 최고 ×2.5, 대기 7~10초 / 스테이지 50: 최고 ×3.7, 대기 약 4.5~7초
 */
/**
 * 출발 감속 (8-3 사용자 요청 "초반이 너무 어려워 카드가 나올 새가 없다"):
 * 판 시작 후 holdSec 동안 속도 ×mul, 이어서 rampSec 동안 원래 속도로 돌아옴.
 * 꼬리(체력 높은 칸)가 로봇 가까이 먼저 지나가는 '올라갔다 내리꽂기' 경로에만 (사용자 결정). 레이드는 제외
 */
export const OPENING = {
  variants: ['climbLeft', 'climbRight'],
  mul: 0.6,
  holdSec: 15,
  rampSec: 10,
} as const;

export const SURGE = {
  peakBase: 2.5,
  peakPerStage: 0.025,
  /** 8-3 사용자 요청 "속도 빨라지는 텀이 너무 짧다": 대기 시간 1.5배 (7→10.5, 10→15, 바닥 3→4.5) */
  waitMinBase: 10.5,
  waitMinPerStage: -0.075,
  waitMaxBase: 15,
  waitMaxPerStage: -0.09,
  /** 대기 시간이 이보다 짧아지지는 않음 */
  waitFloor: 4.5,
  /** 단계별 시간 (초) */
  warnTime: 0.6,
  rampUpTime: 0.25,
  holdTime: 1.0,
  rampDownTime: 0.8,
  /** 맨 앞 마디가 경로의 이 비율을 넘으면 돌진 금지 (0.9 = 마지막 10%) */
  safeZoneRatio: 0.9,
  /** 첫 돌진은 전투 시작 후 최소 이만큼 지나서 */
  firstDelay: 5,
} as const;

/** 스테이지 생성 공식 (10장) */
export const STAGE_FORMULA = {
  baseSegments: 30,
  segmentsPerStage: 2,
  maxSegments: 90,
  baseHp: 10,
  /** 3-3a: 1.12 → 1.043 (스킬 카드 복리 +15%와 맞춤. #sim 측정 기준) */
  hpGrowth: 1.043,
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

/**
 * 월드별 보정 (8-3 사용자 요청 "1-9가 새 계정으로 해도 너무 쉬워 카드를 금방 모은다", C안):
 * 속도 배수, 칸 수 배수 (반올림), 체력 배수. 없는 월드는 1
 */
export const WORLD_TUNE: Record<
  number,
  { speedMul: number; segmentMul: number; hpMul: number; hpExceptVariants?: readonly string[] }
> = {
  1: { speedMul: 1.3, segmentMul: 1.2, hpMul: 1.5 },
  /**
   * 8-3 사용자 요청 "월드 3이 너무 쉽다 (전투력 226 < 권장 262인데 3-1~3-6 모두 100%)".
   * 세로 지그재그 판(3-3·3-9)은 이미 기준 레벨 근처라 체력을 올리지 않음
   */
  3: { speedMul: 1, segmentMul: 1, hpMul: 1.3, hpExceptVariants: ['columnsLeft', 'columnsRight'] },
};

/** 주인공 */
export const PLAYER = {
  y: 1110,
  /** 좌우 이동 한계 (화면 가장자리에서 떨어진 거리) */
  edgeMargin: 50,
  /** 드래그 이동 배율 (1 = 손가락 움직인 만큼) */
  dragRatio: 1.15,
} as const;

/** 시뮬레이션 한 번에 진행할 최대 시간 (초). 2배속·프레임 저하에도 탄이 마디를 뚫고 지나가지 않게 잘게 나눔 */
export const SIM_STEP = 1 / 60;
/** 한 프레임 최대 시간 (초). 이보다 길게 멈췄다 돌아오면 잘라냄 */
export const MAX_FRAME = 0.1;

/** 배속 버튼 */
export const SPEED_2X = 2;

/** 무기 수치 (6장). 강화 단계별 증가량은 UPGRADES */
export const LASER = {
  damage: 1,
  /** 초당 발사 수 */
  fireRate: 9,
  bulletSpeed: 1500,
  bulletRadius: 7,
  /** 양손 총구 간격의 절반 (번갈아 발사). 9단계 햄스터 그림의 총 위치 (예전 로봇 40) */
  muzzleOffsetX: 31,
  muzzleOffsetY: -66,
  /** 연발 줄 사이 가로 간격 */
  streamGap: 16,
  /** 관통 카드: 칸을 뚫을 때마다 피해 배수 (1 = 그대로) */
  pierceFalloff: 1,
  /** 화면에 동시에 있을 수 있는 최대 탄 수 (오브젝트 풀 크기) */
  poolSize: 160,
} as const;

export const DRONE = {
  count: 2,
  damage: 2,
  /** 같은 마디를 다시 때리기까지 (초) */
  hitCooldown: 0.3,
  /** 주인공 주위 회전 반지름. 하단형은 아래쪽 2~3줄까지 닿도록 크게 */
  orbitRadiusBottom: 280,
  orbitRadiusCenter: 210,
  /** 회전 속도 (라디안/초) */
  angularSpeed: 2.6,
  radius: 18,
} as const;

export const CHAIN_LIGHTNING = {
  interval: 1.1,
  damage: 3,
  bounces: 2,
  /** 튕길 수 있는 최대 거리 */
  bounceRange: 210,
  speed: 1300,
  radius: 10,
  poolSize: 12,
  /** 번개 선이 보이는 시간 (초) */
  boltShowTime: 0.16,
} as const;

export const FROST = {
  interval: 1.6,
  damage: 2,
  /** 감속 비율 (0.3 = 30% 느려짐) */
  slow: 0.3,
  duration: 2.5,
  /** 맞은 지점에서 이 반경 안 마디가 느려짐 */
  areaRadius: 100,
  speed: 1200,
  radius: 12,
  poolSize: 12,
} as const;

export const ROLLER = {
  interval: 2.6,
  damage: 2,
  hitCooldown: 0.25,
  speed: 520,
  /** 발사 각도 범위 (수직에서 ± 라디안) */
  spread: 0.45,
  /** 위/아래 끝 반사 횟수 (좌우 벽은 항상 반사) */
  bounces: 1,
  radius: 26,
  poolSize: 10,
  /** 위쪽 반사 위치 (상단 HUD 아래) */
  topY: 120,
  /** 중앙형: 아래쪽 반사 위치 (화면 아래 − 이 값) */
  centerBottomMargin: 90,
  /** 중앙형: 사방 벽에서 튕기도록 위아래 반사 횟수 추가 */
  centerExtraBounces: 2,
} as const;

/** 유도 미사일: 가까운 칸을 쫓아가 폭발하고, 관통 수만큼 다음 칸으로 다시 쫓아감 (레일건 관통을 합침) */
export const MISSILE = {
  interval: 1.8,
  /** 한 번에 쏘는 수 */
  count: 2,
  damage: 3,
  /** 미사일 하나가 맞힐 수 있는 칸 수 (맞을 때마다 폭발) */
  pierce: 2,
  /** 폭발 범위 피해 (맞은 칸 주변) */
  blastRadius: 60,
  blastDamage: 1.5,
  speed: 560,
  /** 방향 전환 속도 (라디안/초) */
  turnRate: 6,
  /** 발사 각도 퍼짐 (라디안) */
  spread: 0.7,
  radius: 12,
  /** 이 시간이 지나면 사라짐 (초) */
  lifetime: 3,
  poolSize: 24,
} as const;

/** 충격파: 로봇 중심에서 퍼지는 고리. 지나가는 모든 칸에 한 번씩 피해 */
export const PULSE = {
  interval: 2.4,
  damage: 4,
  radius: 230,
  /** 고리가 퍼지는 속도 (px/초) */
  speed: 700,
  /** 고리 두께 (판정) */
  thickness: 26,
} as const;

/** 플라즈마 블레이드 (7-1): 조준 방향 부채꼴로 퍼져 나가는 칼날 물결. 지나가는 칸마다 한 번씩 피해 */
export const BLADE = {
  interval: 1.4,
  damage: 5,
  /** 부채꼴 전체 각도 (도) */
  angle: 120,
  /** 칼날이 닿는 거리. 하단형에서 아래 2~3줄까지 닿게 */
  range: 480,
  /** 퍼지는 속도 (px/초) */
  speed: 1100,
  /** 칼날 두께 (판정) */
  thickness: 34,
} as const;

/** 랜덤 보급 (7-1): 일정 시간마다 효과 4가지 중 하나. 1번 로봇만 가짐 (효과가 겹치지 않게) */
export const GACHA = {
  interval: 8,
  /** 강화 1단계마다 주기 감소 비율 */
  intervalCutPerLevel: 0.15,
  /** 효과별 뽑힐 비율 (bolt, freeze, boost, missiles 순) */
  weights: [1, 1, 1, 1],
  /** ① 번개: 화면 안 칸 n개에 피해 */
  boltCount: 5,
  boltDamage: 6,
  /** ② 정지: 열차 전체 멈춤 (초) */
  freezeTime: 2,
  /** ③ 공격력 증가 (모든 무기, 모든 로봇) */
  boostMul: 1.5,
  boostTime: 5,
  /** ④ 미사일 한 번에 n발 (유도 미사일 수치로 날아감) */
  missileCount: 6,
  /** 효과 이름이 로봇 위에 떠 있는 시간 (초) */
  labelTime: 1.1,
} as const;

/** 궤도 폭격 (7-2): 주기적으로 화면 안 모든 칸에 피해. 1번 로봇만 가짐 (화면 전체 효과가 로봇 수만큼 겹치지 않게) */
export const ORBITAL = {
  interval: 12,
  /** 강화 1단계마다 주기 감소 (초) */
  intervalCutPerLevel: 1.5,
  damage: 8,
  /** 머리·보스는 이 비율만 */
  headMul: 0.5,
  /** 조준 표시 후 폭발까지 (초) */
  warnTime: 0.6,
} as const;

/** 블랙홀 탄 (7-2): 칸이 가장 많이 모인 곳에 생겨 안의 칸을 붙잡고(감속) 계속 피해 */
export const BLACKHOLE = {
  interval: 5,
  /** 유지 시간 (초). 강화 1단계마다 +durationPerLevel */
  duration: 2.5,
  radius: 120,
  /** 초당 피해 (tick초마다 나눠서). 7-2 측정: 4는 영웅 무기보다 약해서 10 */
  dps: 10,
  tick: 0.5,
  /** 안에 든 칸의 감속 (붙잡힘). 행렬 전체 속도가 이만큼 느려짐 */
  slow: 0.5,
  /** 무한 모드 최고 점수가 이 이상이면 해금. 7-2 측정: 카드 Lv16이면 약 6~7분 버틸 때 (Lv16 한 판 끝 약 540만점) */
  unlockScore: 1_000_000,
} as const;

/** 중앙형 조준 조작 (5-7장) */
export const AIM = {
  /** 손가락이 로봇에서 이보다 가까우면 방향을 바꾸지 않음 (흔들림 방지, px) */
  minFingerDist: 60,
  /** 자동/고정 조준 버튼 크기 */
  buttonW: 180,
  buttonH: 64,
  /** 조준 화살표가 로봇 중심에서 떨어진 거리 */
  arrowRadius: 82,
} as const;

/** 카드 뽑기 가중치. 중앙형에서는 사방을 공격하는 무기 카드가 더 자주 나온다 */
export const CARD_WEIGHT = {
  centerFavored: ['drone', 'pulse', 'missile'],
  centerBonus: 2,
} as const;

/**
 * 특별 카드 (8-3 사용자 결정): 보급 상자 3장 선택과 새로고침에서만 후보가 되고,
 * 다른 카드보다 weight배만큼 덜 나온다. 레벨업 3장 선택에는 나오지 않는다
 */
export const RARE_CARDS = {
  ids: ['laser.pierce'],
  weight: 1,
} as const;

/** 판 안 강화 카드 (7장). perLevel은 단계당 증가량, max는 최대 단계 */
export const UPGRADES = {
  'laser.streams': { perLevel: 1, max: 4 },
  'drone.count': { perLevel: 1, max: 4 },
  'chain.bounce': { perLevel: 1, max: 4 },
  'frost.slow': { perLevel: 0.1, max: 4 },
  'roller.bounce': { perLevel: 1, max: 4 },
  'missile.count': { perLevel: 1, max: 4 },
  'laser.pierce': { perLevel: 1, max: 3 },
  'pulse.radius': { perLevel: 40, max: 4 },
  'blade.angle': { perLevel: 30, max: 3 },
  'gacha.interval': { perLevel: 1, max: 3 },
  'orbital.interval': { perLevel: 1, max: 3 },
  'blackhole.duration': { perLevel: 0.5, max: 3 },
  'common.attack': { perLevel: 0.2, max: 5 },
  'common.rate': { perLevel: 0.15, max: 5 },
  'common.crit': { perLevel: 0.1, max: 5 },
} as const;

export const CRIT_MULTIPLIER = 2;
/** 한 판에 장착 가능한 무기 수 (레이저 포함) */
export const MAX_WEAPONS = 4;
/** 카드 선택지 수 */
export const CARD_CHOICES = 3;

/** 보급 상자 표시 (8-2 뒤 사용자 요청: 부수면 카드가 나오는지 확실히 알게) */
export const SUPPLY_FX = {
  /** 보급 상자 칸 그림 크기 배수 (충돌 반지름은 그대로) */
  carScale: 1.18,
  /** 선물 상자 리본: 칸 중심 위 거리, 좌우로 살랑이는 각도 */
  bowY: 30,
  bowSway: 0.12,
  /** 금빛 크기 (빛 그림 64px 기준 배수), 숨 쉬는 폭, 주기 */
  auraScale: 1.5,
  auraPulse: 0.25,
  auraAlpha: 0.85,
  pulseMs: 900,
  /** 부술 때 */
  burstGlowScale: 2.2,
  burstRingScale: 2.4,
  cardW: 34,
  cardH: 46,
  cardSpread: 0.6,
  cardFly: 110,
  cardMs: 380,
} as const;

/** 판 안 경험치 (5-4장). 레벨 n → n+1 필요량 = base + perLevel × (n − 1) */
export const XP = {
  base: 4,
  perLevel: 3,
  normal: 1,
  supply: 1,
  head: 5,
  boss: 20,
} as const;

/** 보스 (10장) */
export const BOSS = {
  /** 이 체력 비율 이하가 되면 폭주 */
  rageAt: 0.5,
  ragePeak: 2,
  rageHold: 5,
  rageWarn: 1.0,
  /** 등장 경고 표시 시간 (초) */
  introTime: 2.2,
  radius: 50,
  /** 보스 바로 뒤 칸을 더 띄우는 거리 (px). 보스 그림(140px)이 뒤 칸을 가려서 (v0.10.5 사용자 요청) */
  followGap: 46,
} as const;

/** 무적(개발자 메뉴) 또는 부활 시 행렬을 경로 뒤로 미는 거리 */
export const PUSH_BACK = 700;

/** 진동 (ms) */
export const HAPTICS = {
  boss: 120,
  supply: 40,
  defeat: 250,
} as const;

/** 효과음 (3-3c): 전체 크기와, 같은 소리를 다시 낼 수 있는 최소 간격 (ms) */
export const SOUND = {
  master: 0.5,
  minGapMs: { shoot: 90, break: 45, bigBreak: 120, button: 60, default: 40 } as Record<string, number>,
  /** 배경음악 크기 (효과음보다 작게) */
  music: 0.16,
  /** 일시정지 중 배경음악 크기 배수 */
  musicPausedMul: 0.35,
  /** 곡을 바꿀 때 줄였다 키우는 시간 (초) */
  musicFade: 0.6,
} as const;

/** 저사양 모드 (3-3c): 파편·피해 숫자를 줄이고 연기를 끔 */
export const LOW_SPEC = {
  debrisMul: 0.3,
  /** 피해 숫자를 n번에 한 번만 띄움 (치명타는 항상) */
  popupEvery: 3,
} as const;

/** 첫 판 안내 (3-3c) */
export const TUTORIAL = {
  /** 손가락 안내가 떠 있는 최대 시간 (초). 드래그하면 바로 사라짐 */
  handSeconds: 6,
  handSwingPx: 130,
} as const;

/** 연출 */
export const FX = {
  hitFlashMs: 60,
  /** 번쩍인 뒤 이만큼은 다시 번쩍이지 않음 (8-3 사용자 요청 "레이드 보스가 깨져 보인다": 계속 맞으면 하얗게만 보였음) */
  hitFlashGapMs: 180,
  /** 입체감: 열차·로봇 그림자 (화면 기준 오른쪽 아래로 비낌) */
  shadowDx: 7,
  shadowDy: 12,
  shadowAlpha: 0.38,
  robotShadowY: 58,
  robotShadowScale: 1.05,
  /** 타격 불꽃: 맞을 때마다 sparkPerHit개 (같은 칸은 hitFlashMs에 한 번) */
  sparkPerHit: 3,
  hitGlowScale: 0.7,
  /** 칸 파괴: 빛 번짐 + 충격파 고리 크기 (머리·보스는 headBreakMul배) */
  breakGlowScale: 1.1,
  breakRingScale: 1.5,
  headBreakMul: 2,
  /** 폭발형 무기(미사일 폭발·궤도 폭격)의 고리 */
  blastRingScale: 1.2,
  /** 빛·고리 그림을 최대 몇 개까지 동시에 (궤도 폭격 때 수십 개) */
  flarePool: 80,
  /** 피해 숫자가 튀어나오는 크기와 시간 */
  popupPunch: 1.6,
  popupPunchMs: 110,
  damagePopupPool: 24,
  damagePopupMs: 450,
  debrisPerBreak: 7,
  headDebrisPerBreak: 16,
} as const;

/** 스테이지 보상 (8-4장). "PerStage"는 스테이지 번호를 곱한다 */
export const REWARDS = {
  /** 8-3 사용자 요청 "돈이 너무 쉽게 벌린다": 클리어 20→10, 25% 상자 50→20, 100% 상자 100→40 (코인 수입 약 41%) */
  clearCoinsPerStage: 10,
  /** 상자 기준 생존 기록 (%) */
  chestThresholds: [25, 50, 100],
  chest25CoinsPerStage: 20,
  chest50Shards: 3,
  chest100Shards: 6,
  chest100CoinsPerStage: 40,
  firstClearNuts: 10,
  firstClearBossNuts: 50,
} as const;

/** 출석 7일 반복 (8-4장). 하루 빠져도 초기화하지 않음. 7일째는 영웅 조각도 */
export const ATTENDANCE = {
  nuts: [20, 20, 30, 20, 30, 30, 100],
  day7EpicShards: 3,
} as const;

/** 일일 퀘스트 4개 (8-4장): 목표치와 보상 (황금 너트) */
export const DAILY_QUEST = {
  targets: { clear3: 3, destroy500: 500, cardUp1: 1, bossOrEndless1: 1 },
  rewardEach: 15,
  allClearBonus: 40,
} as const;

/** 업적 (8-4장): 목표치와 보상 (황금 너트) */
export const ACHIEVEMENT = {
  worldClearNuts: 100,
  perfect10: { target: 10, nuts: 50 },
  allStages: { nuts: 200 },
  allWeapons: { target: 7, nuts: 100 },
  destroy10k: { target: 10_000, nuts: 50 },
  cardLv10: { target: 10, nuts: 100 },
} as const;

/** 저장 (11장) */
export const SAVE = {
  /** 2: 레일건 카드를 유도 미사일 카드로 합침 */
  version: 2,
  /** 저장값이 이 범위를 벗어나면 잘라낸다 (깨진 데이터 대비) */
  maxCurrency: 1e12,
} as const;

/** 개발자 메뉴 지급량 */
export const DEV = {
  giveCoins: 10_000,
  giveNuts: 1_000,
  /** '하루 넘기기' 한 번에 앞당기는 시간 (ms) */
  dayMs: 24 * 60 * 60 * 1000,
} as const;

/** 하루 초기화 시각 (8-5장, 기기 시간 기준) */
export const DAY = {
  resetHour: 5,
} as const;

/** 너트 창고 연출 (3-3a) */
export const DEFENSE_FX = {
  /** 머리가 경로의 이 비율 이상 오면 창고가 떤다 */
  shakeFromRatio: 0.85,
  shakePx: 2.5,
  /** 패배 시 열차로 빨려 가는 너트 수 */
  stolenNuts: 12,
  /** 패배 후 결과 화면까지 (ms) */
  defeatDelayMs: 1100,
} as const;

/**
 * 스킬 카드 (8-3, 9장). 레벨 n → n+1: 조각 shardsPerLevel × n + 코인 coinsPerLevel × n
 * 피해는 레벨마다 ×(1 + damagePerLevel) 복리 (3-3a 난이도 조정)
 */
export const SKILL_CARD = {
  damagePerLevel: 0.15,
  shardsPerLevel: 2,
  coinsPerLevel: 100,
  /**
   * 새로 열린 무기의 시작 레벨 = 이미 열린 카드 중 높은 topCards장 평균(반올림) − unlockLevelGap (최소 1).
   * 3레벨 낮으면 피해 약 66% (1.15^-3). 그대로 Lv1이면 월드 4 이후 해금 무기는 주력의 12~19% (7단계 뒤 사용자 결정)
   */
  unlockTopCards: 4,
  unlockLevelGap: 3,
} as const;

/**
 * 전투력 (8-3 사용자 요청 "적과 내 힘을 알 수 있게"):
 * 내 전투력 = 열린 카드 중 높은 topCards장의 피해 배수(1.15^(Lv−1)) 평균 × base.
 * 권장 전투력 = 10-1 난이도 기준 카드 레벨 1 + levelPerStage × (스테이지 − 1)의 피해 배수 × base.
 * 색: 내 전투력 ÷ 권장이 good 이상 초록, warn 이상 노랑(약 1레벨 낮음), 그 아래 빨강
 */
export const POWER = {
  base: 100,
  topCards: 4,
  levelPerStage: 0.3,
  good: 1,
  warn: 0.87,
} as const;

/** 판 안 카드 새로고침 가격 (황금 너트). 0 = 무료, 마지막 값이 이후 계속 (5-2 뒤 사용자 결정: 처음 2회 무료) */
export const REFRESH = {
  prices: [0, 0, 10, 20, 40],
} as const;

/** 부활 (8-2장) */
export const REVIVE = {
  price: 50,
  perRun: 1,
  /** 부활 시 행렬을 경로 뒤로 미는 거리 */
  pushBack: 700,
} as const;

/** 일일 상점 (8-3장). 해금된 무기 조각 묶음, 가격은 등급별 코인 */
export const SHOP = {
  items: 3,
  shardsPerItem: 5,
  /** 8-3: 코인 수입을 줄이면서 가격 2배 (매일 다 살 수 없게, 골라서 사게) */
  prices: { common: 300, rare: 600, epic: 1200, legendary: 2400 },
} as const;

/** 보급 캡슐 (8-2장). 1회 = 무기 하나의 조각 shardsPerDraw개 */
export const CAPSULE = {
  singlePrice: 100,
  tenPrice: 900,
  shardsPerDraw: 5,
  /** 등급 확률 (%). 해금된 무기가 없는 등급은 빼고 다시 나눈다 */
  rarityWeights: { common: 45, rare: 40, epic: 15, legendary: 0 },
} as const;

/** 온라인: 닉네임·친구 그룹 (12-1, 12-2장) */
export const ONLINE = {
  nicknameMin: 2,
  nicknameMax: 8,
  groupCodeLength: 6,
  /** 헷갈리는 0/O, 1/I 를 뺀 글자 */
  groupCodeChars: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
  /** 8-3: 전체 그룹 하나로 합침 → 20명 제한을 500명으로 (보안 규칙도 같은 값) */
  groupMaxMembers: 500,
  /** 모든 사람이 들어가는 그룹 문서 id */
  globalGroupId: 'global',
  /** 서버 응답을 기다리는 최대 시간 (ms) */
  requestTimeoutMs: 8000,
} as const;

/** 클라우드 저장 (11-2장) */
export const CLOUD_SAVE = {
  /** 저장이 바뀐 뒤 클라우드에 올리는 최소 간격 (ms) */
  minGapMs: 10_000,
} as const;

/** 무한 모드 (5-6장). 4-4 시작값: 친구들이 해본 뒤 조정 */
export const ENDLESS = {
  /** 이 스테이지의 기본 체력·속도·돌진으로 시작 */
  startStage: 50,
  /** 화면 배치(하단형, 로봇 3대)와 열차 모양은 이 스테이지 것을 쓴다 */
  layoutStage: 49,
  /** 칸 체력 = 시작 스테이지 기본 체력 × normalHpMul × hpGrowth^(지난 시간 / growthEverySec) */
  /** 무한 모드 조정(7단계 뒤): 3 → 1.5. 시작이 너무 세서 카드 Lv13은 1분 안에 끝났음 */
  normalHpMul: 1.5,
  headHpMul: 8,
  growthEverySec: 30,
  /** 1.15 → 1.6. 1.15는 카드 Lv16이면 한 판이 13분. 1.6이면 Lv13 약 4.5분 / Lv16 약 5분 / Lv19 약 6~8.5분 */
  hpGrowth: 1.6,
  /** 속도 배수 = 1 + speedGrowth × (지난 시간 / growthEverySec), 최대 maxSpeedMul */
  speedGrowth: 0.03,
  maxSpeedMul: 2,
  /** 처음 칸 수 (머리 포함) */
  initialSegments: 60,
  /** 살아있는 칸이 이보다 적어지면 뒤에 batch개를 이어 붙인다 */
  keepAlive: 45,
  batch: 20,
  supplyEvery: 12,
  /** 부서진 칸이 이만큼 쌓이면 정리 (메모리·속도) */
  pruneEvery: 60,
} as const;

/** 주간 무한 모드 랭킹 보상 (8-4장): 그룹 내 1~3위, 그 밖 참가자 */
export const WEEKLY_REWARD = {
  rankNuts: [150, 100, 70],
  participationNuts: 30,
} as const;

/** 랭킹 (12-3, 12-6장) */
export const RANKING = {
  /** 랭킹을 다시 읽기 전 최소 간격 (ms) */
  cacheMs: 60_000,
} as const;

/** 공동 레이드 (13장, 6단계). 6단계 시작값: 친구들이 해본 뒤 조정 */
export const RAID = {
  /** 한 판 제한 시간 (초, 게임 시간) */
  runSeconds: 90,
  /** 하루 도전 횟수 (05:00 초기화) */
  triesPerDay: 3,
  /** 보스 체력 = 예상 1판 데미지 × 인원 × 하루 도전 × daysToKill */
  daysToKill: 4,
  /**
   * 예상 1판 데미지 = 레이드 레벨 기본 체력 × 레이드 레벨이 속한 월드의 값.
   * 6단계 자동 전투 측정 (#sim=raid, 카드 Lv = 1 + 0.3 × (레벨 − 1), 레벨마다 2~3판 중간값).
   * 월드 4·5는 로봇이 2·3대라 크게 뛴다.
   * 8-3 다시 측정 (가로 지그재그 고정 + 카드 선택 14번 상한 + 호위칸 체력 증가, 레벨마다 3판 중간값):
   * 예전 [95, 150, 160, 550, 950]은 카드를 50번 넘게 고르던 때 값
   */
  expectedDamageMulByWorld: [90, 80, 100, 240, 250],
  /** 레이드 레벨 = 그룹원 도전 스테이지(클리어 + 1) 평균. 이 범위로 자름 */
  minLevel: 1,
  maxLevel: 50,
  /** 호위칸 체력 = 레이드 레벨 기본 체력 × escortHpMul */
  escortHpMul: 2,
  /** 호위칸 체력이 escortGrowEvery초마다 ×escortGrowMul (뒤에 붙는 칸부터). 8-3 사용자 요청 "카드만 계속 고른다" */
  escortGrowMul: 1.25,
  escortGrowEvery: 15,
  /** 경로 종류 (보스 월드 순서대로 돌림) */
  pathVariants: ['rowsLeft', 'rowsRight'] as const,
  /** 한 판 카드 선택 최대 횟수 (레벨업·보급 상자 합). 다 쓰면 보급 상자도 더 안 나옴 */
  maxPicks: 14,
  supplyEvery: 12,
  /** 처음 칸 수 (보스 포함), 살아있는 칸이 keepAlive보다 적으면 batch개를 뒤에 붙임 */
  initialSegments: 40,
  keepAlive: 30,
  batch: 15,
  pruneEvery: 60,
  /** 이동 속도 = 레이드 레벨 속도 × speedMul */
  speedMul: 1,
  /** 보스가 방어선에 닿으면 행렬 전체를 이만큼 뒤로 (패배 없음) */
  pushBack: 900,
  /** 보스에게 호위칸 1칸 체력만큼 피해를 줄 때마다 호위칸 1칸 경험치 */
  bossXpPerEscortHp: 1,
  /** 보상 (사용자 결정 "추천안"): 처치 시 전원 killNuts, 기여도 1~3위 추가. 못 잡으면 깎은 비율만큼 */
  killNuts: 200,
  rankBonusNuts: [150, 100, 70],
  /** 그룹 문서에서 레이드 상태를 다시 읽기 전 최소 간격 (ms) */
  cacheMs: 30_000,
} as const;

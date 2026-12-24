/**
 * 테마 공통 인터페이스. 화면에 보이는 그림·색·이름은 전부 테마가 제공한다.
 * 그리는 함수는 (0,0)을 왼쪽 위로 하는 상자 안에 그리고, 그 상자 크기를 돌려준다.
 * 마디·머리 그림은 오른쪽(+x)을 진행 방향으로 그린다 (화면에서 경로 방향으로 회전함).
 */
import type Phaser from 'phaser';
import type { Rarity } from '../config/weapons';
import type { CardEffect, CardId } from '../core/upgrades';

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
    gold: string;
    rarity: Record<Rarity, string>;
    /** 9단계: 2안 적 아래 체력 숫자 판 배경 */
    hpPlate: string;
  };
  /** 9단계: 전투 화면 그림 배경을 덮는 검은 막의 진하기 (0~1) */
  battleDim: number;
  /** 9단계: 메뉴 화면 배경 그림을 덮는 검은 막의 진하기 */
  menuDim: number;
  /** 9-4: 초록(가능) 버튼은 파랑 그림에, 빨강(위험) 버튼은 주황 그림에 곱하는 색 */
  btnGoodTint: number;
  btnDangerTint: number;
  /** 9-4: 로비 보스 칸 판 그림에 곱하는 색 */
  bossPanelTint: number;
  /** 9-4: 퀘스트 강조 줄(업적 등) 판 그림에 곱하는 색 */
  highlightPanelTint: number;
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
    xpBar: number;
    frostTint: number;
    bolt: number;
    pulse: number;
    blast: number;
    /** 플라즈마 블레이드 칼날 (7-1) */
    blade: number;
    /** 블랙홀 탄 가운데 (7-2) */
    hole: number;
    /** 블랙홀 탄 소용돌이 고리 (7-2) */
    holeGlow: number;

    warning: number;
    gold: number;
    rarity: Record<Rarity, number>;
    /** 그림자 색 (입체감) */
    shadow: number;
    /** 칸을 부술 때 빛·충격파 색 */
    breakGlow: number;
    supplyGlow: number;
    supplyCards: readonly number[];
    /** 무기별 타격 불꽃 색 (없으면 hitFlash) */
    impact: Record<string, number>;
  };
}

export interface ThemeText {
  gameTitle: string;
  weaponNames: Record<string, string>;
  /** 랜덤 보급 효과 이름 (balance.ts GACHA.weights 순서: 번개, 정지, 공격력, 미사일) */
  gachaEffects: string[];
  worldNames: string[];
  /** 예: "1-3 달 기지 외곽" */
  stageName(stage: number, world: number, indexInWorld: number, isBoss: boolean): string;
  bossNames: string[];
  rarityNames: Record<Rarity, string>;
  /** 카드 제목 (예: "회전 드론", "레이저 연발") */
  cardTitle(card: CardId): string;
  /** 카드 설명 (예: "드론 2개 → 3개") */
  cardDesc(card: CardId, effect: CardEffect | null): string;
  ui: {
    endlessName: string;
    endlessScore: (score: string) => string;
    tapToStart: string;
    dragHint: string;
    /** 첫 판 안내 */
    tutorialDrag: string;
    tutorialPick: string;
    autoAimHint: string;
    paused: string;
    autoPaused: string;
    tapToResume: string;
    resume: string;
    retry: string;
    nextStage: string;
    cleared: string;
    defeated: string;
    defeatedSub: string;
    survival: string;
    progress: string;
    /** 돌진 예고 표시 */
    surgeMark: string;
    /** 준비 화면 이야기 한 줄 */
    story: string;
    /** 방어선 이름 */
    speedUp: string;
    chooseUpgrade: string;
    levelUp: string;
    supplyBox: string;
    newWeapon: string;
    rareCard: string;
    maxLevel: string;
    level: string;
    bossWarning: string;
    bossRage: string;
    speed1x: string;
    speed2x: string;
    lobby: string;
    invincible: string;
    refresh: string;
    aimAuto: string;
    aimHold: string;
    free: string;
    freeLeft: (n: number) => string;
    reviveTitle: string;
    owned: string;
    ownedNuts: string;
    revived: string;
    reviveDesc: string;
    revive: string;
    giveUp: string;
    notEnoughNuts: string;
  };
  lobby: {
    guestName: string;
    recommendedPower: string;
    myPower: string;
    startBattle: string;
    locked: string;
    /** 잠긴 월드 안내 (예: "1-10 클리어 시 열림") */
    worldLockHint(prevBossStage: string): string;
    bestRecord: string;
    notPlayed: string;
    tabs: { shop: string; cards: string; battle: string; quest: string; ranking: string };
    comingSoon: string;
    endless: string;
    endlessLocked: string;
    endlessBest: (score: string) => string;
    weeklyReward: (rank: number, nuts: number) => string;
  };
  /** 공동 레이드 (13장) */
  raid: {
    title: string;
    lobbyButton: string;
    bossAppears: string;
    battleTitle: (boss: string) => string;
    story: (seconds: number) => string;
    hud: (secondsLeft: number, damage: string) => string;
    pushedBack: string;
    killedBanner: string;
    stop: string;
    resultTitle: string;
    killedTitle: string;
    runDamage: (v: string) => string;
    saving: string;
    saveFailed: string;
    groupKilled: string;
    bossLeft: (percent: number) => string;
    myTotal: (v: string) => string;
    myRank: (rank: number) => string;
    backToRaid: string;
    share: (boss: string, damage: string, rank?: number) => string;
    hpLine: (left: string, max: string, percent: number) => string;
    triesLeft: (left: number, max: number) => string;
    challenge: string;
    noTries: string;
    killed: string;
    starting: string;
    startFailed: string;
    rewardInfo: (kill: number, bonus: readonly number[]) => string;
    contributors: string;
    noContributors: string;
    contributionRow: (damage: string, percent: number) => string;
    levelLine: (level: number, members: number) => string;
    rewardClaimed: (nuts: number) => string;
    loading: string;
  };
  ranking: {
    title: string;
    tabStage: string;
    tabEndless: string;
    tabRaid: string;
    needLogin: string;
    needGroup: string;
    login: string;
    group: string;
    loading: string;
    failed: string;
    empty: string;
    stageRow: (stage: string, nextPercent: number | null) => string;
    me: string;
    offline: string;
    noStage: string;
    endsIn: (d: number, h: number, m: number) => string;
    rewardInfo: (rankNuts: readonly number[], participation: number) => string;
    refresh: string;
  };
  cards: {
    title: string;
    levelUp: string;
    locked: string;
    /** 해금 조건 안내 (bossStage 예: "1-10") */
    unlockByStage: (bossStage: string) => string;
    /** score: 해금 점수 (0이면 빈 문자열) */
    unlockByEndless: (score: string) => string;
    damage: (pct: number) => string;
    notEnough: string;
    leveled: string;
  };
  quest: {
    title: string;
    tabs: { attendance: string; daily: string; achievements: string };
    day: (n: number) => string;
    attendanceDesc: string;
    claim: string;
    claimed: string;
    today: string;
    /** 일일 퀘스트 이름 (target: 목표치) */
    daily: Record<string, (target: number) => string>;
    allBonus: string;
    resetIn: (h: number, m: number) => string;
    /** 업적 이름 (arg: 월드 번호 등, target: 목표치) */
    achievements: Record<string, (target: number, arg?: number) => string>;
    rewardNuts: (n: number) => string;
    got: (n: string) => string;
    epicShards: (n: number) => string;
  };
  settings: {
    title: string;
    sound: string;
    music: string;
    vibration: string;
    lowSpec: string;
    lowSpecDesc: string;
    backup: string;
    backupDesc: string;
    copyCode: string;
    copied: string;
    copyManual: string;
    restore: string;
    restoreTitle: string;
    restorePlaceholder: string;
    restoreConfirm: string;
    restoreDone: string;
    restoreBad: string;
    cancel: string;
    apply: string;
    close: string;
    version: (v: string) => string;
    on: string;
    off: string;
    account: string;
    loggedInAs: (name: string) => string;
    guest: string;
    login: string;
    logout: string;
    loggedOut: string;
    change: string;
    group: string;
    groupNone: string;
    groupOf: (code: string, n: number) => string;
    groupView: string;
    groupJoin: string;
    offline: string;
  };
  profile: {
    joining: string;
    nickTitle: string;
    nickDesc: string;
    nickTap: string;
    nickDialog: string;
    nickPlaceholder: string;
    nickError: { short: string; long: string; chars: string };
    next: string;
    save: string;
    saved: string;
    groupTitle: string;
    groupDesc: string;
    create: string;
    join: string;
    later: string;
    codeDialog: string;
    codePlaceholder: string;
    created: string;
    joined: (n: number) => string;
    yourCode: string;
    shareHint: string;
    copyCode: string;
    copied: string;
    start: string;
    members: (n: number) => string;
    leave: string;
    leaveConfirm: string;
    left: string;
    close: string;
    cancel: string;
    working: string;
    errors: Record<string, string>;
  };
  sync: {
    title: string;
    desc: string;
    local: string;
    cloud: string;
    stage: (n: number) => string;
    money: (coins: string, nuts: string) => string;
    savedAt: (t: number) => string;
    use: string;
    warn: string;
  };
  login: {
    subtitle: string;
    google: string;
    guest: string;
    guestDesc: string;
    working: string;
    failed: string;
    cancelled: string;
  };
  shop: {
    title: string;
    daily: string;
    resetIn: (h: number, m: number) => string;
    buy: string;
    bought: string;
    shardsN: (n: number) => string;
    capsule: string;
    capsuleDesc: (shards: number) => string;
    draw: (n: number) => string;
    rates: (common: number, rare: number, epic: number) => string;
    results: string;
    notEnoughCoins: string;
    notEnoughNuts: string;
    ok: string;
  };
  result: {
    newBest: string;
    rewards: string;
    noRewards: string;
    clearCoins: string;
    firstClear: string;
    chestCoins: string;
    shards: (weaponName: string, n: number) => string;
    unlocked: (weaponName: string, level: number) => string;
    stageOpened: (name: string) => string;
    build: string;
    copy: string;
    copied: string;
    /** 기록 복사 문구 (stage 예: "3-7") */
    shareText: (stage: string, cleared: boolean, percent: number, weapons: string[], rank?: number) => string;
    shareEndless: (score: string, weapons: string[], rank?: number) => string;
    endlessTitle: string;
    endlessBest: (score: string) => string;
    endlessWeekBest: (score: string) => string;
    rankChange: (before: number, after: number) => string;
    rankLoading: string;
    endlessStats: (destroyed: number, seconds: number, level: number) => string;
  };
  dev: {
    title: string;
    stage: string;
    start: string;
    invincible: string;
    fps: string;
    levelUp: string;
    surge: string;
    killAll: string;
    close: string;
    giveCoins: string;
    giveNuts: string;
    unlockAll: string;
    resetData: string;
    resetConfirm: string;
    nextDay: string;
    done: string;
    on: string;
    off: string;
  };
  /** 큰 수를 한국식 단위로 줄임 (12,500 → 1.2만) */
  formatNumber(n: number): string;
}

/** 스테이지별 적 열차 모양. 내용은 테마가 정한다 (key는 텍스처 이름에 쓰임) */
export interface StageLook {
  key: string;
  /** 화물칸 그림 종류 수 */
  carKinds: number;
  /** 머리 뒤 칸들이 쓰는 그림 번호 순서 (반복) */
  pattern: number[];
}

/** 9단계: 그림 파일로 그린 적 (판마다 하나의 그림체) */
export interface EnemyArt {
  /** critter: 2안 캐릭터, 늘 똑바로 서서 가는 쪽을 봄 / train: 1안 열차, 길을 따라 돌아감 */
  style: 'critter' | 'train';
  /** 텍스처 이름 (그림은 오른쪽을 봄) */
  head: string;
  /** 머리 뒤 칸 그림 (칸 번호 순서로 돌려 씀) */
  body: string[];
  /** critter: 아래로 내려올 때 쓰는 정면 그림 (머리·몸 공통, 없으면 늘 옆모습) */
  front?: string;
  supply: string;
  /** 칸 사이 연결고리 */
  link?: string;
  /** 칸 그림에 곱할 색 */
  tint?: number;
  /** 화면에 그릴 크기 (긴 쪽 px) */
  headSize: number;
  /** 머리 그림에서 앞쪽이 차지하는 비율 (긴 기관차는 뒤로 길게) */
  headFront: number;
  bodySize: number;
  supplySize: number;
}

export interface Theme {
  id: string;
  palette: Palette;
  text: ThemeText;
  drawPlayer(g: G): Size;
  /** variant: 0/1 회색 두 톤 번갈아 */
  /** 스테이지마다 다른 열차 모양 */
  stageLook(stage: number, world: number, indexInWorld: number): StageLook;
  /** 화물칸 (kind: 0 ~ carKinds−1) */
  drawSegment(g: G, look: StageLook, kind: number): Size;
  /** 보급 상자 칸 */
  drawSupply(g: G): Size;
  /** 보급 상자 위 리본 매듭 (늘 똑바로 섬) */
  drawSupplyBow(g: G): Size;
  /** 머리 (기관차) */
  drawHead(g: G, look: StageLook): Size;
  /** 월드 보스 (1~5) */
  drawBoss(g: G, world: number): Size;
  drawProjectile(g: G, weaponId: string): Size;
  drawIcon(g: G, iconId: string): Size;
  /** 파괴 파편 (나사, 너트, 금속 조각 등) */
  debrisKinds: number;
  drawDebris(g: G, kind: number): Size;
  /** 타격 연출용 흰색 그림 (색은 tint로): spark 불꽃, glow 빛 번짐, ring 충격파 고리, shadow 그림자 */
  fxKinds: readonly string[];
  drawFx(g: G, id: string): Size;
  drawBackground(g: G, width: number, height: number, world: number): void;
  /** 하단형 방어 대상: 화면 맨 아래 창고 (글자 없음) */
  drawWarehouse(g: G): Size;
  /** 중앙형 방어 대상: 로봇 발밑 해바라기씨 더미 */
  drawNutPile(g: G): Size;
  /** 앱 아이콘 배경 (size×size 정사각형, 5-3) */
  drawAppIconBackground(g: G, size: number, variant?: number): void;
  /** 앱 아이콘 앞 그림 (적응형 아이콘 규격: 가운데 66% 원 안이 안전 영역) */
  drawAppIconForeground(g: G, size: number, variant?: number): void;
  /** 시작 화면 바탕색 (CSS) */
  appIconBg(variant?: number): string;
  /** 아이콘 시안 수 (개발용 비교) */
  appIconVariants: number;
  /** 효과음 (id → 합성할 음 목록). 재생은 platform/sound.ts */
  sounds: Record<string, SoundSpec>;
  /** 배경음악 (menu·battle·boss) */
  music?: Record<string, MusicTrack>;
  /** 9단계: 그림 파일 (텍스처 이름 → 주소). 같은 이름의 코드 그림은 만들지 않음 */
  images?: () => Record<string, string>;
  /** 9-4 뒤: 화면 글꼴 파일 (없으면 기기 글꼴). 게임 시작 전에 불러옴 */
  font?: { family: string; url: string };
  /** 9단계: 판의 적 그림. 없으면 코드로 그린 열차 */
  enemyArt?(world: number, indexInWorld: number, mode: 'stage' | 'endless' | 'raid'): EnemyArt;
}

/** 합성 음 하나 */
export interface Tone {
  wave: 'sine' | 'square' | 'sawtooth' | 'triangle' | 'noise';
  freq: number;
  freqEnd?: number;
  dur: number;
  vol: number;
  delay?: number;
  attack?: number;
}
export type SoundSpec = Tone[];

/**
 * 배경음악 한 곡 (코드 합성, 반복 재생). 줄마다 한 칸 = 8분음표.
 * 음: 'C4' 'F#5'처럼 쓰고, '.'은 쉼, '~'는 앞 음을 한 칸 더 끎. 칸은 공백으로 나눔.
 * 드럼: k 킥, s 스네어, h 하이햇, '.' 쉼
 */
export interface MusicTrack {
  bpm: number;
  lead: string;
  bass: string;
  /** 화음 (한 칸에 음 여러 개는 '+'로: 'C4+E4+G4') */
  pad?: string;
  drums?: string;
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  /** 곡 크기 (0~1, 전체 음악 크기에 곱함) */
  vol: number;
}

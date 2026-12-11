import { cardWeapon, isNewWeaponCard, type CardEffect, type CardId } from '../../core/upgrades';
import type { ThemeText } from '../types';

const WEAPON_NAMES: Record<string, string> = {
  laser: '연발 레이저',
  drone: '회전 드론',
  railgun: '레일건',
  missile: '유도 미사일',
  pulse: '충격파',
  chain: '전기 체인',
  frost: '냉각 빔',
  roller: '롤러 폭탄',
};

const WEAPON_DESCS: Record<string, string> = {
  laser: '위로 연속 발사',
  drone: '로봇 주위를 돌며 닿는 칸에 피해',
  railgun: '느리지만 여러 칸을 관통',
  missile: '가까운 칸을 쫓아가 폭발',
  pulse: '로봇 주위로 퍼지는 고리, 사방에 피해',
  chain: '맞은 칸에서 가까운 칸으로 번개가 튕김',
  frost: '칸을 얼려 열차 전체를 느리게 함',
  roller: '굴러가며 피해, 벽에 닿으면 튕김',
};

const UPGRADE_TITLES: Record<string, string> = {
  'laser.streams': '레이저 연발',
  'drone.count': '드론 추가',
  'railgun.pierce': '레일건 관통',
  'chain.bounce': '체인 튕김',
  'frost.slow': '냉각 강화',
  'roller.bounce': '롤러 반사',
  'missile.count': '미사일 추가',
  'pulse.radius': '충격파 범위',
  'common.attack': '공격력',
  'common.rate': '연사 속도',
  'common.crit': '치명타',
};

/** 효과 문구: {a} = 이전 값, {b} = 다음 값 */
const UPGRADE_DESCS: Record<string, string> = {
  'laser.streams': '레이저 {a}줄 → {b}줄',
  'drone.count': '드론 {a}개 → {b}개',
  'railgun.pierce': '관통 {a}칸 → {b}칸',
  'chain.bounce': '튕김 {a}회 → {b}회',
  'frost.slow': '감속 {a}% → {b}%',
  'roller.bounce': '위아래 반사 {a}회 → {b}회',
  'missile.count': '미사일 {a}발 → {b}발',
  'pulse.radius': '범위 {a} → {b}',
  'common.attack': '모든 무기 피해 +{a}% → +{b}%',
  'common.rate': '모든 무기 연사 +{a}% → +{b}%',
  'common.crit': '치명타 확률 {a}% → {b}% (피해 2배)',
};

const STAGE_SUFFIX = ['입구', '외곽', '보급로', '관제탑', '격납고', '지하 통로', '발전소', '방어선', '심층부'];

/** 1만 미만은 쉼표, 이상은 만·억·조 단위 (소수 첫째 자리까지, 버림) */
export function formatNumber(n: number): string {
  const v = Math.max(0, Math.floor(n));
  if (v < 10_000) return v.toLocaleString('ko-KR');
  const units: [number, string][] = [
    [1e12, '조'],
    [1e8, '억'],
    [1e4, '만'],
  ];
  for (const [unit, label] of units) {
    if (v >= unit) {
      const x = v / unit;
      if (x >= 10) return `${Math.floor(x).toLocaleString('ko-KR')}${label}`;
      const one = Math.floor(x * 10) / 10;
      return `${one % 1 === 0 ? one.toFixed(0) : one.toFixed(1)}${label}`;
    }
  }
  return String(v);
}

export const text: ThemeText = {
  gameTitle: '너트 크래커',
  weaponNames: WEAPON_NAMES,
  worldNames: ['달 기지', '화성 사막', '소행성대', '기계 행성', '블랙홀'],
  bossNames: ['굴착 드릴 기관차', '전갈 꼬리포 열차', '소행성 분쇄 열차', '공장 거신 기관차', '차원 전함 열차'],
  rarityNames: { common: '일반', rare: '희귀', epic: '영웅', legendary: '전설' },
  cardTitle(card: CardId) {
    if (isNewWeaponCard(card)) return WEAPON_NAMES[cardWeapon(card)!] ?? card;
    return UPGRADE_TITLES[card] ?? card;
  },
  cardDesc(card: CardId, effect: CardEffect | null) {
    if (isNewWeaponCard(card) || !effect) return WEAPON_DESCS[cardWeapon(card) ?? ''] ?? '';
    return (UPGRADE_DESCS[card] ?? '').replace('{a}', String(effect.from)).replace('{b}', String(effect.to));
  },
  stageName(stage, world, indexInWorld, isBoss) {
    const worldName = this.worldNames[world - 1] ?? '';
    const tail = isBoss ? this.bossNames[world - 1] : `${worldName} ${STAGE_SUFFIX[indexInWorld - 1] ?? ''}`;
    return `${world}-${indexInWorld} ${tail}`.trim() || String(stage);
  },
  ui: {
    tapToStart: '화면을 눌러 전투 개시',
    dragHint: '드래그로 이동 · 공격은 자동',
    tutorialDrag: '화면을 좌우로 끌어 이동하세요\n공격은 자동이에요',
    tutorialPick: '카드 1장을 골라 이번 판 동안 강해져요',
    autoAimHint: '포위 작전! 자동 조준 · 좌우로 끌면 직접 조준',
    paused: '일시정지',
    autoPaused: '자동 일시정지됨',
    tapToResume: '화면을 눌러 계속',
    resume: '계속',
    retry: '다시 하기',
    nextStage: '다음 스테이지',
    cleared: '클리어!',
    defeated: '창고 함락!',
    defeatedSub: '도둑 열차가 너트 창고에 도착했습니다',
    survival: '생존 기록',
    progress: '진행',
    surgeMark: '뿌우!',
    story: '너트 도둑 열차를 막아라!',
    defenseName: '너트 창고',
    speedUp: '돌진 속도',
    chooseUpgrade: '강화 선택',
    levelUp: '레벨 업!',
    supplyBox: '보급 상자!',
    newWeapon: '새 무기',
    maxLevel: '최대',
    level: 'Lv',
    bossWarning: '경고! 보스 접근',
    bossRage: '보스 폭주!',
    speed1x: '×1',
    speed2x: '×2',
    lobby: '로비로',
    invincible: '무적',
    refresh: '새로고침',
    reviveTitle: '부활하시겠습니까?',
    owned: '보유',
    revived: '부활!',
    reviveDesc: '열차를 뒤로 밀어냅니다 (판당 1회)',
    revive: '부활',
    giveUp: '포기',
    notEnoughNuts: '황금 너트가 부족합니다',
  },
  cards: {
    title: '스킬 카드',
    levelUp: '레벨업',
    locked: '잠김',
    unlockByStage: (s) => `${s} 클리어 시 해금`,
    unlockByEndless: '무한 모드 기록 시 해금',
    damage: (p) => `피해 +${p}%`,
    notEnough: '재료가 부족합니다',
    leveled: '레벨 업!',
  },
  quest: {
    title: '퀘스트',
    tabs: { attendance: '출석', daily: '일일 퀘스트', achievements: '업적' },
    day: (n) => `${n}일`,
    attendanceDesc: '하루 한 번 출석 보상. 하루 빠져도 이어서 진행돼요',
    claim: '받기',
    claimed: '받음',
    today: '오늘',
    daily: {
      clear3: (t) => `스테이지 ${t}회 클리어`,
      destroy500: (t) => `열차 칸 ${t}개 부수기`,
      cardUp1: (t) => `스킬 카드 레벨업 ${t}회`,
      bossOrEndless1: (t) => `보스 스테이지 ${t}회 도전`,
    },
    allBonus: '4개 모두 완료 보너스',
    resetIn: (h, m) => `새 퀘스트까지 ${h}시간 ${m}분`,
    achievements: {
      world1: (_t, w) => `월드 ${w} 클리어`,
      world2: (_t, w) => `월드 ${w} 클리어`,
      world3: (_t, w) => `월드 ${w} 클리어`,
      world4: (_t, w) => `월드 ${w} 클리어`,
      world5: (_t, w) => `월드 ${w} 클리어`,
      perfect10: (t) => `생존 100% ${t}회`,
      allStages: (t) => `${t}스테이지 모두 클리어`,
      allWeapons: (t) => `무기 ${t}종 해금`,
      destroy10k: (t) => `열차 칸 ${t.toLocaleString('ko-KR')}개 부수기`,
      cardLv10: (t) => `스킬 카드 Lv${t} 달성`,
    },
    rewardNuts: (n) => `${n}`,
    got: (n) => `황금 너트 +${n}`,
    epicShards: (n) => `+ 영웅 조각 ${n}`,
  },
  settings: {
    title: '설정',
    sound: '효과음',
    vibration: '진동',
    lowSpec: '저사양 모드',
    lowSpecDesc: '파편·피해 숫자를 줄여 느린 폰에서 부드럽게',
    backup: '백업 코드',
    backupDesc: '기록을 글자로 복사해 두었다가, 폰을 바꾸거나 데이터가 지워졌을 때 붙여넣어 되살립니다',
    copyCode: '코드 복사',
    copied: '복사했습니다',
    copyManual: '아래 코드를 길게 눌러 전체 복사하세요',
    restore: '코드로 복원',
    restoreTitle: '백업 코드 붙여넣기',
    restorePlaceholder: 'NC1로 시작하는 코드를 붙여넣으세요',
    restoreConfirm: '지금 기록이 코드의 기록으로 바뀝니다. 계속할까요?',
    restoreDone: '복원했습니다',
    restoreBad: '코드가 올바르지 않습니다',
    cancel: '취소',
    apply: '복원하기',
    close: '닫기',
    version: (v) => `버전 ${v}`,
    on: '켜짐',
    off: '꺼짐',
    account: '계정',
    loggedInAs: (name) => `${name || '구글 계정'} (로그인됨)`,
    guest: '로그인 안 함 (이 기기에만 저장)',
    login: '로그인',
    logout: '로그아웃',
    loggedOut: '로그아웃했습니다',
  },
  login: {
    subtitle: '친구들과 랭킹을 겨루려면 로그인하세요',
    google: 'Google로 로그인',
    guest: '로그인 없이 하기',
    guestDesc: '나중에 설정에서 로그인할 수 있어요',
    working: '로그인 중...',
    failed: '로그인하지 못했습니다. 다시 시도해 주세요',
    cancelled: '로그인을 취소했습니다',
  },
  shop: {
    title: '상점',
    daily: '일일 상점',
    resetIn: (h, m) => `새 상품까지 ${h}시간 ${m}분`,
    buy: '구매',
    bought: '구매 완료',
    shardsN: (n) => `조각 ×${n}`,
    capsule: '보급 캡슐',
    capsuleDesc: (n) => `1회당 해금된 무기 조각 ${n}개 · 10회는 영웅 이상 1개 보장`,
    draw: (n) => `${n}회 뽑기`,
    rates: (c, r, e) => `확률  일반 ${c}% · 희귀 ${r}% · 영웅 ${e}%`,
    results: '획득!',
    notEnoughCoins: '코인이 부족합니다',
    notEnoughNuts: '황금 너트가 부족합니다',
    ok: '확인',
  },
  lobby: {
    guestName: '햄스터 파일럿',
    startBattle: '전투 개시',
    locked: '잠김',
    worldLockHint: (s) => `${s} 클리어 시 열림`,
    bestRecord: '최고',
    notPlayed: '-',
    tabs: { shop: '상점', cards: '스킬 카드', battle: '전투', quest: '퀘스트', ranking: '랭킹' },
    comingSoon: '준비 중입니다',
  },
  result: {
    newBest: '최고 기록!',
    rewards: '받은 보상',
    noRewards: '이번 판 보상 없음',
    clearCoins: '클리어 보상',
    firstClear: '첫 클리어',
    chestCoins: '상자 보상',
    shards: (w, n) => `${w} 조각 ×${n}`,
    unlocked: (w) => `새 무기 해금: ${w}`,
    stageOpened: (name) => `다음 스테이지 열림: ${name}`,
    build: '이번 빌드',
    copy: '기록 복사',
    copied: '기록을 복사했습니다',
    shareText: (stage, cleared, percent, weapons) =>
      `너트 크래커 ${stage} ${cleared ? '클리어!' : '도전!'} 생존 ${percent}% / 빌드: ${weapons.join('·')}`,
  },
  dev: {
    title: '개발자 메뉴',
    stage: '스테이지',
    start: '이 스테이지 시작',
    invincible: '무적',
    fps: 'FPS 표시',
    levelUp: '즉시 레벨업',
    surge: '돌진 발동',
    killAll: '전체 파괴',
    close: '닫기',
    giveCoins: '코인 +',
    giveNuts: '황금 너트 +',
    unlockAll: '전 스테이지 열기',
    resetData: '데이터 초기화',
    resetConfirm: '한 번 더 누르면 초기화',
    nextDay: '하루 넘기기',
    done: '완료!',
    on: '켜짐',
    off: '꺼짐',
  },
  formatNumber,
};

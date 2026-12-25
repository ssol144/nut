/**
 * 9단계: 사용자가 준 그림 (scripts/prepare-art.py가 만든 assets/*.webp).
 * 텍스처 이름 → 파일 주소. BootScene이 먼저 불러오고, 같은 이름의 코드 그림은 만들지 않는다.
 */
import type { EnemyArt } from '../types';

const files = import.meta.glob('./assets/*.webp', { eager: true, import: 'default' }) as Record<string, string>;
const url = (name: string): string => {
  const u = files[`./assets/${name}.webp`];
  if (!u) throw new Error(`그림 없음: ${name}`);
  return u;
};

/** 그림 텍스처 이름 */
export const IMG = {
  critter: (name: string) => `img-critter-${name}`,
  critterFront: (name: string) => `img-critter-${name}-front`,
  loco: (world: number) => `img-loco-${world}`,
  car: 'img-car',
  raidCar: 'img-raid-car',
  link: 'img-link',
  supply: 'img-supply',
} as const;

const CRITTERS = ['chick', 'cheese', 'slime', 'pot', 'crow', 'owl', 'bug', 'larva'] as const;

/** 월드별 적 3종 (첫째가 머리). 미리보기 C안 + 곤충·애벌레 */
/** 내려올 때 정면 그림을 쓰는 캐릭터 (사용자 결정 "비슷한 4종만 정면": 나머지 4종은 받은 정면 그림이 옆모습과 다른 캐릭터처럼 보임) */
const FRONT_CRITTERS: readonly string[] = ['cheese', 'larva', 'bug', 'pot'];

const WORLD_CRITTERS: readonly (readonly string[])[] = [
  ['chick', 'cheese', 'slime'],
  ['pot', 'larva', 'chick'],
  ['bug', 'slime', 'crow'],
  ['crow', 'owl', 'cheese'],
  ['owl', 'bug', 'larva'],
];

/** 월드별 화물칸 색 (회색 그림에 곱함) */
const CAR_TINT = [0xe4e8f4, 0xffc0a8, 0xf0d6ae, 0xffffff, 0xdcc4ff];

export function images(): Record<string, string> {
  const out: Record<string, string> = {
    'tex-bg-boss': url('bg-boss'),
    'tex-player': url('player'),
    'tex-warehouse': url('warehouse'),
    'tex-proj-missile': url('missile'),
    'tex-proj-drone': url('drone'),
    'tex-icon-coin': url('coin'),
    'tex-icon-goldNut': url('nut'),
    'tex-icon-chest': url('chest'),
    'tex-icon-chestOpen': url('chest-open'),
    'tex-icon-lock': url('lock'),
    'tex-icon-pause': url('pause'),
    'tex-icon-gear': url('gear'),
    [IMG.car]: url('car'),
    [IMG.raidCar]: url('raid-car'),
    [IMG.link]: url('link'),
    [IMG.supply]: url('supply'),
  };
  for (let w = 1; w <= 5; w++) {
    out[`tex-bg-${w}`] = url(`bg-${w}`);
    out[IMG.loco(w)] = url(`loco-${w}`);
  }
  for (const t of ['shop', 'cards', 'battle', 'quest', 'ranking']) out[`tex-icon-tab.${t}`] = url(`tab-${t}`);
  for (const c of CRITTERS) out[IMG.critter(c)] = url(`critter-${c}`);
  for (const c of FRONT_CRITTERS) out[IMG.critterFront(c)] = url(`critter-${c}-front`);
  for (const r of ['common', 'rare', 'epic', 'legendary']) out[`tex-frame-${r}`] = url(`frame-${r}`);
  // 9-4 화면 UI: 메뉴 배경(격납고), 버튼·판·상단 바·하단 탭·숫자 칸
  out['tex-bg-menu'] = url('bg-lobby');
  // 랜덤 보급 무기: 카드 아이콘과 로봇 위 룰렛 표시
  out['tex-icon-gacha'] = url('gacha');
  out['tex-proj-gacha'] = url('gacha');
  // 상점 보급 캡슐 (v0.10.6 사용자 요청): 같은 그림을 크게
  out['tex-icon-capsule'] = url('capsule');
  for (const k of ['btn-orange', 'btn-blue', 'btn-purple', 'btn-gray', 'panel', 'panel-on', 'topbar', 'tab-on', 'tabbar', 'pill'])
    out[`tex-ui-${k}`] = url(`ui-${k}`);
  return out;
}

/**
 * 판마다 적 그림 (사용자 결정 "홀짝"): 월드 안 홀수 판은 2안 적, 짝수 판(보스판 포함)은 1안 열차.
 * 무한 모드는 2안 적, 레이드는 보스 + 위에서 본 차.
 */
export function enemyArt(world: number, indexInWorld: number, mode: 'stage' | 'endless' | 'raid'): EnemyArt {
  const w = Math.min(5, Math.max(1, world));
  const train = mode === 'raid' || (mode === 'stage' && indexInWorld % 2 === 0);
  if (mode === 'raid') {
    // 레이드: 맨 앞 보스 뒤로 위에서 본 차들이 호위
    return {
      style: 'train',
      head: IMG.loco(w),
      body: [IMG.raidCar],
      supply: IMG.supply,
      link: IMG.link,
      headSize: 100,
      headFront: 0.38,
      bodySize: 62,
      supplySize: 58,
    };
  }
  if (train) {
    return {
      style: 'train',
      head: IMG.loco(w),
      body: [IMG.car],
      supply: IMG.supply,
      link: IMG.link,
      tint: CAR_TINT[w - 1],
      headSize: 100,
      headFront: 0.38,
      bodySize: 60,
      supplySize: 58,
    };
  }
  // 한 판은 한 종류로 통일 (사용자 요청 "1-1 병아리면 뒤도 다 병아리"): 월드 3종을 홀수 판마다 돌림
  // (1·7판 첫째, 3·9판 둘째, 5판 셋째). 무한 모드는 첫째
  const list = WORLD_CRITTERS[w - 1];
  const kind = mode === 'stage' ? list[Math.floor((indexInWorld - 1) / 2) % list.length] : list[0];
  return {
    style: 'critter',
    head: IMG.critter(kind),
    body: [IMG.critter(kind)],
    ...(FRONT_CRITTERS.includes(kind) ? { front: IMG.critterFront(kind) } : {}),
    supply: IMG.supply,
    link: IMG.link,
    headSize: 74,
    headFront: 0.5,
    bodySize: 54,
    supplySize: 58,
  };
}

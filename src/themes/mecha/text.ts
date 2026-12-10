import type { ThemeText } from '../types';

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
  weaponNames: {
    laser: '연발 레이저',
    drone: '회전 드론',
    railgun: '레일건',
    chain: '전기 체인',
    frost: '냉각 빔',
    roller: '롤러 폭탄',
  },
  worldNames: ['달 기지', '화성 사막', '소행성대', '기계 행성', '블랙홀'],
  bossNames: ['굴착 드릴 지네', '기계 전갈', '소행성 분쇄기', '공장 거신', '차원 전함'],
  stageName(stage, world, indexInWorld, isBoss) {
    const worldName = this.worldNames[world - 1] ?? '';
    const tail = isBoss ? this.bossNames[world - 1] : `${worldName} ${STAGE_SUFFIX[indexInWorld - 1] ?? ''}`;
    return `${world}-${indexInWorld} ${tail}`.trim() || String(stage);
  },
  ui: {
    tapToStart: '화면을 눌러 전투 개시',
    dragHint: '드래그로 이동 · 공격은 자동',
    paused: '일시정지',
    autoPaused: '자동 일시정지됨',
    tapToResume: '화면을 눌러 계속',
    resume: '계속',
    retry: '다시 하기',
    cleared: '클리어!',
    defeated: '방어선 돌파됨',
    defeatedSub: '지네가 방어선에 닿았습니다',
    survival: '생존 기록',
    progress: '진행',
    surgeMark: '!',
  },
  formatNumber,
};

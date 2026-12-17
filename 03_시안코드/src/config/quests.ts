/**
 * 출석, 일일 퀘스트, 업적 정의 (8-4장). id와 수치만 둔다 (이름·설명은 테마 text.ts).
 * 수치는 balance.ts에서 읽는다.
 */
import { ACHIEVEMENT, DAILY_QUEST, STAGE_FORMULA } from './balance';
import { FIRST_WAVE_WEAPONS } from './weapons';

export const DAILY_QUEST_IDS = ['clear3', 'destroy500', 'cardUp1', 'bossOrEndless1'] as const;
export type DailyQuestId = (typeof DAILY_QUEST_IDS)[number];

export function dailyQuestTarget(id: DailyQuestId): number {
  return DAILY_QUEST.targets[id];
}

/** 업적이 무엇을 세는지 */
export type AchievementMetric = 'clearedStage' | 'perfectClears' | 'unlockedWeapons' | 'segmentsDestroyed' | 'maxCardLevel';

export interface AchievementDef {
  id: string;
  metric: AchievementMetric;
  target: number;
  nuts: number;
  /** 이름에 쓰는 숫자 (월드 번호 등) */
  arg?: number;
}

const PER_WORLD = STAGE_FORMULA.stagesPerWorld;
const MAX_STAGE = PER_WORLD * STAGE_FORMULA.worlds;

export const ACHIEVEMENTS: AchievementDef[] = [
  ...Array.from({ length: STAGE_FORMULA.worlds }, (_, i) => ({
    id: `world${i + 1}`,
    metric: 'clearedStage' as const,
    target: (i + 1) * PER_WORLD,
    nuts: ACHIEVEMENT.worldClearNuts,
    arg: i + 1,
  })),
  { id: 'perfect10', metric: 'perfectClears', target: ACHIEVEMENT.perfect10.target, nuts: ACHIEVEMENT.perfect10.nuts },
  { id: 'allStages', metric: 'clearedStage', target: MAX_STAGE, nuts: ACHIEVEMENT.allStages.nuts },
  {
    id: 'allWeapons',
    metric: 'unlockedWeapons',
    target: Math.min(ACHIEVEMENT.allWeapons.target, FIRST_WAVE_WEAPONS.length),
    nuts: ACHIEVEMENT.allWeapons.nuts,
  },
  { id: 'destroy10k', metric: 'segmentsDestroyed', target: ACHIEVEMENT.destroy10k.target, nuts: ACHIEVEMENT.destroy10k.nuts },
  { id: 'cardLv10', metric: 'maxCardLevel', target: ACHIEVEMENT.cardLv10.target, nuts: ACHIEVEMENT.cardLv10.nuts },
];

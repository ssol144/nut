/**
 * 로컬 저장과 클라우드 저장 비교 (11-2장). Firebase와 무관한 순수 함수.
 */
import type { SaveData } from './save';

/**
 * none     : 그대로
 * upload   : 로컬을 클라우드에 올림
 * download : 클라우드를 로컬로 가져옴
 * ask      : 최신 쪽의 진행도가 더 낮음 → 사용자에게 물어봄
 * reset    : 이 기기의 기록이 다른 계정 것이고 내 클라우드는 비어 있음 → 새로 시작
 */
export type SyncDecision = 'none' | 'upload' | 'download' | 'ask' | 'reset';

/** 한 번도 저장한 적 없는 새 기록 (기본값 그대로) */
export function isPristine(s: SaveData): boolean {
  return s.updatedAt === 0;
}

/**
 * @param localOwner 이 기기 기록의 주인 uid (로그인한 적 없이 진행했으면 '')
 */
export function decideSync(local: SaveData, cloud: SaveData | null, localOwner: string, uid: string): SyncDecision {
  if (localOwner && localOwner !== uid) return cloud ? 'download' : 'reset';
  if (!cloud) return isPristine(local) ? 'none' : 'upload';
  if (isPristine(local)) return 'download';
  if (local.updatedAt === cloud.updatedAt) return 'none';
  const localNewer = local.updatedAt > cloud.updatedAt;
  const newer = localNewer ? local : cloud;
  const older = localNewer ? cloud : local;
  if (newer.clearedStage < older.clearedStage) return 'ask';
  return localNewer ? 'upload' : 'download';
}

/** 클라우드 기록을 받을 때 이 기기 설정(소리·진동·저사양·2배속)은 그대로 둔다 */
export function applyCloud(local: SaveData, cloud: SaveData): SaveData {
  return { ...cloud, settings: { ...local.settings } };
}

/** 마지막 업로드 시각과 지금을 보고, 몇 ms 뒤에 올릴지 */
export function uploadDelay(lastUploadAt: number, now: number, minGapMs: number): number {
  return Math.max(0, lastUploadAt + minGapMs - now);
}

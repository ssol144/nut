/**
 * 클라우드 저장 (11-2장). users/{uid} 문서의 save 필드에 11-1 구조를 통째로 둔다.
 * - 앱 시작(로그인 직후)에 로컬과 비교해 한쪽으로 맞춘다 (core/cloudSync.ts).
 * - 그 뒤로는 저장이 바뀔 때마다 최소 10초 간격으로 올리고, 앱이 뒤로 가면 바로 올린다.
 * - 인터넷이 없으면 로컬에만 남고, 다시 연결되거나 다음에 켤 때 올라간다.
 */
import { CLOUD_SAVE, ONLINE } from '../config/balance';
import { applyCloud, decideSync, uploadDelay, type SyncDecision } from '../core/cloudSync';
import { createDefaultSave, parseSave, type SaveData } from '../core/save';
import { getSave, onSaveChanged, replaceSave } from '../platform/storage';
import { currentAccount } from './auth';
import { getDb, withTimeout } from './firebase';
import { lastCloudSaveRaw } from './groups';

const OWNER_KEY = 'nutcracker-save-owner';

function getOwner(): string {
  try {
    return localStorage.getItem(OWNER_KEY) ?? '';
  } catch {
    return '';
  }
}

function setOwner(uid: string): void {
  try {
    localStorage.setItem(OWNER_KEY, uid);
  } catch {
    // 무시
  }
}

/** 동기화가 끝나기 전에는 자동 업로드를 하지 않는다 (클라우드를 덮어쓰지 않게) */
let ready = false;
let lastUploadAt = 0;
let uploadedAt = 0; // 마지막으로 올린 기록의 updatedAt
let timer: ReturnType<typeof setTimeout> | null = null;
let started = false;

export interface SyncPlan {
  decision: SyncDecision;
  local: SaveData;
  cloud: SaveData | null;
}

/** 로그인 직후 (loadProfile 다음): 어떻게 맞출지 계산 */
export function planStartupSync(): SyncPlan | null {
  const acc = currentAccount();
  if (!acc) return null;
  const raw = lastCloudSaveRaw();
  const cloud = raw && typeof raw === 'object' ? parseSave(raw) : null;
  const local = getSave();
  return { decision: decideSync(local, cloud, getOwner(), acc.uid), local, cloud };
}

/** 결정대로 맞추고 자동 저장을 켠다. choice는 'ask'일 때 사용자가 고른 쪽 */
export async function applyStartupSync(plan: SyncPlan, choice?: 'local' | 'cloud'): Promise<void> {
  const acc = currentAccount();
  if (!acc) return;
  let d = plan.decision;
  if (d === 'ask') d = choice === 'cloud' ? 'download' : 'upload';
  if (d === 'download' && plan.cloud) {
    replaceSave(applyCloud(getSave(), plan.cloud));
    uploadedAt = plan.cloud.updatedAt;
  } else if (d === 'reset') {
    replaceSave({ ...createDefaultSave(), settings: { ...getSave().settings } });
  } else if (d === 'none' && plan.cloud) {
    uploadedAt = plan.cloud.updatedAt;
  }
  setOwner(acc.uid);
  ready = true;
  startAutoUpload();
  if (d === 'upload') await flush().catch(() => null);
}

/** 지금 저장을 클라우드에 올림 */
export async function uploadSave(uid: string, save: SaveData): Promise<void> {
  const [db, m] = await Promise.all([getDb(), import('firebase/firestore')]);
  // undefined 같은 값이 섞이지 않게 JSON으로 한 번 정리
  const clean = JSON.parse(JSON.stringify(save)) as SaveData;
  await withTimeout(
    m.setDoc(
      m.doc(db, 'users', uid),
      { save: clean, saveUpdatedAt: clean.updatedAt, saveStage: clean.clearedStage, updatedAt: m.serverTimestamp() },
      { mergeFields: ['save', 'saveUpdatedAt', 'saveStage', 'updatedAt'] },
    ),
    ONLINE.requestTimeoutMs,
  );
}

/** 올릴 것이 있으면 바로 올림 */
export async function flush(): Promise<void> {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  const acc = currentAccount();
  if (!ready || !acc || getOwner() !== acc.uid) return;
  const s = getSave();
  if (s.updatedAt === uploadedAt) return;
  lastUploadAt = Date.now();
  await uploadSave(acc.uid, s);
  uploadedAt = s.updatedAt;
}

function schedule(): void {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    flush().catch(() => schedule2());
  }, uploadDelay(lastUploadAt, Date.now(), CLOUD_SAVE.minGapMs));
}

/** 실패하면 (오프라인 등) 잠시 뒤 다시 */
function schedule2(): void {
  lastUploadAt = Date.now();
  schedule();
}

function startAutoUpload(): void {
  if (started) return;
  started = true;
  onSaveChanged(() => {
    if (ready && currentAccount()) schedule();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flush().catch(() => null);
  });
  window.addEventListener('online', () => void flush().catch(() => null));
}

/** 로그아웃: 자동 업로드 멈춤 (이 기기 기록은 그대로 남는다) */
export function stopCloudSave(): void {
  ready = false;
  uploadedAt = 0;
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
}

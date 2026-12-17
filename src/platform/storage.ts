/**
 * 로컬 저장 (localStorage 키 nutcracker-save). 실패해도 게임은 멈추지 않는다.
 * 앱 전체가 같은 저장 데이터를 쓰도록 여기서 한 벌만 들고 있는다.
 */
import { createDefaultSave, parseSave, serializeSave, type SaveData } from '../core/save';
import { applyUnlocks } from '../core/progression';
import { setHapticsEnabled } from './haptics';

const KEY = 'nutcracker-save';
let current: SaveData | null = null;
const listeners = new Set<(s: SaveData) => void>();

/** 저장이 바뀔 때마다 (클라우드 자동 저장용) */
export function onSaveChanged(fn: (s: SaveData) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function writeLocal(s: SaveData): void {
  try {
    window.localStorage.setItem(KEY, serializeSave(s));
  } catch {
    // 저장 공간이 없거나 막힌 환경: 이번 실행 동안만 메모리에 유지
  }
}

function readLocal(): SaveData {
  try {
    const raw = window.localStorage.getItem(KEY);
    // 업데이트로 새 무기가 생겼으면, 이미 조건을 채운 무기는 다음 판을 기다리지 않고 바로 연다 (7-2)
    return raw ? applyUnlocks(parseSave(raw)).save : createDefaultSave();
  } catch {
    return createDefaultSave();
  }
}

export function getSave(): SaveData {
  if (!current) {
    current = readLocal();
    setHapticsEnabled(current.settings.vibration);
  }
  return current;
}

export function setSave(next: SaveData): void {
  current = { ...next, updatedAt: Math.max(next.updatedAt, Date.now()) };
  setHapticsEnabled(current.settings.vibration);
  writeLocal(current);
  const s = current;
  listeners.forEach((fn) => fn(s));
}

/** 클라우드에서 받은 기록으로 바꾼다 (저장 시각을 그대로 두고, 다시 올리지 않음) */
export function replaceSave(next: SaveData): void {
  current = applyUnlocks(next).save;
  setHapticsEnabled(current.settings.vibration);
  writeLocal(current);
}

export function updateSave(fn: (s: SaveData) => SaveData): SaveData {
  setSave(fn(getSave()));
  return getSave();
}

export function resetSave(): void {
  setSave(createDefaultSave(Date.now()));
}

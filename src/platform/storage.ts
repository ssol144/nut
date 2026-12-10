/**
 * 로컬 저장 (localStorage 키 nutcracker-save). 실패해도 게임은 멈추지 않는다.
 * 앱 전체가 같은 저장 데이터를 쓰도록 여기서 한 벌만 들고 있는다.
 */
import { createDefaultSave, parseSave, serializeSave, type SaveData } from '../core/save';
import { setHapticsEnabled } from './haptics';

const KEY = 'nutcracker-save';
let current: SaveData | null = null;

function readLocal(): SaveData {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? parseSave(raw) : createDefaultSave();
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
  try {
    window.localStorage.setItem(KEY, serializeSave(current));
  } catch {
    // 저장 공간이 없거나 막힌 환경: 이번 실행 동안만 메모리에 유지
  }
}

export function updateSave(fn: (s: SaveData) => SaveData): SaveData {
  setSave(fn(getSave()));
  return getSave();
}

export function resetSave(): void {
  setSave(createDefaultSave(Date.now()));
}

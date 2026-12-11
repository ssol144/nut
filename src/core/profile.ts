/**
 * 닉네임·그룹 코드 규칙 (12-1, 12-2장). Firebase와 무관한 순수 함수.
 */
import { ONLINE } from '../config/balance';

export type NicknameError = 'short' | 'long' | 'chars';

/** 앞뒤 공백 제거 */
export function cleanNickname(s: string): string {
  return s.trim();
}

/** 한글·영문·숫자·밑줄만, 2~8자. 문제가 없으면 null */
export function nicknameError(raw: string): NicknameError | null {
  const s = cleanNickname(raw);
  const len = [...s].length;
  if (len < ONLINE.nicknameMin) return 'short';
  if (len > ONLINE.nicknameMax) return 'long';
  if (!/^[가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9_]+$/.test(s)) return 'chars';
  return null;
}

/** 같은 그룹 안 중복 확인 (대소문자 무시) */
export function nicknameTaken(nick: string, names: Record<string, string>, myUid: string): boolean {
  const n = cleanNickname(nick).toLowerCase();
  return Object.entries(names).some(([uid, name]) => uid !== myUid && name.toLowerCase() === n);
}

/** 6자리 그룹 코드 생성. rand는 0 이상 1 미만 */
export function makeGroupCode(rand: () => number = Math.random): string {
  const chars = ONLINE.groupCodeChars;
  let s = '';
  for (let i = 0; i < ONLINE.groupCodeLength; i++) s += chars[Math.floor(rand() * chars.length) % chars.length];
  return s;
}

/** 입력한 코드를 정리: 공백·하이픈 제거, 대문자로 */
export function normalizeGroupCode(raw: string): string {
  return raw.replace(/[\s-]/g, '').toUpperCase();
}

export function isValidGroupCode(code: string): boolean {
  if (code.length !== ONLINE.groupCodeLength) return false;
  return [...code].every((c) => ONLINE.groupCodeChars.includes(c));
}

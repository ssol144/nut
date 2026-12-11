import { describe, expect, it } from 'vitest';
import { isValidGroupCode, makeGroupCode, nicknameError, nicknameKey, normalizeGroupCode } from '../src/core/profile';

describe('닉네임 규칙', () => {
  it('2~8자, 한글·영문·숫자·밑줄', () => {
    expect(nicknameError('햄')).toBe('short');
    expect(nicknameError('햄스터')).toBeNull();
    expect(nicknameError('  너트왕  ')).toBeNull();
    expect(nicknameError('abcdefgh')).toBeNull();
    expect(nicknameError('abcdefghi')).toBe('long');
    expect(nicknameError('너트 왕')).toBe('chars');
    expect(nicknameError('nut!')).toBe('chars');
    expect(nicknameError('nut_01')).toBeNull();
  });
  it('중복 확인 키는 대소문자 무시', () => {
    expect(nicknameKey(' NutKing ')).toBe('nutking');
    expect(nicknameKey('너트왕')).toBe('너트왕');
  });
});

describe('그룹 코드', () => {
  it('6자리, 0·O·1·I 없음', () => {
    for (let i = 0; i < 200; i++) {
      const c = makeGroupCode();
      expect(c).toHaveLength(6);
      expect(c).not.toMatch(/[0O1I]/);
      expect(isValidGroupCode(c)).toBe(true);
    }
  });
  it('rand가 1에 가까워도 범위를 넘지 않음', () => {
    expect(makeGroupCode(() => 0.999999)).toBe('999999');
    expect(makeGroupCode(() => 0)).toBe('AAAAAA');
  });
  it('입력 정리', () => {
    expect(normalizeGroupCode(' ab c-d2 3 ')).toBe('ABCD23');
    expect(isValidGroupCode('ABCD23')).toBe(true);
    expect(isValidGroupCode('ABCD2O')).toBe(false);
    expect(isValidGroupCode('ABC')).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { decodeBackup, encodeBackup } from '../src/core/backup';
import { createDefaultSave } from '../src/core/save';

describe('백업 코드', () => {
  it('인코딩 → 디코딩하면 같은 데이터', async () => {
    const s = { ...createDefaultSave(123), clearedStage: 17, coins: 98765, goldNuts: 432 };
    s.cards.laser = { unlocked: true, level: 7, shards: 3 };
    const code = await encodeBackup(s);
    expect(code.startsWith('NC1')).toBe(true);
    const back = await decodeBackup(code);
    expect(back).toEqual(s);
  });
  it('압축돼서 원본 JSON보다 짧음', async () => {
    const s = createDefaultSave();
    const code = await encodeBackup(s);
    expect(code.length).toBeLessThan(JSON.stringify(s).length);
  });
  it('줄바꿈이 섞여도 되고, 한 글자라도 틀리면 거부', async () => {
    const code = await encodeBackup(createDefaultSave());
    expect(await decodeBackup(code.slice(0, 20) + '\n ' + code.slice(20))).not.toBeNull();
    const i = 10;
    const bad = code.slice(0, i) + (code[i] === 'A' ? 'B' : 'A') + code.slice(i + 1);
    expect(await decodeBackup(bad)).toBeNull();
    expect(await decodeBackup('아무 글자')).toBeNull();
    expect(await decodeBackup('')).toBeNull();
  });
});

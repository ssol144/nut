import { describe, expect, it } from 'vitest';
import { applyCloud, decideSync, uploadDelay } from '../src/core/cloudSync';
import { createDefaultSave, type SaveData } from '../src/core/save';

const mk = (updatedAt: number, clearedStage: number, coins = 0): SaveData => ({
  ...createDefaultSave(updatedAt),
  clearedStage,
  coins,
});

describe('클라우드 비교', () => {
  it('클라우드가 비어 있으면 이 기기 기록을 올린다', () => {
    expect(decideSync(mk(100, 5), null, '', 'me')).toBe('upload');
    expect(decideSync(createDefaultSave(), null, '', 'me')).toBe('none');
  });
  it('이 기기가 새 기록이면 클라우드를 받는다 (새 폰)', () => {
    expect(decideSync(createDefaultSave(), mk(100, 7), '', 'me')).toBe('download');
  });
  it('같은 시각이면 그대로', () => {
    expect(decideSync(mk(100, 5), mk(100, 5), 'me', 'me')).toBe('none');
  });
  it('최신 쪽이 진행도도 같거나 높으면 최신 쪽', () => {
    expect(decideSync(mk(200, 6), mk(100, 5), 'me', 'me')).toBe('upload');
    expect(decideSync(mk(100, 5), mk(200, 5), 'me', 'me')).toBe('download');
  });
  it('최신 쪽의 진행도가 더 낮으면 물어본다', () => {
    expect(decideSync(mk(200, 3), mk(100, 9), 'me', 'me')).toBe('ask');
    expect(decideSync(mk(100, 9), mk(200, 3), 'me', 'me')).toBe('ask');
  });
  it('이 기기 기록이 다른 계정 것이면 내 클라우드를 받거나 새로 시작', () => {
    expect(decideSync(mk(300, 20), mk(100, 2), 'other', 'me')).toBe('download');
    expect(decideSync(mk(300, 20), null, 'other', 'me')).toBe('reset');
  });
  it('클라우드를 받아도 이 기기 설정은 유지', () => {
    const local = mk(1, 1);
    local.settings.sound = false;
    const cloud = mk(2, 9, 500);
    const r = applyCloud(local, cloud);
    expect(r.clearedStage).toBe(9);
    expect(r.coins).toBe(500);
    expect(r.settings.sound).toBe(false);
  });
  it('업로드 간격 10초', () => {
    expect(uploadDelay(0, 100_000, 10_000)).toBe(0);
    expect(uploadDelay(95_000, 100_000, 10_000)).toBe(5_000);
  });
});

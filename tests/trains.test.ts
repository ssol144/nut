import { describe, expect, it } from 'vitest';
import { STAGE_FORMULA } from '../src/config/balance';
import { stageLook } from '../src/themes/mecha/trains';

const PER = STAGE_FORMULA.stagesPerWorld;
const all = Array.from({ length: PER * STAGE_FORMULA.worlds }, (_, i) => {
  const id = i + 1;
  const world = Math.ceil(id / PER);
  return stageLook(id, world, id - (world - 1) * PER);
});

describe('열차 디자인', () => {
  it('한 월드의 보스 전 9판은 기관차 모양이 모두 다름', () => {
    for (let w = 0; w < STAGE_FORMULA.worlds; w++) {
      const heads = all.slice(w * PER, w * PER + PER - 1).map((l) => l.head);
      expect(new Set(heads).size).toBe(PER - 1);
    }
  });

  it('화물칸 조합은 35판 연속으로 겹치지 않음', () => {
    for (let start = 0; start + 35 <= all.length; start++) {
      const keys = all.slice(start, start + 35).map((l) => [...l.cars].sort().join(','));
      expect(new Set(keys).size).toBe(35);
    }
  });

  it('50판 전체에서 (월드 색 + 기관차 + 화물칸) 조합이 같은 판은 없음', () => {
    const sig = all.map((l, i) => `${Math.ceil((i + 1) / PER)}|${l.head}|${l.cars.join(',')}`);
    expect(new Set(sig).size).toBe(all.length);
  });

  it('바로 옆 판끼리는 기관차가 다름', () => {
    for (let i = 1; i < all.length; i++) expect(all[i].head).not.toBe(all[i - 1].head);
  });
});

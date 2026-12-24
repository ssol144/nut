import { describe, expect, it } from 'vitest';
import { noteFreq, parseLine } from '../src/platform/music';
import { music } from '../src/themes/mecha/music';

describe('배경음악 음표', () => {
  it('음 이름 → 주파수', () => {
    expect(noteFreq('A4')).toBeCloseTo(440, 5);
    expect(noteFreq('C4')).toBeCloseTo(261.63, 1);
    expect(noteFreq('Bb3')).toBeCloseTo(233.08, 1);
    expect(noteFreq('C#5')).toBeCloseTo(554.37, 1);
  });
  it('쉼·늘이기·화음', () => {
    const { notes, steps } = parseLine('C4 ~ . E4+G4 ~ ~');
    expect(steps).toBe(6);
    expect(notes.map((n) => [n.at, n.len, n.freqs.length])).toEqual([
      [0, 2, 1],
      [3, 3, 2],
    ]);
  });
  it('곡마다 모든 음 이름이 바르고 줄 길이가 64칸', () => {
    for (const [id, t] of Object.entries(music)) {
      for (const line of [t.lead, t.bass, t.pad ?? '', t.drums ?? '']) {
        const cells = line.split(/\s+/).filter(Boolean);
        expect(cells.length, id).toBe(64);
      }
      for (const line of [t.lead, t.bass, t.pad ?? ''])
        for (const c of line.split(/\s+/)) if (c !== '.' && c !== '~') for (const n of c.split('+')) expect(Number.isFinite(noteFreq(n)), `${id} ${n}`).toBe(true);
    }
  });
});

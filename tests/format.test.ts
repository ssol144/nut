import { describe, expect, it } from 'vitest';
import { formatNumber } from '../src/themes/mecha/text';

describe('한국식 숫자 줄임', () => {
  it.each([
    [0, '0'],
    [999, '999'],
    [9999, '9,999'],
    [10000, '1만'],
    [12500, '1.2만'],
    [99999, '9.9만'],
    [123456, '12만'],
    [300000000, '3억'],
    [150000000, '1.5억'],
    [2.3e12, '2.3조'],
    [12.7, '12'],
  ])('%d → %s', (n, s) => {
    expect(formatNumber(n)).toBe(s);
  });
});

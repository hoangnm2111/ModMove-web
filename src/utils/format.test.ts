import { describe, expect, it } from 'vitest';
import { formatDimensions, formatMinutes } from './format';

describe('formatMinutes', () => {
  it.each([
    [1440, '1 ngày'],
    [2880, '2 ngày'],
    [60, '1 giờ'],
    [90, '1 giờ 30 phút'],
    [10, '10 phút'],
    [0, '0 phút'],
  ])('%i phút → %s', (minutes, text) => expect(formatMinutes(minutes)).toBe(text));
});

describe('formatDimensions', () => {
  it('ghi rõ dài, rộng, cao theo đúng thứ tự khách nhập', () => {
    expect(formatDimensions({ lengthCm: 100, widthCm: 130, heightCm: 100 })).toBe('Dài 100 × Rộng 130 × Cao 100 cm');
  });
});

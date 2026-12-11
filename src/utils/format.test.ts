import { describe, expect, it } from 'vitest';
import { formatDimensions, formatMinutes, toDecimalText, toWholeNumber } from './format';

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

describe('toDecimalText (ô số thập phân)', () => {
  it.each([
    ['', ''],
    ['0', '0'],
    ['007', '7'],
    ['0.5', '0.5'],
    ['5.', '5.'], // đang gõ dở: giữ dấu chấm để gõ tiếp
    ['5.5', '5.5'],
    ['.5', '0.5'],
    ['7,5', '7.5'], // dấu phẩy gõ thành dấu chấm
    ['1.2.3', '1.23'], // chỉ một dấu chấm
    ['-1', '1'],
    ['1e3', '13'],
    ['abc', ''],
  ])('"%s" → "%s"', (typed, shown) => {
    expect(toDecimalText(typed, 2)).toBe(shown);
  });

  it('giới hạn số chữ số thập phân và phần nguyên', () => {
    expect(toDecimalText('1.2345', 2)).toBe('1.23');
    expect(toDecimalText('12345', 2, 3)).toBe('123');
  });
});

describe('toWholeNumber (ô số nguyên)', () => {
  it.each([
    ['', 0],
    ['020', 20],
    ['0', 0],
    ['-5', 5],
    ['1.5', 15],
    ['abc', 0],
  ])('"%s" → %i', (typed, value) => {
    expect(toWholeNumber(typed)).toBe(value);
  });
});

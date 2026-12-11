import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hasWebGL, resetWebGLSupport } from '../utils/webgl';

/** Canvas giả đếm số lần tạo ngữ cảnh WebGL và số lần trả lại */
const makeCanvas = (supported: boolean) => {
  const lose = vi.fn();
  const getContext = vi.fn((kind: string) => (supported && kind === 'webgl2' ? { getExtension: () => ({ loseContext: lose }) } : null));
  return { canvas: { getContext } as unknown as HTMLCanvasElement, getContext, lose };
};

describe('hasWebGL', () => {
  beforeEach(() => resetWebGLSupport());
  afterEach(() => vi.restoreAllMocks());

  it('kiểm tra một lần dù được gọi ở mỗi lần render (gõ phím), để không làm tràn giới hạn ngữ cảnh WebGL', () => {
    const { canvas, getContext } = makeCanvas(true);
    const create = vi.spyOn(document, 'createElement').mockReturnValue(canvas);

    for (let i = 0; i < 50; i++) expect(hasWebGL()).toBe(true);

    expect(create).toHaveBeenCalledTimes(1);
    expect(getContext).toHaveBeenCalledTimes(1);
  });

  it('trả ngữ cảnh đã dùng để kiểm tra lại ngay', () => {
    const { canvas, lose } = makeCanvas(true);
    vi.spyOn(document, 'createElement').mockReturnValue(canvas);

    hasWebGL();

    expect(lose).toHaveBeenCalledTimes(1);
  });

  it('trình duyệt không có WebGL thì trả false và cũng chỉ kiểm tra một lần', () => {
    const { canvas, getContext } = makeCanvas(false);
    vi.spyOn(document, 'createElement').mockReturnValue(canvas);

    expect(hasWebGL()).toBe(false);
    expect(hasWebGL()).toBe(false);

    expect(getContext).toHaveBeenCalledTimes(2); // webgl2 rồi webgl, một lần kiểm tra
  });

  it('kiểm tra ném lỗi thì coi như không có WebGL', () => {
    vi.spyOn(document, 'createElement').mockImplementation(() => {
      throw new Error('no canvas');
    });
    expect(hasWebGL()).toBe(false);
  });
});

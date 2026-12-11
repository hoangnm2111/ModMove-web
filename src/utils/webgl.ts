let webglSupport: boolean | null = null;

/**
 * Trình duyệt có WebGL không. Chỉ kiểm tra MỘT lần và trả ngữ cảnh lại ngay: kiểm tra ở mỗi lần render (gõ một phím là một lần)
 * làm tràn giới hạn ngữ cảnh WebGL của trình duyệt, nó thu hồi chính ngữ cảnh của bản đồ đang hiển thị → bản đồ trắng hoặc lỗi.
 */
export const hasWebGL = (): boolean => {
  if (webglSupport !== null) return webglSupport;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    webglSupport = !!gl;
    (gl?.getExtension('WEBGL_lose_context') as { loseContext(): void } | null | undefined)?.loseContext();
  } catch {
    webglSupport = false;
  }
  return webglSupport;
};

/** Chỉ dùng cho test: kiểm tra lại WebGL */
export const resetWebGLSupport = () => {
  webglSupport = null;
};

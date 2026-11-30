import { beforeEach, describe, expect, it, vi } from 'vitest';

const http = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('../services/api', async (importOriginal) => ({ ...(await importOriginal<typeof import('../services/api')>()), apiClient: http }));

import { dispatcherApi } from './endpoints';

beforeEach(() => {
  http.post.mockReset();
  http.post.mockResolvedValue({ data: undefined });
});

describe('dispatcherApi: xin tài xế giải trình (UC-DIS-14, GB-43)', () => {
  it('khiếu nại: POST complaints/{id}/request-driver-info với { note }', async () => {
    await dispatcherApi.complaintRequestDriverInfo(12, 'Hàng có trầy lúc giao không?');
    expect(http.post).toHaveBeenCalledWith('/dispatcher/Complaints/12/request-driver-info', { note: 'Hàng có trầy lúc giao không?' });
  });

  it('sự cố có hoàn tiền: POST incidents/{id}/refund/request-driver-info với { note }', async () => {
    await dispatcherApi.incidentRefundRequestDriverInfo(7, 'Mô tả sự cố');
    expect(http.post).toHaveBeenCalledWith('/dispatcher/Incidents/7/refund/request-driver-info', { note: 'Mô tả sự cố' });
  });

  it('BE trả 422 BUSINESS_RULE (đơn chưa có tài xế) thì ném ServiceError có mã', async () => {
    http.post.mockRejectedValue({ isAxiosError: true, response: { status: 422, data: { code: 'BUSINESS_RULE', detail: 'Đơn chưa có tài xế.' } } });
    await expect(dispatcherApi.complaintRequestDriverInfo(1, 'x')).rejects.toMatchObject({ code: 'BUSINESS_RULE' });
  });
});

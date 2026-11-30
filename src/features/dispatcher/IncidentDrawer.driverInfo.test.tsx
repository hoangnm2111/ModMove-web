import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const api = vi.hoisted(() => ({
  incident: vi.fn(),
  incidentRefundRequestInfo: vi.fn(),
  incidentRefundRequestDriverInfo: vi.fn(),
  incidentRefundProposal: vi.fn(),
}));
vi.mock('../../api/endpoints', () => ({ dispatcherApi: api }));
vi.mock('../../components/MapView', () => ({ MapView: () => null }));

import { IncidentDrawer } from './IncidentDrawer';

const driver = { driverProfileId: 2, userId: 9, fullName: 'Tài xế Demo', phoneNumber: '0900000005', licensePlate: '51C-222.22', vehicleTypeName: 'Xe van 500kg' };

const incident = (over: Record<string, unknown> = {}, refundOver: Record<string, unknown> = {}) => ({
  id: 7,
  orderId: 40,
  orderCode: 'MM20261129007',
  orderStatus: 'InTransit',
  incidentType: 'DamagedCargo',
  description: 'Hàng bị đổ',
  photoUrls: [],
  latitude: null,
  longitude: null,
  resolutionStatus: 'InProgress',
  resolutionDecision: null,
  resolutionNote: null,
  reportedById: 3,
  reporterName: 'Khách Demo',
  reporterRole: 'Customer',
  handledById: 1,
  handledByName: 'Điều phối',
  resolvedAt: null,
  createdAt: '2026-11-29T08:00:00Z',
  order: { id: 40, orderCode: 'MM20261129007', orderStatus: 'InTransit', pickupAddress: 'A', dropoffAddress: 'B', paymentMethod: 'PayOS', paymentStatus: 'Paid', totalFee: 150_000, deliveredAt: null, cargo: null },
  customer: { id: 3, fullName: 'Khách Demo', phoneNumber: '0900000003' },
  driver,
  proof: null,
  statusHistories: [],
  refund: {
    id: 11,
    sourceType: 'Incident',
    reason: 'Hàng đổ',
    evidenceUrls: [],
    requestedAmount: 80_000,
    proposedAmount: null,
    proposalReason: null,
    proposedById: null,
    infoRequestNote: null,
    customerReply: null,
    refundStatus: 'Requested',
    createdAt: '2026-11-29T08:30:00Z',
    ...refundOver,
  },
  ...over,
});

const show = async (d: ReturnType<typeof incident>) => {
  api.incident.mockResolvedValue(d);
  render(<IncidentDrawer incidentId={7} onClose={() => {}} onChanged={() => {}} />);
  await screen.findByText('Yêu cầu hoàn tiền kèm sự cố');
};

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset());
  api.incidentRefundRequestDriverInfo.mockResolvedValue(undefined);
});

describe('Sự cố có hoàn tiền: xin tài xế giải trình (UC-DIS-14, GB-43)', () => {
  it('có tài xế của đơn: gửi đúng id sự cố và nội dung rồi tải lại', async () => {
    await show(incident());
    fireEvent.click(screen.getByRole('button', { name: 'Xin tài xế giải trình' }));
    const modal = await screen.findByRole('dialog');
    fireEvent.change(within(modal).getByRole('textbox'), { target: { value: 'Hàng có đổ lúc vận chuyển không?' } });
    fireEvent.click(within(modal).getByRole('button', { name: 'Gửi câu hỏi' }));
    await waitFor(() => expect(api.incidentRefundRequestDriverInfo).toHaveBeenCalledWith(7, 'Hàng có đổ lúc vận chuyển không?'));
    await waitFor(() => expect(api.incident).toHaveBeenCalledTimes(2));
  });

  it('chưa có tài xế và người báo là khách: không có nút (BE sẽ trả 422)', async () => {
    await show(incident({ driver: null, reporterRole: 'Customer' }));
    expect(screen.queryByRole('button', { name: 'Xin tài xế giải trình' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xin thêm thông tin' })).toBeInTheDocument();
  });

  it('chưa có tài xế nhưng người báo là tài xế: vẫn có nút', async () => {
    await show(incident({ driver: null, reporterRole: 'Driver' }));
    expect(screen.getByRole('button', { name: 'Xin tài xế giải trình' })).toBeInTheDocument();
  });

  it('hiện câu hỏi, giải trình và ảnh đối chứng của tài xế', async () => {
    await show(incident({}, { driverInfoRequestNote: 'Hàng có đổ không?', driverReply: 'Hàng đổ do xe xóc', driverEvidenceUrls: ['https://x/e1.jpg', 'https://x/e2.jpg'] }));
    const block = screen.getByTestId('driver-info-block');
    expect(within(block).getByText('Hàng đổ do xe xóc')).toBeInTheDocument();
    expect(within(block).getAllByRole('img')).toHaveLength(2);
  });

  it('khoản hoàn đã đóng: không còn nút hỏi', async () => {
    await show(incident({}, { refundStatus: 'Approved' }));
    expect(screen.queryByRole('button', { name: 'Xin tài xế giải trình' })).not.toBeInTheDocument();
  });
});

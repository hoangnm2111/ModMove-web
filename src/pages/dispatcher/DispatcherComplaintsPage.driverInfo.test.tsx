import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const api = vi.hoisted(() => ({
  complaints: vi.fn(),
  complaint: vi.fn(),
  complaintRequestInfo: vi.fn(),
  complaintRequestDriverInfo: vi.fn(),
  complaintProposal: vi.fn(),
}));
vi.mock('../../api/endpoints', () => ({ dispatcherApi: api }));
vi.mock('../../features/dispatcher/DispatcherOrderDrawer', () => ({ DispatcherOrderDrawer: () => null }));

import { DispatcherComplaintsPage } from './DispatcherComplaintsPage';

const listItem = (over: Record<string, unknown> = {}) => ({
  id: 5,
  orderId: 40,
  orderCode: 'MM20261129005',
  customerName: 'Khách Demo',
  reason: 'Hàng bị trầy',
  requestedAmount: 100_000,
  proposedAmount: null,
  stage: 'NeedsReview',
  refundStatus: 'Requested',
  deliveredAt: '2026-11-29T07:00:00Z',
  createdAt: '2026-11-29T08:00:00Z',
  reasonCode: 'DAMAGED',
  reasonCodeName: 'Hàng hư hỏng',
  waitingForCustomerReply: false,
  waitingForDriverReply: false,
  ...over,
});

const detail = (over: Record<string, unknown> = {}) => ({
  ...listItem(),
  orderStatus: 'Delivered',
  evidenceUrls: [],
  proposalReason: null,
  proposedById: null,
  proposedByName: null,
  infoRequestNote: null,
  customerReply: null,
  bankReferenceCode: null,
  decidedAt: null,
  processedAt: null,
  order: { id: 40, orderCode: 'MM20261129005', orderStatus: 'Delivered', pickupAddress: 'A', dropoffAddress: 'B', paymentMethod: 'Cash', paymentStatus: 'Paid', totalFee: 150_000, deliveredAt: null, completedAt: null, cargo: null },
  customer: { id: 3, fullName: 'Khách Demo', phoneNumber: '0900000003' },
  driver: { driverProfileId: 2, userId: 9, fullName: 'Tài xế Demo', phoneNumber: '0900000005', licensePlate: '51C-222.22', vehicleTypeName: 'Xe van 500kg' },
  verificationEvidence: null,
  rating: null,
  incidents: [],
  statusHistories: [],
  driverInfoRequestNote: null,
  driverReply: null,
  driverEvidenceUrls: null,
  waitingForCustomerReply: false,
  waitingForDriverReply: false,
  ...over,
});

const open = async (d: ReturnType<typeof detail>, item = listItem()) => {
  api.complaints.mockResolvedValue({ items: [item], pageNumber: 1, pageSize: 15, totalCount: 1, hasNextPage: false });
  api.complaint.mockResolvedValue(d);
  render(<DispatcherComplaintsPage />);
  fireEvent.click((await screen.findAllByText('MM20261129005'))[0]);
  await screen.findByText(/Khiếu nại #5/);
};

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset());
  api.complaintRequestDriverInfo.mockResolvedValue(undefined);
});

describe('Khiếu nại: xin tài xế giải trình (UC-DIS-14, GB-43)', () => {
  it('danh sách đánh dấu khiếu nại đang chờ tài xế giải trình', async () => {
    api.complaints.mockResolvedValue({ items: [listItem({ waitingForDriverReply: true })], pageNumber: 1, pageSize: 15, totalCount: 1, hasNextPage: false });
    render(<DispatcherComplaintsPage />);
    expect((await screen.findAllByText('Chờ tài xế giải trình')).length).toBeGreaterThan(0);
  });

  it('có tài xế: hiện nút, bỏ trống thì không gọi BE, nhập câu hỏi thì gửi đúng id và nội dung', async () => {
    await open(detail());
    fireEvent.click(screen.getByRole('button', { name: /Xin tài xế giải trình/ }));
    const modal = await screen.findByRole('dialog');
    fireEvent.click(within(modal).getByRole('button', { name: 'Gửi' }));
    expect(api.complaintRequestDriverInfo).not.toHaveBeenCalled();

    fireEvent.change(within(modal).getByRole('textbox'), { target: { value: '  Hàng có trầy lúc giao không?  ' } });
    fireEvent.click(within(modal).getByRole('button', { name: 'Gửi' }));
    await waitFor(() => expect(api.complaintRequestDriverInfo).toHaveBeenCalledWith(5, 'Hàng có trầy lúc giao không?'));
    // gửi xong tải lại chi tiết
    await waitFor(() => expect(api.complaint).toHaveBeenCalledTimes(2));
  });

  it('đơn chưa có tài xế: không có nút', async () => {
    await open(detail({ driver: null }));
    expect(screen.queryByRole('button', { name: /Xin tài xế giải trình/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Xin thêm thông tin/ })).toBeInTheDocument();
  });

  it('đang chờ tài xế: có banner và khối câu hỏi chưa trả lời', async () => {
    await open(detail({ waitingForDriverReply: true, driverInfoRequestNote: 'Hàng có trầy lúc giao không?' }));
    expect(screen.getByText('Đang chờ tài xế giải trình.')).toBeInTheDocument();
    const block = screen.getByTestId('driver-info-block');
    expect(within(block).getByText('chưa trả lời')).toBeInTheDocument();
  });

  it('chỉ hỏi tài xế (BE vẫn ghi giai đoạn WaitingForCustomer): không hiện nhãn và banner chờ khách', async () => {
    await open(
      detail({ stage: 'WaitingForCustomer', waitingForDriverReply: true, waitingForCustomerReply: false, driverInfoRequestNote: 'Hàng có trầy không?' }),
      listItem({ stage: 'WaitingForCustomer', waitingForDriverReply: true, waitingForCustomerReply: false }),
    );
    expect(screen.queryByText('Chờ phản hồi')).not.toBeInTheDocument();
    expect(screen.queryByText('Đang chờ khách trả lời câu hỏi bổ sung.')).not.toBeInTheDocument();
    expect(screen.getByText('Đang chờ tài xế giải trình.')).toBeInTheDocument();
  });

  it('hỏi cả khách lẫn tài xế: hiện cả hai banner', async () => {
    await open(detail({ stage: 'WaitingForCustomer', waitingForDriverReply: true, waitingForCustomerReply: true, infoRequestNote: 'Chụp thêm ảnh', driverInfoRequestNote: 'Hàng có trầy không?' }));
    expect(screen.getByText('Đang chờ khách trả lời câu hỏi bổ sung.')).toBeInTheDocument();
    expect(screen.getByText('Đang chờ tài xế giải trình.')).toBeInTheDocument();
  });

  it('tài xế đã giải trình: hiện câu trả lời và ảnh đối chứng', async () => {
    await open(detail({ driverInfoRequestNote: 'Hàng có trầy lúc giao không?', driverReply: 'Hàng đã trầy từ lúc lấy', driverEvidenceUrls: ['https://x/e1.jpg'] }));
    const block = screen.getByTestId('driver-info-block');
    expect(within(block).getByText('Hàng đã trầy từ lúc lấy')).toBeInTheDocument();
    expect(within(block).getAllByRole('img')).toHaveLength(1);
    expect(screen.queryByText('Đang chờ tài xế giải trình.')).not.toBeInTheDocument();
  });

  it('BE từ chối (422): không đóng hộp thoại, không tải lại', async () => {
    api.complaintRequestDriverInfo.mockRejectedValue(Object.assign(new Error('Đơn chưa có tài xế.'), { code: 'BUSINESS_RULE' }));
    await open(detail());
    fireEvent.click(screen.getByRole('button', { name: /Xin tài xế giải trình/ }));
    const modal = await screen.findByRole('dialog');
    fireEvent.change(within(modal).getByRole('textbox'), { target: { value: 'Câu hỏi' } });
    fireEvent.click(within(modal).getByRole('button', { name: 'Gửi' }));
    await waitFor(() => expect(api.complaintRequestDriverInfo).toHaveBeenCalled());
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(api.complaint).toHaveBeenCalledTimes(1);
  });
});

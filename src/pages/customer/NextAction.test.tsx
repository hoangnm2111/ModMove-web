import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { OrderDetailResponse } from '../../api/types';

vi.mock('../../components/MapView', () => ({ MapView: () => null }));

import { NextAction } from './OrderDetailPage';

const H = 3_600_000;
const order = (patch: Partial<OrderDetailResponse>): OrderDetailResponse =>
  ({
    id: 1,
    orderCode: 'MM1',
    orderStatus: 'Arrived',
    pickupAddress: 'A',
    dropoffAddress: 'B',
    vehicleTypeName: 'Xe van 500kg',
    receiverName: 'Nam',
    receiverPhone: '0912345678',
    estimatedDistanceKm: 5,
    estimatedDurationMin: 20,
    hasLoadingService: false,
    distanceFee: 100_000,
    serviceFee: 0,
    discountAmount: 0,
    totalFee: 100_000,
    paymentMethod: 'Cash',
    payerRole: 'Sender',
    paymentStatus: 'Paid',
    createdAt: new Date().toISOString(),
    cargo: { cargoType: 'FURNITURE', quantity: 1, weightKg: 20, lengthCm: 100, widthCm: 130, heightCm: 100, photoUrls: [], specialNotes: null },
    driver: { fullName: 'Tài', phoneNumber: '0900000003', licensePlate: '51C-1' },
    proof: null,
    history: [],
    couponCode: null,
    payment: null,
    ...patch,
  }) as OrderDetailResponse;

const show = (o: OrderDetailResponse) =>
  render(<NextAction order={o} hasOpenComplaint={false} hasClosedComplaint={false} rated={false} onModal={() => {}} onReload={async () => {}} />);

describe('NextAction: tài xế đến điểm lấy theo lựa chọn ảnh của khách (DECISIONS 6.5)', () => {
  it('khách chọn Có (mặc định): báo tài xế chụp ảnh để duyệt', () => {
    show(order({}));
    expect(screen.getByText(/chụp ảnh lấy hàng để bạn duyệt/)).toBeInTheDocument();
  });

  it('khách chọn Không: xe chạy ngay sau khi lấy hàng', () => {
    show(order({ requirePickupPhotos: false }));
    expect(screen.getByText(/không cần ảnh lấy hàng nên xe chạy ngay/)).toBeInTheDocument();
  });
});

describe('NextAction: đơn đã giao (GB-23)', () => {
  const delivered = (hoursAgo: number) =>
    order({
      orderStatus: 'Delivered',
      history: [{ fromStatus: 'InTransit', toStatus: 'Delivered', changedByRole: 'Driver', note: null, changedAt: new Date(Date.now() - hoursAgo * H).toISOString() }],
    });

  it('còn trong 24 giờ: còn khiếu nại được, có đếm ngược', () => {
    show(delivered(1));
    expect(screen.getByRole('button', { name: /Khiếu nại/ })).toBeInTheDocument();
    expect(screen.queryByText(/hết hạn/)).toBeNull();
  });

  it('quá 24 giờ: không còn "(còn đã hết hạn)", báo đơn sắp tự hoàn tất và vẫn xác nhận được', () => {
    show(delivered(30));
    expect(screen.getByText(/hết hạn khiếu nại\. Đơn sẽ tự hoàn tất trong ít phút/)).toBeInTheDocument();
    expect(screen.queryByText(/còn/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Khiếu nại/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Xác nhận đã nhận hàng/ })).toBeInTheDocument();
  });

  it('đơn thiếu thời điểm giao (dữ liệu cũ): coi như hết hạn', () => {
    show(order({ orderStatus: 'Delivered' }));
    expect(screen.getByText(/hết hạn khiếu nại/)).toBeInTheDocument();
  });
});

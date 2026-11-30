import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { MapViewProps } from '../../components/mapTypes';
import type { OrderDetailResponse, OrderTrackingResponse, StatusHistoryResponse } from '../../api/types';

const seen = vi.hoisted(() => [] as MapViewProps[]);
vi.mock('../../components/MapView', () => ({
  MapView: (p: MapViewProps) => {
    seen.push(p);
    return null;
  },
}));

import { TrackingCard } from './OrderDetailPage';
import { reassignedAfterPickup } from './handover';

const base: OrderTrackingResponse = {
  orderId: 1,
  orderStatus: 'InTransit',
  pickup: { latitude: 10.8, longitude: 106.7 },
  dropoff: { latitude: 10.9, longitude: 106.8 },
  driver: { latitude: 10.7, longitude: 106.6, at: new Date().toISOString(), isStale: false },
  eta: null,
};
const show = (t: Partial<OrderTrackingResponse>) => render(<TrackingCard tracking={{ ...base, ...t }} error={null} loading={false} onRefresh={() => {}} />);

beforeEach(() => {
  seen.length = 0;
});

describe('TrackingCard bản đồ', () => {
  it('bàn giao: chỉ ghim tài xế, bật follow', () => {
    show({ eta: { target: 'Handover', durationMinutes: 5 } });
    expect(seen.at(-1)).toMatchObject({ from: null, to: null, point: { lat: 10.7, lng: 106.6 }, follow: true });
    expect(screen.getByText('Vị trí hiện tại của tài xế mới, đang tới chỗ nhận bàn giao hàng.')).toBeInTheDocument();
  });

  it('đang tới điểm lấy: tuyến tài xế → điểm lấy, bật follow', () => {
    show({ orderStatus: 'Accepted', eta: { target: 'Pickup', durationMinutes: 8 } });
    expect(seen.at(-1)).toMatchObject({ from: { lat: 10.7, lng: 106.6 }, to: { lat: 10.8, lng: 106.7 }, point: null, follow: true });
  });

  it('chưa có GPS: tuyến lấy → giao, không follow', () => {
    show({ driver: null, eta: null });
    expect(seen.at(-1)).toMatchObject({ from: { lat: 10.8, lng: 106.7 }, to: { lat: 10.9, lng: 106.8 }, point: null, follow: false });
  });

  // DECISIONS 7.2: không có ETA nhưng đơn đã đổi tài xế sau khi lấy hàng → không được vẽ về điểm lấy ban đầu
  const showHandover = (t: Partial<OrderTrackingResponse>) =>
    render(<TrackingCard tracking={{ ...base, orderStatus: 'Accepted', eta: null, ...t }} handover error={null} loading={false} onRefresh={() => {}} />);

  it('bàn giao không có ETA: chỉ ghim tài xế, không vẽ tuyến về điểm lấy', () => {
    showHandover({});
    expect(seen.at(-1)).toMatchObject({ from: null, to: null, point: { lat: 10.7, lng: 106.6 }, follow: true });
    expect(screen.getByText('Chưa tính được ETA tới chỗ bàn giao')).toBeInTheDocument();
    expect(screen.getByText(/Đơn đã đổi tài xế giữa chuyến/)).toBeInTheDocument();
  });

  it('bàn giao, tài xế mới chưa gửi GPS: không vẽ tuyến lấy → giao', () => {
    showHandover({ driver: null });
    expect(seen.at(-1)).toMatchObject({ from: null, to: null, point: null, follow: false });
    expect(screen.getByText('Tài xế mới chưa gửi vị trí.')).toBeInTheDocument();
  });

  it('cờ bàn giao bị bỏ qua khi đơn đã sang PickedUp/InTransit', () => {
    showHandover({ orderStatus: 'InTransit' });
    expect(seen.at(-1)).toMatchObject({ from: { lat: 10.7, lng: 106.6 }, to: { lat: 10.9, lng: 106.8 } });
    expect(screen.queryByText(/Đơn đã đổi tài xế giữa chuyến/)).not.toBeInTheDocument();
  });
});

describe('reassignedAfterPickup', () => {
  const proof = { pickupPhotoUrls: [], proofStatus: 'Pending', pickupSubmissionCount: 0, rejectionReason: null, deliveryPhotoUrl: null, deliveredAt: null } as unknown as OrderDetailResponse['proof'];
  const h = (fromStatus: StatusHistoryResponse['fromStatus'], toStatus: StatusHistoryResponse['toStatus'], changedByRole: string): StatusHistoryResponse => ({
    fromStatus,
    toStatus,
    changedByRole,
    note: null,
    changedAt: '2026-11-30T00:00:00Z',
  });
  const order = (p: Partial<Pick<OrderDetailResponse, 'orderStatus' | 'proof' | 'history'>>) => ({ orderStatus: 'Accepted' as const, proof, history: [h('InTransit', 'Accepted', 'Dispatcher')], ...p });

  it('Dispatcher đưa đơn đang chạy về Accepted và đã có ảnh lấy hàng → bàn giao', () => {
    expect(reassignedAfterPickup(order({}))).toBe(true);
  });
  it('chưa có ảnh lấy hàng → về điểm lấy ban đầu', () => {
    expect(reassignedAfterPickup(order({ proof: null }))).toBe(false);
  });
  it('Dispatcher gán đơn Pending không phải đổi tài xế', () => {
    expect(reassignedAfterPickup(order({ history: [h('Pending', 'Accepted', 'Dispatcher')] }))).toBe(false);
  });
  it('đơn đã đi tiếp sang PickedUp thì hết bàn giao', () => {
    expect(reassignedAfterPickup(order({ orderStatus: 'PickedUp' }))).toBe(false);
  });
});

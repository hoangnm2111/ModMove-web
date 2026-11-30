import type { OrderDetailResponse } from '../../api/types';

/**
 * DECISIONS 7.2: đơn đã đổi tài xế sau khi hàng lên xe (đã có ảnh lấy hàng) → tài xế mới tới chỗ xe cũ nhận bàn giao, không về điểm lấy.
 * Cùng điều kiện với BE (HandoverPoint): Dispatcher đưa đơn đang chạy về Accepted và đơn đã có proof. Dùng khi tracking không có ETA.
 */
export const reassignedAfterPickup = (order: Pick<OrderDetailResponse, 'orderStatus' | 'proof' | 'history'>): boolean =>
  ['Accepted', 'Arrived'].includes(order.orderStatus) &&
  !!order.proof &&
  order.history.some(
    (h) => h.changedByRole === 'Dispatcher' && h.toStatus === 'Accepted' && !!h.fromStatus && ['Accepted', 'Arrived', 'PickedUp', 'InTransit'].includes(h.fromStatus),
  );

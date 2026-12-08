import React, { useState } from 'react';
import { AlertTriangle, ExternalLink } from 'lucide-react';
import type { IncidentType } from '../../api/types';
import { Button } from '../../components/Button';
import { toast } from '../../components/ui/feedback';
import { Modal } from '../../components/ui/Modal';
import { TextArea } from '../../components/ui/Field';
import { errorMessage } from '../../services/mock/storage';
import { dispatcherApi } from '../../api/endpoints';
import { useQuery } from '../../api/useQuery';
import { INCIDENT_DECISION, INCIDENT_STATUS, INCIDENT_TYPE, PAYER_ROLE, PAYMENT_STATUS, PAYMENT_TX_STATUS, PROOF_STATUS, REFUND_SOURCE, REFUND_STATUS } from '../../api/labels';
import { Card, DataState, Drawer, KV, PhotoGrid, Pill, SectionTitle, Select, StatusPill, StatusTimeline } from '../../components/ui/kit';
import { mapsLink } from '../../components/MapEmbed';
import { MapView } from '../../components/MapView';
import { formatCurrency, formatDateTime, formatDimensions, timeAgo } from '../../utils/format';

/** UC-DIS-01 bước 6 – Chi tiết đầy đủ đơn cho Dispatcher: GET /dispatcher/Orders/{id} */
export const DispatcherOrderDrawer: React.FC<{ orderId: number; onClose: () => void; onOpenIncident?: (id: number) => void }> = ({ orderId, onClose, onOpenIncident }) => {
  const q = useQuery(() => dispatcherApi.order(orderId), [orderId], { refreshMs: 30_000 });
  const o = q.data;
  const [reporting, setReporting] = useState(false);
  // Q6b: chỉ mở sự cố được khi đơn đang chạy (Đã nhận…Đang giao)
  const running = !!o && ['Accepted', 'Arrived', 'PickedUp', 'InTransit'].includes(o.orderStatus);
  return (
    <Drawer
      open
      onClose={onClose}
      width="max-w-3xl"
      footer={
        running && (
          <Button size="sm" variant="outline" onClick={() => setReporting(true)}>
            <AlertTriangle className="w-4 h-4 mr-1" /> Mở sự cố để đổi tài xế / huỷ đơn
          </Button>
        )
      }
      title={
        o ? (
          <>
            {o.orderCode} <StatusPill status={o.orderStatus} paymentMethod={o.paymentMethod} paymentStatus={o.paymentStatus} /> <Pill tone={PAYMENT_STATUS[o.paymentStatus]} />
          </>
        ) : (
          'Chi tiết đơn'
        )
      }
    >
      {reporting && o && (
        <ReportIncidentModal
          orderId={o.id}
          orderCode={o.orderCode}
          onClose={() => setReporting(false)}
          onDone={(incidentId) => {
            setReporting(false);
            void q.reload();
            onOpenIncident?.(incidentId);
          }}
        />
      )}
      <DataState q={q}>
        {(o) => (
          <>
            {o.cancellationReason && <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">Lý do huỷ: {o.cancellationReason}</div>}
            <div className="grid sm:grid-cols-2 gap-4">
              <Card title="Khách hàng, người gửi & người nhận">
                <KV label="Khách">{o.customer.fullName}</KV>
                <div className="py-1 text-sm font-bold text-slate-800"><a className="text-blue-600" href={`tel:${o.customer.phoneNumber}`}> {o.customer.phoneNumber} </a></div>
                <KV label="Email">{o.customer.email}</KV>
                {o.sender && (
                  <>
                    <KV label="Người gửi">{o.sender.name}</KV>
                    <div className="py-1 text-sm font-bold text-slate-800"><a className="text-blue-600" href={`tel:${o.sender.phoneNumber}`}> {o.sender.phoneNumber} </a></div>
                  </>
                )}
                <KV label="Người nhận">{o.receiver.name}</KV>
                <div className="py-1 text-sm font-bold text-slate-800"><a className="text-blue-600" href={`tel:${o.receiver.phoneNumber}`}> {o.receiver.phoneNumber} </a></div>
              </Card>
              <Card title="Tài xế">
                {o.driver ? (
                  <>
                    <KV label="Họ tên">{o.driver.fullName}</KV>
                    <div className="py-1 text-sm font-bold text-slate-800"><a className="text-blue-600 inline-flex items-center gap-1" href={`tel:${o.driver.phoneNumber}`}> {o.driver.phoneNumber} </a></div>
                    <KV label="Biển số / Loại xe">
                      <span className="font-mono">{o.driver.licensePlate ?? '—'}</span> • {o.vehicleTypeName}
                    </KV>
                    <KV label="GPS cuối">
                      {o.driver.lastLatitude && o.driver.lastLongitude ? (
                        <a className="text-blue-600 inline-flex items-center gap-1" target="_blank" rel="noreferrer" href={mapsLink(o.driver.lastLatitude, o.driver.lastLongitude)}>
                          {timeAgo(o.driver.lastLocationAt ?? undefined)} <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        '—'
                      )}
                    </KV>
                  </>
                ) : (
                  <p className="text-xs text-slate-400">Chưa có tài xế.</p>
                )}
              </Card>
            </div>

            <Card title="Tuyến đường">
              <div className="text-xs space-y-1 mb-3">
                <KV label="Điểm lấy">{o.pickupAddress}</KV>
                {o.pickupNote && <KV label="Ghi chú điểm lấy">{o.pickupNote}</KV>}
                <KV label="Điểm giao">{o.dropoffAddress}</KV>
                {o.dropoffNote && <KV label="Ghi chú điểm giao">{o.dropoffNote}</KV>}
                <KV label="Quãng đường / thời gian">
                  {o.estimatedDistanceKm} km • khoảng {o.estimatedDurationMin} phút
                </KV>
              </div>
              <MapView
                className="h-56"
                point={o.driver?.lastLatitude && o.driver?.lastLongitude && ['Accepted', 'Arrived', 'PickedUp', 'InTransit'].includes(o.orderStatus) ? { lat: o.driver.lastLatitude, lng: o.driver.lastLongitude } : null}
                from={{ lat: o.pickupLatitude, lng: o.pickupLongitude }}
                to={{ lat: o.dropoffLatitude, lng: o.dropoffLongitude }}
              />
            </Card>

            <div className="grid sm:grid-cols-2 gap-4">
              <Card title="Cước & thanh toán">
                <KV label="Cước quãng đường">{formatCurrency(o.distanceFee)}</KV>
                {o.serviceFee > 0 && <KV label="Phí bốc xếp">{formatCurrency(o.serviceFee)}</KV>}
                {o.discountAmount > 0 && <KV label="Giảm giá">-{formatCurrency(o.discountAmount)}</KV>}
                <KV label="Tổng cước" strong>
                  {formatCurrency(o.totalFee)}
                </KV>
                <KV label="Hình thức">
                  {o.paymentMethod === 'PayOS' ? 'PayOS' : 'Tiền mặt'}
                  {o.payerRole ? ` – ${PAYER_ROLE[o.payerRole]}` : ''}
                </KV>
                {o.commissionAmount !== null && (
                  <KV label={`Hoa hồng (${Math.round((o.commissionRate ?? 0) * 100)}%)`}>{formatCurrency(o.commissionAmount)}</KV>
                )}
                {o.payments.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-slate-100 space-y-1">
                    {o.payments.map((p) => (
                      <div key={p.id} className="flex justify-between text-[11px]">
                        <span className="text-slate-500">
                          {formatDateTime(p.createdAt)} {p.payosOrderCode ? `• #${p.payosOrderCode}` : ''}
                        </span>
                        <Pill tone={PAYMENT_TX_STATUS[p.transactionStatus] ?? PAYMENT_TX_STATUS.Pending} />
                      </div>
                    ))}
                  </div>
                )}
              </Card>
              <Card title="Mốc thời gian">
                <KV label="Tạo đơn">{formatDateTime(o.createdAt)}</KV>
                {o.paidAt && <KV label="Thanh toán">{formatDateTime(o.paidAt)}</KV>}
                {o.acceptedAt && <KV label="Tài xế nhận">{formatDateTime(o.acceptedAt)}</KV>}
                {o.deliveredAt && <KV label="Đã giao">{formatDateTime(o.deliveredAt)}</KV>}
                {o.completedAt && <KV label="Hoàn thành">{formatDateTime(o.completedAt)}</KV>}
              </Card>
            </div>

            <Card title="Hàng hoá & bằng chứng">
              {o.cargo && (
                <div className="mb-3">
                  <KV label="Loại hàng">{o.cargo.cargoTypeName ?? o.cargo.cargoType}</KV>
                  <KV label="SL / KL">
                    {o.cargo.quantity} kiện • {o.cargo.weightKg} kg
                  </KV>
                  <KV label="Kích thước lớn nhất">{formatDimensions(o.cargo)}</KV>
                  <KV label="Ảnh lấy hàng">{o.requirePickupPhotos === false ? 'Khách không yêu cầu' : 'Khách yêu cầu duyệt (2–5 ảnh)'}</KV>
                  {o.cargo.specialNotes && <KV label="Ghi chú">{o.cargo.specialNotes}</KV>}
                  <SectionTitle>Ảnh khách khai báo</SectionTitle>
                  <PhotoGrid urls={o.cargo.photoUrls} size="sm" emptyText="Không có ảnh hàng" />
                </div>
              )}
              {o.proof ? (
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    {o.proof.pickupPhotoUrls.length === 0 ? (
                      // DECISIONS 6.5: không có ảnh thì chuyến đi thẳng InTransit, khách không duyệt
                      <SectionTitle>Ảnh lấy hàng</SectionTitle>
                    ) : (
                      <SectionTitle right={<Pill tone={PROOF_STATUS[o.proof.proofStatus]} />}>Ảnh lấy hàng (lần {o.proof.pickupSubmissionCount}/5)</SectionTitle>
                    )}
                    <PhotoGrid urls={o.proof.pickupPhotoUrls} size="sm" emptyText="Tài xế không gửi ảnh lấy hàng" />
                    {o.proof.rejectionReason && <p className="text-[11px] text-rose-600 mt-1">Khách từ chối: {o.proof.rejectionReason}</p>}
                  </div>
                  <div>
                    <SectionTitle>POD</SectionTitle>
                    <PhotoGrid urls={[o.proof.deliveryPhotoUrl]} size="sm" emptyText="Chưa giao" />
                    {o.proof.deliveryCompletionTime && <p className="text-[11px] text-slate-500 mt-1">{formatDateTime(o.proof.deliveryCompletionTime)}</p>}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400">Chưa có ảnh lấy hàng.</p>
              )}
            </Card>

            {o.incidents.length > 0 && (
              <Card title={`Sự cố (${o.incidents.length})`}>
                <ul className="space-y-2">
                  {o.incidents.map((i) => (
                    <li key={i.id} className="border border-slate-200 rounded-xl p-2.5 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <b>
                          #{i.id} {INCIDENT_TYPE[i.incidentType]}
                        </b>
                        <Pill tone={INCIDENT_STATUS[i.resolutionStatus]} />
                        <span className="text-slate-400">
                          {i.reporterName} • {formatDateTime(i.createdAt)}
                        </span>
                        {onOpenIncident && (
                          <button className="ml-auto text-blue-600 font-bold" onClick={() => onOpenIncident(i.id)}>
                            Mở xử lý
                          </button>
                        )}
                      </div>
                      <p className="text-slate-600 mt-1">{i.description}</p>
                      {i.resolutionDecision && (
                        <p className="text-slate-500 mt-1">
                          {INCIDENT_DECISION[i.resolutionDecision]} {i.handledByName ? `bởi ${i.handledByName}` : ''} {i.resolutionNote ? `– ${i.resolutionNote}` : ''}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            {o.refunds.length > 0 && (
              <Card title={`Hoàn tiền (${o.refunds.length})`}>
                <ul className="space-y-2">
                  {o.refunds.map((r) => (
                    <li key={r.id} className="border border-slate-200 rounded-xl p-2.5 text-xs flex flex-wrap gap-2 items-center">
                      <b>
                        {REFUND_SOURCE[r.sourceType]} #{r.id}
                      </b>
                      <Pill tone={REFUND_STATUS[r.refundStatus]} />
                      <span className="text-slate-500">
                        Yêu cầu {formatCurrency(r.requestedAmount)}
                        {r.proposedAmount !== null && ` • Đề xuất ${formatCurrency(r.proposedAmount)}`}
                      </span>
                      <span className="w-full text-slate-600">{r.reason}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            <Card title="Lịch sử trạng thái">
              <StatusTimeline items={o.statusHistories.map((h) => ({ ...h, at: h.createdAt }))} />
            </Card>
          </>
        )}
      </DataState>
    </Drawer>
  );
};

const INCIDENT_TYPES: { value: IncidentType; label: string }[] = (Object.keys(INCIDENT_TYPE) as IncidentType[]).map((k) => ({ value: k, label: INCIDENT_TYPE[k] }));

/** Q6b: Dispatcher tự mở sự cố trên đơn đang chạy. Sự cố về tay người mở, không chặn chuyến; mô tả là ghi chú nội bộ. */
const ReportIncidentModal: React.FC<{ orderId: number; orderCode: string; onClose: () => void; onDone: (incidentId: number) => void }> = ({ orderId, orderCode, onClose, onDone }) => {
  const [type, setType] = useState<IncidentType>('Other');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!description.trim()) return toast.error('Nhập ghi chú nội bộ.');
    setBusy(true);
    try {
      const r = await dispatcherApi.reportOrderIncident(orderId, type, description.trim());
      toast.success(`Đã mở sự cố #${r.incidentId} cho đơn ${orderCode}.`);
      onDone(r.incidentId);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      title={`Mở sự cố – ${orderCode}`}
      onClose={onClose}
      footer={
        <>
          <Button size="sm" variant="outline" onClick={onClose}>
            Đóng
          </Button>
          <Button size="sm" onClick={submit} isLoading={busy}>
            Mở sự cố
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Select aria-label="Loại sự cố" value={type} onChange={(e) => setType(e.target.value as IncidentType)} options={INCIDENT_TYPES} />
        <TextArea label="Ghi chú nội bộ *" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} />
      </div>
    </Modal>
  );
};

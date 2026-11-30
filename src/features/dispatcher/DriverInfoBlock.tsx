import React from 'react';
import { PhotoGrid } from '../../components/ui/kit';

/**
 * UC-DIS-14, GB-43: câu hỏi Dispatcher đã gửi tài xế của đơn, giải trình và ảnh đối chứng của tài xế.
 * Dùng chung cho khiếu nại, sự cố có hoàn tiền (Dispatcher) và chi tiết hoàn tiền (Admin). Chưa từng hỏi tài xế thì không hiện gì.
 */
export const DriverInfoBlock: React.FC<{
  note?: string | null;
  reply?: string | null;
  evidenceUrls?: string[] | null;
  /** Nhãn người hỏi: Admin xem thì "Dispatcher hỏi tài xế", Dispatcher xem thì "Đã hỏi tài xế" */
  askedLabel?: string;
  className?: string;
}> = ({ note, reply, evidenceUrls, askedLabel = 'Đã hỏi tài xế', className = 'mt-3' }) => {
  if (!note) return null;
  const urls = evidenceUrls ?? [];
  return (
    <div className={`${className} rounded-xl bg-indigo-50 border border-indigo-200 p-3 text-xs`} data-testid="driver-info-block">
      <b>{askedLabel}:</b> {note}
      <div className="mt-1">
        <b>Tài xế giải trình:</b> {reply ?? <i className="text-slate-500">chưa trả lời</i>}
      </div>
      {urls.length > 0 && (
        <div className="mt-2">
          <PhotoGrid urls={urls} size="sm" />
        </div>
      )}
    </div>
  );
};

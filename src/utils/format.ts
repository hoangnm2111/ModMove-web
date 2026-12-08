/** Giờ Việt Nam cho mọi thời điểm hiển thị, không phụ thuộc múi giờ của máy (DECISIONS 9.5: lưu UTC). */
export const VN_TZ = 'Asia/Ho_Chi_Minh';

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(amount);
}

export function formatDate(dateString?: string): string {
  if (!dateString) return '';
  return new Intl.DateTimeFormat('vi-VN', { timeZone: VN_TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(dateString));
}

export const formatDateTime = formatDate;

export function formatDistance(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}

/** Kích thước khách khai khi đặt đơn, ghi rõ từng chiều để không nhầm thứ tự: "Dài 100 × Rộng 130 × Cao 100 cm". */
export function formatDimensions(d: { lengthCm: number; widthCm: number; heightCm: number }): string {
  return `Dài ${d.lengthCm} × Rộng ${d.widthCm} × Cao ${d.heightCm} cm`;
}

/** Khoảng thời gian tính bằng phút → "1 ngày", "2 giờ", "1 giờ 30 phút", "10 phút". */
export function formatMinutes(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m > 0 && m % 1440 === 0) return `${m / 1440} ngày`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h === 0) return `${rest} phút`;
  return rest === 0 ? `${h} giờ` : `${h} giờ ${rest} phút`;
}

/** Quãng đường trong ô Ước tính cước phí: làm tròn LÊN (không bao giờ thấp hơn thực tế), không hiện số lẻ. */
export function formatDistanceCeil(km: number): string {
  return `${Math.ceil(km)} km`;
}

/**
 * Tiền làm tròn LÊN bội số 1.000đ. BE đã tính cước theo nghìn đồng nên với đơn mới số hiển thị trùng số thanh toán;
 * hàm này chỉ giữ cho các đơn cũ còn số lẻ.
 */
export function formatCurrencyCeil1000(amount: number): string {
  return formatCurrency(Math.ceil(amount / 1000) * 1000);
}

export function timeAgo(iso?: string): string {
  if (!iso) return '';
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s} giây trước`;
  if (s < 3600) return `${Math.floor(s / 60)} phút trước`;
  if (s < 86400) return `${Math.floor(s / 3600)} giờ trước`;
  return `${Math.floor(s / 86400)} ngày trước`;
}

/** Xuất CSV (có BOM để Excel hiển thị đúng tiếng Việt) */
export function downloadCsv(filename: string, header: string[], rows: (string | number)[][]): void {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = '﻿' + [header, ...rows].map((r) => r.map(esc).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Ô chỉ nhập số nguyên không âm (VD bán kính mét): bỏ mọi ký tự không phải chữ số (dấu trừ, dấu chấm, chữ), tối đa `maxDigits` chữ số,
 * và không để số 0 đứng đầu ("020" → 20). Ô trống là 0.
 */
export const toWholeNumber = (raw: string, maxDigits = 9): number => Number(raw.replace(/\D/g, '').slice(0, maxDigits) || '0');

/**
 * Ô nhập số thập phân không âm (VD 7,5 km hay 10,5 %) giữ dạng chữ để gõ được "5." rồi "5.5": chỉ chữ số và một dấu chấm
 * (dấu phẩy gõ thành dấu chấm), tối đa `maxDecimals` chữ số sau dấu chấm, không có số 0 đứng đầu ("007" → "7", "0.5" giữ nguyên).
 * Ô trống giữ trống để khách xoá hết rồi gõ lại.
 */
export const toDecimalText = (raw: string, maxDecimals = 2, maxIntDigits = 9): string => {
  const cleaned = raw.replace(/,/g, '.').replace(/[^\d.]/g, '');
  const dot = cleaned.indexOf('.');
  const intPart = (dot === -1 ? cleaned : cleaned.slice(0, dot)).replace(/^0+(?=\d)/, '').slice(0, maxIntDigits);
  if (dot === -1) return intPart;
  const frac = cleaned.slice(dot + 1).replace(/\./g, '').slice(0, maxDecimals);
  return `${intPart || '0'}.${frac}`;
};

import React, { useState } from 'react';
import { Check, Truck } from 'lucide-react';
import { canVehicleCarry } from '../../../domain/vehicleFit';
import { msg } from '../../../constants/messages';
import { CargoDetail, VehicleType } from '../../../types/order.types';
import { formatCurrency } from '../../../utils/format';
import { Banner } from '../../../components/ui/feedback';
import { StepErrors } from '../bookingValidation';

interface Props {
  vehicles: VehicleType[];
  cargo: CargoDetail;
  selectedId: string | null;
  errors: StepErrors;
  onSelect: (id: string) => void;
}

const dims = (v: VehicleType) => `${v.cargoBed.lengthCm / 100} × ${v.cargoBed.widthCm / 100} × ${v.cargoBed.heightCm / 100} m`;

/** Vì sao loại xe không chở được hàng (GB-10); null nếu chở được */
const unfitReason = (v: VehicleType, cargo: CargoDetail) =>
  canVehicleCarry(v, cargo) ? null : cargo.weightKg > v.maxLoadKg ? `vượt tải trọng ${v.maxLoadKg.toLocaleString('vi-VN')} kg` : 'kiện lớn nhất không lọt thùng xe';

/** Bước 3: liệt kê mọi loại xe đang hoạt động; xe không chở được hàng được đánh dấu và không chọn được (UC-GST-05 bước 7, 7a, 8a) */
export const VehicleStep: React.FC<Props> = ({ vehicles, cargo, selectedId, errors, onSelect }) => {
  const [pickedUnfit, setPickedUnfit] = useState(false);
  const active = vehicles.filter((v) => v.isActive);
  const error = active.length === 0 ? msg('MSG07') : pickedUnfit ? msg('MSG30') : errors.vehicle;
  return (
    <div className="space-y-3">
      {error && <Banner kind={active.length === 0 ? 'warning' : 'error'}>{error}</Banner>}
      {active.length > 0 && !active.some((v) => canVehicleCarry(v, cargo)) && (
        <Banner kind="info">Chưa có loại xe chở được hàng này. Vui lòng kiểm tra lại khối lượng và kích thước hàng hoá.</Banner>
      )}
      {active.map((v) => {
        const selected = v.id === selectedId;
        const reason = unfitReason(v, cargo);
        return (
          <button
            key={v.id}
            type="button"
            aria-disabled={reason ? true : undefined}
            onClick={() => {
              setPickedUnfit(Boolean(reason));
              if (!reason) onSelect(v.id);
            }}
            className={`w-full text-left bg-white border rounded-2xl p-4 flex items-start gap-3 transition ${
              reason ? 'border-slate-200 opacity-60 cursor-not-allowed' : selected ? 'border-blue-600 ring-2 ring-blue-600/20' : 'border-slate-200 hover:border-slate-400'
            }`}
          >
            <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center flex-shrink-0">
              <Truck className="w-5 h-5 text-slate-700" />
            </div>
            <div className="flex-1 min-w-0">
              <span className="font-extrabold text-sm text-slate-900">{v.name}</span>
              <p className="text-xs text-slate-500 mt-0.5">{v.description}</p>
              <p className="text-[11px] text-slate-500 mt-1">
                Tải trọng tối đa {v.maxLoadKg.toLocaleString('vi-VN')} kg • Thùng {dims(v)}
              </p>
              <p className="text-[11px] text-slate-500">
                Mở cửa {formatCurrency(v.baseFare)} • {formatCurrency(v.pricePerKm)}/km • Tối thiểu {formatCurrency(v.minimumFare)}
              </p>
              {reason && <p className="text-[11px] font-bold text-rose-600 mt-1">Không chở được hàng này: {reason}</p>}
            </div>
            {selected && !reason && <Check className="w-5 h-5 text-blue-600 flex-shrink-0" />}
          </button>
        );
      })}
    </div>
  );
};

import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { VehicleStep } from './VehicleStep';
import { filledDraft, van } from '../../../test/fixtures';
import { msg } from '../../../constants/messages';

const truck = { ...van, id: '2', name: 'Xe tải 1 tấn', maxLoadKg: 1000, cargoBed: { lengthCm: 310, widthCm: 160, heightCm: 160 } };
const heavy = { ...filledDraft().cargo, weightKg: 600 };

describe('bước 3: loại xe (UC-GST-05 bước 7, 7a, 8a)', () => {
  it('xe không chở được hàng vẫn được liệt kê và đánh dấu không phù hợp kèm lý do', () => {
    render(<VehicleStep vehicles={[van, truck]} cargo={heavy} selectedId={null} errors={{}} onSelect={vi.fn()} />);
    expect(screen.getByRole('button', { name: /Xe van 500kg/ })).toHaveTextContent('Không chở được hàng này');
    expect(screen.getByRole('button', { name: /Xe van 500kg/ })).toHaveTextContent(/tải trọng/);
    expect(screen.getByRole('button', { name: /Xe tải 1 tấn/ })).not.toHaveTextContent('Không chở được hàng này');
  });

  it('chọn xe không phù hợp: MSG30, giữ lựa chọn trước', () => {
    const onSelect = vi.fn();
    render(<VehicleStep vehicles={[van, truck]} cargo={heavy} selectedId="2" errors={{}} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole('button', { name: /Xe van 500kg/ }));
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByText(msg('MSG30'))).toBeInTheDocument();
  });

  it('không còn loại xe nào hoạt động: MSG07', () => {
    render(<VehicleStep vehicles={[{ ...van, isActive: false }]} cargo={heavy} selectedId={null} errors={{}} onSelect={vi.fn()} />);
    expect(screen.getByText(msg('MSG07'))).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Xe van 500kg/ })).toBeNull();
  });
});

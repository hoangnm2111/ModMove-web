import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ updateSettings: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() }));
vi.mock('../../api/endpoints', () => ({ adminApi: api }));
vi.mock('../../components/ui/feedback', () => ({ toast }));

import { SettingsCard } from './AdminPricingPage';

const settings = { commissionRate: 0.1, loadingFee: 100_000, requiredDeposit: 200_000, matchingRadiusKm: 5, arrivalRadiusMeters: 500 };
const arrivalInput = () => screen.getByLabelText(/Bán kính xác nhận đến nơi/) as HTMLInputElement;
const save = () => fireEvent.click(screen.getByRole('button', { name: /Lưu thay đổi/ }));

describe('Admin: bán kính xác nhận đến nơi (GB-52)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.updateSettings.mockResolvedValue(undefined);
  });

  it('hiện giá trị hiện tại (mặc định 500 m)', () => {
    render(<SettingsCard s={settings} onSaved={async () => {}} />);
    expect(arrivalInput().value).toBe('500');
  });

  it('đặt 0 thì chỉ gửi đúng trường này và báo là đang tắt kiểm tra', async () => {
    const onSaved = vi.fn().mockResolvedValue(undefined);
    render(<SettingsCard s={settings} onSaved={onSaved} />);

    fireEvent.change(arrivalInput(), { target: { value: '0' } });
    expect(screen.getByText(/Đang tắt: tài xế xác nhận/)).toBeInTheDocument();
    save();

    await waitFor(() => expect(api.updateSettings).toHaveBeenCalledWith({ arrivalRadiusMeters: 0 }));
    expect(onSaved).toHaveBeenCalled();
  });

  it('cho phép tới 500 km (500.000 m)', async () => {
    render(<SettingsCard s={settings} onSaved={async () => {}} />);
    fireEvent.change(arrivalInput(), { target: { value: '500000' } });
    save();
    await waitFor(() => expect(api.updateSettings).toHaveBeenCalledWith({ arrivalRadiusMeters: 500_000 }));
  });

  it.each([['500001'], ['-1'], ['10.5']])('chặn giá trị %s trước khi gọi BE', (value) => {
    render(<SettingsCard s={settings} onSaved={async () => {}} />);
    fireEvent.change(arrivalInput(), { target: { value } });
    save();
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('500.000'));
    expect(api.updateSettings).not.toHaveBeenCalled();
  });
});

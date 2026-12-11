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

  it('chặn giá trị lớn hơn 500.000 trước khi gọi BE', () => {
    render(<SettingsCard s={settings} onSaved={async () => {}} />);
    fireEvent.change(arrivalInput(), { target: { value: '500001' } });
    save();
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('500.000'));
    expect(api.updateSettings).not.toHaveBeenCalled();
  });

  describe('chỉ nhập số, không có số 0 đứng đầu', () => {
    beforeEach(() => render(<SettingsCard s={settings} onSaved={async () => {}} />));

    it.each([
      ['020', '20'], // đang là "0" rồi gõ thêm 2 và 0
      ['05', '5'],
      ['000', '0'],
      ['0', '0'],
      ['1200', '1200'],
    ])('gõ "%s" thì hiện "%s"', (typed, shown) => {
      fireEvent.change(arrivalInput(), { target: { value: typed } });
      expect(arrivalInput().value).toBe(shown);
    });

    it.each([
      ['-1', '1'],
      ['10.5', '105'],
      ['1e3', '13'],
      ['abc', '0'],
      ['9 0', '90'],
    ])('bỏ ký tự không phải chữ số: "%s" → "%s"', (typed, shown) => {
      fireEvent.change(arrivalInput(), { target: { value: typed } });
      expect(arrivalInput().value).toBe(shown);
    });

    it('xoá hết thì về 0, gõ tiếp 7 thì là 7 chứ không phải 07', () => {
      fireEvent.change(arrivalInput(), { target: { value: '' } });
      expect(arrivalInput().value).toBe('0');
      fireEvent.change(arrivalInput(), { target: { value: '07' } });
      expect(arrivalInput().value).toBe('7');
    });

    it('tối đa 6 chữ số (đủ cho 500.000)', () => {
      fireEvent.change(arrivalInput(), { target: { value: '1234567' } });
      expect(arrivalInput().value).toBe('123456');
    });

    it('là ô nhập số: bàn phím số trên điện thoại, không có mũi tên tăng giảm', () => {
      expect(arrivalInput().type).toBe('text');
      expect(arrivalInput().inputMode).toBe('numeric');
    });

    it('gõ 020 rồi lưu thì gửi 20', async () => {
      fireEvent.change(arrivalInput(), { target: { value: '020' } });
      save();
      await waitFor(() => expect(api.updateSettings).toHaveBeenCalledWith({ arrivalRadiusMeters: 20 }));
    });
  });
});

describe('Admin: các ô số khác của tham số nền tảng chỉ nhận số, không có số 0 đứng đầu', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.updateSettings.mockResolvedValue(undefined);
    render(<SettingsCard s={settings} onSaved={async () => {}} />);
  });
  const field = (name: RegExp) => screen.getByLabelText(name) as HTMLInputElement;

  it.each([/Phí bốc xếp/, /Tiền cọc tối thiểu/, /Bán kính ghép đơn/, /Hoa hồng nền tảng/])('%s là ô chữ nhập số, không phải ô number có mũi tên', (name) => {
    expect(field(name).type).toBe('text');
    expect(['numeric', 'decimal']).toContain(field(name).inputMode);
  });

  it('xoá hết rồi gõ 7 vào ô số nguyên thì là 7 chứ không phải 07', () => {
    fireEvent.change(field(/Phí bốc xếp/), { target: { value: '' } });
    expect(field(/Phí bốc xếp/).value).toBe('0');
    fireEvent.change(field(/Phí bốc xếp/), { target: { value: '07' } });
    expect(field(/Phí bốc xếp/).value).toBe('7');
  });

  it('ô số nguyên bỏ chữ, dấu trừ, dấu chấm', () => {
    fireEvent.change(field(/Tiền cọc tối thiểu/), { target: { value: '-1.5abc' } });
    expect(field(/Tiền cọc tối thiểu/).value).toBe('15');
  });

  it('ô thập phân gõ được 7.5 và bỏ số 0 đứng đầu', () => {
    fireEvent.change(field(/Bán kính ghép đơn/), { target: { value: '' } });
    expect(field(/Bán kính ghép đơn/).value).toBe('');
    fireEvent.change(field(/Bán kính ghép đơn/), { target: { value: '07' } });
    expect(field(/Bán kính ghép đơn/).value).toBe('7');
    fireEvent.change(field(/Bán kính ghép đơn/), { target: { value: '7.' } });
    expect(field(/Bán kính ghép đơn/).value).toBe('7.');
    fireEvent.change(field(/Bán kính ghép đơn/), { target: { value: '7.5' } });
    expect(field(/Bán kính ghép đơn/).value).toBe('7.5');
  });

  it('lưu gửi đúng số đã nhập, giá trị không đổi thì không gửi', async () => {
    fireEvent.change(field(/Bán kính ghép đơn/), { target: { value: '7.5' } });
    fireEvent.change(field(/Hoa hồng nền tảng/), { target: { value: '12.5' } });
    fireEvent.change(field(/Phí bốc xếp/), { target: { value: '150000' } });
    save();
    await waitFor(() =>
      expect(api.updateSettings).toHaveBeenCalledWith({ matchingRadiusKm: 7.5, commissionRate: 0.125, loadingFee: 150_000 }),
    );
  });

  it('mở trang chưa sửa gì thì báo chưa có thay đổi, không gửi gì', () => {
    save();
    expect(toast.info).toHaveBeenCalledWith('Chưa có thay đổi.');
    expect(api.updateSettings).not.toHaveBeenCalled();
  });
});

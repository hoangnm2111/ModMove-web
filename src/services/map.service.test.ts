import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from './api';
import { mapService, resetMapSources } from './map.service';

const place = { address: 'Đại Học FPT, Thạch Hòa, Hà Nội', lat: 21.0132, lng: 105.5271 };
const photonBody = {
  features: [{ geometry: { coordinates: [105.5, 21.0] }, properties: { name: 'FPT Photon', city: 'Hà Nội' } }],
};

const photonOk = () => vi.fn().mockResolvedValue({ ok: true, json: async () => photonBody });

describe('mapService.searchPlaces', () => {
  beforeEach(() => resetMapSources());
  afterEach(() => vi.restoreAllMocks());

  it('không hỏi nguồn nào khi gõ chưa đủ 3 ký tự', async () => {
    const get = vi.spyOn(apiClient, 'get');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await mapService.searchPlaces('  ab ')).toEqual([]);
    expect(get).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('lấy gợi ý từ BE (MapVina) kèm toạ độ, không gọi Photon', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: [place] });
    const fetchMock = photonOk();
    vi.stubGlobal('fetch', fetchMock);

    expect(await mapService.searchPlaces(' Đại học FPT ')).toEqual([place]);

    expect(get).toHaveBeenCalledWith('/public/Places/search', expect.objectContaining({ params: { q: 'Đại học FPT' } }));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('BE trả danh sách rỗng thì là "không có địa điểm", không chuyển sang Photon', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: [] });
    const fetchMock = photonOk();
    vi.stubGlobal('fetch', fetchMock);

    expect(await mapService.searchPlaces('xyzxyz123')).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('bỏ dòng thiếu địa chỉ hoặc toạ độ', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: [place, { address: '', lat: 1, lng: 2 }, { address: 'x', lat: null, lng: 2 }] });
    expect(await mapService.searchPlaces('Đại học')).toEqual([place]);
  });

  it('BE lỗi thì dùng Photon dự phòng', async () => {
    vi.spyOn(apiClient, 'get').mockRejectedValue(new Error('503'));
    vi.stubGlobal('fetch', photonOk());

    const found = await mapService.searchPlaces('FPT Hòa Lạc');

    expect(found).toEqual([{ address: 'FPT Photon, Hà Nội', lat: 21.0, lng: 105.5 }]);
  });

  it('BE lỗi một lần thì những lần gõ sau đi thẳng Photon, không chờ BE', async () => {
    const get = vi.spyOn(apiClient, 'get').mockRejectedValue(new Error('503'));
    vi.stubGlobal('fetch', photonOk());

    await mapService.searchPlaces('FPT Hòa Lạc');
    await mapService.searchPlaces('FPT Hòa Lạc 2');

    expect(get).toHaveBeenCalledTimes(1);
  });

  it('cả BE lẫn Photon đều hỏng thì báo lỗi để ô địa chỉ hiện thông báo', async () => {
    vi.spyOn(apiClient, 'get').mockRejectedValue(new Error('503'));
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(mapService.searchPlaces('FPT Hòa Lạc')).rejects.toThrow('Failed to fetch');
  });

  it('khách gõ tiếp (huỷ) thì báo AbortError, không tính là lỗi và không chuyển Photon', async () => {
    const c = new AbortController();
    vi.spyOn(apiClient, 'get').mockImplementation(async () => {
      c.abort();
      throw new Error('canceled');
    });
    const fetchMock = photonOk();
    vi.stubGlobal('fetch', fetchMock);

    await expect(mapService.searchPlaces('FPT Hòa Lạc', c.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

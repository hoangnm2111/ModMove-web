import { haversineKm } from '../domain/geo';
import { apiClient } from './api';

/**
 * Gợi ý địa chỉ (API-MAP-01) cho ô nhập địa chỉ.
 *
 * Nguồn chính: BE `GET /public/Places/search` (MapVina Search v2, key nằm ở server, có cache): cùng nguồn với bước BE tìm toạ độ
 * khi báo giá/tạo đơn nên nhãn khách chọn và điểm BE dùng khớp nhau. Nếu BE không trả được gợi ý (MapVina lỗi, hết hạn mức ngày
 * dành cho gợi ý, quá tải) thì dùng Photon (OpenStreetMap, miễn phí, không cần key, cho phép CORS) làm dự phòng, để ô địa chỉ
 * không bao giờ trống vì một nguồn hỏng. Toạ độ/quãng đường tính giá vẫn do backend (MapVina) quyết định.
 */
export interface GeoPoint {
  address: string;
  lat: number;
  lng: number;
}

const PHOTON_URL = 'https://photon.komoot.io/api/';
/** Khung lãnh thổ Việt Nam: minLon,minLat,maxLon,maxLat */
const VN_BBOX = '102.1,8.2,109.5,23.4';

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: Record<string, string | undefined>;
}

/**
 * Ghép nhãn địa chỉ kiểu Việt Nam: tên địa điểm, số nhà + đường, phường, quận/thành phố, tỉnh.
 * Không đưa `locality` (VD "Khu công nghệ cao …") vì backend geocode lại chuỗi này bằng MapVina và cụm đó
 * làm MapVina khớp nhầm điểm khác (đã đo: lệch TB 0,62 km → 0,26 km khi bỏ).
 */
const labelOf = (p: PhotonFeature['properties']) => {
  const street = p.housenumber && p.street ? `${p.housenumber} ${p.street}` : p.street;
  const parts = [p.name && p.name !== p.street ? p.name : undefined, street, p.district, p.city ?? p.county, p.state];
  return [...new Set(parts.filter(Boolean) as string[])].join(', ');
};

let bias: { lat: number; lng: number } | null = null;
/** Ưu tiên gợi ý gần vị trí người dùng (nếu trình duyệt cho phép) – gọi một lần, không chặn UI. `onDenied`: người dùng từ chối quyền vị trí */
export const primeLocationBias = (onDenied?: () => void) => {
  if (bias || !navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(
    (p) => (bias = { lat: p.coords.latitude, lng: p.coords.longitude }),
    (e) => e.code === 1 && onDenied?.(), // 1 = PERMISSION_DENIED

    { timeout: 4000, maximumAge: 600_000 }
  );
};

/** BE hỏng thì thôi hỏi BE trong khoảng này, đi thẳng Photon: không bắt khách chờ timeout ở mỗi lần gõ */
const BACKEND_RETRY_MS = 60_000;
const BACKEND_TIMEOUT_MS = 5_000;
const PHOTON_TIMEOUT_MS = 4_000;
let backendDownUntil = 0;

const abortError = () => new DOMException('Aborted', 'AbortError');

/** Huỷ do khách gõ tiếp (signal của ô nhập), khác với lỗi mạng/timeout */
const isAbort = (e: unknown, signal?: AbortSignal) => Boolean(signal?.aborted) || (e as Error)?.name === 'AbortError';

/** Gộp signal của ô nhập với hạn chờ: nguồn nào chậm quá thì bỏ để chuyển nguồn khác */
function withTimeout(signal: AbortSignal | undefined, ms: number): { signal: AbortSignal; done: () => void } {
  const c = new AbortController();
  const timer = setTimeout(() => c.abort(), ms);
  const onAbort = () => c.abort();
  if (signal?.aborted) c.abort();
  else signal?.addEventListener('abort', onAbort, { once: true });
  return {
    signal: c.signal,
    done: () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    },
  };
}

/** Gợi ý từ BE (MapVina, có sẵn toạ độ); `[]` nghĩa là MapVina không có địa điểm nào khớp */
async function searchViaBackend(q: string, signal?: AbortSignal): Promise<GeoPoint[]> {
  const t = withTimeout(signal, BACKEND_TIMEOUT_MS);
  try {
    const { data } = await apiClient.get<{ address: string; lat: number; lng: number }[]>('/public/Places/search', {
      params: { q },
      signal: t.signal,
    });
    return data.filter((p) => p.address && Number.isFinite(p.lat) && Number.isFinite(p.lng)).map((p) => ({ address: p.address, lat: p.lat, lng: p.lng }));
  } finally {
    t.done();
  }
}

/** Gợi ý từ Photon (OSM): dự phòng khi BE không trả được */
async function searchViaPhoton(q: string, signal?: AbortSignal): Promise<GeoPoint[]> {
  // lang=default: trả tên gốc tiếng Việt (nếu không, trình duyệt gửi Accept-Language en-US → tên tiếng Anh)
  const params = new URLSearchParams({ q, limit: '6', bbox: VN_BBOX, lang: 'default' });
  if (bias) {
    params.set('lat', String(bias.lat));
    params.set('lon', String(bias.lng));
  }
  const t = withTimeout(signal, PHOTON_TIMEOUT_MS);
  try {
    const res = await fetch(`${PHOTON_URL}?${params}`, { signal: t.signal });
    if (!res.ok) throw new Error(`Photon ${res.status}`);
    const data = (await res.json()) as { features: PhotonFeature[] };
    const seen = new Set<string>();
    return data.features
      .map((f) => ({ address: labelOf(f.properties), lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }))
      .filter((p) => p.address && !seen.has(p.address) && seen.add(p.address));
  } catch (e) {
    if (isAbort(e, signal)) throw abortError(); // khách gõ tiếp: không tính là lỗi
    throw e;
  } finally {
    t.done();
  }
}

/** Chỉ dùng cho test: quên trạng thái "BE đang hỏng" */
export const resetMapSources = () => {
  backendDownUntil = 0;
};

export const mapService = {
  /** Gợi ý địa chỉ thật trong lãnh thổ Việt Nam: MapVina qua BE, Photon dự phòng */
  async searchPlaces(query: string, signal?: AbortSignal): Promise<GeoPoint[]> {
    const q = query.trim();
    if (q.length < 3) return [];
    if (Date.now() >= backendDownUntil) {
      try {
        return await searchViaBackend(q, signal);
      } catch (e) {
        if (isAbort(e, signal)) throw abortError();
        backendDownUntil = Date.now() + BACKEND_RETRY_MS;
      }
    }
    return searchViaPhoton(q, signal);
  },

  /** Ước lượng nhanh (chim bay × hệ số đô thị) – chỉ dùng hiển thị tham khảo, không dùng tính giá */
  estimateRouteSync(from: { lat: number; lng: number }, to: { lat: number; lng: number }) {
    const distanceKm = Math.max(1, Math.round(haversineKm(from, to) * 1.35 * 10) / 10);
    const durationMins = Math.max(5, Math.round((distanceKm / 25) * 60));
    return { distanceKm, durationMins };
  },
};

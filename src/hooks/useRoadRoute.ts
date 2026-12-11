import { useEffect, useMemo, useRef, useState } from 'react';
import { accountApi } from '../api/endpoints';
import { haversineKm } from '../domain/geo';
import { useAuthStore } from '../store/useAuthStore';
import { decodePolyline } from '../utils/polyline';
import { isValidPoint, type LatLng } from '../components/mapTypes';

type Line = [number, number][];

/** Cache theo cặp điểm (làm tròn ~100 m): cùng tuyến không gọi BE lại. BE cũng có cache và giới hạn 10 lượt/phút/người. */
const cache = new Map<string, { at: number; line: Line | null }>();
const TTL_MS = 10 * 60 * 1000;
/** Vị trí tài xế đổi liên tục: cách nhau tối thiểu giữa hai lần gọi thật để không chạm giới hạn của BE. */
const MIN_GAP_MS = 15 * 1000;
let lastRequestAt = 0;

const r3 = (n: number) => n.toFixed(3);
const keyOf = (role: string | null, a: LatLng, b: LatLng) => `${role ?? '-'}|${r3(a.lat)},${r3(a.lng)}|${r3(b.lat)},${r3(b.lng)}`;
/** Vai trò + điểm đến của key (bỏ phần `from`) */
const targetOf = (key: string) => key.replace(/\|[^|]*\|/, '|');

/** Theo dõi tài xế (`follow`): như app mobile, tài xế đi quá chừng này km so với lần hỏi trước mới hỏi BE đường mới. */
export const ROAD_REFRESH_KM = 1;

/** Bỏ đoạn tài xế đã đi qua: nối vị trí hiện tại với phần đường phía trước điểm gần nhất trên tuyến (toạ độ [lng, lat]). */
export function trimAhead(line: Line, from: LatLng): Line {
  let best = 0;
  let bestKm = Infinity;
  line.forEach(([lng, lat], i) => {
    const km = haversineKm({ lat, lng }, from);
    if (km < bestKm) {
      bestKm = km;
      best = i;
    }
  });
  const rest = line.slice(best + 1);
  return best === 0 || rest.length === 0 ? line : [[from.lng, from.lat], ...rest];
}

/**
 * Đường đi thật từ BE (MapVina Directions, có cache). Trả `line` = null khi chưa có/BE lỗi/429/BE cũ chưa có endpoint:
 * khi đó bản đồ vẽ đường thẳng nét đứt, không chặn luồng nào.
 * `follow` = `from` là tài xế đang chạy: cùng điểm đến thì chỉ hỏi lại sau mỗi [ROAD_REFRESH_KM] km, giữa chừng cắt bỏ đoạn đã đi.
 */
export function useRoadRoute(from?: LatLng | null, to?: LatLng | null, follow = false): { line: Line | null; loading: boolean } {
  const role = useAuthStore((s) => s.activeRole);
  const [state, setState] = useState<{ key: string; line: Line | null } | null>(null);
  const [loading, setLoading] = useState(false);
  const aborted = useRef(false);
  /** Điểm xuất phát của đường thật đang vẽ (chỉ dùng khi `follow`) */
  const anchor = useRef<{ target: string; from: LatLng } | null>(null);

  const ok = isValidPoint(from) && isValidPoint(to);
  const key = ok ? keyOf(role, from, to) : '';

  useEffect(() => {
    aborted.current = false;
    return () => {
      aborted.current = true;
    };
  }, []);

  useEffect(() => {
    if (!ok || !role) {
      setState(null);
      anchor.current = null;
      return;
    }
    const target = targetOf(key);
    const remember = (line: Line | null) => {
      anchor.current = follow && line ? { target, from: { lat: from!.lat, lng: from!.lng } } : null;
    };
    // Tài xế vẫn tới cùng điểm và chưa đi quá 1 km từ lần hỏi trước: giữ đường đang có, không tốn lượt MapVina.
    const a = anchor.current;
    if (follow && a && a.target === target && haversineKm(a.from, from!) < ROAD_REFRESH_KM) return;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < TTL_MS) {
      remember(hit.line);
      setState({ key, line: hit.line });
      return;
    }
    // Không gọi tới BE khi chưa đăng nhập (khách vãng lai ở trang đặt xe vẫn thấy bản đồ, chỉ không có đường thật).
    const wait = Math.max(0, lastRequestAt + MIN_GAP_MS - Date.now());
    const timer = window.setTimeout(async () => {
      lastRequestAt = Date.now();
      setLoading(true);
      try {
        const res = await accountApi.route(role, from!, to!);
        const line = res.polyline ? decodePolyline(res.polyline) : null;
        const road = line && line.length > 1 ? line : null;
        cache.set(key, { at: Date.now(), line: road });
        if (!aborted.current) {
          remember(road);
          setState({ key, line: road });
        }
      } catch {
        // 404 (BE chưa có endpoint), 429, 5xx, hết hạn phiên: vẽ đường thẳng; nhớ ngắn để khỏi gọi dồn dập.
        cache.set(key, { at: Date.now() - TTL_MS + 60 * 1000, line: null });
        if (!aborted.current) setState({ key, line: null });
      } finally {
        if (!aborted.current) setLoading(false);
      }
    }, wait);
    return () => window.clearTimeout(timer);
    // from/to đã nằm trong key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, role, follow]);

  // Tài xế đi tiếp (chỉ `from` đổi): giữ đường cũ tới khi có đường mới, khỏi nháy sang nét đứt; đổi điểm đến thì bỏ ngay.
  const sameTarget = state !== null && key !== '' && targetOf(state.key) === targetOf(key);
  const kept = sameTarget ? state.line : null;
  const fromLat = from?.lat;
  const fromLng = from?.lng;
  const line = useMemo(
    () => (kept && follow && fromLat !== undefined && fromLng !== undefined ? trimAhead(kept, { lat: fromLat, lng: fromLng }) : kept),
    [kept, follow, fromLat, fromLng],
  );
  return { line, loading };
}

/** Chỉ dùng cho test: xoá cache và bộ đếm giãn cách. */
export function __resetRoadRouteCache() {
  cache.clear();
  lastRequestAt = 0;
}

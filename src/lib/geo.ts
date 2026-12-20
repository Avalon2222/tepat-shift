/** Jarak dua titik di permukaan bumi (rumus haversine), dalam meter. */
export function distanceM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Geser titik sejauh `meters` ke arah `bearingDeg` (0 = utara). */
export function offsetPoint(lat: number, lng: number, meters: number, bearingDeg: number): { lat: number; lng: number } {
  const R = 6_371_000;
  const b = (bearingDeg * Math.PI) / 180;
  const dLat = (meters * Math.cos(b)) / R;
  const dLng = (meters * Math.sin(b)) / (R * Math.cos((lat * Math.PI) / 180));
  return { lat: lat + (dLat * 180) / Math.PI, lng: lng + (dLng * 180) / Math.PI };
}

export type GpsFix = {
  lat: number;
  lng: number;
  /** Akurasi yang dilaporkan HP, meter. */
  accuracy: number;
  /** Lokasi palsu terdeteksi (aplikasi fake GPS / mock location aktif). */
  mock: boolean;
};

export type GeoVerdict = { ok: boolean; distance: number; reason?: "radius" | "mock" | "accuracy" };

/**
 * Aturan lokasi: lokasi palsu langsung ditolak, akurasi di atas 150 m diminta ulang,
 * dan jarak ke outlet (dikurangi sebagian akurasi) harus di dalam radius.
 */
export function checkLocation(fix: GpsFix, outlet: { lat: number; lng: number; radius: number }): GeoVerdict {
  const distance = Math.round(distanceM(fix.lat, fix.lng, outlet.lat, outlet.lng));
  if (fix.mock) return { ok: false, distance, reason: "mock" };
  if (fix.accuracy > 150) return { ok: false, distance, reason: "accuracy" };
  if (distance - Math.min(fix.accuracy, 30) > outlet.radius) return { ok: false, distance, reason: "radius" };
  return { ok: true, distance };
}

import { useApp } from "./ctx";

/** Peta mini untuk layar cek lokasi: outlet, radius absen, dan titik HP. */
export function MiniMap({ distance, accuracy, mock, radius }: { distance: number; accuracy: number; mock: boolean; radius: number }) {
  const { t } = useApp();
  const W = 260;
  const H = 210;
  const cx = W / 2;
  const cy = H / 2 + 6;
  const scale = 0.62; // px per meter
  const r = radius * scale;
  const far = distance * scale > 92;
  const ang = (-50 * Math.PI) / 180;
  const d = far ? 92 : distance * scale;
  const x = cx + Math.cos(ang) * d;
  const y = cy + Math.sin(ang) * d;
  const inside = !mock && distance <= radius;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="minimap" role="img" aria-label={t.gpsTitle}>
      <defs>
        <pattern id="mm-grid" width="26" height="26" patternUnits="userSpaceOnUse">
          <path d="M26 0H0V26" fill="none" stroke="var(--map-line)" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width={W} height={H} fill="var(--map-bg)" />
      <rect width={W} height={H} fill="url(#mm-grid)" />
      <path d={`M0 ${cy + 30}C80 ${cy + 18} 150 ${cy + 44} ${W} ${cy + 26}`} stroke="var(--map-road)" strokeWidth="9" fill="none" />
      <path d={`M${cx - 70} 0C${cx - 60} 70 ${cx - 90} 140 ${cx - 64} ${H}`} stroke="var(--map-road)" strokeWidth="7" fill="none" />
      <circle cx={cx} cy={cy} r={r} className={`fence${inside ? " fence-ok" : mock ? " fence-bad" : ""}`} />
      <g transform={`translate(${cx - 11} ${cy - 22})`}>
        <path d="M11 0C5 0 0 4.6 0 10.6 0 18 11 26 11 26s11-8 11-15.4C22 4.6 17 0 11 0z" fill="var(--ink)" />
        <circle cx="11" cy="10.5" r="4" fill="var(--lime)" />
      </g>
      <text x={cx} y={cy + 22} textAnchor="middle" className="mm-label">
        Roti Lintang
      </text>
      <text x={cx + r - 4} y={cy - r + 12} textAnchor="end" className="mm-radius">
        {t.radius(radius)}
      </text>
      {mock ? (
        <g>
          <circle cx={cx + 3} cy={cy - 3} r="7" className="me me-bad" />
          <rect x={cx - 64} y={14} width="128" height="22" rx="11" className="mm-badge" />
          <text x={cx} y={29} textAnchor="middle" className="mm-badge-text">
            {t.gpsMock}
          </text>
        </g>
      ) : (
        <g>
          <circle cx={x} cy={y} r={Math.max(10, accuracy * scale)} className="me-halo" />
          <circle cx={x} cy={y} r="7" className={`me${inside ? "" : " me-bad"}`} />
          {far ? (
            <text x={x + 10} y={y - 8} className="mm-far">
              {t.stepValue.location(distance)} ↗
            </text>
          ) : null}
        </g>
      )}
    </svg>
  );
}

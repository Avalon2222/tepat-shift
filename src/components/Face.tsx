import type { Face as FaceT } from "../data/staff";

/** Ilustrasi wajah sederhana sebagai pengganti selfie. Tidak ada foto sungguhan yang dipakai atau disimpan. */
export function Face({ face, size = 40, blink = false, className }: { face: FaceT; size?: number; blink?: boolean; className?: string }) {
  const { skin, hair, style } = face;
  const shade = "rgba(0,0,0,.12)";
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} aria-hidden="true">
      {/* Bahu */}
      <path d="M14 100c2-20 17-29 36-29s34 9 36 29z" fill={style === "hijab" ? hair : "var(--shirt, #2f3a4a)"} />
      {style === "hijab" ? (
        <path d="M22 60c-6-30 8-46 28-46s34 16 28 46c-2 14-14 24-28 24S24 74 22 60z" fill={hair} />
      ) : null}
      {style === "long" ? <path d="M24 46c0-20 10-30 26-30s26 10 26 30v30H24z" fill={hair} /> : null}
      {/* Leher */}
      <rect x="42" y="60" width="16" height="14" rx="6" fill={skin} />
      <rect x="42" y="64" width="16" height="4" fill={shade} />
      {/* Kepala */}
      <ellipse cx="50" cy="45" rx="20" ry="23" fill={skin} />
      {/* Telinga */}
      {style !== "hijab" ? (
        <>
          <ellipse cx="30" cy="47" rx="4" ry="6" fill={skin} />
          <ellipse cx="70" cy="47" rx="4" ry="6" fill={skin} />
        </>
      ) : null}
      {/* Rambut */}
      {style === "short" ? <path d="M30 40c0-14 9-21 20-21s20 7 20 21c-4-6-10-9-20-9s-16 3-20 9z" fill={hair} /> : null}
      {style === "buzz" ? <path d="M31 38c1-12 9-17 19-17s18 5 19 17c-5-4-11-6-19-6s-14 2-19 6z" fill={hair} opacity=".9" /> : null}
      {style === "long" ? <path d="M29 44c0-16 9-24 21-24s21 8 21 24c-6-8-13-12-21-12s-15 4-21 12z" fill={hair} /> : null}
      {style === "bun" ? (
        <>
          <circle cx="50" cy="17" r="9" fill={hair} />
          <path d="M30 42c0-15 9-22 20-22s20 7 20 22c-5-7-12-10-20-10s-15 3-20 10z" fill={hair} />
        </>
      ) : null}
      {style === "curly" ? (
        <g fill={hair}>
          {[32, 39, 46, 53, 60, 67].map((x, i) => (
            <circle key={x} cx={x} cy={i % 2 ? 26 : 29} r="7" />
          ))}
          <circle cx="30" cy="36" r="5" />
          <circle cx="70" cy="36" r="5" />
        </g>
      ) : null}
      {style === "hijab" ? <path d="M30 44c0-14 8-24 20-24s20 10 20 24c-3-9-11-14-20-14s-17 5-20 14z" fill={hair} /> : null}
      {/* Mata */}
      {blink ? (
        <g stroke="#1b1b1f" strokeWidth="2.2" strokeLinecap="round">
          <path d="M39 48h6" />
          <path d="M55 48h6" />
        </g>
      ) : (
        <g fill="#1b1b1f">
          <ellipse cx="42" cy="48" rx="2.6" ry="3" />
          <ellipse cx="58" cy="48" rx="2.6" ry="3" />
        </g>
      )}
      {/* Alis */}
      <g stroke={style === "hijab" ? "#2a1a12" : hair} strokeWidth="2" strokeLinecap="round">
        <path d="M38 42q4-2 8 0" fill="none" />
        <path d="M54 42q4-2 8 0" fill="none" />
      </g>
      {face.glasses ? (
        <g fill="none" stroke="#1b1b1f" strokeWidth="1.6">
          <rect x="35" y="43" width="13" height="10" rx="4" />
          <rect x="52" y="43" width="13" height="10" rx="4" />
          <path d="M48 47h4" />
        </g>
      ) : null}
      {/* Hidung & senyum */}
      <path d="M50 51v5" stroke={shade} strokeWidth="2" strokeLinecap="round" />
      {face.beard ? <path d="M33 54c2 13 9 18 17 18s15-5 17-18c-4 6-10 8-17 8s-13-2-17-8z" fill={hair} opacity=".85" /> : null}
      <path d="M43 60q7 5 14 0" stroke="#7a3b2e" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

import type { ReactNode } from "react";

export function Phone({ time, children, dark = false, label }: { time: string; children: ReactNode; dark?: boolean; label: string }) {
  return (
    <div className={`phone${dark ? " phone-dark" : ""}`} role="group" aria-label={label}>
      <div className="phone-bezel">
        <div className="phone-status">
          <span>{time}</span>
          <span className="phone-island" />
          <span className="phone-icons" aria-hidden="true">
            <i className="sig" />
            <i className="bat" />
          </span>
        </div>
        <div className="phone-screen">{children}</div>
      </div>
    </div>
  );
}

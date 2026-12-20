import { useState } from "react";
import { BUSINESS, OUTLETS } from "../data/staff";
import { num, pct, rp } from "../lib/money";
import type { Payslip as PayslipT, Period } from "../lib/payroll";
import { clock, formatDay } from "../lib/time";
import { useApp } from "./ctx";
import { Face } from "./Face";
import { Icon, Logo } from "./icons";
import { Modal } from "./Modal";

export function PayslipModal({ slip, period, preview, onClose }: { slip: PayslipT; period: Period; preview: boolean; onClose: () => void }) {
  const { t, lang, app } = useApp();
  const [why, setWhy] = useState(false);
  const s = slip;
  const L = t.line;
  const hours = (m: number) => num(m / 60, lang, 1);
  const periodLabel = `${formatDay(period.start, lang, "short")} – ${formatDay(period.end, lang, "medium")}`;
  const earn: [string, number][] = [
    [s.emp.isYou ? L.baseProrate(s.present) : L.base, s.base],
    ...(s.allowance ? ([[L.allowance, s.allowance]] as [string, number][]) : []),
    [L.meal(s.present), s.meal],
    ...(s.overtime ? ([[L.ot(hours(s.otMinutes)), s.overtime]] as [string, number][]) : []),
  ];
  const cut: [string, number][] = [
    ...(s.lateCut ? ([[L.late(s.lateCount, s.lateMin), s.lateCut]] as [string, number][]) : []),
    ...(s.absentCut ? ([[L.absent(s.absent), s.absentCut]] as [string, number][]) : []),
    [L.kes, s.bpjsKes],
    [L.jht, s.bpjsJht],
    [L.jp, s.bpjsJp],
    [L.pph(s.terCat, pct(s.terRate ?? 0, lang, 2)), s.pph21],
  ];
  const employer: [string, number][] = [
    [L.eKes, s.employer.kes],
    [L.eJht, s.employer.jht],
    [L.eJp, s.employer.jp],
    [L.eJkk, s.employer.jkk],
    [L.eJkm, s.employer.jkm],
  ];
  const gross = earn.reduce((a, [, v]) => a + v, 0);
  const totalCut = cut.reduce((a, [, v]) => a + v, 0);
  const first = s.emp.name.split(" ")[0];
  const wa = t.waSlip(first, periodLabel, rp(s.takeHome, lang));

  return (
    <Modal title={t.slipTitle} onClose={onClose} wide className="slip-modal">
      <article className="slip" id="slip">
        <header className="slip-head">
          <div className="slip-brand">
            <Logo size={34} />
            <div>
              <strong>{BUSINESS.name}</strong>
              <span>{BUSINESS.tagline[lang]}</span>
            </div>
          </div>
          <div className="slip-title">
            <strong>{t.slipTitle}</strong>
            <span>{t.slipPeriod(formatDay(period.start, lang, "short"), formatDay(period.end, lang, "medium"))}</span>
            {preview ? <em>{t.slipPreview}</em> : null}
          </div>
        </header>
        <div className="slip-emp">
          <Face face={s.emp.face} size={46} />
          <div>
            <strong>{s.emp.name}</strong>
            <span>
              {s.emp.role[lang]} · {t.outlet} {OUTLETS[s.emp.outlet].name} · PTKP {s.emp.ptkp}
            </span>
            <span>{t.attendanceLine(s.present, s.lateCount, s.absent)}</span>
          </div>
        </div>
        <div className="slip-cols">
          <section>
            <h3>{t.earningsTitle}</h3>
            <dl>
              {earn.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{rp(v, lang)}</dd>
                </div>
              ))}
              <div className="sum">
                <dt>Total</dt>
                <dd>{rp(gross, lang)}</dd>
              </div>
            </dl>
          </section>
          <section>
            <h3>{t.deductionsTitle}</h3>
            <dl>
              {cut.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v ? rp(-v, lang) : rp(0, lang)}</dd>
                </div>
              ))}
              <div className="sum">
                <dt>Total</dt>
                <dd>{rp(-totalCut, lang)}</dd>
              </div>
            </dl>
          </section>
        </div>
        <div className="slip-net">
          <span>{t.takeHome}</span>
          <strong>{rp(s.takeHome, lang)}</strong>
          <small>{t.transferTo(s.emp.bank, s.emp.account)}</small>
        </div>
        {s.otLines.length ? (
          <section className="slip-ot">
            <h3>{t.otDetail}</h3>
            <ul>
              {s.otLines.map((l) => (
                <li key={l.day}>
                  <span>{t.otRow(formatDay(l.day, lang, "dayMonth"), hours(l.minutes), l.holiday)}</span>
                  <b>{rp(l.pay, lang)}</b>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <section className="slip-employer">
          <h3>{t.employerTitle}</h3>
          <ul>
            {employer.map(([k, v]) => (
              <li key={k}>
                <span>{k}</span>
                <b>{rp(v, lang)}</b>
              </li>
            ))}
          </ul>
        </section>
        <button className="why-btn" onClick={() => setWhy((x) => !x)} aria-expanded={why}>
          <Icon name="bolt" size={14} /> {t.why}
        </button>
        {why ? (
          <ul className="why">
            {t.whyLines(rp(s.hourly, lang)).map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        ) : null}
        <footer className="slip-foot">{t.autoMade(`${formatDay(app.today, lang, "medium")} ${clock(app.now, lang)}`)}</footer>
      </article>
      <div className="modal-actions no-print">
        <button className="btn btn-ghost" onClick={() => window.print()}>
          <Icon name="print" size={16} /> {t.print}
        </button>
        <a className="btn btn-primary" href={`https://wa.me/?text=${encodeURIComponent(wa)}`} target="_blank" rel="noopener">
          <Icon name="chat" size={16} /> {t.sendWa}
        </a>
      </div>
    </Modal>
  );
}

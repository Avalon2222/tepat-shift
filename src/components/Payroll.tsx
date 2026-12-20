import { useMemo, useRef, useState } from "react";
import { bankCsv } from "../lib/csv";
import { num, rp, rpShort } from "../lib/money";
import { previousPeriod, type Period } from "../lib/payroll";
import { periodData } from "../lib/store";
import { formatDay } from "../lib/time";
import { useApp } from "./ctx";
import { Face } from "./Face";
import { Icon } from "./icons";
import { Modal } from "./Modal";

export function Payroll() {
  const { t, lang, app, openSlip } = useApp();
  const [which, setWhich] = useState<"current" | "previous">("current");
  const [run, setRun] = useState<{ step: number; started: number; ms?: number } | null>(null);
  const timer = useRef<number | null>(null);
  const period: Period = which === "current" ? app.period : previousPeriod(app.period);
  const minute = Math.floor(app.now / 60_000);
  // Dihitung ulang per menit (bukan per detik) dan saat ada keputusan baru.
  const data = useMemo(() => periodData(period, app.now, app.s), [period.id, minute, app.s]);
  const slips = data.slips;
  const closedAt = which === "previous" ? null : app.s.closed[period.id];
  const isClosed = which === "previous" || closedAt !== undefined;

  const total = slips.reduce((s, x) => s + x.takeHome, 0);
  const cost = slips.reduce((s, x) => s + x.cost, 0);
  const ot = slips.reduce((s, x) => s + x.overtime, 0);
  const otMin = slips.reduce((s, x) => s + x.otMinutes, 0);
  const cuts = slips.reduce((s, x) => s + x.lateCut + x.absentCut, 0);
  const records = [...data.records.values()].reduce((s, l) => s + l.filter((r) => r.start !== undefined).length, 0);

  function download() {
    const blob = new Blob([bankCsv(slips, period.id)], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `transfer-gaji-roti-lintang-${period.id}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function startRun() {
    const started = performance.now();
    setRun({ step: 0, started });
    let step = 0;
    const tick = () => {
      step++;
      if (step <= 7) {
        setRun({ step, started });
        timer.current = window.setTimeout(tick, 650 + (step === 4 ? 500 : 0));
      } else {
        const ms = performance.now() - started;
        setRun({ step: 8, started, ms });
        app.closePeriod(period.id);
      }
    };
    timer.current = window.setTimeout(tick, 500);
  }

  function closeRun() {
    if (timer.current) clearTimeout(timer.current);
    setRun(null);
  }

  const runSteps = [
    t.run.steps.lock(records),
    t.run.steps.ot(num(otMin / 60, lang, 1)),
    t.run.steps.cuts(rp(cuts, lang)),
    t.run.steps.tax(),
    t.run.steps.slips(slips.length),
    t.run.steps.send(slips.length),
    t.run.steps.bank(),
  ];

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{t.payrollTitle}</h1>
          <p>{t.payrollSub(formatDay(period.start, lang, "short"), formatDay(period.end, lang, "medium"), formatDay(period.payday, lang, "short"))}</p>
        </div>
        <div className="seg seg-light" role="radiogroup">
          <button role="radio" aria-checked={which === "current"} className={which === "current" ? "on" : ""} onClick={() => setWhich("current")}>
            {t.current}
          </button>
          <button role="radio" aria-checked={which === "previous"} className={which === "previous" ? "on" : ""} onClick={() => setWhich("previous")}>
            {t.previous}
          </button>
        </div>
      </header>

      <div className={`period-note${isClosed ? " closed" : ""}`}>
        <Icon name={isClosed ? "check" : "clock"} size={16} />
        <span>
          {which === "previous"
            ? t.closedNote(formatDay(period.end, lang, "medium"))
            : closedAt !== undefined
              ? t.closedNote(formatDay(app.today, lang, "medium"))
              : t.runningNote(formatDay(data.through, lang, "medium"))}
        </span>
      </div>

      <div className="kpis kpis-4">
        <div className="kpi kpi-ok">
          <span>{t.sum.total}</span>
          <strong>{rpShort(total, lang)}</strong>
          <small>{t.people(slips.length)}</small>
        </div>
        <div className="kpi">
          <span>{t.sum.cost}</span>
          <strong>{rpShort(cost, lang)}</strong>
          <small>+ BPJS</small>
        </div>
        <div className="kpi kpi-violet">
          <span>{t.sum.ot}</span>
          <strong>{rpShort(ot, lang)}</strong>
          <small>{t.otHours(num(otMin / 60, lang, 1))}</small>
        </div>
        <div className="kpi kpi-warn">
          <span>{t.sum.cuts}</span>
          <strong>{rpShort(cuts, lang)}</strong>
        </div>
      </div>

      <div className="run-bar">
        {which === "current" && closedAt === undefined ? (
          <>
            <button className="btn btn-primary" onClick={startRun}>
              <Icon name="bolt" size={16} /> {t.closeRun}
            </button>
            <span className="muted small">{t.closeRunDemo}</span>
          </>
        ) : null}
        <button className="btn btn-ghost" onClick={download}>
          <Icon name="download" size={16} /> {t.exportCsv}
        </button>
      </div>

      <div className="card pay-card">
        <table className="pay">
          <thead>
            <tr>
              <th>{t.table.name}</th>
              <th className="num">{t.table.days}</th>
              <th className="num">{t.table.late}</th>
              <th className="num">{t.table.ot}</th>
              <th className="num">{t.table.gross}</th>
              <th className="num">{t.table.cuts}</th>
              <th className="num">{t.table.net}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {slips.map((s) => (
              <tr key={s.emp.id} onClick={() => openSlip(s, period, !isClosed)}>
                <td data-label={t.table.name}>
                  <span className="pay-name">
                    <Face face={s.emp.face} size={30} />
                    <span>
                      <b>
                        {s.emp.name}
                        {s.emp.isYou ? <em className="you-tag">{t.newHire}</em> : null}
                      </b>
                      <small>{s.emp.role[lang]}</small>
                    </span>
                  </span>
                </td>
                <td className="num" data-label={t.table.days}>
                  {s.present}
                </td>
                <td className="num" data-label={t.table.late}>
                  {s.lateCount ? `${s.lateCount}x` : "–"}
                </td>
                <td className="num" data-label={t.table.ot}>
                  {s.otMinutes ? `${num(s.otMinutes / 60, lang, 1)} ${lang === "id" ? "j" : "h"}` : "–"}
                </td>
                <td className="num" data-label={t.table.gross}>
                  {rp(s.earnings + s.lateCut + s.absentCut, lang)}
                </td>
                <td className="num neg" data-label={t.table.cuts}>
                  {rp(-(s.deductions + s.lateCut + s.absentCut), lang)}
                </td>
                <td className="num strong" data-label={t.table.net}>
                  {rp(s.takeHome, lang)}
                </td>
                <td className="pay-open">
                  <button className="mini" onClick={(e) => (e.stopPropagation(), openSlip(s, period, !isClosed))}>
                    {t.viewSlip} <Icon name="right" size={13} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {run ? (
        <Modal title={t.run.title} onClose={closeRun}>
          <ol className="run-steps">
            {runSteps.map((s, i) => (
              <li key={i} className={run.step > i + 1 || run.step === 8 ? "done" : run.step === i + 1 ? "doing" : ""}>
                <span className="check-dot">{run.step > i + 1 || run.step === 8 ? <Icon name="check" size={13} /> : null}</span>
                {s}
              </li>
            ))}
          </ol>
          {run.step === 8 ? (
            <div className="run-done">
              <strong>{t.run.done(num((run.ms ?? 0) / 1000, lang, 1))}</strong>
              <p>{t.run.vs}</p>
              <div className="modal-actions">
                <button className="btn btn-ghost" onClick={download}>
                  <Icon name="download" size={16} /> {t.exportCsv}
                </button>
                <button className="btn btn-primary" onClick={closeRun}>
                  {t.close}
                </button>
              </div>
            </div>
          ) : null}
        </Modal>
      ) : null}
    </div>
  );
}

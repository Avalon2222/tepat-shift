import { useMemo, useState } from "react";
import { EMPLOYEES, HOLIDAYS, OUTLETS, OUTLET_IDS, SHIFTS, type ShiftId } from "../data/staff";
import { firstName } from "../lib/feed";
import { coverage, mondayOf, nextPlan, planFor, planKey, warnings, type Plan } from "../lib/schedule";
import { addDays, formatDay, hm } from "../lib/time";
import { useApp } from "./ctx";
import { Face } from "./Face";
import { Icon } from "./icons";
import { Modal } from "./Modal";

export function Schedule() {
  const { t, lang, app } = useApp();
  const [offset, setOffset] = useState(0);
  const [share, setShare] = useState(false);
  const [copied, setCopied] = useState(false);
  const monday = addDays(mondayOf(app.today), offset * 7);
  const days = useMemo(() => [...Array(7)].map((_, i) => addDays(monday, i)), [monday]);
  const plans = app.s.plans;
  const warns = useMemo(() => warnings(days, plans), [days, plans]);
  const edits = Object.keys(plans).length;

  const weekLabel = `${formatDay(days[0], lang, "short")} – ${formatDay(days[6], lang, "medium")}`;

  const waText = useMemo(() => {
    const lines = [t.waSchedule(weekLabel), ""];
    for (const o of OUTLET_IDS) {
      lines.push(`*${t.outlet} ${OUTLETS[o].name}*`);
      for (const e of EMPLOYEES.filter((x) => x.outlet === o)) {
        const row = days.map((d) => t.planShort[planFor(e, d, plans)]).join(" ");
        lines.push(`${e.name.split(" ")[0].padEnd(7, " ")} ${row}`);
      }
      lines.push("");
    }
    lines.push(
      (["pagi", "middle", "siang"] as ShiftId[])
        .map((s) => `${t.planShort[s]} = ${t.shiftName[s]} ${hm(SHIFTS[s].start, lang)}–${hm(SHIFTS[s].end, lang)}`)
        .join(" · ") + ` · ${t.planShort.off} = ${t.plan.off} · ${t.planShort.cuti} = ${t.plan.cuti}`,
    );
    lines.push("", t.waScheduleFoot);
    return lines.join("\n");
  }, [t, lang, weekLabel, days, plans]);

  function hours(empId: string): number {
    const e = EMPLOYEES.find((x) => x.id === empId)!;
    return days.reduce((s, d) => {
      const p = planFor(e, d, plans);
      return s + (p in SHIFTS ? (SHIFTS[p as ShiftId].end - SHIFTS[p as ShiftId].start - SHIFTS[p as ShiftId].breakMin) / 60 : 0);
    }, 0);
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{t.scheduleTitle}</h1>
          <p>{t.scheduleSub}</p>
        </div>
        <div className="head-actions">
          <button className="btn btn-primary" onClick={() => setShare(true)}>
            <Icon name="chat" size={16} /> {t.sendSchedule}
          </button>
        </div>
      </header>

      <div className="week-nav">
        <button className="icon-btn" onClick={() => setOffset((x) => x - 1)} aria-label={t.prevWeek}>
          <Icon name="left" size={18} />
        </button>
        <strong>{weekLabel}</strong>
        <button className="icon-btn" onClick={() => setOffset((x) => x + 1)} aria-label={t.nextWeek}>
          <Icon name="right" size={18} />
        </button>
        {offset !== 0 ? (
          <button className="link-btn" onClick={() => setOffset(0)}>
            {t.thisWeek}
          </button>
        ) : null}
        <ul className="legend plan-legend">
          {(["pagi", "middle", "siang", "off", "cuti"] as Plan[]).map((p) => (
            <li key={p} className={`pl-${p}`}>
              {p in SHIFTS ? `${t.plan[p]} ${hm(SHIFTS[p as ShiftId].start, lang)}–${hm(SHIFTS[p as ShiftId].end, lang)}` : t.plan[p]}
            </li>
          ))}
        </ul>
      </div>

      <div className="card roster-card">
        <div className="roster-scroll">
          <table className="roster">
            <thead>
              <tr>
                <th className="r-name" />
                {days.map((d) => (
                  <th key={d} className={`${d === app.today ? "is-today" : ""}${HOLIDAYS[d] ? " is-holiday" : ""}`}>
                    <span>{formatDay(d, lang, "weekday")}</span>
                    <b>{formatDay(d, lang, "short")}</b>
                    {HOLIDAYS[d] ? <em title={t.holidayPay}>{HOLIDAYS[d][lang]}</em> : null}
                  </th>
                ))}
                <th className="r-hours">{t.hoursWeek}</th>
              </tr>
            </thead>
            {OUTLET_IDS.map((o) => (
              <tbody key={o}>
                <tr className="r-outlet">
                  <th colSpan={9}>
                    <Icon name="pin" size={13} /> {t.outlet} {OUTLETS[o].name}
                  </th>
                </tr>
                {EMPLOYEES.filter((e) => e.outlet === o).map((e) => (
                  <tr key={e.id}>
                    <th className="r-name">
                      <div className="r-person">
                        <Face face={e.face} size={26} />
                        <span>
                          <b>{e.name.split(" ")[0]}</b>
                          <small>{e.role[lang]}</small>
                        </span>
                      </div>
                    </th>
                    {days.map((d) => {
                      const p = planFor(e, d, plans);
                      const edited = planKey(e.id, d) in plans;
                      const hasWarn = warns.some((w) => w.kind !== "thin" && w.emp === e.id && w.day === d);
                      return (
                        <td key={d} className={`${d === app.today ? "is-today" : ""}${HOLIDAYS[d] ? " is-holiday" : ""}`}>
                          <button
                            className={`cell pl-${p}${edited ? " cell-edited" : ""}${hasWarn ? " cell-warn" : ""}`}
                            onClick={() => app.setPlan(e.id, d, nextPlan(p))}
                            aria-label={`${e.name}, ${formatDay(d, lang, "dayMonth")}: ${t.plan[p]}`}
                          >
                            {t.plan[p]}
                            {hasWarn ? <Icon name="alert" size={11} /> : null}
                          </button>
                        </td>
                      );
                    })}
                    <td className="r-hours">{hours(e.id)}</td>
                  </tr>
                ))}
                <tr className="r-cov">
                  <th className="r-name">{t.coverage}</th>
                  {days.map((d) => {
                    const c = coverage(o, d, plans);
                    return (
                      <td key={d}>
                        <span className={c.pagi ? "" : "zero"}>{t.planShort.pagi}{c.pagi}</span>
                        <span>{t.planShort.middle}{c.middle}</span>
                        <span className={c.siang ? "" : "zero"}>{t.planShort.siang}{c.siang}</span>
                      </td>
                    );
                  })}
                  <td />
                </tr>
              </tbody>
            ))}
          </table>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>
            <Icon name="alert" size={17} /> {t.warningsTitle}
          </h2>
          {edits ? (
            <button
              className="link-btn"
              onClick={() => {
                for (const k of Object.keys(plans)) {
                  const [emp, day] = k.split("|");
                  app.setPlan(emp, day, null);
                }
              }}
            >
              <Icon name="refresh" size={14} /> {t.resetPlan}
            </button>
          ) : null}
        </div>
        {warns.length === 0 ? (
          <p className="muted">
            <Icon name="check" size={15} /> {t.noWarnings}
          </p>
        ) : (
          <ul className="warns">
            {warns.map((w, i) => (
              <li key={i}>
                {w.kind === "rest"
                  ? t.warn.rest(firstName(w.emp), formatDay(w.day, lang, "dayMonth"), w.hours)
                  : w.kind === "streak"
                    ? t.warn.streak(firstName(w.emp), formatDay(w.day, lang, "dayMonth"))
                    : t.warn.thin(OUTLETS[w.outlet].name, formatDay(w.day, lang, "dayMonth"), t.shiftName[w.shift])}
              </li>
            ))}
          </ul>
        )}
        {days.some((d) => HOLIDAYS[d]) ? (
          <p className="holiday-note">
            <Icon name="calendar" size={15} /> {days.filter((d) => HOLIDAYS[d]).map((d) => `${formatDay(d, lang, "dayMonth")}: ${HOLIDAYS[d][lang]}`).join(", ")}. {t.holidayPay}.
          </p>
        ) : null}
      </section>

      {share ? (
        <Modal title={t.schedulePreview} onClose={() => setShare(false)}>
          <pre className="wa-preview">{waText}</pre>
          <div className="modal-actions">
            <button
              className="btn btn-ghost"
              onClick={() => {
                void navigator.clipboard?.writeText(waText).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1600);
                });
              }}
            >
              {copied ? t.copied : t.copy}
            </button>
            <a className="btn btn-primary" href={`https://wa.me/?text=${encodeURIComponent(waText)}`} target="_blank" rel="noopener">
              <Icon name="chat" size={16} /> {t.openWa}
            </a>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

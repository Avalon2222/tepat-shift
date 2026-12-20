import { useMemo, useState } from "react";
import { ALL_STAFF, OUTLETS, OUTLET_IDS, YOU, employee, type OutletId } from "../data/staff";
import type { Rec } from "../lib/attendance";
import { feedFor, firstName } from "../lib/feed";
import { offsetPoint } from "../lib/geo";
import { rp } from "../lib/money";
import { countableOt, hourlyRate, lateDeduction, workdayOtPay } from "../lib/payroll";
import { hashSeed } from "../lib/rng";
import { at, clock, duration, formatDay, hm, MIN } from "../lib/time";
import { useApp } from "./ctx";
import { Face } from "./Face";
import { Icon } from "./icons";
import { Modal } from "./Modal";

const AXIS_START = 4 * 60;
const AXIS_END = 23 * 60;
const pct = (m: number) => `${(Math.min(Math.max(m, AXIS_START), AXIS_END) - AXIS_START) / ((AXIS_END - AXIS_START) / 100)}%`;
const span = (a: number, b: number) => {
  const x = Math.min(Math.max(a, AXIS_START), AXIS_END);
  const y = Math.min(Math.max(b, AXIS_START), AXIS_END);
  return `${Math.max(0, y - x) / ((AXIS_END - AXIS_START) / 100)}%`;
};

export function Today() {
  const { t, lang, app } = useApp();
  const { todayRecs: recs, now, today } = app;
  const [detail, setDetail] = useState<Rec | null>(null);
  const nowMin = Math.round((now - at(today, 0)) / MIN);
  // Rekaman "Anda" memakai jam HP demo, jadi bandingkan dengan jam yang sama.
  const youNowMin = Math.round((app.youNow - at(today, 0)) / MIN);

  const checked = recs.filter((r) => r.inMs !== undefined);
  const onShift = checked.filter((r) => r.outMs === undefined);
  const late = checked.filter((r) => r.lateMin > 5);
  const missing = recs.filter((r) => r.status === "missing");
  const leave = recs.filter((r) => r.status === "cuti" || r.status === "sakit" || r.status === "izin");
  const otPending = recs.filter((r) => r.otStatus === "pending");
  const expected = recs.filter((r) => r.start !== undefined && r.status !== "sakit" && r.status !== "izin");

  const feed = useMemo(() => feedFor(today, recs), [today, recs]);

  const kpis = [
    { k: t.kpi.onShift, v: String(onShift.length), tone: "ok" },
    { k: t.kpi.checked, v: t.of(checked.length, expected.length), tone: "" },
    { k: t.kpi.late, v: String(late.length), tone: late.length ? "warn" : "" },
    { k: t.kpi.missing, v: String(missing.length), tone: missing.length ? "bad" : "" },
    { k: t.kpi.leave, v: String(leave.length), tone: "" },
    { k: t.kpi.ot, v: String(otPending.length), tone: otPending.length ? "violet" : "" },
  ];

  const alerts: { key: string; tone: string; title: string; sub: string; rec: Rec; ot?: boolean }[] = [];
  for (const r of missing) alerts.push({ key: `m${r.emp}`, tone: "bad", title: t.alert.missing(firstName(r.emp), hm(r.start ?? 0, lang)), sub: r.nudged ? t.alert.missingAct(clock(r.nudged, lang)) : "", rec: r });
  for (const r of otPending) {
    const e = employee(r.emp);
    alerts.push({ key: `o${r.emp}`, tone: "violet", title: t.alert.ot(firstName(r.emp), duration(r.otMin, lang)), sub: t.alert.otAct(rp(workdayOtPay(r.otMin, hourlyRate(e)), lang)), rec: r, ot: true });
  }
  for (const r of recs)
    for (const a of r.attempts) alerts.push({ key: `a${r.emp}${a.ms}`, tone: "bad", title: t.alert.attempt(firstName(r.emp), t.attemptWhy[a.reason]), sub: t.alert.attemptAct(t.attemptWhy[a.reason], clock(a.ms, lang)), rec: r });
  for (const r of late) alerts.push({ key: `l${r.emp}`, tone: "warn", title: t.alert.late(firstName(r.emp), r.lateMin), sub: t.alert.lateAct(rp(lateDeduction(r.lateMin), lang)), rec: r });

  function outletRecs(o: OutletId) {
    return recs
      .filter((r) => employee(r.emp).outlet === o)
      .sort((a, b) => (a.start ?? 9999) - (b.start ?? 9999) || a.emp.localeCompare(b.emp));
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{t.todayTitle}</h1>
          <p>{t.todaySub(formatDay(today, lang))}</p>
        </div>
        <span className="clock-big">
          {clock(now, lang, true)} <small>{t.wib}</small>
        </span>
      </header>

      <div className="kpis">
        {kpis.map((k) => (
          <div key={k.k} className={`kpi${k.tone ? ` kpi-${k.tone}` : ""}`}>
            <span>{k.k}</span>
            <strong>{k.v}</strong>
          </div>
        ))}
      </div>

      <div className="today-grid">
        <section className="card timeline-card">
          <div className="card-head">
            <h2>{t.timeline}</h2>
            <ul className="legend">
              <li className="lg-plan">{t.legend.plan}</li>
              <li className="lg-work">{t.legend.work}</li>
              <li className="lg-late">{t.legend.late}</li>
              <li className="lg-ot">{t.legend.ot}</li>
              <li className="lg-now">{t.legend.now}</li>
            </ul>
          </div>
          <div className="axis" aria-hidden="true">
            <span className="axis-pad" />
            <div className="axis-track">
              {[5, 8, 11, 14, 17, 20].map((h) => (
                <span key={h} style={{ left: pct(h * 60) }}>
                  {hm(h * 60, lang)}
                </span>
              ))}
            </div>
          </div>
          {OUTLET_IDS.map((o) => (
            <div key={o} className="tl-outlet">
              <p className="tl-outlet-name">
                <Icon name="pin" size={13} /> {t.outlet} {OUTLETS[o].name}
              </p>
              {outletRecs(o).map((r) => {
                const e = employee(r.emp);
                const nm = r.emp === YOU.id ? youNowMin : nowMin;
                const inM = r.inMs !== undefined ? Math.round((r.inMs - at(today, 0)) / MIN) : null;
                const outM = r.outMs !== undefined ? Math.round((r.outMs - at(today, 0)) / MIN) : r.inMs !== undefined ? nm : null;
                return (
                  <button key={r.emp} className={`tl-row row-${r.status}`} onClick={() => setDetail(r)}>
                    <span className="tl-name">
                      <Face face={e.face} size={26} />
                      <span>
                        <b>
                          {e.name.split(" ")[0]}
                          {e.isYou ? <em className="you-tag">{t.you}</em> : null}
                        </b>
                        <small>{e.role[lang]}</small>
                      </span>
                    </span>
                    <span className="tl-track">
                      {r.start !== undefined && r.end !== undefined ? (
                        <>
                          <i className="bar-plan" style={{ left: pct(r.start), width: span(r.start, r.end) }} />
                          {inM !== null && outM !== null ? (
                            <i className="bar-work" style={{ left: pct(inM), width: span(inM, Math.min(outM, r.end)) }} />
                          ) : null}
                          {inM !== null && r.lateMin > 5 ? <i className="bar-late" style={{ left: pct(r.start), width: span(r.start, inM) }} /> : null}
                          {outM !== null && outM > r.end ? <i className="bar-ot" style={{ left: pct(r.end), width: span(r.end, outM) }} /> : null}
                          {r.attempts.length ? <i className="tl-flag" style={{ left: pct(Math.round((r.attempts[0].ms - at(today, 0)) / MIN)) }} title={t.attemptWhy[r.attempts[0].reason]} /> : null}
                        </>
                      ) : null}
                      <i className="tl-now" style={{ left: pct(nowMin) }} />
                    </span>
                    <span className={`tl-status st-${r.status}${r.lateMin > 5 ? " st-late" : ""}`}>
                      {r.inMs !== undefined
                        ? r.outMs !== undefined
                          ? `${clock(r.inMs, lang)}–${clock(r.outMs, lang)}`
                          : `${t.in} ${clock(r.inMs, lang)}`
                        : t.status[r.status]}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </section>

        <div className="side-col">
          <section className="card">
            <h2>
              <Icon name="alert" size={17} /> {t.attention}
            </h2>
            {alerts.length === 0 ? <p className="muted">{t.noAttention}</p> : null}
            <ul className="alerts">
              {alerts.map((a) => (
                <li key={a.key} className={`alert alert-${a.tone}`}>
                  <button className="alert-main" onClick={() => setDetail(a.rec)}>
                    <Face face={employee(a.rec.emp).face} size={30} />
                    <span>
                      <b>{a.title}</b>
                      {a.sub ? <small>{a.sub}</small> : null}
                    </span>
                  </button>
                  {a.ot ? (
                    <span className="alert-actions">
                      <button className="mini mini-ok" onClick={() => app.decideOt(a.rec.emp, a.rec.day, "approved")}>
                        {t.approve}
                      </button>
                      <button className="mini" onClick={() => app.decideOt(a.rec.emp, a.rec.day, "rejected")}>
                        {t.reject}
                      </button>
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>

          <section className="card">
            <h2>
              <Icon name="bolt" size={17} /> {t.automations}
            </h2>
            <ul className="feed">
              {feed.map((f, i) => {
                const done = f.ms <= now;
                const text =
                  f.kind === "remind"
                    ? t.autoFeed.remind(f.count, t.shiftName[f.shift], clock(f.ms, lang))
                    : f.kind === "late"
                      ? t.autoFeed.late(firstName(f.emp))
                      : f.kind === "missing"
                        ? t.autoFeed.missing(firstName(f.emp))
                        : f.kind === "block"
                          ? t.autoFeed.block(firstName(f.emp))
                          : t.autoFeed.recap(clock(f.ms, lang));
                return (
                  <li key={i} className={done ? "done" : "later"}>
                    <time>{clock(f.ms, lang)}</time>
                    <span>{text}</span>
                    <em>{done ? t.autoFeed.done : t.autoFeed.scheduled}</em>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="card">
            <h2>
              <Icon name="pin" size={17} /> {t.map}
            </h2>
            <p className="muted small">{t.mapSub}</p>
            <div className="maps">
              {OUTLET_IDS.map((o) => (
                <PointMap key={o} outlet={o} recs={recs.filter((r) => employee(r.emp).outlet === o && r.inMs !== undefined)} />
              ))}
            </div>
          </section>
        </div>
      </div>

      {detail ? <Detail rec={recs.find((r) => r.emp === detail.emp) ?? detail} onClose={() => setDetail(null)} /> : null}
    </div>
  );
}

function PointMap({ outlet, recs }: { outlet: OutletId; recs: Rec[] }) {
  const { t } = useApp();
  const o = OUTLETS[outlet];
  const S = 150;
  const c = S / 2;
  const scale = 52 / o.radius;
  return (
    <figure className="pointmap">
      <svg viewBox={`0 0 ${S} ${S}`} role="img" aria-label={`${t.map} ${o.name}`}>
        <rect width={S} height={S} rx="14" fill="var(--map-bg)" />
        <circle cx={c} cy={c} r={52} className="fence fence-ok" />
        <circle cx={c} cy={c} r={26} fill="none" stroke="var(--map-line)" strokeDasharray="3 3" />
        {recs.map((r) => {
          const b = hashSeed(`b|${r.emp}|${r.day}`) % 360;
          const p = offsetPoint(0, 0, r.inDist ?? 0, b);
          const x = c + p.lng * 111_320 * scale;
          const y = c - p.lat * 110_574 * scale;
          return <circle key={r.emp} cx={x} cy={y} r="4.5" className={r.lateMin > 5 ? "pt pt-late" : "pt"} />;
        })}
        <rect x={c - 5} y={c - 5} width="10" height="10" rx="2" fill="var(--ink)" />
      </svg>
      <figcaption>
        {o.name} · {t.radius(o.radius)}
      </figcaption>
    </figure>
  );
}

function Detail({ rec, onClose }: { rec: Rec; onClose: () => void }) {
  const { t, lang } = useApp();
  const e = ALL_STAFF.find((x) => x.id === rec.emp)!;
  return (
    <Modal title={t.detail} onClose={onClose}>
      <div className="detail">
        <div className="detail-head">
          <div className="selfie">
            <Face face={e.face} size={120} />
            <span>{t.selfie}</span>
          </div>
          <div>
            <h3>{e.name}</h3>
            <p className="muted">
              {e.role[lang]} · {t.outlet} {OUTLETS[e.outlet].name}
            </p>
            <p className={`tag st-${rec.status}`}>{t.status[rec.status]}</p>
          </div>
        </div>
        <dl className="detail-list">
          {rec.start !== undefined && rec.end !== undefined ? (
            <div>
              <dt>{t.todayShift}</dt>
              <dd>
                {hm(rec.start, lang)} – {hm(rec.end, lang)}
              </dd>
            </div>
          ) : null}
          <div>
            <dt>{t.in}</dt>
            <dd>
              {rec.inMs !== undefined ? clock(rec.inMs, lang) : "–"}
              {rec.lateMin > 5 ? ` · ${t.okLate(rec.lateMin)}` : rec.inMs !== undefined ? ` · ${t.okOnTime}` : ""}
            </dd>
          </div>
          <div>
            <dt>{t.outWord}</dt>
            <dd>{rec.outMs !== undefined ? clock(rec.outMs, lang) : rec.inMs !== undefined ? t.stillIn : "–"}</dd>
          </div>
          <div>
            <dt>{t.distance}</dt>
            <dd>{rec.inDist !== undefined ? t.okDist(rec.inDist) : "–"}</dd>
          </div>
          <div>
            <dt>{t.faceMatch}</dt>
            <dd>{rec.face !== undefined ? `${rec.face}%` : "–"}</dd>
          </div>
          {rec.otMin > 0 ? (
            <div>
              <dt>{t.legend.ot}</dt>
              <dd>
                {duration(countableOt(rec.otMin), lang)} · {rec.otStatus === "approved" ? t.approved : rec.otStatus === "rejected" ? t.rejected : t.kpi.ot}
              </dd>
            </div>
          ) : null}
          <div>
            <dt>{t.attemptsLabel}</dt>
            <dd>
              {rec.attempts.length
                ? rec.attempts.map((a) => `${clock(a.ms, lang)} ${t.attemptWhy[a.reason]}`).join(", ")
                : t.none}
            </dd>
          </div>
        </dl>
      </div>
    </Modal>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import { EMPLOYEES, OUTLETS, YOU } from "../data/staff";
import type { FaceScenario, LocScenario, StepId, Verdict } from "../lib/checkin";
import { rp } from "../lib/money";
import { countableOt, workdayOtPay, hourlyRate } from "../lib/payroll";
import { periodData, type WaMsg } from "../lib/store";
import { at, clock, duration, hm, MIN, minuteOfDay } from "../lib/time";
import { useApp } from "./ctx";
import { Face } from "./Face";
import { Icon } from "./icons";
import { MiniMap } from "./MiniMap";
import { Phone } from "./Phone";

type PhaseT = "home" | "camera" | "gps" | "result";
type Cam = "blink" | "hold" | "done";

const BUDDY = EMPLOYEES.find((e) => e.id === "rizky")!.face;
const STEP_IDS: StepId[] = ["face", "liveness", "location", "mock", "schedule", "time"];

class Cancelled extends Error {}

export function Showcase({ autoplay, onAutoplayEnd }: { autoplay: number; onAutoplayEnd: () => void }) {
  const ctx = useApp();
  const { t, lang, app } = ctx;
  const appRef = useRef(app);
  appRef.current = app;
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;

  const [phase, setPhase] = useState<PhaseT>("home");
  const [cam, setCam] = useState<Cam>("blink");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [revealed, setRevealed] = useState(0);
  const [loc, setLoc] = useState<LocScenario>("outlet");
  const [faceScn, setFaceScn] = useState<FaceScenario>("me");
  const [busy, setBusy] = useState(false);
  const [highlight, setHighlight] = useState(false);
  const attempt = useRef(0);
  const token = useRef({ cancelled: false });

  const sleep = (ms: number) =>
    new Promise<void>((resolve, reject) => {
      const tk = token.current;
      setTimeout(() => (tk.cancelled ? reject(new Cancelled()) : resolve()), ms);
    });

  async function runCheckIn(l: LocScenario, f: FaceScenario) {
    const { v, t: ts } = appRef.current.evaluate(l, f, attempt.current++);
    setVerdict(v);
    setRevealed(0);
    setCam("blink");
    setPhase("camera");
    await sleep(1000);
    setCam("hold");
    await sleep(800);
    setCam("done");
    setRevealed(2);
    await sleep(900);
    if (v.steps[0].ok) {
      setPhase("gps");
      await sleep(1300);
      setRevealed(4);
      await sleep(700);
      setRevealed(6);
      await sleep(400);
    }
    appRef.current.commitCheckIn(v, ts);
    setPhase("result");
  }

  async function guarded(fn: () => Promise<void>) {
    if (busy) return;
    token.current = { cancelled: false };
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      if (!(e instanceof Cancelled)) throw e;
    } finally {
      setBusy(false);
      setHighlight(false);
    }
  }

  async function scenario() {
    appRef.current.resetYou();
    setPhase("home");
    setVerdict(null);
    setRevealed(0);
    setLoc("home");
    setFaceScn("me");
    await sleep(1400);
    await runCheckIn("home", "me");
    await sleep(2600);
    setPhase("home");
    setLoc("mock");
    await sleep(900);
    await runCheckIn("mock", "me");
    await sleep(2600);
    setPhase("home");
    setLoc("outlet");
    await sleep(900);
    await runCheckIn("outlet", "me");
    await sleep(2600);
    setPhase("home");
    await sleep(1400);
    appRef.current.skipToEnd(75);
    await sleep(1800);
    appRef.current.checkOut();
    await sleep(2200);
    setHighlight(true);
    await sleep(1600);
    appRef.current.decideOt(YOU.id, appRef.current.today, "approved");
    setHighlight(false);
    await sleep(2200);
    openYouSlip();
  }

  function openYouSlip() {
    const a = appRef.current;
    const data = periodData(a.period, a.now, a.s);
    const slip = data.slips.find((x) => x.emp.id === YOU.id);
    if (slip) ctxRef.current.openSlip(slip, a.period, true);
  }

  useEffect(() => {
    if (autoplay > 0) {
      void guarded(scenario).then(onAutoplayEnd);
    }
  }, [autoplay]);

  useEffect(() => () => void (token.current.cancelled = true), []);

  function stop() {
    token.current.cancelled = true;
  }

  const you = app.s.you;
  const youNow = app.youNow;
  const startMs = at(you.day, you.start);
  const endMs = at(you.day, you.end);
  const minsToStart = Math.ceil((startMs - youNow) / MIN);
  const youFace = YOU.face;
  const otPay = you.otMin ? workdayOtPay(you.otMin, hourlyRate(YOU)) : 0;

  const firstFail = verdict ? verdict.steps.findIndex((s) => !s.ok && s.id !== "time") : -1;

  // Pesan WhatsApp supervisor: beberapa kejadian nyata hari ini di Kotabaru, lalu kejadian dari demo Anda.
  const seeded = useMemo(() => {
    const out: { key: string; ms: number; text: string; tone?: "warn" | "bad" }[] = [];
    for (const r of app.todayRecs) {
      const e = EMPLOYEES.find((x) => x.id === r.emp);
      if (!e || e.outlet !== "kotabaru") continue;
      const first = e.name.split(" ")[0];
      for (const a of r.attempts)
        out.push({ key: `a${r.emp}${a.ms}`, ms: a.ms, text: t.wa.reject(first, clock(a.ms, lang), t.wa.rejectWhy[a.reason](a.reason === "face" ? (a.face ?? 0) : (a.distance ?? 0))), tone: "bad" });
      if (r.inMs !== undefined) {
        out.push({
          key: `i${r.emp}`,
          ms: r.inMs,
          text: r.lateMin > 5 ? t.wa.late(first, clock(r.inMs, lang), r.lateMin) : t.wa.in(first, clock(r.inMs, lang), r.inDist ?? 0, r.face ?? 0),
          tone: r.lateMin > 5 ? "warn" : undefined,
        });
      }
      if (r.nudged && r.nudged <= app.now) out.push({ key: `n${r.emp}`, ms: r.nudged, text: t.wa.missing(first, hm(r.start ?? 0, lang)), tone: "warn" });
    }
    return out.sort((a, b) => a.ms - b.ms).slice(-4);
  }, [app.todayRecs.length, Math.floor(app.now / 60_000), lang]);

  const waRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = waRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [app.s.wa.length, seeded.length]);

  function waText(m: WaMsg): string {
    const n = "Raka";
    switch (m.kind) {
      case "in":
        return t.wa.in(n, clock(m.ms, lang), m.value ?? 0, m.extra ?? 0);
      case "reject":
        return t.wa.reject(n, clock(m.ms, lang), (t.wa.rejectWhy[m.reason ?? "radius"] ?? t.wa.rejectWhy.radius)(m.value ?? 0));
      case "out":
        return t.wa.out(n, clock(m.ms, lang), duration(m.value ?? 0, lang));
      case "otRequest":
        return t.wa.otRequest(n, duration(m.value ?? 0, lang), duration(m.extra ?? 0, lang));
      case "otApproved":
        return t.wa.otApproved(n, duration(m.extra ?? 0, lang));
      case "otRejected":
        return t.wa.otRejected(n);
      case "slip":
        return t.wa.slip(n);
    }
  }

  const greetHour = Math.floor(minuteOfDay(youNow) / 60);

  return (
    <div className="stage">
      <div className="stage-col">
        <p className="stage-label">
          <Icon name="camera" size={15} /> {t.stageEmployee}
        </p>
        <Phone time={clock(youNow, lang)} dark={phase === "camera"} label={t.stageEmployee}>
          {phase === "home" ? (
            <div className="app-home">
              <div className="app-top">
                <span className="app-brand">{t.phoneApp}</span>
                <Face face={youFace} size={34} className="app-ava" />
              </div>
              <p className="app-greet">{t.greet(greetHour, "Raka")}</p>
              <p className="app-sub">{t.firstDay}</p>
              <div className="shift-card">
                <span className="shift-k">{t.todayShift}</span>
                <strong>
                  {hm(you.start, lang)} – {hm(you.end, lang)}
                </strong>
                <span className="shift-o">
                  <Icon name="pin" size={13} /> Outlet {OUTLETS.kotabaru.name}
                </span>
              </div>
              {you.inMs === undefined ? (
                <>
                  <p className="app-count">{t.startsIn(minsToStart)}</p>
                  {you.attempts.length > 0 ? (
                    <p className="app-warn">
                      <Icon name="alert" size={14} /> {t.attemptsLabel}: {you.attempts.length}
                    </p>
                  ) : null}
                  <button className="big-btn" disabled={busy} onClick={() => void guarded(() => runCheckIn(loc, faceScn))}>
                    <span className="big-ring" />
                    <Icon name="face" size={34} />
                    <span>{t.checkIn}</span>
                  </button>
                </>
              ) : you.outMs === undefined ? (
                <>
                  <div className="working">
                    <span className="pulse" /> {t.working}
                    <strong>{duration((youNow - you.inMs) / MIN, lang)}</strong>
                  </div>
                  <p className="app-meta">
                    {t.in} {clock(you.inMs, lang)} · {you.lateMin > 5 ? t.okLate(you.lateMin) : t.okOnTime}
                  </p>
                  <button className="big-btn big-out" disabled={busy} onClick={() => app.checkOut()}>
                    <span className="big-ring" />
                    <Icon name="arrow" size={30} />
                    <span>{t.checkOut}</span>
                  </button>
                  {youNow < endMs ? (
                    <button className="ghost-btn" disabled={busy} onClick={() => app.skipToEnd(75)}>
                      <Icon name="forward" size={15} /> {t.skip}
                    </button>
                  ) : null}
                  {app.s.skew > 0 ? <p className="app-note">{t.skipNote}</p> : null}
                </>
              ) : (
                <div className="done-card">
                  <Icon name="check" size={28} />
                  <strong>{t.doneTitle}</strong>
                  <span>
                    {clock(you.inMs, lang)} – {clock(you.outMs, lang)}
                  </span>
                  <span>{t.workedFor(duration((you.outMs - you.inMs) / MIN - 60, lang))}</span>
                  <span className={`ot-chip ot-${you.otStatus}`}>
                    {you.otStatus === "pending"
                      ? t.otPending(duration(countableOt(you.otMin), lang))
                      : you.otStatus === "approved"
                        ? t.otApprovedYou(duration(countableOt(you.otMin), lang), rp(otPay, lang))
                        : you.otStatus === "rejected"
                          ? t.otRejectedYou
                          : t.noOt}
                  </span>
                  <button className="pill-btn" onClick={openYouSlip}>
                    <Icon name="wallet" size={15} /> {t.seeSlip}
                  </button>
                </div>
              )}
            </div>
          ) : phase === "camera" ? (
            <div className="app-cam">
              <p className="cam-title">{t.camTitle}</p>
              <div className={`cam-oval cam-${cam}${verdict && cam === "done" ? (verdict.steps[0].ok ? " cam-ok" : " cam-bad") : ""}`}>
                <Face face={faceScn === "buddy" && verdict && verdict.face < 80 ? BUDDY : youFace} size={190} blink={cam === "hold"} />
                <span className="scanline" />
                <span className="dots">
                  {[...Array(9)].map((_, i) => (
                    <i key={i} />
                  ))}
                </span>
              </div>
              <p className="cam-hint">
                {cam === "blink" ? t.camBlink : cam === "hold" ? t.camHold : verdict && verdict.steps[0].ok ? t.camOk(verdict.face) : t.camNo(verdict?.face ?? 0)}
              </p>
            </div>
          ) : phase === "gps" && verdict ? (
            <div className="app-gps">
              <p className="gps-title">
                <Icon name="pin" size={16} /> {t.gpsTitle}
              </p>
              <MiniMap distance={verdict.distance} accuracy={verdict.accuracy} mock={verdict.mock} radius={OUTLETS.kotabaru.radius} />
              <p className="gps-meta">
                {verdict.mock ? t.gpsMock : `${t.stepValue.location(verdict.distance)} · ${t.gpsAcc(verdict.accuracy)}`}
              </p>
            </div>
          ) : verdict ? (
            <div className={`app-result ${verdict.ok ? "res-ok" : "res-bad"}`}>
              <span className="res-icon">
                <Icon name={verdict.ok ? "check" : "x"} size={44} />
              </span>
              <strong>{verdict.ok ? t.okTitle : t.failTitle}</strong>
              {verdict.ok ? (
                <>
                  <span className="res-time">{clock(you.inMs ?? youNow, lang)}</span>
                  <div className="res-chips">
                    <span className={verdict.lateMin > 5 ? "chip chip-warn" : "chip chip-ok"}>{verdict.lateMin > 5 ? t.okLate(verdict.lateMin) : t.okOnTime}</span>
                    <span className="chip">{t.okDist(verdict.distance)}</span>
                    <span className="chip">{t.okFace(verdict.face)}</span>
                  </div>
                </>
              ) : (
                <p className="res-why">{t.failWhy[verdict.reason ?? "radius"]}</p>
              )}
              <button className="pill-btn" disabled={busy} onClick={() => setPhase("home")}>
                {verdict.ok ? t.back : t.retry}
              </button>
            </div>
          ) : null}
        </Phone>
      </div>

      <div className="stage-col stage-mid">
        <p className="stage-label">
          <Icon name="shield" size={15} /> {t.stageEngine}
        </p>
        <div className="engine">
          <ol className="checks">
            {STEP_IDS.map((sid, i) => {
              const step = verdict?.steps[i];
              const shown = verdict && i < revealed;
              const skipped = shown && firstFail >= 0 && i > firstFail;
              const state = !verdict || !shown ? "wait" : skipped ? "skip" : step?.ok ? "ok" : sid === "time" ? "warn" : "bad";
              let val = "";
              if (shown && !skipped && step) {
                if (sid === "face") val = t.stepValue.face(step.value ?? 0);
                else if (sid === "location") val = t.stepValue.location(step.value ?? 0);
                else if (sid === "time") val = t.stepValue.time(step.value ?? 0);
                else if (sid === "schedule") val = `${hm(you.start, lang)}–${hm(you.end, lang)}`;
              }
              const running = verdict && !shown && busy && i === revealed && phase !== "result";
              return (
                <li key={sid} className={`check check-${state}${running ? " check-run" : ""}`}>
                  <span className="check-dot">
                    {state === "ok" ? <Icon name="check" size={13} /> : state === "bad" ? <Icon name="x" size={13} /> : state === "warn" ? "!" : null}
                  </span>
                  <span className="check-name">{t.steps[sid]}</span>
                  <span className="check-val">{val}</span>
                </li>
              );
            })}
          </ol>
          {!verdict ? <p className="engine-idle">{t.engineIdle}</p> : null}
          <div className={`sinks${verdict?.ok && phase === "result" ? " sinks-on" : ""}`}>
            <span>{t.engineThen}</span>
            <div>
              {t.engineSinks.map((s) => (
                <b key={s}>{s}</b>
              ))}
            </div>
          </div>
          <div className="tryout">
            <p className="tryout-title">{t.tryLabel}</p>
            <div className="seg-row">
              <span>{t.locLabel}</span>
              <div className="seg" role="radiogroup" aria-label={t.locLabel}>
                {(["outlet", "home", "mock"] as LocScenario[]).map((k) => (
                  <button key={k} role="radio" aria-checked={loc === k} className={loc === k ? "on" : ""} disabled={busy} onClick={() => setLoc(k)}>
                    {t.loc[k]}
                  </button>
                ))}
              </div>
            </div>
            <div className="seg-row">
              <span>{t.faceLabel}</span>
              <div className="seg" role="radiogroup" aria-label={t.faceLabel}>
                {(["me", "buddy"] as FaceScenario[]).map((k) => (
                  <button key={k} role="radio" aria-checked={faceScn === k} className={faceScn === k ? "on" : ""} disabled={busy} onClick={() => setFaceScn(k)}>
                    {t.faceOpt[k]}
                  </button>
                ))}
              </div>
            </div>
            <div className="tryout-actions">
              {busy ? (
                <button className="ghost-btn light" onClick={stop}>
                  <Icon name="stop" size={14} /> {t.stop}
                </button>
              ) : (
                <button
                  className="ghost-btn light"
                  onClick={() => {
                    app.resetYou();
                    setVerdict(null);
                    setRevealed(0);
                    setPhase("home");
                  }}
                >
                  <Icon name="refresh" size={14} /> {t.resetDemo}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="stage-col">
        <p className="stage-label">
          <Icon name="chat" size={15} /> {t.stageOwner}
        </p>
        <Phone time={clock(app.now, lang)} label={t.stageOwner}>
          <div className="wa">
            <div className="wa-head">
              <span className="wa-ava">
                <Icon name="check" size={16} />
              </span>
              <div>
                <strong>{t.waName}</strong>
                <span>{t.waSub}</span>
              </div>
            </div>
            <div className="wa-body" ref={waRef}>
              <span className="wa-day">{t.waToday}</span>
              {seeded.map((m) => (
                <div key={m.key} className={`bubble${m.tone ? ` bubble-${m.tone}` : ""}`}>
                  <p>{m.text}</p>
                  <time>{clock(m.ms, lang)}</time>
                </div>
              ))}
              {app.s.wa.map((m) => (
                <div key={m.id} className={`bubble bubble-new${m.kind === "reject" ? " bubble-bad" : m.kind === "otRequest" ? " bubble-warn" : ""}`}>
                  <p>{waText(m)}</p>
                  {m.kind === "otRequest" && you.otStatus === "pending" ? (
                    <div className="bubble-actions">
                      <button className={highlight ? "pulse-btn" : ""} onClick={() => app.decideOt(YOU.id, app.today, "approved")}>
                        {t.wa.approve}
                      </button>
                      <button onClick={() => app.decideOt(YOU.id, app.today, "rejected")}>{t.wa.reject2}</button>
                    </div>
                  ) : null}
                  {m.kind === "slip" ? (
                    <div className="bubble-actions">
                      <button onClick={openYouSlip}>{t.wa.open}</button>
                    </div>
                  ) : null}
                  <time>{clock(m.ms, lang)}</time>
                </div>
              ))}
            </div>
          </div>
        </Phone>
      </div>
    </div>
  );
}


import { useCallback, useEffect, useState } from "react";
import { AppCtx, type Ctx } from "./components/ctx";
import { Demo } from "./components/Demo";
import { Icon, Logo } from "./components/icons";
import { PayslipModal } from "./components/Payslip";
import { Payroll } from "./components/Payroll";
import { Schedule } from "./components/Schedule";
import { Today } from "./components/Today";
import { AGENCY_URL, REPO_URL, TEXT, initialLang, type Lang, type Tab } from "./lib/i18n";
import type { Payslip, Period } from "./lib/payroll";
import { useTepat } from "./lib/store";
import { clock } from "./lib/time";

const TABS: Tab[] = ["demo", "today", "schedule", "payroll"];
const TAB_ICONS = { demo: "play", today: "users", schedule: "calendar", payroll: "wallet" } as const;

function tabFromHash(): Tab {
  const h = window.location.hash.slice(1) as Tab;
  return TABS.includes(h) ? h : "demo";
}

export function App() {
  const app = useTepat();
  const [lang, setLang] = useState<Lang>(initialLang);
  const [tab, setTab] = useState<Tab>(tabFromHash);
  const [slip, setSlip] = useState<{ slip: Payslip; period: Period; preview: boolean } | null>(null);
  const t = TEXT[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem("tepat-shift:lang", lang);
    } catch {
      /* abaikan */
    }
    document.title = `Tepat · ${t.tagline}`;
  }, [lang, t.tagline]);

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("lang", lang);
    url.hash = tab === "demo" ? "" : tab;
    window.history.replaceState(null, "", url);
  }, [lang, tab]);

  useEffect(() => {
    const on = () => setTab(tabFromHash());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  const go = useCallback((next: Tab) => {
    setTab(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const openSlip = useCallback((s: Payslip, period: Period, preview: boolean) => setSlip({ slip: s, period, preview }), []);

  const ctx: Ctx = { lang, t, app, go, openSlip };

  return (
    <AppCtx.Provider value={ctx}>
      <div className="concept">
        <span>{t.concept}</span>
        <a href={AGENCY_URL} target="_blank" rel="noopener">
          {t.conceptCta} <Icon name="arrow" size={13} />
        </a>
      </div>
      <header className="top">
        <a className="brand" href="#" onClick={(e) => (e.preventDefault(), go("demo"))}>
          <Logo size={32} />
          <span>
            <b>Tepat</b>
            <small>{t.forBiz}</small>
          </span>
        </a>
        <nav className="tabs" aria-label="Menu">
          {TABS.map((k) => (
            <button key={k} className={tab === k ? "on" : ""} aria-current={tab === k ? "page" : undefined} onClick={() => go(k)}>
              <Icon name={TAB_ICONS[k]} size={16} />
              <span>{t.tabs[k]}</span>
            </button>
          ))}
        </nav>
        <div className="top-right">
          <span className="top-clock" aria-label="WIB">
            {clock(app.now, lang)} <small>{t.wib}</small>
          </span>
          <div className="lang" role="group" aria-label={t.langLabel}>
            <button className={lang === "en" ? "on" : ""} aria-pressed={lang === "en"} onClick={() => setLang("en")}>
              ENG
            </button>
            <span aria-hidden="true">|</span>
            <button className={lang === "id" ? "on" : ""} aria-pressed={lang === "id"} onClick={() => setLang("id")}>
              ID
            </button>
          </div>
        </div>
      </header>

      <main>
        {tab === "demo" ? <Demo /> : tab === "today" ? <Today /> : tab === "schedule" ? <Schedule /> : <Payroll />}
      </main>

      <footer className="foot">
        <p>{t.footer}</p>
        <p className="foot-links">
          <a href={AGENCY_URL} target="_blank" rel="noopener">
            ADFA STONES
          </a>
          <a href={REPO_URL} target="_blank" rel="noopener">
            <Icon name="github" size={14} /> {t.source}
          </a>
        </p>
      </footer>

      {slip ? <PayslipModal slip={slip.slip} period={slip.period} preview={slip.preview} onClose={() => setSlip(null)} /> : null}
    </AppCtx.Provider>
  );
}

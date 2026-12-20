import { useState } from "react";
import { AGENCY_URL } from "../lib/i18n";
import { useApp } from "./ctx";
import { Icon, type IconName } from "./icons";
import { Showcase } from "./Showcase";

const HOW_ICONS: IconName[] = ["camera", "shield", "clock", "wallet"];

export function Demo() {
  const { t, go } = useApp();
  const [autoplay, setAutoplay] = useState(0);
  const [playing, setPlaying] = useState(false);

  function play() {
    setPlaying(true);
    setAutoplay((n) => n + 1);
    document.getElementById("stage")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="demo">
      <section className="hero">
        <p className="eyebrow">
          <span className="live-dot" /> {t.eyebrow}
        </p>
        <h1>
          <span>{t.heroTitle[0]}</span> <span className="hl">{t.heroTitle[1]}</span>
        </h1>
        <p className="hero-sub">{t.heroSub}</p>
        <div className="hero-cta">
          <button className="btn btn-primary" onClick={play} disabled={playing}>
            <Icon name="play" size={16} /> {playing ? t.playing : t.play}
          </button>
          <button className="btn btn-ghost" onClick={() => go("today")}>
            {t.seeOwner} <Icon name="arrow" size={16} />
          </button>
        </div>
        <dl className="hero-stats">
          {t.heroStats.map((s) => (
            <div key={s.k}>
              <dt>{s.k}</dt>
              <dd>{s.v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="stage" className="stage-wrap">
        <Showcase autoplay={autoplay} onAutoplayEnd={() => setPlaying(false)} />
      </section>

      <section className="how">
        <h2>{t.howTitle}</h2>
        <ol className="how-grid">
          {t.how.map((h, i) => (
            <li key={h.t}>
              <span className="how-n">
                <Icon name={HOW_ICONS[i]} size={20} />
              </span>
              <strong>
                {i + 1}. {h.t}
              </strong>
              <p>{h.d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="pain">
        <h2>{t.painTitle}</h2>
        <div className="pain-table" role="table">
          <div className="pain-row pain-head" role="row">
            <span role="columnheader">{t.before}</span>
            <span role="columnheader">{t.after}</span>
          </div>
          {t.pain.map((p) => (
            <div className="pain-row" role="row" key={p.b}>
              <span role="cell" className="pain-b">
                <Icon name="x" size={15} /> {p.b}
              </span>
              <span role="cell" className="pain-a">
                <Icon name="check" size={15} /> {p.a}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="cta">
        <h2>{t.ctaTitle}</h2>
        <p>{t.ctaSub}</p>
        <a className="btn btn-lime" href={AGENCY_URL} target="_blank" rel="noopener">
          {t.ctaBtn} <Icon name="arrow" size={16} />
        </a>
      </section>
    </div>
  );
}

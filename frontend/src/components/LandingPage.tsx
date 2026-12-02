import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowRight, ArrowUpRight, Box, Glasses, Layers, Users } from "lucide-react";
import { useTranslation } from "../contexts/LanguageContext";
import "./landing.css";

const chapters = [
  { id: "shape", image: "/eyewear/aero-round.png", caption: "Aero Round", Icon: Glasses },
  { id: "material", image: "/eyewear/nova-square.png", caption: "Nova Square", Icon: Layers },
  { id: "try", image: "/eyewear/luna-frame.png", caption: null, Icon: Box },
] as const;

export default function LandingPage() {
  const { t } = useTranslation();
  const sections = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const chapter = chapters[active];

  useEffect(() => {
    const container = sections.current;
    if (!container || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.12 });
    for (const section of container.querySelectorAll(".landing-reveal")) observer.observe(section);
    container.classList.add("landing-motion");
    return () => {
      observer.disconnect();
      container.classList.remove("landing-motion");
    };
  }, []);

  return (
    <div className="opticus-surface opticus-landing" ref={sections}>
      <section className="landing-hero opticus-container" aria-labelledby="landing-title">
        <div className="landing-hero-copy">
          <h1 id="landing-title">{t("landing-hero-first")} <em>{t("landing-hero-last")}</em></h1>
          <p>{t("landing-hero-intro")}</p>
          <div className="landing-actions">
            <Link to="/marketplace" className="opticus-button opticus-primary">{t("landing-explore")}<ArrowUpRight size={18} /></Link>
            <Link to="/create" className="opticus-button opticus-secondary">{t("landing-create")}<ArrowRight size={17} /></Link>
          </div>
          <a className="landing-scroll" href="#como-funciona"><ArrowDown size={17} />{t("landing-demo-title")}</a>
        </div>
        <figure className="landing-hero-figure" onPointerMove={event => {
          if (event.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          event.currentTarget.style.setProperty("--photo-x", `${((event.clientX - bounds.left) / bounds.width - 0.5) * 16}px`);
          event.currentTarget.style.setProperty("--photo-y", `${((event.clientY - bounds.top) / bounds.height - 0.5) * 16}px`);
        }} onPointerLeave={event => {
          event.currentTarget.style.removeProperty("--photo-x");
          event.currentTarget.style.removeProperty("--photo-y");
        }}>
          <div className="landing-hero-photo">
            <img src="/eyewear/hero-wayfarer.png" width={1040} height={824}
              alt={t("landing-render-caption")} fetchPriority="high" />
          </div>
          <figcaption>{t("landing-render-caption")}</figcaption>
        </figure>
      </section>

      <section className="landing-demo" id="como-funciona" aria-labelledby="landing-demo-title">
        <div className="opticus-container landing-demo-inner landing-reveal">
          <div className="landing-demo-copy">
            <h2 id="landing-demo-title">{t("landing-demo-title")}</h2>
            <p>{t("landing-demo-intro")}</p>
            <div className="landing-chapters" role="group" aria-label={t("landing-demo-title")}>
              {chapters.map(({ id, Icon }, index) => (
                <button key={id} type="button" aria-pressed={active === index} onClick={() => setActive(index)}>
                  <Icon size={19} aria-hidden="true" />{t(`landing-demo-${id}`)}
                </button>
              ))}
            </div>
            <p className="landing-chapter-note" aria-live="polite">{t(`landing-demo-${chapter.id}-note`)}</p>
            <Link to="/create" className="opticus-button opticus-primary">{t("landing-create")}<ArrowUpRight size={17} /></Link>
          </div>
          <figure className="landing-demo-figure">
            <img key={chapter.id} src={chapter.image} width={1040} height={824} loading="lazy" decoding="async" alt="" />
            <figcaption>{chapter.caption ?? t("landing-demo-try-caption")}</figcaption>
          </figure>
        </div>
      </section>

      <section className="opticus-container landing-audiences" aria-label="Opticus">
        <article className="landing-audience landing-reveal">
          <Glasses size={26} strokeWidth={1.5} aria-hidden="true" />
          <span>{t("landing-people")}</span>
          <h2>{t("landing-people-title")}</h2>
          <p>{t("landing-people-note")}</p>
          <Link to="/marketplace" className="opticus-text-link">{t("landing-explore")}<ArrowUpRight size={16} /></Link>
        </article>
        <article className="landing-audience landing-reveal">
          <Users size={26} strokeWidth={1.5} aria-hidden="true" />
          <span>{t("landing-opticians")}</span>
          <h2>{t("landing-opticians-title")}</h2>
          <p>{t("landing-opticians-note")}</p>
          <Link to="/login" className="opticus-text-link">{t("landing-sign-in")}<ArrowUpRight size={16} /></Link>
        </article>
      </section>

      <footer className="landing-footer">
        <div className="opticus-container">
          <div><Link to="/" className="opticus-wordmark">{t("brand-name")}</Link><p>{t("landing-footer-note")}</p></div>
          <div className="landing-footer-links">
            <Link to="/marketplace">{t("landing-explore")}</Link>
            <Link to="/create">{t("nav-studio")}</Link>
            <Link to="/designs">{t("landing-saved-designs")}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

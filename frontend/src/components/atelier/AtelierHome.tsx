"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  FileText,
  Globe2,
  ListChecks,
  Presentation,
  School,
} from "lucide-react";
import { TeachingPreview, FractionDrawing } from "./TeachingPreview";

const materialTypes = [
  { icon: FileText, key: "worksheet" },
  { icon: Presentation, key: "presentation" },
  { icon: ListChecks, key: "questions" },
];

export function AtelierHome() {
  const t = useTranslations("atelier");
  return (
    <>
      <section className="at-hero at-container" aria-labelledby="at-hero-title">
        <div className="at-hero-copy">
          <p className="at-eyebrow">
            <span className="at-status-dot" />
            {t("hero.eyebrow")}
          </p>
          <h1 id="at-hero-title">
            {t("hero.lead")} {" "}
            <em>{t("hero.tail")}</em>
          </h1>
          <p className="at-hero-body">{t("hero.body")}</p>
          <div className="at-hero-actions">
            <Link href="/register" className="at-button">
              {t("hero.start")}
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
            <a href="#workspace" className="at-text-link">
              {t("hero.demo")}
              <ArrowDown size={15} aria-hidden="true" />
            </a>
          </div>
          <p className="at-hero-note">
            <Check size={13} aria-hidden="true" />
            {t("hero.note")}
          </p>
          <div className="at-hero-foot">
            <span className="at-margin-number">/ 01</span>
            <span>{t("hero.scroll")}</span>
            <ArrowDown size={14} aria-hidden="true" />
          </div>
        </div>
        <TeachingPreview />
      </section>
      <div className="at-proof at-container">
        <span>
          <Globe2 size={16} aria-hidden="true" />
          {t("proof.one")}
        </span>
        <span>
          <BookOpen size={16} aria-hidden="true" />
          {t("proof.two")}
        </span>
        <span>
          <Check size={16} aria-hidden="true" />
          {t("proof.three")}
        </span>
        <span className="at-proof-edition">{t("hero.edition")}</span>
      </div>
      <section
        id="workspace"
        className="at-workspace at-container"
        aria-labelledby="at-workspace-title"
      >
        <div className="at-section-intro">
          <div>
            <p className="at-eyebrow">{t("intro.eyebrow")}</p>
            <h2 id="at-workspace-title">
              {t("intro.lead")} {" "}
              <em>{t("intro.tail")}</em>
            </h2>
          </div>
          <p>{t("intro.body")}</p>
        </div>
        <div className="at-feature-composition">
          <article className="at-feature-plans">
            <div className="at-feature-copy">
              <span className="at-feature-index">{t("intro.planLabel")}</span>
              <h3>{t("intro.plansTitle")}</h3>
              <p>{t("intro.plansBody")}</p>
              <a href="#at-tab-lesson" className="at-text-link">
                {t("intro.plansCta")}
                <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            </div>
            <div className="at-plan-art" aria-hidden="true">
              <div className="at-art-paper">
                <div className="at-art-paper-top">
                  <span>{t("demo.subject")}</span>
                  <span>07</span>
                </div>
                <h4>{t("demo.title")}</h4>
                <FractionDrawing small />
                <div className="at-art-lines">
                  <span />
                  <span />
                  <span />
                </div>
                <div className="at-art-signature">
                  <Check size={16} />
                  {t("flow.footnote")}
                </div>
              </div>
              <div className="at-art-tab">a/b</div>
            </div>
          </article>
          <article className="at-feature-materials">
            <div className="at-feature-copy">
              <span className="at-feature-index">{t("intro.createLabel")}</span>
              <h3>{t("intro.materialsTitle")}</h3>
              <p>{t("intro.materialsBody")}</p>
            </div>
            <div className="at-material-list" aria-label={t("intro.library")}>
              {materialTypes.map(({ icon: Icon, key }, index) => (
                <div key={key}>
                  <span className="at-material-icon">
                    <Icon size={17} aria-hidden="true" />
                  </span>
                  <span>{t(`intro.${key}`)}</span>
                  <small>0{index + 1}</small>
                </div>
              ))}
            </div>
          </article>
          <article className="at-feature-class">
            <div className="at-feature-copy">
              <span className="at-feature-index">{t("intro.connectLabel")}</span>
              <h3>{t("intro.classesTitle")}</h3>
              <p>{t("intro.classesBody")}</p>
            </div>
            <div className="at-class-art">
              <div className="at-class-orbits" aria-hidden="true">
                <span>7A</span>
                <span>8B</span>
                <span>9A</span>
                <span className="at-orbit-small">+</span>
              </div>
              <div className="at-class-pills">
                {["classPill1", "classPill2", "classPill3"].map((key) => (
                  <span key={key}>{t(`intro.${key}`)}</span>
                ))}
              </div>
            </div>
          </article>
        </div>
      </section>
      <section
        id="how-it-works"
        className="at-flow"
        aria-labelledby="at-flow-title"
      >
        <div className="at-container at-flow-inner">
          <div className="at-flow-heading">
            <p className="at-eyebrow">{t("flow.eyebrow")}</p>
            <h2 id="at-flow-title">
              {t("flow.lead")} {" "}
              <em>{t("flow.tail")}</em>
            </h2>
            <Link href="/register" className="at-text-link">
              {t("flow.cta")}
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
            <div className="at-flow-equation" aria-hidden="true">
              a<span>+</span>b<span>=</span>
              <em>∞</em>
            </div>
          </div>
          <ol className="at-flow-steps">
            {["one", "two", "three"].map((step, index) => (
              <li key={step}>
                <span className="at-flow-number">0{index + 1}</span>
                <div>
                  <h3>{t(`flow.${step}Title`)}</h3>
                  <p>{t(`flow.${step}Body`)}</p>
                </div>
                {index === 2 && (
                  <Check
                    className="at-flow-check"
                    size={18}
                    aria-hidden="true"
                  />
                )}
              </li>
            ))}
            <li className="at-flow-footnote">
              <Check size={16} aria-hidden="true" />
              {t("flow.footnote")}
            </li>
          </ol>
        </div>
      </section>
      <section
        id="schools"
        className="at-schools at-container"
        aria-labelledby="at-schools-title"
      >
        <div className="at-school-visual">
          <span className="at-micro">{t("schools.visualTitle")}</span>
          <div className="at-subject-shelves">
            {[
              ["math", "∑"],
              ["language", "Aa"],
              ["science", "H₂O"],
              ["history", "…"],
            ].map(([name, symbol]) => (
              <div key={name} className={`at-subject at-subject-${name}`}>
                <b aria-hidden="true">{symbol}</b>
                <span>{t(`schools.${name}`)}</span>
              </div>
            ))}
          </div>
          <p>{t("schools.visualFoot")}</p>
          <School
            className="at-school-stamp"
            size={36}
            strokeWidth={1}
            aria-hidden="true"
          />
        </div>
        <div className="at-school-copy">
          <p className="at-eyebrow">{t("schools.eyebrow")}</p>
          <h2 id="at-schools-title">
            {t("schools.lead")} {" "}
            <em>{t("schools.tail")}</em>
          </h2>
          <p>{t("schools.body")}</p>
          <Link href="/contact" className="at-button at-button-outline">
            {t("schools.cta")}
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
          <small>{t("schools.note")}</small>
        </div>
      </section>
      <section
        id="questions"
        className="at-faq at-container"
        aria-labelledby="at-faq-title"
      >
        <div>
          <p className="at-eyebrow">{t("faq.eyebrow")}</p>
          <h2 id="at-faq-title">{t("faq.title")}</h2>
          <Link href="/pricing" className="at-text-link">
            {t("faq.pricing")}
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
        <div className="at-faq-list">
          {[1, 2, 3, 4, 5].map((index) => (
            <details key={index}>
              <summary>
                {t(`faq.q${index}`)}
                <ChevronDown size={17} aria-hidden="true" />
              </summary>
              <p>{t(`faq.a${index}`)}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="at-closing" aria-labelledby="at-closing-title">
        <div className="at-container at-closing-inner">
          <div>
            <p className="at-eyebrow">{t("closing.eyebrow")}</p>
            <h2 id="at-closing-title">
              {t("closing.lead")} {" "}
              <em>{t("closing.tail")}</em>
            </h2>
          </div>
          <div className="at-closing-actions">
            <Link href="/register" className="at-button at-button-light">
              {t("closing.cta")}
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
            <Link href="/contact" className="at-closing-contact">
              {t("closing.secondary")}
            </Link>
          </div>
          <span className="at-closing-pencil" aria-hidden="true" />
        </div>
      </section>
    </>
  );
}

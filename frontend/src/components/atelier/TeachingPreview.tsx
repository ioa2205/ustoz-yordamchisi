"use client";
import { useState, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCheck,
  Clock3,
  FileCheck2,
  MoreHorizontal,
  Users,
} from "lucide-react";

const tabs = ["lesson", "quiz", "classroom"] as const;
type PreviewTab = (typeof tabs)[number];

export function FractionDrawing({ small = false }: { small?: boolean }) {
  return (
    <svg
      className={small ? "at-fractions at-fractions-small" : "at-fractions"}
      viewBox="0 0 360 122"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="68" cy="56" r="43" fill="var(--at-sage)" />
      <path d="M68 13a43 43 0 0 1 0 86V13Z" fill="var(--at-green)" />
      <path d="M68 13v86" stroke="var(--at-sheet)" strokeWidth="2" />
      <circle cx="68" cy="56" r="43" stroke="var(--at-green)" strokeWidth="1" />
      <text
        x="146"
        y="65"
        fontSize="27"
        fill="var(--at-ink)"
        fontFamily="Georgia,serif"
      >
        =
      </text>
      <circle cx="242" cy="56" r="43" fill="var(--at-sage)" />
      <path d="M242 13a43 43 0 0 1 0 86V13Z" fill="var(--at-green)" />
      <path d="M242 13v86M199 56h86" stroke="var(--at-sheet)" strokeWidth="2" />
      <circle
        cx="242"
        cy="56"
        r="43"
        stroke="var(--at-green)"
        strokeWidth="1"
      />
      <text
        x="58"
        y="120"
        fontSize="14"
        fill="var(--at-muted)"
        fontFamily="Georgia,serif"
      >
        ½
      </text>
      <text
        x="229"
        y="120"
        fontSize="14"
        fill="var(--at-muted)"
        fontFamily="Georgia,serif"
      >
        2/4
      </text>
      <path
        d="M315 25c17 7 24 21 19 39"
        stroke="var(--at-muted)"
        strokeWidth="1"
        strokeDasharray="3 4"
      />
      <path d="m330 59 4 7 6-5" stroke="var(--at-muted)" />
    </svg>
  );
}

export function TeachingPreview() {
  const t = useTranslations("atelier.demo");
  const [tab, setTab] = useState<PreviewTab>("lesson");
  const [answer, setAnswer] = useState<string | null>(null);
  const [present, setPresent] = useState([true, true, false]);
  const icons = { lesson: BookOpen, quiz: FileCheck2, classroom: Users };
  function navigateTabs(
    event: KeyboardEvent<HTMLButtonElement>,
    current: number,
  ) {
    let next: number;
    if (event.key === "ArrowRight") next = (current + 1) % tabs.length;
    else if (event.key === "ArrowLeft")
      next = (current + tabs.length - 1) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;
    event.preventDefault();
    const destination = tabs[next]!;
    setTab(destination);
    document.getElementById(`at-tab-${destination}`)?.focus();
  }
  return (
    <div className="at-desk" aria-label={t("label")}>
      <div className="at-desk-grid" aria-hidden="true" />
      <div className="at-preview-tabs" role="tablist" aria-label={t("tabs")}>
        {tabs.map((item, index) => {
          const Icon = icons[item];
          return (
            <button
              id={`at-tab-${item}`}
              type="button"
              role="tab"
              key={item}
              aria-selected={tab === item}
              aria-controls="at-preview-panel"
              tabIndex={tab === item ? 0 : -1}
              onClick={() => setTab(item)}
              onKeyDown={(event) => navigateTabs(event, index)}
            >
              <Icon size={14} aria-hidden="true" />
              {t(item)}
            </button>
          );
        })}
      </div>
      <div className="at-paper-under" aria-hidden="true">
        <span>01 / 03</span>
      </div>
      <div
        className="at-lesson-sheet"
        id="at-preview-panel"
        role="tabpanel"
        tabIndex={0}
        aria-labelledby={`at-tab-${tab}`}
      >
        <div className="at-sheet-toolbar">
          <span>
            <span className="at-mini-mark" />
            {t(tab)}
          </span>
          <MoreHorizontal size={17} aria-hidden="true" />
        </div>
        <div className="at-sheet-content" key={tab}>
          {tab === "lesson" && (
            <>
              <div className="at-sheet-meta">
                <span>
                  {t("subject")} · {t("grade")}
                </span>
                <span>
                  <Clock3 size={11} aria-hidden="true" />
                  {t("duration")}
                </span>
              </div>
              <h2>{t("title")}</h2>
              <p className="at-sheet-subtitle">{t("subtitle")}</p>
              <FractionDrawing />
              <div className="at-sheet-objective">
                <span className="at-micro">{t("objectiveLabel")}</span>
                <p>{t("objective")}</p>
              </div>
              <span className="at-micro at-plan-label">{t("planLabel")}</span>
              <ol className="at-plan-steps">
                {[5, 15, 20, 5].map((mins, index) => (
                  <li key={index}>
                    <span className="at-step-dot" />
                    <span>{t(`step${index + 1}`)}</span>
                    <small>
                      {mins} {t("mins")}
                    </small>
                  </li>
                ))}
              </ol>
            </>
          )}
          {tab === "quiz" && (
            <>
              <div className="at-sheet-meta">
                <span>
                  {t("subject")} · {t("grade")}
                </span>
                <span>01 / 01</span>
              </div>
              <h2>{t("quizTitle")}</h2>
              <p className="at-sheet-subtitle">{t("quizIntro")}</p>
              <FractionDrawing />
              <p className="at-quiz-question">{t("question")}</p>
              <div className="at-quiz-options">
                {["1/4", "2/4", "3/4"].map((option) => (
                  <button
                    type="button"
                    key={option}
                    aria-pressed={answer === option}
                    data-correct={answer === option && option === "2/4"}
                    onClick={() => setAnswer(option)}
                  >
                    {option}
                    {answer === option && option === "2/4" && (
                      <Check size={15} aria-hidden="true" />
                    )}
                  </button>
                ))}
              </div>
              <p className="at-quiz-feedback" role="status">
                {answer
                  ? answer === "2/4"
                    ? t("correct")
                    : t("incorrect")
                  : t("quizHint")}
              </p>
            </>
          )}
          {tab === "classroom" && (
            <>
              <div className="at-sheet-meta">
                <span>{t("register")}</span>
                <Users size={14} aria-hidden="true" />
              </div>
              <h2>{t("classTitle")}</h2>
              <p className="at-sheet-subtitle">{t("classSubtitle")}</p>
              <div className="at-class-lesson">
                <span className="at-micro">{t("classToday")}</span>
                <strong>{t("className")}</strong>
                <span>{t("classTime")}</span>
              </div>
              <div className="at-register-header">
                <span>{t("student")}</span>
                <span>{t("attendance")}</span>
              </div>
              <div className="at-register">
                {present.map((value, index) => (
                  <div key={index}>
                    <span className="at-student-avatar">0{index + 1}</span>
                    <span>
                      {t("initials")} {index + 1}
                    </span>
                    <button
                      type="button"
                      aria-label={`${t("initials")} ${index + 1}: ${value ? t("present") : t("absent")}`}
                      aria-pressed={value}
                      onClick={() =>
                        setPresent((values) =>
                          values.map((current, i) =>
                            i === index ? !current : current,
                          ),
                        )
                      }
                    >
                      {value ? <Check size={12} aria-hidden="true" /> : "—"}
                      {value ? t("present") : t("absent")}
                    </button>
                  </div>
                ))}
              </div>
              <p className="at-register-note">{t("registerNote")}</p>
            </>
          )}
        </div>
        <div className="at-sheet-footer">
          <CheckCheck size={14} aria-hidden="true" />
          <span>{tab === "classroom" ? t("example") : t("ready")}</span>
        </div>
      </div>
      <div className="at-desk-annotation" aria-hidden="true">
        <svg viewBox="0 0 88 56" fill="none">
          <path
            d="M5 5c10 38 34 35 72 37m-9-9 11 9-12 8"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
        <span>{t("note")}</span>
      </div>
      <div className="at-example-label">
        <span />
        {t("example")}
        <ArrowUpRight size={12} aria-hidden="true" />
      </div>
    </div>
  );
}

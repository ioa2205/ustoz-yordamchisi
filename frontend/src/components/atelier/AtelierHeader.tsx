"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ArrowUpRight, ChevronDown, Menu, Moon, Sun, X } from "lucide-react";
import { UstozMark } from "@/components/brand/UstozMark";
import { localeCookieName, locales, type AppLocale } from "@/i18n-config";
import { setBrowserCookie } from "@/lib/browser-cookie";
import { useUiStore } from "@/stores/ui-store";

const labels: Record<AppLocale, string> = {
  uz: "O‘zbekcha",
  ru: "Русский",
  en: "English",
};

export function AtelierBrand() {
  return (
    <Link href="/" className="at-brand" aria-label="Ustoz Yordamchisi">
      <UstozMark />
      <span>
        <b>ustoz</b>
        <small>yordamchisi</small>
      </span>
    </Link>
  );
}

export function AtelierHeader() {
  const t = useTranslations("atelier.nav");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [dark, setDark] = useState(false);
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () =>
      setDark(theme === "dark" || (theme === "system" && media.matches));
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [theme]);
  const links = [
    ["product", "#workspace"],
    ["how", "#how-it-works"],
    ["schools", "#schools"],
  ] as const;
  const language = (
    <label className="at-language">
      <span className="sr-only">{t("language")}</span>
      <select
        value={locale}
        onChange={(event) => {
          setBrowserCookie(localeCookieName, event.target.value);
          router.refresh();
        }}
      >
        {locales.map((item) => (
          <option key={item} value={item}>
            {labels[item]}
          </option>
        ))}
      </select>
      <ChevronDown size={12} aria-hidden="true" />
    </label>
  );
  return (
    <header className="at-header" id="top">
      <div className="at-header-inner at-container">
        <AtelierBrand />
        <nav className="at-nav-desktop" aria-label={t("label")}>
          {links.map(([key, href]) => (
            <a key={key} href={href}>
              {t(key)}
            </a>
          ))}
        </nav>
        <div className="at-header-actions">
          <div className="at-desktop-language">{language}</div>
          <button
            className="at-icon-button at-theme"
            type="button"
            onClick={() => setTheme(dark ? "light" : "dark")}
            aria-label={dark ? t("light") : t("dark")}
          >
            {dark ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <Link href="/login" className="at-login">
            {t("login")}
          </Link>
          <Link href="/register" className="at-button at-button-small">
            {t("start")}
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
          <button
            ref={menuButton}
            type="button"
            className="at-icon-button at-menu-button"
            aria-label={open ? t("close") : t("menu")}
            aria-controls="at-mobile-navigation"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>
      {open && (
        <nav
          id="at-mobile-navigation"
          className="at-mobile-nav"
          aria-label={t("label")}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setOpen(false);
              menuButton.current?.focus();
            }
          }}
        >
          {links.map(([key, href]) => (
            <a key={key} href={href} onClick={() => setOpen(false)}>
              {t(key)}
              <ArrowUpRight size={17} aria-hidden="true" />
            </a>
          ))}
          <a href="#questions" onClick={() => setOpen(false)}>
            {t("faq")}
            <ArrowUpRight size={17} aria-hidden="true" />
          </a>
          <div className="at-mobile-preferences">
            {language}
            <Link href="/login">{t("login")}</Link>
          </div>
        </nav>
      )}
    </header>
  );
}

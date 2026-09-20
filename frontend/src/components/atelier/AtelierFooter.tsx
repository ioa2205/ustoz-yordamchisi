"use client";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { AtelierBrand } from "./AtelierHeader";

export function AtelierFooter() {
  const t = useTranslations("atelier.footer");
  return (
    <footer className="at-footer">
      <div className="at-container">
        <div className="at-footer-top">
          <div>
            <AtelierBrand />
            <p>{t("description")}</p>
          </div>
          <nav aria-label={t("product")}>
            <span>{t("product")}</span>
            <Link href="/features">{t("features")}</Link>
            <Link href="/pricing">{t("pricing")}</Link>
          </nav>
          <nav aria-label={t("company")}>
            <span>{t("company")}</span>
            <Link href="/about">{t("about")}</Link>
            <Link href="/contact">{t("contact")}</Link>
          </nav>
          <a href="#top" className="at-back-top" aria-label={t("top")}>
            <ArrowUpRight size={24} />
          </a>
        </div>
        <div className="at-footer-bottom">
          <span>{t("copyright", { year: new Date().getFullYear() })}</span>
          <span>{t("note")}</span>
          <span className="at-footer-languages">O‘Z · RU · EN</span>
        </div>
      </div>
    </footer>
  );
}

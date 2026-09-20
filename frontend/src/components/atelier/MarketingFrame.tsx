"use client";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { LapisHeader } from "@/components/lapis/LapisHeader";
import { AtelierHeader } from "./AtelierHeader";
import { AtelierFooter } from "./AtelierFooter";

/** Homepage design pilot; other public routes retain their current presentation. */
export function MarketingFrame({
  children,
  legacyFooter,
}: {
  children: ReactNode;
  legacyFooter: ReactNode;
}) {
  const homepage = usePathname() === "/";
  const t = useTranslations("atelier.nav");
  return (
    <div className={homepage ? "atelier" : "lapis flex min-h-screen flex-col"}>
      <a href="#main" className="at-skip-link">
        {t("skip")}
      </a>
      {homepage ? <AtelierHeader /> : <LapisHeader />}
      <main id="main" tabIndex={-1} className="flex-1">
        {children}
      </main>
      {homepage ? <AtelierFooter /> : legacyFooter}
    </div>
  );
}

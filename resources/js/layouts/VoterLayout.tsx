import { Head, Link, usePage } from "@inertiajs/react";
import type { ReactNode } from "react";
import ChristmasLights from "../components/ChristmasLights";
import LanguageSelector from "../components/LanguageSelector";
import { SnowCap } from "../components/SnowEdge";
import { EventProvider, useEvent } from "../hooks/useEvent";
import { LocaleProvider, useLocale } from "../i18n/LocaleContext";
import { SEAL } from "../lib/asset";

function NavLink({ href, children }: { href: string; children: ReactNode }) {
  const { url } = usePage();
  const active = url.split("?")[0] === href;
  return (
    <Link
      href={href}
      className={active ? "active" : undefined}
      aria-current={active ? "page" : undefined}
    >
      {children}
    </Link>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const ev = useEvent();
  const { t } = useLocale();

  return (
    <div className="shell">
      <Head title={t("common.title")} />
      <header className="topbar">
        <Link href="/" className="brand">
          <img src={SEAL} alt="" width={28} height={28} />
          <span>{t("common.title")}</span>
        </Link>
        <div id="nominate-and-lang">
          <nav aria-label={t("aria.main")}>
            {ev.phase === "nominate" && (
              <NavLink href="/nominate">{t("nav.nominate")}</NavLink>
            )}
            {ev.phase === "vote" && (
              <NavLink href="/vote">{t("nav.vote")}</NavLink>
            )}
            {(ev.phase === "waiting" || ev.phase === "reveal") && (
              <NavLink href="/results">{t("nav.results")}</NavLink>
            )}
          </nav>
          <LanguageSelector />
          <ChristmasLights />
        </div>
      </header>
      <main id="main">
        {ev.loading ? (
          <p className="loading">{t("common.warmingUp")}</p>
        ) : ev.error ? (
          <div className="notice notice-error" role="alert">
            <p>{ev.error}</p>
          </div>
        ) : !ev.config ? (
          <div className="notice">
            <p>{t("home.setup")}</p>
          </div>
        ) : (
          children
        )}
      </main>
      <footer className="footer">
        <SnowCap />
        <p>{t("home.footer")}</p>
      </footer>
    </div>
  );
}

export default function VoterLayout({ children }: { children: ReactNode }) {
  return (
    <LocaleProvider>
      <EventProvider>
        <Shell>{children}</Shell>
      </EventProvider>
    </LocaleProvider>
  );
}

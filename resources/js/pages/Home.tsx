import { Link } from "@inertiajs/react";
import Countdown from "../components/Countdown";
import Snowfall from "../components/Snowfall";
import HeroLetter from "../components/HeroLetter";
import GiftBow from "../components/GiftBow";
import { SnowDrift } from "../components/SnowEdge";
import { useEvent } from "../hooks/useEvent";
import { useLocale } from "../i18n/LocaleContext";
import { nextMilestone, type Phase } from "../lib/phase";

const COPY: Record<
  Phase,
  { leadKey: string; cta?: { to: string; textKey: string } }
> = {
  before: { leadKey: "home.before.lead" },
  nominate: {
    leadKey: "home.nominate.lead",
    cta: { to: "/nominate", textKey: "home.nominate.cta" },
  },
  shortlisting: { leadKey: "home.shortlisting.lead" },
  vote: {
    leadKey: "home.vote.lead",
    cta: { to: "/vote", textKey: "home.vote.cta" },
  },
  waiting: { leadKey: "home.waiting.lead" },
  reveal: {
    leadKey: "home.reveal.lead",
    cta: { to: "/results", textKey: "home.reveal.cta" },
  },
};

const LETTER: Record<Phase, { kickerKey: string; lineKey: string }> = {
  before: {
    kickerKey: "letter.comingSoon.kicker",
    lineKey: "letter.comingSoon.line",
  },
  nominate: {
    kickerKey: "letter.nominate.kicker",
    lineKey: "letter.nominate.line",
  },
  shortlisting: {
    kickerKey: "letter.counting.kicker",
    lineKey: "letter.counting.line",
  },
  vote: { kickerKey: "letter.vote.kicker", lineKey: "letter.vote.line" },
  waiting: {
    kickerKey: "letter.waiting.kicker",
    lineKey: "letter.waiting.line",
  },
  reveal: { kickerKey: "letter.reveal.kicker", lineKey: "letter.reveal.line" },
};

export default function Home() {
  const { config, categories, phase, now } = useEvent();
  const { t } = useLocale();
  if (!config) return null;
  const next = nextMilestone(config, now);
  const copy = COPY[phase];

  return (
    <>
      <section className="hero">
        <Snowfall />
        <div className="hero-inner">
          <h1 className="hero-title">{t("common.title")}</h1>
          <p className="hero-subtitle">{t("common.subtitle")}</p>
          <p className="hero-lead">{t(copy.leadKey)}</p>
          {copy.cta && (
            <Link href={copy.cta.to} className="btn btn-festive btn-lg">
              {t(copy.cta.textKey)}
            </Link>
          )}
          {next && (
            <Countdown to={next.at} now={now} label={t(next.labelKey)} />
          )}
        </div>
        <HeroLetter
          to={copy.cta?.to ?? "/results"}
          kicker={t(LETTER[phase].kickerKey)}
          line={t(LETTER[phase].lineKey)}
          label={copy.cta ? t(copy.cta.textKey) : t("home.openResults")}
        />
        <SnowDrift />
      </section>

      {categories.length > 0 && (
        <section className="section">
          <h2 className="section-title">{t("home.nominations")}</h2>
          <ul className="cat-list">
            {categories.map((c, i) => (
              <li key={c.id} className={`cat-item gift gift-${i % 5}`}>
                <span className="gift-lid" aria-hidden="true" />
                <GiftBow />
                <div className="gift-tag">
                  <h3>{c.title}</h3>
                  {c.description && <p>{c.description}</p>}
                  <span className={`tag tag-${c.nomineeType}`}>
                    {t(
                      c.nomineeType === "teacher"
                        ? "home.forTeachers"
                        : "home.forStudents",
                    )}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="section how">
        <h2 className="section-title">{t("home.how")}</h2>
        <ol className="steps">
          <li>
            <h3>{t("home.nominateStep")}</h3>
            <p>{t("home.nominateText")}</p>
          </li>
          <li>
            <h3>{t("home.voteStep")}</h3>
            <p>{t("home.voteText")}</p>
          </li>
          <li>
            <h3>{t("home.revealStep")}</h3>
            <p>{t("home.revealText")}</p>
          </li>
        </ol>
      </section>
    </>
  );
}

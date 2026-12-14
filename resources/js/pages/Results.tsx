import { useEffect, useState } from "react";
import Countdown from "../components/Countdown";
import Envelope from "../components/Envelope";
import { useEvent } from "../hooks/useEvent";
import { loadResults } from "../lib/data";
import { useLocale } from "../i18n/LocaleContext";
import type { Results as ResultsDoc } from "../lib/types";

export default function Results() {
  const { config, phase, now } = useEvent();
  const { t } = useLocale();
  const [results, setResults] = useState<ResultsDoc | null>(null);
  const [loading, setLoading] = useState(false);
  const [opened, setOpened] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (phase !== "reveal") return;
    setLoading(true);
    loadResults()
      .then(setResults)
      .finally(() => setLoading(false));
  }, [phase]);

  if (!config) return null;

  if (phase !== "reveal") {
    return (
      <section className="page page-center">
        <h1 className="page-title">{t("results.sealed")}</h1>
        <p className="page-lead">{t("results.sealedLead")}</p>
        <Countdown
          to={new Date(config.revealAt)}
          now={now}
          label={t("countdown.opening")}
        />
      </section>
    );
  }

  if (loading) return <p className="loading">{t("results.loading")}</p>;

  if (!results) {
    return (
      <section className="page page-center">
        <h1 className="page-title">{t("results.coming")}</h1>
        <p className="page-lead">{t("results.comingLead")}</p>
      </section>
    );
  }

  const openAll = () =>
    setOpened(new Set(results.categories.map((c) => c.catId)));

  return (
    <section className="page">
      <h1 className="page-title">{t("results.goTo")}</h1>
      <p className="page-lead">{t("results.breakdown")}</p>
      {opened.size < results.categories.length && (
        <button type="button" className="btn btn-ghost" onClick={openAll}>
          {t("results.openAll")}
        </button>
      )}
      <div className="awards">
        {results.categories.map((c) => (
          <Envelope
            key={c.catId}
            result={c}
            people={results.people}
            open={opened.has(c.catId)}
            onOpen={() => setOpened((s) => new Set(s).add(c.catId))}
          />
        ))}
      </div>
    </section>
  );
}

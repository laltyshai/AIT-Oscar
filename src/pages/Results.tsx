import { useEffect, useState } from "react";
import Countdown from "../components/Countdown";
import Envelope from "../components/Envelope";
import { useEvent } from "../hooks/useEvent";
import { loadResults } from "../lib/data";
import type { Results as ResultsDoc } from "../lib/types";

export default function Results() {
  const { config, phase, now } = useEvent();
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
        <h1 className="page-title">The envelopes are sealed</h1>
        <p className="page-lead">
          Nobody can see the results here until the ceremony.
        </p>
        <Countdown to={config.revealAt.toDate()} now={now} label="Opening" />
      </section>
    );
  }

  if (loading) return <p className="loading">Fetching the envelopes…</p>;

  if (!results) {
    return (
      <section className="page page-center">
        <h1 className="page-title">Results coming soon</h1>
        <p className="page-lead">
          The organisers are about to hand over the envelopes. Refresh in a
          minute.
        </p>
      </section>
    );
  }

  const openAll = () =>
    setOpened(new Set(results.categories.map((c) => c.catId)));

  return (
    <section className="page">
      <h1 className="page-title">And the awards go to</h1>
      <p className="page-lead">
        Break each seal to reveal the winner and how the votes fell.
      </p>
      {opened.size < results.categories.length && (
        <button type="button" className="btn btn-ghost" onClick={openAll}>
          Open all envelopes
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

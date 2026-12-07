import { useEffect, useState } from "react";
import { useAdmin } from "./AdminApp";
import {
  loadPublished,
  publishResults,
  roundTally,
  unpublishResults,
  uniqueVoters,
} from "./adminData";
import { HBars } from "./charts";
import { formatWhen } from "../components/Countdown";
import { displayName } from "../lib/names";
import { percent, rank, winners } from "../lib/tally";
import type { Results } from "../lib/types";
import type { Timestamp } from "firebase/firestore";

export default function Publish() {
  const { config, categories, votes, people, peopleById, phase, refresh } =
    useAdmin();
  const [published, setPublished] = useState<
    (Results & { publishedAt?: Timestamp }) | null
  >(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    loadPublished().then(setPublished).catch(console.error);
  }, []);

  const active = categories.filter(
    (c) => !c.archived && c.shortlist.length > 0,
  );
  const votingOpen = phase === "vote";

  async function publish() {
    if (
      votingOpen &&
      !confirm(
        "Voting is still open. Publish a snapshot now? You can publish again after voting closes.",
      )
    )
      return;
    setBusy(true);
    setMsg(null);
    try {
      await publishResults(categories, votes, people);
      setPublished(await loadPublished());
      await refresh();
      setMsg(
        `Published. Everyone can see the results from ${config ? formatWhen(config.revealAt.toDate()) : "the reveal time"}.`,
      );
    } catch (e) {
      console.error(e);
      setMsg("Couldn't publish. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function unpublish() {
    if (
      !confirm(
        "Remove the published results? Voters will see 'Results coming soon' until you publish again.",
      )
    )
      return;
    setBusy(true);
    await unpublishResults();
    setPublished(null);
    setBusy(false);
  }

  return (
    <section className="admin-section">
      <h1>Results</h1>
      <p className="muted">
        Live round 2 count, visible only to organisers. Voters can't read any
        votes. They only see what you publish here, and only after{" "}
        {config ? formatWhen(config.revealAt.toDate()) : "the reveal time"}.
      </p>

      <div className="card stack">
        <p>
          <strong>{uniqueVoters(votes)}</strong> people voted in round 2.{" "}
          {published?.publishedAt ? (
            <>Last published {formatWhen(published.publishedAt.toDate())}.</>
          ) : (
            <span className="warn-line">Not published yet.</span>
          )}
        </p>
        <div className="inline">
          <button
            className="btn btn-primary"
            disabled={busy || active.length === 0}
            onClick={publish}
          >
            {published
              ? "Publish again with the latest votes"
              : "Publish results"}
          </button>
          {published && (
            <button
              className="btn btn-danger"
              disabled={busy}
              onClick={unpublish}
            >
              Unpublish
            </button>
          )}
        </div>
        {msg && <p className="save-ok">{msg}</p>}
      </div>

      <div className="admin-grid">
        {active.map((c) => {
          const t = roundTally(votes[c.id], peopleById, c.shortlist);
          const counts: Record<string, number> = {};
          for (const id of c.shortlist) counts[id] = t.counts[id] ?? 0;
          const win = winners(counts);
          return (
            <div key={c.id} className="card">
              <h2>{c.title}</h2>
              <p className="small muted">
                {t.total} votes
                {win.length > 1 &&
                  ", tie for first place: shown as joint winners"}
              </p>
              <HBars
                caption="Votes for each shortlisted nominee"
                unit="votes"
                data={rank(counts).map((r) => ({
                  label: displayName(
                    peopleById.get(r.id) ?? {
                      firstName: "Unknown",
                      lastName: "",
                    },
                  ),
                  note: `${percent(r.count, t.total)}%`,
                  value: r.count,
                  highlight: win.includes(r.id),
                }))}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}

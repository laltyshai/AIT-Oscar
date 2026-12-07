import { useState } from "react";
import { useAdmin } from "./AdminApp";
import {
  loadPeople,
  rebuildDirectory,
  roundTally,
  setStatus,
  updateCategory,
} from "./adminData";
import { displayName, yearLabel } from "../lib/names";
import { rank, suggestShortlist } from "../lib/tally";
import type { Category } from "../lib/types";

export default function Shortlist() {
  const { categories, phase } = useAdmin();
  const active = categories.filter((c) => !c.archived);
  return (
    <section className="admin-section">
      <h1>Shortlist</h1>
      <p className="muted">
        Round 1 results with merges applied. Pick who goes into the final vote,
        usually the top five. Before you do this, approve names and merge
        duplicates on the People page so the counts are right.
      </p>
      {phase === "nominate" && (
        <div className="notice">
          <p>Round 1 is still open, so these numbers will change.</p>
        </div>
      )}
      {(phase === "vote" || phase === "waiting" || phase === "reveal") && (
        <div className="notice notice-error">
          <p>
            Final voting has started. If you change a shortlist now, votes for
            anyone you remove stop counting.
          </p>
        </div>
      )}
      {active.map((c) => (
        <CategoryShortlist key={c.id} cat={c} />
      ))}
    </section>
  );
}

function CategoryShortlist({ cat }: { cat: Category }) {
  const { nominations, peopleById, refresh } = useAdmin();
  const t = roundTally(nominations[cat.id], peopleById);
  const ranked = rank(t.counts);
  const suggestion = suggestShortlist(t.counts, 5);
  const [chosen, setChosen] = useState<Set<string>>(
    new Set(cat.shortlist.length ? cat.shortlist : suggestion.ids),
  );
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const saved =
    cat.shortlist.length > 0 &&
    cat.shortlist.length === chosen.size &&
    cat.shortlist.every((id) => chosen.has(id));

  function toggle(id: string) {
    setChosen((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const ids = ranked.map((r) => r.id).filter((id) => chosen.has(id));
      // Shortlisted people must be visible to voters, so approve any still waiting.
      const waiting = ids.filter(
        (id) => peopleById.get(id)?.status !== "approved",
      );
      if (waiting.length) await setStatus(waiting, "approved");
      await updateCategory(cat.id, { shortlist: ids });
      await rebuildDirectory(await loadPeople());
      await refresh();
      setMsg("Shortlist saved.");
    } catch (e) {
      console.error(e);
      setMsg("Couldn't save the shortlist. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card stack">
      <div className="row">
        <div className="row-main">
          <h2>{cat.title}</h2>
          <p className="small muted">
            {t.total} counted nominations
            {t.ignored > 0 && `, ${t.ignored} ignored (hidden names)`}
          </p>
        </div>
        <span className={`tag ${saved ? "tag-ok" : ""}`}>
          {saved ? `Shortlist of ${cat.shortlist.length} saved` : "Not saved"}
        </span>
      </div>

      {suggestion.tiedAtCutoff.length > 0 && (
        <p className="warn-line">
          Tie at fifth place:{" "}
          {suggestion.tiedAtCutoff
            .map((id) => displayName(peopleById.get(id)!))
            .join(", ")}
          . Decide whether to include all of them or break the tie.
        </p>
      )}

      {ranked.length === 0 ? (
        <p className="muted">No nominations yet.</p>
      ) : (
        <ol className="rank-list">
          {ranked.map((r) => {
            const p = peopleById.get(r.id)!;
            return (
              <li key={r.id}>
                <label className="rank-item">
                  <input
                    type="checkbox"
                    checked={chosen.has(r.id)}
                    onChange={() => toggle(r.id)}
                  />
                  <span className="rank-place">{r.rank}</span>
                  <span className="rank-name">
                    {displayName(p)}{" "}
                    <span className="muted small">{yearLabel(p.year)}</span>
                    {p.status === "pending" && (
                      <span className="tag">waiting</span>
                    )}
                  </span>
                  <span className="rank-count">{r.count}</span>
                </label>
              </li>
            );
          })}
        </ol>
      )}

      <div className="inline">
        <button
          className="btn btn-primary"
          disabled={busy || chosen.size === 0}
          onClick={save}
        >
          Save shortlist ({chosen.size})
        </button>
        <button
          className="btn btn-quiet"
          onClick={() =>
            setChosen(new Set([...suggestion.ids, ...suggestion.tiedAtCutoff]))
          }
        >
          Use top 5
        </button>
        {msg && <span className="save-ok">{msg}</span>}
      </div>
    </div>
  );
}

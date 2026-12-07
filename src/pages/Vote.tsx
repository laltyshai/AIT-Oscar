import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { formatWhen } from "../components/Countdown";
import GiftPanel from "../components/GiftPanel";
import { useEvent } from "../hooks/useEvent";
import { clearPick, loadMyPicks, saveVote } from "../lib/data";
import { ensureVoter } from "../lib/firebase";
import { displayName, yearLabel } from "../lib/names";
import type { Category, DirectoryEntry } from "../lib/types";

export default function Vote() {
  const { config, categories, directory, phase } = useEvent();
  const [uid, setUid] = useState<string | null>(null);
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const byId = useMemo(
    () => new Map(directory.map((p) => [p.id, p])),
    [directory],
  );
  const ready = categories.filter((c) => c.shortlist.length > 0);

  useEffect(() => {
    if (phase !== "vote") return;
    let alive = true;
    (async () => {
      try {
        const user = await ensureVoter();
        const raw = await loadMyPicks(user.uid, "votes", ready);
        if (!alive) return;
        setUid(user.uid);
        setPicks(raw);
      } catch (e) {
        console.error(e);
        if (alive)
          setError(
            "We couldn't load your ballot. Reload the page to try again.",
          );
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [phase, categories]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!config) return null;
  if (phase !== "vote") {
    const before =
      phase === "before" || phase === "nominate" || phase === "shortlisting";
    return (
      <section className="page">
        <h1 className="page-title">Final vote</h1>
        <div className="notice">
          <p>
            {before
              ? `Final voting opens ${formatWhen(config.voteOpensAt.toDate())}.`
              : `Final voting closed ${formatWhen(config.voteClosesAt.toDate())}. The envelopes open ${formatWhen(config.revealAt.toDate())}.`}
          </p>
          <Link to="/" className="btn btn-ghost">
            Back to the start
          </Link>
        </div>
      </section>
    );
  }

  const done = ready.filter((c) => picks[c.id]).length;

  return (
    <section className="page">
      <h1 className="page-title">Round two: pick the winners</h1>
      <p className="page-lead">
        One vote per nomination. Your choice saves as soon as you tap it, and
        you can change it until {formatWhen(config.voteClosesAt.toDate())}.
      </p>
      <p className="progress" aria-live="polite">
        <span
          className="progress-bar"
          style={{
            ["--p" as string]: `${(done / Math.max(ready.length, 1)) * 100}%`,
          }}
        />
        {done} of {ready.length} voted
      </p>
      {error && (
        <div className="notice notice-error" role="alert">
          <p>{error}</p>
        </div>
      )}
      {loading ? (
        <p className="loading">Finding your ballot…</p>
      ) : (
        uid && (
          <ol className="ballot">
            {ready.map((c, i) => (
              <CategoryVote
                key={c.id}
                index={i}
                uid={uid}
                cat={c}
                byId={byId}
                current={picks[c.id] ?? null}
                onSaved={(pid) =>
                  setPicks((s) => {
                    const n = { ...s };
                    if (pid) n[c.id] = pid;
                    else delete n[c.id];
                    return n;
                  })
                }
              />
            ))}
          </ol>
        )
      )}
      {!loading && done === ready.length && ready.length > 0 && (
        <div className="notice notice-ok">
          <p>
            That's every nomination. Thank you for voting! The envelopes open{" "}
            {formatWhen(config.revealAt.toDate())}.
          </p>
        </div>
      )}
    </section>
  );
}

function CategoryVote({
  index,
  uid,
  cat,
  byId,
  current,
  onSaved,
}: {
  index: number;
  uid: string;
  cat: Category;
  byId: Map<string, DirectoryEntry>;
  current: string | null;
  onSaved: (pid: string | null) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function choose(pid: string | null) {
    setBusy(true);
    setErr(null);
    const prev = current;
    onSaved(pid); // optimistic
    try {
      if (pid) await saveVote(uid, cat.id, pid);
      else await clearPick(uid, cat.id, "votes");
    } catch (e) {
      console.error(e);
      onSaved(prev);
      setErr("Your vote didn't save. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <GiftPanel index={index} filled={!!current}>
      <fieldset className="vote-set" disabled={busy}>
        <legend className="panel-head">
          <span className="panel-title">{cat.title}</span>
          {cat.description && (
            <span className="panel-desc">{cat.description}</span>
          )}
        </legend>
        <div className="tiles">
          {cat.shortlist.map((pid) => {
            const p = byId.get(pid);
            const name = p ? displayName(p) : "Nominee";
            return (
              <label
                key={pid}
                className={`tile ${current === pid ? "is-on" : ""}`}
              >
                <input
                  type="radio"
                  name={`vote-${cat.id}`}
                  value={pid}
                  checked={current === pid}
                  onChange={() => choose(pid)}
                />
                <span className="tile-initial" aria-hidden="true">
                  {name[0]}
                </span>
                <span className="tile-name">{name}</span>
                <span className="tile-meta">{p ? yearLabel(p.year) : ""}</span>
              </label>
            );
          })}
        </div>
        {current && (
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => choose(null)}
          >
            Clear my vote
          </button>
        )}
      </fieldset>
      {err && (
        <p className="field-error" role="alert">
          {err}
        </p>
      )}
    </GiftPanel>
  );
}

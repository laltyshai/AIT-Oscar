import { useEffect, useMemo, useState } from "react";
import { Link } from "@inertiajs/react";
import { useFormat } from "../i18n/format";
import { useLocale } from "../i18n/LocaleContext";
import GiftPanel from "../components/GiftPanel";
import { useEvent } from "../hooks/useEvent";
import { clearPick, loadMyPicks, saveVote } from "../lib/data";
import { displayName } from "../lib/names";
import type { Category, DirectoryEntry } from "../lib/types";

export default function Vote() {
  const { config, categories, directory, phase } = useEvent();
  const { t } = useLocale();
  const { formatWhen } = useFormat();
  const [ready, setReady] = useState(false);
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const byId = useMemo(
    () => new Map(directory.map((p) => [p.id, p])),
    [directory],
  );
  const shortlisted = categories.filter((c) => c.shortlist.length > 0);

  useEffect(() => {
    if (phase !== "vote") return;
    let alive = true;
    (async () => {
      try {
        const mine = await loadMyPicks("votes");
        if (!alive) return;
        setReady(true);
        setPicks(mine.picks);
      } catch (e) {
        console.error(e);
        if (alive) setError(t("nominate.loadError"));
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
        <h1 className="page-title">{t("vote.title")}</h1>
        <div className="notice">
          <p>
            {before
              ? t("vote.opens", {
                  date: formatWhen(new Date(config.voteOpensAt)),
                })
              : t("vote.closed", {
                  date: formatWhen(new Date(config.voteClosesAt)),
                  date2: formatWhen(new Date(config.revealAt)),
                })}
          </p>
          <Link href="/" className="btn btn-ghost">
            {t("nominate.back")}
          </Link>
        </div>
      </section>
    );
  }

  const done = shortlisted.filter((c) => picks[c.id]).length;

  return (
    <section className="page">
      <h1 className="page-title">{t("vote.roundTitle")}</h1>
      <p className="page-lead">
        {t("vote.lead", { date: formatWhen(new Date(config.voteClosesAt)) })}
      </p>
      <p className="progress" aria-live="polite">
        <span
          className="progress-bar"
          style={{
            ["--p" as string]: `${(done / Math.max(shortlisted.length, 1)) * 100}%`,
          }}
        />
        {t("vote.progress", {
          done: String(done),
          total: String(shortlisted.length),
        })}
      </p>
      {error && (
        <div className="notice notice-error" role="alert">
          <p>{error}</p>
        </div>
      )}
      {loading ? (
        <p className="loading">{t("vote.loading")}</p>
      ) : (
        ready && (
          <ol className="ballot">
            {shortlisted.map((c, i) => (
              <CategoryVote
                key={c.id}
                index={i}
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
      {!loading && done === shortlisted.length && shortlisted.length > 0 && (
        <div className="notice notice-ok">
          <p>
            {t("vote.complete", {
              date: formatWhen(new Date(config.revealAt)),
            })}
          </p>
        </div>
      )}
    </section>
  );
}

function CategoryVote({
  index,
  cat,
  byId,
  current,
  onSaved,
}: {
  index: number;
  cat: Category;
  byId: Map<string, DirectoryEntry>;
  current: string | null;
  onSaved: (pid: string | null) => void;
}) {
  const { t } = useLocale();
  const { yearLabel } = useFormat();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function choose(pid: string | null) {
    setBusy(true);
    setErr(null);
    const prev = current;
    onSaved(pid); // optimistic
    try {
      if (pid) await saveVote(cat.id, pid);
      else await clearPick(cat.id, "votes");
    } catch (e) {
      console.error(e);
      onSaved(prev);
      setErr(t("vote.saveError"));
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
            const name = p ? displayName(p) : t("vote.nominee");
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
            {t("button.clearVote")}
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

import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import NameInput from "../components/NameInput";
import GiftPanel from "../components/GiftPanel";
import { formatWhen } from "../components/Countdown";
import { useEvent } from "../hooks/useEvent";
import {
  clearPick,
  loadMyPicks,
  loadOwnPerson,
  saveNomination,
  type NewPerson,
} from "../lib/data";
import { ensureVoter } from "../lib/firebase";
import { displayName, tidyName, yearLabel } from "../lib/names";
import type { Category, DirectoryEntry, PersonStatus } from "../lib/types";

type Shown = DirectoryEntry & { status: PersonStatus };

export default function Nominate() {
  const { config, categories, directory, aliases, phase } = useEvent();
  const [uid, setUid] = useState<string | null>(null);
  const [picks, setPicks] = useState<Record<string, Shown | null>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [own, setOwn] = useState<Shown[]>([]);

  const byId = useMemo(
    () => new Map(directory.map((p) => [p.id, p])),
    [directory],
  );

  useEffect(() => {
    if (phase !== "nominate") return;
    let alive = true;
    (async () => {
      try {
        const user = await ensureVoter();
        const raw = await loadMyPicks(user.uid, "nominations", categories);
        const shown: Record<string, Shown | null> = {};
        const mine: Shown[] = [];
        for (const [catId, pid] of Object.entries(raw)) {
          const id = aliases[pid] ?? pid;
          const fromDir = byId.get(id);
          if (fromDir) shown[catId] = { ...fromDir, status: "approved" };
          else {
            const p = await loadOwnPerson(pid);
            shown[catId] = p;
            if (p && p.status === "pending") mine.push(p);
          }
        }
        if (!alive) return;
        setUid(user.uid);
        setPicks(shown);
        setOwn(mine);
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
  }, [phase, categories, aliases, byId]);

  if (!config) return null;
  if (phase !== "nominate") {
    return (
      <section className="page">
        <h1 className="page-title">Nominations</h1>
        <div className="notice">
          {phase === "before" ? (
            <p>
              Nominations open {formatWhen(config.nominateOpensAt.toDate())}.
            </p>
          ) : (
            <p>
              Nominations closed {formatWhen(config.nominateClosesAt.toDate())}.
              Thank you to everyone who took part.
            </p>
          )}
          <Link to="/" className="btn btn-ghost">
            Back to the start
          </Link>
        </div>
      </section>
    );
  }

  const filled = categories.filter((c) => picks[c.id]).length;
  const people = [...directory, ...own];

  return (
    <section className="page">
      <h1 className="page-title">Round one: nominations</h1>
      <p className="page-lead">
        Write in one person per nomination. You can skip any you're unsure about
        and change your picks until{" "}
        {formatWhen(config.nominateClosesAt.toDate())}.
      </p>
      <p className="progress" aria-live="polite">
        <span
          className="progress-bar"
          style={{
            ["--p" as string]: `${(filled / Math.max(categories.length, 1)) * 100}%`,
          }}
        />
        {filled} of {categories.length} filled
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
            {categories.map((c, i) => (
              <CategoryNomination
                key={c.id}
                index={i}
                uid={uid}
                cat={c}
                current={picks[c.id] ?? null}
                people={people}
                onSaved={(p) => {
                  setPicks((s) => ({ ...s, [c.id]: p }));
                  if (p && p.status === "pending")
                    setOwn((o) => [...o.filter((x) => x.id !== p.id), p]);
                }}
              />
            ))}
          </ol>
        )
      )}
      {!loading && filled > 0 && (
        <div className="notice notice-ok">
          <p>
            Your nominations are saved automatically. Come back for the final
            vote on {formatWhen(config.voteOpensAt.toDate())}.
          </p>
        </div>
      )}
    </section>
  );
}

function CategoryNomination({
  index,
  uid,
  cat,
  current,
  people,
  onSaved,
}: {
  index: number;
  uid: string;
  cat: Category;
  current: Shown | null;
  people: DirectoryEntry[];
  onSaved: (p: Shown | null) => void;
}) {
  const [editing, setEditing] = useState(!current);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(
    null,
  );

  async function run(fn: () => Promise<Shown | null>, ok: string) {
    setBusy(true);
    setMsg(null);
    try {
      const p = await fn();
      onSaved(p);
      setEditing(!p);
      setMsg({ kind: "ok", text: ok });
    } catch (e) {
      console.error(e);
      const text =
        e instanceof Error && e.message.startsWith("You've")
          ? e.message
          : "That didn't save. Check your connection and try again.";
      setMsg({ kind: "err", text });
    } finally {
      setBusy(false);
    }
  }

  const pickExisting = (p: DirectoryEntry) =>
    run(
      async () => {
        await saveNomination(uid, cat.id, { existingId: p.id }, current?.id);
        return { ...p, status: "approved" as const };
      },
      `Saved: ${displayName(p)}.`,
    );

  const addNew = (np: NewPerson) =>
    run(
      async () => {
        const id = await saveNomination(
          uid,
          cat.id,
          { newPerson: np },
          current?.id,
        );
        return {
          id,
          ...np,
          firstName: tidyName(np.firstName),
          lastName: tidyName(np.lastName),
          status: "pending" as const,
        };
      },
      `Saved: ${tidyName(`${np.firstName} ${np.lastName}`)}.`,
    );

  const remove = () =>
    run(async () => {
      await clearPick(uid, cat.id, "nominations");
      return null;
    }, "Removed. You can leave this one empty.");

  const hidden = current?.status === "hidden";

  return (
    <GiftPanel index={index} filled={!!current && !editing}>
      <div className="panel-head">
        <h2 className="panel-title">{cat.title}</h2>
        {cat.description && <p className="panel-desc">{cat.description}</p>}
      </div>

      {current && !editing ? (
        <div className="chosen">
          <div>
            <p className="chosen-name">{displayName(current)}</p>
            <p className="chosen-meta">{yearLabel(current.year)}</p>
            {current.status === "pending" && (
              <p className="hint">
                New name: it counts now and appears for others once the
                organisers check it.
              </p>
            )}
            {hidden && (
              <p className="field-error">
                The organisers removed this name. Please choose someone else.
              </p>
            )}
          </div>
          <div className="chosen-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setEditing(true)}
              disabled={busy}
            >
              Change
            </button>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={remove}
              disabled={busy}
            >
              Remove
            </button>
          </div>
        </div>
      ) : (
        <NameInput
          role={cat.nomineeType}
          people={people}
          disabled={busy}
          onPickExisting={pickExisting}
          onAddNew={addNew}
          onCancel={current ? () => setEditing(false) : undefined}
        />
      )}

      {msg && (
        <p
          className={msg.kind === "ok" ? "save-ok" : "field-error"}
          role={msg.kind === "err" ? "alert" : "status"}
        >
          {msg.text}
        </p>
      )}
    </GiftPanel>
  );
}

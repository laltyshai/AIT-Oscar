import { useEffect, useMemo, useState } from "react";
import { Link } from "@inertiajs/react";
import NameInput from "../components/NameInput";
import GiftPanel from "../components/GiftPanel";
import { useFormat } from "../i18n/format";
import { useLocale } from "../i18n/LocaleContext";
import { useEvent } from "../hooks/useEvent";
import {
  clearPick,
  loadMyPicks,
  saveNomination,
  type NewPerson,
} from "../lib/data";
import { displayName, tidyName } from "../lib/names";
import type { Category, DirectoryEntry, PersonStatus } from "../lib/types";

type Shown = DirectoryEntry & { status: PersonStatus };

export default function Nominate() {
  const { config, categories, directory, aliases, phase } = useEvent();
  const { t } = useLocale();
  const { formatWhen } = useFormat();
  const [ready, setReady] = useState(false);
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
        const mineRaw = await loadMyPicks("nominations");
        const shown: Record<string, Shown | null> = {};
        const mine: Shown[] = [];
        for (const [catId, pid] of Object.entries(mineRaw.picks)) {
          const id = aliases[pid] ?? pid;
          const fromDir = byId.get(id);
          if (fromDir) shown[catId] = { ...fromDir, status: "approved" };
          else {
            const p = mineRaw.own[pid] ?? null;
            shown[catId] = p;
            if (p && p.status === "pending") mine.push(p);
          }
        }
        if (!alive) return;
        setReady(true);
        setPicks(shown);
        setOwn(mine);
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
  }, [phase, categories, aliases, byId]);

  if (!config) return null;
  if (phase !== "nominate") {
    return (
      <section className="page">
        <h1 className="page-title">{t("nominate.title")}</h1>
        <div className="notice">
          {phase === "before" ? (
            <p>
              {t("nominate.open", {
                date: formatWhen(new Date(config.nominateOpensAt)),
              })}
            </p>
          ) : (
            <p>
              {t("nominate.closed", {
                date: formatWhen(new Date(config.nominateClosesAt)),
              })}
            </p>
          )}
          <Link href="/" className="btn btn-ghost">
            {t("nominate.back")}
          </Link>
        </div>
      </section>
    );
  }

  const filled = categories.filter((c) => picks[c.id]).length;
  const people = [...directory, ...own];

  return (
    <section className="page">
      <h1 className="page-title">{t("nominate.roundTitle")}</h1>
      <p className="page-lead">
        {t("nominate.lead", {
          date: formatWhen(new Date(config.nominateClosesAt)),
        })}
      </p>
      <p className="progress" aria-live="polite">
        <span
          className="progress-bar"
          style={{
            ["--p" as string]: `${(filled / Math.max(categories.length, 1)) * 100}%`,
          }}
        />
        {t("nominate.progress", {
          filled: String(filled),
          total: String(categories.length),
        })}
      </p>
      {error && (
        <div className="notice notice-error" role="alert">
          <p>{error}</p>
        </div>
      )}
      {loading ? (
        <p className="loading">{t("nominate.loading")}</p>
      ) : (
        ready && (
          <ol className="ballot">
            {categories.map((c, i) => (
              <CategoryNomination
                key={c.id}
                index={i}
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
            {t("nominate.saved", {
              date: formatWhen(new Date(config.voteOpensAt)),
            })}
          </p>
        </div>
      )}
    </section>
  );
}

function CategoryNomination({
  index,
  cat,
  current,
  people,
  onSaved,
}: {
  index: number;
  cat: Category;
  current: Shown | null;
  people: DirectoryEntry[];
  onSaved: (p: Shown | null) => void;
}) {
  const { t } = useLocale();
  const { yearLabel } = useFormat();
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
          ? t("nominate.maxNames")
          : t("nominate.saveError");
      setMsg({ kind: "err", text });
    } finally {
      setBusy(false);
    }
  }

  const pickExisting = (p: DirectoryEntry) =>
    run(
      async () => {
        await saveNomination(cat.id, { existingId: p.id });
        return { ...p, status: "approved" as const };
      },
      t("nominate.savedName", { name: displayName(p) }),
    );

  const addNew = (np: NewPerson) =>
    run(
      async () => {
        const id = await saveNomination(cat.id, { newPerson: np });
        return {
          id,
          ...np,
          firstName: tidyName(np.firstName),
          lastName: tidyName(np.lastName),
          status: "pending" as const,
        };
      },
      t("nominate.savedName", {
        name: tidyName(`${np.firstName} ${np.lastName}`),
      }),
    );

  const remove = () =>
    run(async () => {
      await clearPick(cat.id, "nominations");
      return null;
    }, t("nominate.removed"));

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
              <p className="hint">{t("nominate.newName")}</p>
            )}
            {hidden && (
              <p className="field-error">{t("nominate.hiddenName")}</p>
            )}
          </div>
          <div className="chosen-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setEditing(true)}
              disabled={busy}
            >
              {t("button.change")}
            </button>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={remove}
              disabled={busy}
            >
              {t("button.remove")}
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

import { useMemo, useState } from "react";
import { useAdmin } from "./AdminApp";
import {
  adminMessage,
  editPerson,
  mergePeople,
  setStatus,
  unmerge,
} from "./adminData";
import { displayName, duplicateGroups, normalizeName } from "../lib/names";
import { ruPlural, useFormat } from "../i18n/format";
import type { Person, PersonStatus } from "../lib/types";

type Filter = PersonStatus | "merged" | "duplicates";

const TAB_LABEL: Record<Filter, string> = {
  pending: "Ждут",
  approved: "Одобрены",
  duplicates: "Дубликаты",
  merged: "Объединены",
  hidden: "Скрыты",
};

const STATUS_LABEL: Record<PersonStatus, string> = {
  pending: "ждёт",
  approved: "одобрен",
  hidden: "скрыт",
};

export default function People() {
  const { people, peopleById, nominations, refresh } = useAdmin();
  const [filter, setFilter] = useState<Filter>("pending");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Direct Round 1 mentions per person id (before following merges).
  const mentions = useMemo(() => {
    const m = new Map<string, number>();
    for (const list of Object.values(nominations))
      for (const p of list) m.set(p.personId, (m.get(p.personId) ?? 0) + 1);
    return m;
  }, [nominations]);

  async function act(fn: () => Promise<void>) {
    setBusy(true);
    setErr(null);
    try {
      await fn();
      await refresh();
    } catch (e) {
      console.error(e);
      setErr(adminMessage(e, "Изменение не сохранилось. Попробуйте ещё раз."));
    } finally {
      setBusy(false);
    }
  }

  const live = people.filter((p) => !p.mergedInto && p.status !== "hidden");
  const groups = duplicateGroups(live);
  const counts: Record<Filter, number> = {
    pending: people.filter((p) => p.status === "pending" && !p.mergedInto)
      .length,
    approved: people.filter((p) => p.status === "approved" && !p.mergedInto)
      .length,
    hidden: people.filter((p) => p.status === "hidden" && !p.mergedInto).length,
    merged: people.filter((p) => p.mergedInto).length,
    duplicates: groups.length,
  };

  const q = normalizeName(query);
  const list = people
    .filter((p) =>
      filter === "merged"
        ? !!p.mergedInto
        : !p.mergedInto && p.status === filter,
    )
    .filter((p) => !q || normalizeName(displayName(p)).includes(q))
    .sort(
      (a, b) =>
        (mentions.get(b.id) ?? 0) - (mentions.get(a.id) ?? 0) ||
        a.firstName.localeCompare(b.firstName),
    );

  const mergeTargets = (p: Person) =>
    live
      .filter((t) => t.id !== p.id && t.role === p.role)
      .sort((a, b) => displayName(a).localeCompare(displayName(b)));

  return (
    <section className="admin-section">
      <h1>Люди</h1>
      <p className="muted">
        Новые имена учитываются сразу, но появляются в подсказках у других
        участников только после одобрения. Объединяйте разные написания одного
        человека, чтобы их голоса складывались. Скрытые имена не учитываются.
      </p>

      <div className="tabs" role="tablist">
        {(
          ["pending", "approved", "duplicates", "merged", "hidden"] as Filter[]
        ).map((f) => (
          <button
            key={f}
            role="tab"
            aria-selected={filter === f}
            className={`tab ${filter === f ? "is-on" : ""}`}
            onClick={() => setFilter(f)}
          >
            {TAB_LABEL[f]}{" "}
            <span className="badge badge-quiet">{counts[f]}</span>
          </button>
        ))}
      </div>

      {err && (
        <p className="field-error" role="alert">
          {err}
        </p>
      )}

      {filter === "duplicates" ? (
        groups.length === 0 ? (
          <p className="muted">Похожих дубликатов не найдено.</p>
        ) : (
          <ul className="admin-list">
            {groups.map((g) => (
              <DuplicateGroup
                key={g.map((p) => p.id).join()}
                group={g}
                mentions={mentions}
                busy={busy}
                onMerge={(ids, t) => act(() => mergePeople(ids, t))}
              />
            ))}
          </ul>
        )
      ) : (
        <>
          <div className="inline toolbar">
            <input
              type="text"
              placeholder="Поиск по именам"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Поиск по именам"
            />
            {filter === "pending" && list.length > 0 && (
              <button
                className="btn btn-primary"
                disabled={busy}
                onClick={() =>
                  act(() =>
                    setStatus(
                      list.map((p) => p.id),
                      "approved",
                    ),
                  )
                }
              >
                Одобрить всех ({list.length})
              </button>
            )}
          </div>
          {list.length === 0 ? (
            <p className="muted">Здесь пусто.</p>
          ) : (
            <ul className="admin-list">
              {list.map((p) => (
                <PersonRow
                  key={p.id}
                  p={p}
                  mentions={mentions.get(p.id) ?? 0}
                  mergedName={
                    p.mergedInto
                      ? displayName(
                          peopleById.get(p.mergedInto) ?? {
                            firstName: "?",
                            lastName: "",
                          },
                        )
                      : null
                  }
                  targets={mergeTargets(p)}
                  busy={busy}
                  onStatus={(s) => act(() => setStatus([p.id], s))}
                  onEdit={(patch) => act(() => editPerson(p, patch))}
                  onMerge={(t) => act(() => mergePeople([p.id], t))}
                  onUnmerge={() => act(() => unmerge(p.id))}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function PersonRow({
  p,
  mentions,
  mergedName,
  targets,
  busy,
  onStatus,
  onEdit,
  onMerge,
  onUnmerge,
}: {
  p: Person;
  mentions: number;
  mergedName: string | null;
  targets: Person[];
  busy: boolean;
  onStatus: (s: PersonStatus) => void;
  onEdit: (patch: {
    firstName: string;
    lastName: string;
    year: number | null;
  }) => void;
  onMerge: (targetId: string) => void;
  onUnmerge: () => void;
}) {
  const { yearLabel } = useFormat();
  const [mode, setMode] = useState<"view" | "edit" | "merge">("view");
  const [first, setFirst] = useState(p.firstName);
  const [last, setLast] = useState(p.lastName ?? "");
  const [year, setYear] = useState<number | null>(p.year);
  const [target, setTarget] = useState("");

  return (
    <li className="card row">
      <div className="row-main">
        <h3>{displayName(p)}</h3>
        <p className="small muted">
          {yearLabel(p.year)}, номинировали {mentions}{" "}
          {ruPlural(mentions, "раз", "раза", "раз")}
          {mergedName && `, объединено с «${mergedName}»`}
        </p>

        {mode === "edit" && (
          <div className="inline wrap edit-row">
            <input
              type="text"
              value={first}
              onChange={(e) => setFirst(e.target.value)}
              aria-label="Имя"
            />
            <input
              type="text"
              value={last}
              onChange={(e) => setLast(e.target.value)}
              aria-label="Фамилия"
              placeholder="Фамилия"
            />
            {p.role === "student" && (
              <select
                value={year ?? 1}
                onChange={(e) => setYear(Number(e.target.value))}
                aria-label="Курс"
              >
                {[1, 2, 3, 4].map((y) => (
                  <option key={y} value={y}>
                    {yearLabel(y)}
                  </option>
                ))}
              </select>
            )}
            <button
              className="btn btn-primary"
              disabled={busy || !first.trim()}
              onClick={() => {
                onEdit({ firstName: first, lastName: last, year });
                setMode("view");
              }}
            >
              Сохранить
            </button>
            <button className="btn btn-quiet" onClick={() => setMode("view")}>
              Cancel
            </button>
          </div>
        )}

        {mode === "merge" && (
          <div className="inline wrap edit-row">
            <select
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              aria-label="Объединить с"
            >
              <option value="">Выберите, кто это…</option>
              {targets.map((t) => (
                <option key={t.id} value={t.id}>
                  {displayName(t)}, {yearLabel(t.year)}
                  {t.status === "pending" ? " (ждёт)" : ""}
                </option>
              ))}
            </select>
            <button
              className="btn btn-primary"
              disabled={busy || !target}
              onClick={() => {
                onMerge(target);
                setMode("view");
              }}
            >
              Объединить
            </button>
            <button className="btn btn-quiet" onClick={() => setMode("view")}>
              Cancel
            </button>
          </div>
        )}
      </div>

      {mode === "view" && (
        <div className="row-actions">
          {p.mergedInto ? (
            <button
              className="btn btn-ghost"
              disabled={busy}
              onClick={onUnmerge}
            >
              Отменить объединение
            </button>
          ) : (
            <>
              {p.status !== "approved" && (
                <button
                  className="btn btn-primary"
                  disabled={busy}
                  onClick={() => onStatus("approved")}
                >
                  Одобрить
                </button>
              )}
              <button
                className="btn btn-ghost"
                disabled={busy}
                onClick={() => setMode("edit")}
              >
                Исправить написание
              </button>
              <button
                className="btn btn-ghost"
                disabled={busy}
                onClick={() => setMode("merge")}
              >
                Это тот же…
              </button>
              {p.status !== "hidden" ? (
                <button
                  className="btn btn-danger"
                  disabled={busy}
                  onClick={() => onStatus("hidden")}
                >
                  Скрыть
                </button>
              ) : (
                <button
                  className="btn btn-ghost"
                  disabled={busy}
                  onClick={() => onStatus("pending")}
                >
                  Вернуть
                </button>
              )}
            </>
          )}
        </div>
      )}
    </li>
  );
}

function DuplicateGroup({
  group,
  mentions,
  busy,
  onMerge,
}: {
  group: Person[];
  mentions: Map<string, number>;
  busy: boolean;
  onMerge: (ids: string[], targetId: string) => void;
}) {
  const { yearLabel } = useFormat();
  // Suggest keeping the most complete, most-mentioned entry.
  const best = [...group].sort(
    (a, b) =>
      Number(b.status === "approved") - Number(a.status === "approved") ||
      (b.lastName?.length ?? 0) - (a.lastName?.length ?? 0) ||
      (mentions.get(b.id) ?? 0) - (mentions.get(a.id) ?? 0),
  )[0];
  const [keep, setKeep] = useState(best.id);
  return (
    <li className="card">
      <fieldset className="dup">
        <legend className="field-label">Какое написание оставить?</legend>
        {group.map((p) => (
          <label key={p.id} className="dup-option">
            <input
              type="radio"
              checked={keep === p.id}
              onChange={() => setKeep(p.id)}
            />
            <span>
              <strong>{displayName(p)}</strong>{" "}
              <span className="muted small">
                {yearLabel(p.year)}, упоминаний: {mentions.get(p.id) ?? 0},{" "}
                {STATUS_LABEL[p.status]}
              </span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="inline">
        <button
          className="btn btn-primary"
          disabled={busy}
          onClick={() =>
            onMerge(
              group.map((p) => p.id),
              keep,
            )
          }
        >
          Объединить {group.length} в одно
        </button>
      </div>
    </li>
  );
}

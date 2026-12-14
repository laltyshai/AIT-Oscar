import { useState } from "react";
import { useAdmin } from "./AdminApp";
import { roundTally, setStatus, updateCategory } from "./adminData";
import { displayName } from "../lib/names";
import { ruPlural, useFormat } from "../i18n/format";
import { rank, suggestShortlist } from "../lib/tally";
import type { Category } from "../lib/types";

export default function Shortlist() {
  const { categories, phase } = useAdmin();
  const active = categories.filter((c) => !c.archived);
  return (
    <section className="admin-section">
      <h1>Шорт-лист</h1>
      <p className="muted">
        Итоги 1-го раунда с учётом слияний. Выберите, кто пойдёт в финальное
        голосование, обычно это пятёрка лидеров. Сначала одобрите имена и
        объедините дубликаты на странице «Люди», чтобы подсчёт был верным.
      </p>
      {phase === "nominate" && (
        <div className="notice">
          <p>1-й раунд ещё идёт, поэтому эти числа изменятся.</p>
        </div>
      )}
      {(phase === "vote" || phase === "waiting" || phase === "reveal") && (
        <div className="notice notice-error">
          <p>
            Финальное голосование началось. Если сейчас изменить шорт-лист,
            голоса за исключённых перестанут учитываться.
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
  const { yearLabel } = useFormat();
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
      await refresh();
      setMsg("Шорт-лист сохранён.");
    } catch (e) {
      console.error(e);
      setMsg("Не удалось сохранить шорт-лист. Попробуйте ещё раз.");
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
            {t.total}{" "}
            {ruPlural(
              t.total,
              "учтённая номинация",
              "учтённые номинации",
              "учтённых номинаций",
            )}
            {t.ignored > 0 && `, ${t.ignored} не учтено (скрытые имена)`}
          </p>
        </div>
        <span className={`tag ${saved ? "tag-ok" : ""}`}>
          {saved
            ? `Шорт-лист из ${cat.shortlist.length} сохранён`
            : "Не сохранён"}
        </span>
      </div>

      {suggestion.tiedAtCutoff.length > 0 && (
        <p className="warn-line">
          Ничья на пятом месте:{" "}
          {suggestion.tiedAtCutoff
            .map((id) => displayName(peopleById.get(id)!))
            .join(", ")}
          . Решите, включить всех или разрешить ничью.
        </p>
      )}

      {ranked.length === 0 ? (
        <p className="muted">Номинаций пока нет.</p>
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
                      <span className="tag">ждёт</span>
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
          Сохранить шорт-лист ({chosen.size})
        </button>
        <button
          className="btn btn-quiet"
          onClick={() =>
            setChosen(new Set([...suggestion.ids, ...suggestion.tiedAtCutoff]))
          }
        >
          Взять топ-5
        </button>
        {msg && <span className="save-ok">{msg}</span>}
      </div>
    </div>
  );
}

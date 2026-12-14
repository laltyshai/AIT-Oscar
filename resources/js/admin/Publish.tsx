import { useEffect, useState } from "react";
import { useAdmin } from "./AdminApp";
import {
  loadPublished,
  type PublishedResults,
  publishResults,
  roundTally,
  unpublishResults,
  uniqueVoters,
} from "./adminData";
import { HBars } from "./charts";
import { ruPlural, useFormat } from "../i18n/format";
import { displayName } from "../lib/names";
import { percent, rank, winners } from "../lib/tally";

export default function Publish() {
  const { config, categories, votes, peopleById, phase, refresh } = useAdmin();
  const { formatWhen } = useFormat();
  const [published, setPublished] = useState<PublishedResults | null>(null);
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
        "Голосование ещё идёт. Опубликовать промежуточный снимок? После закрытия голосования можно опубликовать снова.",
      )
    )
      return;
    setBusy(true);
    setMsg(null);
    try {
      await publishResults();
      setPublished(await loadPublished());
      await refresh();
      setMsg(
        `Опубликовано. Все увидят результаты с ${config ? formatWhen(new Date(config.revealAt)) : "момента объявления победителей"}.`,
      );
    } catch (e) {
      console.error(e);
      setMsg("Не удалось опубликовать. Попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  }

  async function unpublish() {
    if (
      !confirm(
        "Снять опубликованные результаты? Участники будут видеть «Результаты скоро» до новой публикации.",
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
      <h1>Результаты</h1>
      <p className="muted">
        Текущий подсчёт 2-го раунда виден только организаторам. Участники не
        видят голоса: они увидят лишь то, что вы опубликуете здесь, и только
        после{" "}
        {config
          ? formatWhen(new Date(config.revealAt))
          : "момента объявления победителей"}
        .
      </p>

      <div className="card stack">
        <p>
          <strong>{uniqueVoters(votes)}</strong> человек проголосовали во 2-м
          раунде.{" "}
          {published?.publishedAt ? (
            <>
              Последняя публикация:{" "}
              {formatWhen(new Date(published.publishedAt))}.
            </>
          ) : (
            <span className="warn-line">Пока не опубликовано.</span>
          )}
        </p>
        <div className="inline">
          <button
            className="btn btn-primary"
            disabled={busy || active.length === 0}
            onClick={publish}
          >
            {published
              ? "Опубликовать снова с новыми голосами"
              : "Опубликовать результаты"}
          </button>
          {published && (
            <button
              className="btn btn-danger"
              disabled={busy}
              onClick={unpublish}
            >
              Снять с публикации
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
                {t.total} {ruPlural(t.total, "голос", "голоса", "голосов")}
                {win.length > 1 &&
                  ", ничья за первое место: будут показаны как победители вместе"}
              </p>
              <HBars
                caption="Голоса за каждого номинанта из шорт-листа"
                unit="голосов"
                data={rank(counts).map((r) => ({
                  label: displayName(
                    peopleById.get(r.id) ?? {
                      firstName: "Неизвестно",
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

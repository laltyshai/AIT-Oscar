import { useState, type FormEvent } from "react";
import { useAdmin } from "./AdminApp";
import { adminMessage, defaultConfig, saveConfig } from "./adminData";
import { scheduleProblems } from "../lib/phase";
import type { EventConfig } from "../lib/types";

type DateKey =
  | "nominateOpensAt"
  | "nominateClosesAt"
  | "voteOpensAt"
  | "voteClosesAt"
  | "revealAt";

const FIELDS: { key: DateKey; label: string; help: string }[] = [
  {
    key: "nominateOpensAt",
    label: "Открытие номинаций",
    help: "Начало 1-го раунда: участники вписывают номинантов.",
  },
  {
    key: "nominateClosesAt",
    label: "Закрытие номинаций",
    help: "После этого одобрите имена и составьте шорт-лист.",
  },
  {
    key: "voteOpensAt",
    label: "Открытие финального голосования",
    help: "Начало 2-го раунда: голосование по шорт-листу.",
  },
  {
    key: "voteClosesAt",
    label: "Закрытие финального голосования",
    help: "После этого голоса не принимаются.",
  },
  {
    key: "revealAt",
    label: "Объявление победителей",
    help: "Опубликованные результаты становятся видны всем.",
  },
];

function toLocalInput(t: string): string {
  const d = new Date(t);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function Schedule() {
  const { config, refresh } = useAdmin();
  const base = config ?? defaultConfig();
  const [dates, setDates] = useState<Record<DateKey, string>>(
    Object.fromEntries(
      FIELDS.map((f) => [f.key, toLocalInput(base[f.key])]),
    ) as Record<DateKey, string>,
  );
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const valid = FIELDS.every((f) => !Number.isNaN(Date.parse(dates[f.key])));
  const next: EventConfig = Object.fromEntries(
    FIELDS.map((f) => [
      f.key,
      valid ? new Date(dates[f.key]).toISOString() : dates[f.key],
    ]),
  ) as Record<DateKey, string>;
  const problems = scheduleProblems(next);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid || problems.length) return;
    setBusy(true);
    setMsg(null);
    try {
      await saveConfig(next);
      await refresh();
      setMsg({
        ok: true,
        text: "Расписание сохранено. Участники увидят изменения при следующей загрузке страницы.",
      });
    } catch (err) {
      console.error(err);
      setMsg({
        ok: false,
        text: adminMessage(
          err,
          "Не удалось сохранить расписание. Попробуйте ещё раз.",
        ),
      });
    } finally {
      setBusy(false);
    }
  }

  const setNow = (k: DateKey) =>
    setDates((d) => ({ ...d, [k]: toLocalInput(new Date().toISOString()) }));
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <section className="admin-section">
      <h1>Расписание премии</h1>
      <p className="muted">
        Время указано в вашем часовом поясе ({tz}). Сервер следит за этими
        окнами, поэтому голос вне них будет отклонён. Чтобы открыть или закрыть
        раунд раньше, поставьте время «Сейчас».
      </p>
      <form className="card stack" onSubmit={submit}>
        <div className="date-grid">
          {FIELDS.map((f) => (
            <div key={f.key} className="date-field">
              <label htmlFor={f.key} className="field-label">
                {f.label}
              </label>
              <div className="inline">
                <input
                  id={f.key}
                  type="datetime-local"
                  value={dates[f.key]}
                  onChange={(e) =>
                    setDates((d) => ({ ...d, [f.key]: e.target.value }))
                  }
                  required
                />
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => setNow(f.key)}
                >
                  Сейчас
                </button>
              </div>
              <p className="muted small">{f.help}</p>
            </div>
          ))}
        </div>
        {problems.length > 0 && (
          <ul className="field-error">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        {msg && (
          <p className={msg.ok ? "save-ok" : "field-error"} role="status">
            {msg.text}
          </p>
        )}
        <div>
          <button
            className="btn btn-primary"
            disabled={busy || problems.length > 0}
          >
            {busy ? "Сохранение…" : "Сохранить расписание"}
          </button>
        </div>
      </form>
    </section>
  );
}

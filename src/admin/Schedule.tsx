import { useState, type FormEvent } from "react";
import { Timestamp } from "firebase/firestore";
import { useAdmin } from "./AdminApp";
import { defaultConfig, saveConfig } from "./adminData";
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
    label: "Nominations open",
    help: "Round 1 starts: people write in nominees.",
  },
  {
    key: "nominateClosesAt",
    label: "Nominations close",
    help: "After this, approve names and build the shortlist.",
  },
  {
    key: "voteOpensAt",
    label: "Final voting opens",
    help: "Round 2 starts: voting on the shortlist.",
  },
  {
    key: "voteClosesAt",
    label: "Final voting closes",
    help: "No more votes accepted after this.",
  },
  {
    key: "revealAt",
    label: "Winners revealed",
    help: "Published results become visible to everyone.",
  },
];

function toLocalInput(t: Timestamp): string {
  const d = t.toDate();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function Schedule() {
  const { config, refresh } = useAdmin();
  const base = config ?? defaultConfig();
  const [title, setTitle] = useState(base.title);
  const [subtitle, setSubtitle] = useState(base.subtitle);
  const [dates, setDates] = useState<Record<DateKey, string>>(
    Object.fromEntries(
      FIELDS.map((f) => [f.key, toLocalInput(base[f.key])]),
    ) as Record<DateKey, string>,
  );
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const next: EventConfig = {
    title: title.trim(),
    subtitle: subtitle.trim(),
    ...(Object.fromEntries(
      FIELDS.map((f) => [f.key, Timestamp.fromDate(new Date(dates[f.key]))]),
    ) as Record<DateKey, Timestamp>),
  };
  const problems = scheduleProblems(next);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (problems.length || !next.title) return;
    setBusy(true);
    setMsg(null);
    try {
      await saveConfig(next);
      await refresh();
      setMsg({
        ok: true,
        text: "Schedule saved. Voters see the change on their next page load.",
      });
    } catch (err) {
      console.error(err);
      setMsg({ ok: false, text: "Couldn't save the schedule. Try again." });
    } finally {
      setBusy(false);
    }
  }

  const setNow = (k: DateKey) =>
    setDates((d) => ({ ...d, [k]: toLocalInput(Timestamp.now()) }));
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <section className="admin-section">
      <h1>Event and schedule</h1>
      <p className="muted">
        Times are in your time zone ({tz}). The database enforces these windows,
        so a vote sent outside them is rejected. To open or close a round early,
        set its time to now.
      </p>
      <form className="card stack" onSubmit={submit}>
        <label>
          <span className="field-label">Event title</span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            maxLength={60}
          />
        </label>
        <label>
          <span className="field-label">Subtitle</span>
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            maxLength={100}
          />
        </label>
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
                  Now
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
            {busy ? "Saving…" : "Save schedule"}
          </button>
        </div>
      </form>
    </section>
  );
}

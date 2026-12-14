import { Link } from "@inertiajs/react";
import { useAdmin } from "./AdminApp";
import { uniqueVoters, type PicksByCat } from "./adminData";
import { Columns, HBars, type Datum } from "./charts";
import { ruPlural, useFormat } from "../i18n/format";
import { scheduleProblems, type Phase } from "../lib/phase";

const PHASE_LABEL: Record<Phase, string> = {
  before: "Ещё не началось: номинации пока не открыты",
  nominate: "Идёт 1-й раунд: участники вписывают номинантов",
  shortlisting:
    "Между раундами: одобрите имена, объедините дубликаты и составьте шорт-лист",
  vote: "Идёт 2-й раунд: участники голосуют за номинантов из шорт-листа",
  waiting:
    "Голосование закрыто: опубликуйте результаты до объявления победителей",
  reveal: "Результаты опубликованы",
};

function activity(picks: PicksByCat): Datum[] {
  // Each ballot's latest change, bucketed by day (or by hour if everything is within two days).
  const latest = new Map<string, Date>();
  for (const list of Object.values(picks))
    for (const p of list) {
      if (!p.updatedAt) continue;
      const at = new Date(p.updatedAt);
      const cur = latest.get(p.uid);
      if (!cur || at > cur) latest.set(p.uid, at);
    }
  const times = [...latest.values()].sort((a, b) => a.getTime() - b.getTime());
  if (times.length === 0) return [];
  const span = times[times.length - 1].getTime() - times[0].getTime();
  const hourly = span < 2 * 86_400_000;
  const step = hourly ? 3_600_000 : 86_400_000;
  const start = new Date(times[0]);
  if (hourly) start.setMinutes(0, 0, 0);
  else start.setHours(0, 0, 0, 0);
  const buckets: Datum[] = [];
  const fmt = new Intl.DateTimeFormat(
    "ru-RU",
    hourly
      ? { hour: "2-digit", minute: "2-digit" }
      : { day: "numeric", month: "short" },
  );
  for (
    let t = start.getTime();
    t <= times[times.length - 1].getTime();
    t += step
  )
    buckets.push({ label: fmt.format(new Date(t)), value: 0 });
  for (const d of times)
    buckets[Math.floor((d.getTime() - start.getTime()) / step)].value++;
  return buckets;
}

export default function Overview() {
  const { config, categories, people, nominations, votes, phase } = useAdmin();
  const { formatWhen } = useFormat();

  if (!config)
    return (
      <section className="admin-section">
        <h1>Добро пожаловать</h1>
        <p>Начните с установки дат проведения премии.</p>
        <Link href="/admin/schedule" className="btn btn-primary">
          Настроить расписание
        </Link>
      </section>
    );

  const active = categories.filter((c) => !c.archived);
  const pending = people.filter(
    (p) => p.status === "pending" && !p.mergedInto,
  ).length;
  const r1 = uniqueVoters(nominations);
  const r2 = uniqueVoters(votes);
  const missingShortlist = active.filter((c) => c.shortlist.length === 0);
  const round =
    phase === "vote" || phase === "waiting" || phase === "reveal"
      ? votes
      : nominations;
  const roundName =
    round === votes ? "Бюллетени 2-го раунда" : "Бюллетени 1-го раунда";

  const warnings: { text: string; to: string }[] = [];
  for (const p of scheduleProblems(config))
    warnings.push({ text: p, to: "/admin/schedule" });
  if (active.length === 0)
    warnings.push({
      text: "Номинаций пока нет.",
      to: "/admin/nominations",
    });
  if (pending > 0)
    warnings.push({
      text: `${pending} ${ruPlural(pending, "новое имя ждёт", "новых имени ждут", "новых имён ждут")} одобрения.`,
      to: "/admin/people",
    });
  if (
    (phase === "shortlisting" || phase === "vote") &&
    missingShortlist.length > 0
  )
    warnings.push({
      text: `У ${missingShortlist.length} ${ruPlural(missingShortlist.length, "номинации", "номинаций", "номинаций")} нет шорт-листа${phase === "vote" ? ", поэтому голосовать в них нельзя" : ""}.`,
      to: "/admin/shortlist",
    });
  if (phase === "waiting" || phase === "reveal")
    warnings.push({
      text: "Убедитесь, что результаты опубликованы до времени объявления победителей.",
      to: "/admin/results",
    });

  return (
    <section className="admin-section">
      <h1>Winter Awards</h1>
      <p className="phase-line">
        <span className={`dot dot-${phase}`} aria-hidden="true" />
        {phase && PHASE_LABEL[phase]}
      </p>

      <div className="stat-row">
        <div className="stat">
          <strong>{r1}</strong>
          <span>человек номинировали в 1-м раунде</span>
        </div>
        <div className="stat">
          <strong>{r2}</strong>
          <span>человек проголосовали во 2-м раунде</span>
        </div>
        <div className="stat">
          <strong>
            {
              people.filter((p) => !p.mergedInto && p.status !== "hidden")
                .length
            }
          </strong>
          <span>разных номинантов</span>
        </div>
        <div className="stat">
          <strong>{pending}</strong>
          <span>имён ждут одобрения</span>
        </div>
      </div>

      {warnings.length > 0 && (
        <ul className="warnings">
          {warnings.map((w) => (
            <li key={w.text}>
              <Link href={w.to}>{w.text}</Link>
            </li>
          ))}
        </ul>
      )}

      <div className="admin-grid">
        <div className="card">
          <h2>{roundName} по номинациям</h2>
          <HBars
            caption="Бюллетеней получено в каждой номинации"
            unit="бюллетеней"
            data={active.map((c) => ({
              label: c.title,
              value: round[c.id]?.length ?? 0,
            }))}
          />
        </div>
        <div className="card">
          <h2>Когда голосуют</h2>
          <Columns
            caption={`${roundName} по времени последнего изменения`}
            unit="бюллетеней"
            data={activity(round)}
          />
        </div>
      </div>

      <div className="card">
        <h2>Расписание</h2>
        <dl className="schedule-list">
          <dt>Номинации</dt>
          <dd>
            {formatWhen(new Date(config.nominateOpensAt))} —{" "}
            {formatWhen(new Date(config.nominateClosesAt))}
          </dd>
          <dt>Финальное голосование</dt>
          <dd>
            {formatWhen(new Date(config.voteOpensAt))} —{" "}
            {formatWhen(new Date(config.voteClosesAt))}
          </dd>
          <dt>Объявление победителей</dt>
          <dd>{formatWhen(new Date(config.revealAt))}</dd>
        </dl>
      </div>
    </section>
  );
}

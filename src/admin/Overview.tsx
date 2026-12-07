import { Link } from "react-router-dom";
import { useAdmin } from "./AdminApp";
import { uniqueVoters, type PicksByCat } from "./adminData";
import { Columns, HBars, type Datum } from "./charts";
import { formatWhen } from "../components/Countdown";
import { scheduleProblems, type Phase } from "../lib/phase";

const PHASE_LABEL: Record<Phase, string> = {
  before: "Not started: nominations haven't opened yet",
  nominate: "Round 1 is open: people are writing in nominees",
  shortlisting:
    "Between rounds: approve names, merge duplicates and build the shortlist",
  vote: "Round 2 is open: people are voting on the shortlist",
  waiting: "Voting closed: publish the results before the reveal",
  reveal: "Results are public",
};

function activity(picks: PicksByCat): Datum[] {
  // Each ballot's latest change, bucketed by day (or by hour if everything is within two days).
  const latest = new Map<string, Date>();
  for (const list of Object.values(picks))
    for (const p of list) {
      if (!p.updatedAt) continue;
      const cur = latest.get(p.uid);
      if (!cur || p.updatedAt > cur) latest.set(p.uid, p.updatedAt);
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
    "en-GB",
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

  if (!config)
    return (
      <section className="admin-section">
        <h1>Welcome</h1>
        <p>Start by setting the event title and dates.</p>
        <Link to="/admin/schedule" className="btn btn-primary">
          Set up the schedule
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
  const roundName = round === votes ? "Round 2 ballots" : "Round 1 ballots";

  const warnings: { text: string; to: string }[] = [];
  for (const p of scheduleProblems(config))
    warnings.push({ text: p, to: "/admin/schedule" });
  if (active.length === 0)
    warnings.push({
      text: "There are no nominations yet.",
      to: "/admin/nominations",
    });
  if (pending > 0)
    warnings.push({
      text: `${pending} new name${pending === 1 ? "" : "s"} waiting for approval.`,
      to: "/admin/people",
    });
  if (
    (phase === "shortlisting" || phase === "vote") &&
    missingShortlist.length > 0
  )
    warnings.push({
      text: `${missingShortlist.length} nomination${missingShortlist.length === 1 ? " has" : "s have"} no shortlist${phase === "vote" ? ", so voters can't vote in them" : ""}.`,
      to: "/admin/shortlist",
    });
  if (phase === "waiting" || phase === "reveal")
    warnings.push({
      text: "Make sure the results are published before the reveal time.",
      to: "/admin/results",
    });

  return (
    <section className="admin-section">
      <h1>{config.title}</h1>
      <p className="phase-line">
        <span className={`dot dot-${phase}`} aria-hidden="true" />
        {phase && PHASE_LABEL[phase]}
      </p>

      <div className="stat-row">
        <div className="stat">
          <strong>{r1}</strong>
          <span>people nominated in round 1</span>
        </div>
        <div className="stat">
          <strong>{r2}</strong>
          <span>people voted in round 2</span>
        </div>
        <div className="stat">
          <strong>
            {
              people.filter((p) => !p.mergedInto && p.status !== "hidden")
                .length
            }
          </strong>
          <span>distinct nominees</span>
        </div>
        <div className="stat">
          <strong>{pending}</strong>
          <span>names awaiting approval</span>
        </div>
      </div>

      {warnings.length > 0 && (
        <ul className="warnings">
          {warnings.map((w) => (
            <li key={w.text}>
              <Link to={w.to}>{w.text}</Link>
            </li>
          ))}
        </ul>
      )}

      <div className="admin-grid">
        <div className="card">
          <h2>{roundName} per nomination</h2>
          <HBars
            caption="Ballots received in each nomination"
            unit="ballots"
            data={active.map((c) => ({
              label: c.title,
              value: round[c.id]?.length ?? 0,
            }))}
          />
        </div>
        <div className="card">
          <h2>When people vote</h2>
          <Columns
            caption={`${roundName}, by time of each ballot's last change`}
            unit="ballots"
            data={activity(round)}
          />
        </div>
      </div>

      <div className="card">
        <h2>Schedule</h2>
        <dl className="schedule-list">
          <dt>Nominations</dt>
          <dd>
            {formatWhen(config.nominateOpensAt.toDate())} to{" "}
            {formatWhen(config.nominateClosesAt.toDate())}
          </dd>
          <dt>Final vote</dt>
          <dd>
            {formatWhen(config.voteOpensAt.toDate())} to{" "}
            {formatWhen(config.voteClosesAt.toDate())}
          </dd>
          <dt>Reveal</dt>
          <dd>{formatWhen(config.revealAt.toDate())}</dd>
        </dl>
      </div>
    </section>
  );
}

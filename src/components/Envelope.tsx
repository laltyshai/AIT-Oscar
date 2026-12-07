import { useState } from "react";
import { EnvFlap, EnvFlapOpen, EnvFront } from "./EnvelopeParts";
import { displayName, yearLabel } from "../lib/names";
import { percent, rank } from "../lib/tally";
import type { CategoryResult, DirectoryEntry } from "../lib/types";
import { SEAL } from "../lib/asset";

interface Props {
  result: CategoryResult;
  people: Record<string, DirectoryEntry>;
  open: boolean;
  onOpen: () => void;
}

/** The one orchestrated moment: break the seal, the card rises, the winner appears, then the breakdown. */
export default function Envelope({ result, people, open, onOpen }: Props) {
  const [showTable, setShowTable] = useState(false);
  const ranked = rank(result.counts);
  const winners = result.winnerIds.map((id) => people[id]).filter(Boolean);
  const max = ranked[0]?.count ?? 0;

  return (
    <article className={`award ${open ? "is-open" : ""}`}>
      <h2 className="award-title">{result.title}</h2>

      <div className="env">
        <EnvFlapOpen />
        <div className="env-back" />
        <div className="env-card" aria-hidden={!open}>
          <p className="env-card-kicker">
            {winners.length > 1 ? "Joint winners" : "And the winner is"}
          </p>
          {winners.map((w) => (
            <p key={w.id} className="env-card-name">
              {displayName(w)}
            </p>
          ))}
          {winners.length === 0 && (
            <p className="env-card-name">No votes cast</p>
          )}
        </div>
        <EnvFront />
        <EnvFlap />
        {!open && (
          <button
            type="button"
            className="env-seal-btn"
            onClick={onOpen}
            aria-label={`Open the envelope for ${result.title}`}
          >
            <img className="env-seal" src={SEAL} alt="" />
          </button>
        )}
      </div>

      {!open && (
        <button type="button" className="btn btn-primary" onClick={onOpen}>
          Open the envelope
        </button>
      )}

      {open && (
        <div className="breakdown">
          <p className="breakdown-total">
            {result.total} {result.total === 1 ? "vote" : "votes"} in this
            nomination
          </p>
          <ul className="bars" aria-label={`Vote share for ${result.title}`}>
            {ranked.map((r, i) => {
              const p = people[r.id];
              const isWinner = result.winnerIds.includes(r.id);
              const pct = percent(r.count, result.total);
              return (
                <li
                  key={r.id}
                  className={`bar-row ${isWinner ? "is-winner" : ""}`}
                  style={{
                    ["--w" as string]: `${max ? (r.count / max) * 100 : 0}%`,
                    ["--d" as string]: `${i * 90}ms`,
                  }}
                  title={`${p ? displayName(p) : "Unknown"}: ${r.count} votes (${pct}%)`}
                >
                  <span className="bar-label">
                    <span className="bar-name">
                      {p ? displayName(p) : "Unknown"}
                      {isWinner && <span className="winner-tag">Winner</span>}
                    </span>
                    <span className="bar-value">{pct}%</span>
                  </span>
                  <span className="bar-track">
                    <span className="bar-fill" />
                  </span>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => setShowTable((s) => !s)}
            aria-expanded={showTable}
          >
            {showTable ? "Hide exact numbers" : "Show exact numbers"}
          </button>
          {showTable && (
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Place</th>
                  <th scope="col">Nominee</th>
                  <th scope="col">Votes</th>
                  <th scope="col">Share</th>
                </tr>
              </thead>
              <tbody>
                {ranked.map((r) => (
                  <tr key={r.id}>
                    <td>{r.rank}</td>
                    <td>
                      {people[r.id] ? displayName(people[r.id]) : "Unknown"}
                      {people[r.id] && (
                        <span className="muted">
                          , {yearLabel(people[r.id].year)}
                        </span>
                      )}
                    </td>
                    <td>{r.count}</td>
                    <td>{percent(r.count, result.total)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </article>
  );
}

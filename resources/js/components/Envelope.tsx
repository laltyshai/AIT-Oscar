import { useState } from "react";
import { EnvFlap, EnvFlapOpen, EnvFront } from "./EnvelopeParts";
import { displayName } from "../lib/names";
import { useFormat } from "../i18n/format";
import { useLocale } from "../i18n/LocaleContext";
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
  const { t } = useLocale();
  const { yearLabel, voteWord } = useFormat();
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
            {winners.length > 1 ? t("results.joint") : t("results.winner")}
          </p>
          {winners.map((w) => (
            <p key={w.id} className="env-card-name">
              {displayName(w)}
            </p>
          ))}
          {winners.length === 0 && (
            <p className="env-card-name">{t("results.noVotes")}</p>
          )}
        </div>
        <EnvFront />
        <EnvFlap />
        {!open && (
          <button
            type="button"
            className="env-seal-btn"
            onClick={onOpen}
            aria-label={t("results.openFor", { title: result.title })}
          >
            <img className="env-seal" src={SEAL} alt="" />
          </button>
        )}
      </div>

      {!open && (
        <button type="button" className="btn btn-primary" onClick={onOpen}>
          {t("results.open")}
        </button>
      )}

      {open && (
        <div className="breakdown">
          <p className="breakdown-total">
            {t("results.total", {
              total: String(result.total),
              voteWord: voteWord(result.total),
            })}
          </p>
          <ul
            className="bars"
            aria-label={t("results.voteShare", { title: result.title })}
          >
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
                  title={t("results.tooltip", {
                    name: p ? displayName(p) : t("common.unknown"),
                    count: String(r.count),
                    voteWord: voteWord(r.count),
                    pct: String(pct),
                  })}
                >
                  <span className="bar-label">
                    <span className="bar-name">
                      {p ? displayName(p) : t("common.unknown")}
                      {isWinner && (
                        <span className="winner-tag">
                          {t("results.winnerTag")}
                        </span>
                      )}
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
            {showTable ? t("results.hideNumbers") : t("results.showNumbers")}
          </button>
          {showTable && (
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">{t("common.place")}</th>
                  <th scope="col">{t("common.nominee")}</th>
                  <th scope="col">{t("results.colVotes")}</th>
                  <th scope="col">{t("results.colShare")}</th>
                </tr>
              </thead>
              <tbody>
                {ranked.map((r) => (
                  <tr key={r.id}>
                    <td>{r.rank}</td>
                    <td>
                      {people[r.id]
                        ? displayName(people[r.id])
                        : t("common.unknown")}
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

import { useState } from "react";

export interface Datum {
  label: string;
  value: number;
  note?: string;
  highlight?: boolean;
}

/** Single-series horizontal bars: direct labels, values in text ink, table toggle. */
export function HBars({
  data,
  unit,
  caption,
}: {
  data: Datum[];
  unit: string;
  caption: string;
}) {
  const [table, setTable] = useState(false);
  const max = Math.max(1, ...data.map((d) => d.value));
  if (data.length === 0) return <p className="muted">Nothing yet.</p>;
  return (
    <figure className="chart">
      <figcaption className="chart-caption">
        <span>{caption}</span>
        <button
          type="button"
          className="btn btn-quiet"
          onClick={() => setTable((t) => !t)}
          aria-pressed={table}
        >
          {table ? "Показать график" : "Показать таблицу"}
        </button>
      </figcaption>
      {table ? (
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Номинация</th>
              <th scope="col">{unit}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.label}>
                <td>
                  {d.label}
                  {d.note && <span className="muted">, {d.note}</span>}
                </td>
                <td>{d.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <ul className="hbars">
          {data.map((d) => (
            <li
              key={d.label}
              className={`hbar ${d.highlight ? "is-hl" : ""}`}
              tabIndex={0}
              aria-label={`${d.label}: ${d.value} ${unit}`}
            >
              <span className="hbar-label">
                <span>
                  {d.label}
                  {d.note && <span className="muted"> {d.note}</span>}
                </span>
                <span className="hbar-value">{d.value}</span>
              </span>
              <span className="hbar-track">
                <span
                  className="hbar-fill"
                  style={{ width: `${(d.value / max) * 100}%` }}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}

/** Single-series column chart over time with a hover/focus tooltip. */
export function Columns({
  data,
  caption,
  unit,
}: {
  data: Datum[];
  caption: string;
  unit: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const max = Math.max(1, ...data.map((d) => d.value));
  if (data.length === 0) return <p className="muted">No activity yet.</p>;
  const labelEvery = Math.ceil(data.length / 8);
  return (
    <figure className="chart">
      <figcaption className="chart-caption">
        <span>{caption}</span>
        <button
          type="button"
          className="btn btn-quiet"
          onClick={() => setTable((t) => !t)}
          aria-pressed={table}
        >
          {table ? "Показать график" : "Показать таблицу"}
        </button>
      </figcaption>
      {table ? (
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Время</th>
              <th scope="col">{unit}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.label}>
                <td>{d.label}</td>
                <td>{d.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="cols" onMouseLeave={() => setActive(null)}>
          <div className="cols-plot">
            {data.map((d, i) => (
              <button
                type="button"
                key={d.label}
                className={`col ${active === i ? "is-active" : ""}`}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                aria-label={`${d.label}: ${d.value} ${unit}`}
              >
                <span
                  className="col-fill"
                  style={{ height: `${(d.value / max) * 100}%` }}
                />
                {active === i && (
                  <span className="tooltip" role="tooltip">
                    <strong>{d.value}</strong> {unit}
                    <br />
                    <span className="muted">{d.label}</span>
                  </span>
                )}
              </button>
            ))}
          </div>
          <div className="cols-axis" aria-hidden="true">
            {data.map((d, i) => (
              <span key={d.label}>{i % labelEvery === 0 ? d.label : ""}</span>
            ))}
          </div>
        </div>
      )}
    </figure>
  );
}

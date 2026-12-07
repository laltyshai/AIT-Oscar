import { useState } from "react";
import {
  demoPhase,
  resetDemo,
  setDemoPhase,
  type DemoPhase,
} from "../lib/demo";

const PHASES: [DemoPhase, string][] = [
  ["nominate", "Nominations"],
  ["vote", "Final vote"],
  ["reveal", "Results"],
];

/** Floating bar shown only in demo mode: lets anyone preview each stage of the event. */
export default function DemoBar() {
  const current = demoPhase();
  const [open, setOpen] = useState(true);

  if (!open)
    return (
      <button
        type="button"
        className="demo-bar demo-bar-min"
        onClick={() => setOpen(true)}
      >
        Demo
      </button>
    );

  return (
    <aside className="demo-bar" aria-label="Demo controls">
      <p className="demo-bar-text">
        <strong>Demo.</strong> Sample data; your choices stay in this browser.
      </p>
      <div
        className="demo-bar-phases"
        role="group"
        aria-label="Show the site during"
      >
        {PHASES.map(([p, label]) => (
          <button
            key={p}
            type="button"
            aria-pressed={p === current}
            className={p === current ? "is-on" : ""}
            onClick={() => setDemoPhase(p)}
          >
            {label}
          </button>
        ))}
      </div>
      <button type="button" className="demo-bar-link" onClick={resetDemo}>
        Reset
      </button>
      <button
        type="button"
        className="demo-bar-link"
        onClick={() => setOpen(false)}
        aria-label="Hide demo controls"
      >
        Hide
      </button>
    </aside>
  );
}

import type { EventConfig } from "./types";

export type Phase =
  | "before" // nominations haven't opened
  | "nominate" // Round 1 open
  | "shortlisting" // between rounds: admin is building the shortlist
  | "vote" // Round 2 open
  | "waiting" // voting closed, results not yet revealed
  | "reveal"; // results are public

export function phaseAt(c: EventConfig, now: Date = new Date()): Phase {
  const t = now.getTime();
  if (t < c.nominateOpensAt.toMillis()) return "before";
  if (t < c.nominateClosesAt.toMillis()) return "nominate";
  if (t < c.voteOpensAt.toMillis()) return "shortlisting";
  if (t < c.voteClosesAt.toMillis()) return "vote";
  if (t < c.revealAt.toMillis()) return "waiting";
  return "reveal";
}

/** The next moment the phase changes, with a human label for the countdown. */
export function nextMilestone(
  c: EventConfig,
  now: Date = new Date(),
): { at: Date; label: string } | null {
  const steps: [keyof EventConfig, string][] = [
    ["nominateOpensAt", "Nominations open"],
    ["nominateClosesAt", "Nominations close"],
    ["voteOpensAt", "Final voting opens"],
    ["voteClosesAt", "Final voting closes"],
    ["revealAt", "Winners revealed"],
  ];
  for (const [k, label] of steps) {
    const at = (c[k] as EventConfig["revealAt"]).toDate();
    if (at > now) return { at, label };
  }
  return null;
}

/** Returns the config's dates in the order they must follow, with any ordering problems. */
export function scheduleProblems(
  c: Pick<
    EventConfig,
    | "nominateOpensAt"
    | "nominateClosesAt"
    | "voteOpensAt"
    | "voteClosesAt"
    | "revealAt"
  >,
): string[] {
  const order = [
    ["Nominations open", c.nominateOpensAt],
    ["Nominations close", c.nominateClosesAt],
    ["Final voting opens", c.voteOpensAt],
    ["Final voting closes", c.voteClosesAt],
    ["Winners revealed", c.revealAt],
  ] as const;
  const problems: string[] = [];
  for (let i = 1; i < order.length; i++) {
    if (order[i][1].toMillis() < order[i - 1][1].toMillis()) {
      problems.push(`"${order[i][0]}" is earlier than "${order[i - 1][0]}".`);
    }
  }
  return problems;
}

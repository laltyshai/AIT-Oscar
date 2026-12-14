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
  if (t < Date.parse(c.nominateOpensAt)) return "before";
  if (t < Date.parse(c.nominateClosesAt)) return "nominate";
  if (t < Date.parse(c.voteOpensAt)) return "shortlisting";
  if (t < Date.parse(c.voteClosesAt)) return "vote";
  if (t < Date.parse(c.revealAt)) return "waiting";
  return "reveal";
}

/** The next moment the phase changes, with a human label for the countdown. */
export function nextMilestone(
  c: EventConfig,
  now: Date = new Date(),
): { at: Date; labelKey: string } | null {
  const steps: [keyof EventConfig, string][] = [
    ["nominateOpensAt", "countdown.nominationsOpen"],
    ["nominateClosesAt", "countdown.nominationsClose"],
    ["voteOpensAt", "countdown.finalOpen"],
    ["voteClosesAt", "countdown.finalClose"],
    ["revealAt", "countdown.reveal"],
  ];
  for (const [k, labelKey] of steps) {
    const at = new Date(c[k]);
    if (at > now) return { at, labelKey };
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
    ["Открытие номинаций", c.nominateOpensAt],
    ["Закрытие номинаций", c.nominateClosesAt],
    ["Открытие финального голосования", c.voteOpensAt],
    ["Закрытие финального голосования", c.voteClosesAt],
    ["Объявление победителей", c.revealAt],
  ] as const;
  const problems: string[] = [];
  for (let i = 1; i < order.length; i++) {
    if (Date.parse(order[i][1]) < Date.parse(order[i - 1][1])) {
      problems.push(`«${order[i][0]}» раньше, чем «${order[i - 1][0]}».`);
    }
  }
  return problems;
}

import type { Person } from "./types";

/** Follow mergedInto links to the surviving person; null if the chain ends at a hidden entry. */
export function resolvePerson(
  id: string,
  people: Map<string, Person>,
): string | null {
  const seen = new Set<string>();
  let cur = id;
  while (!seen.has(cur)) {
    seen.add(cur);
    const p = people.get(cur);
    if (!p) return null;
    if (p.mergedInto) {
      cur = p.mergedInto;
      continue;
    }
    return p.status === "hidden" ? null : cur;
  }
  return null; // merge cycle
}

export interface Tally {
  counts: Record<string, number>;
  /** Ballots that counted (excludes picks of hidden/unknown people). */
  total: number;
  ignored: number;
}

export function tally(picks: string[], people: Map<string, Person>): Tally {
  const counts: Record<string, number> = {};
  let ignored = 0;
  for (const id of picks) {
    const r = resolvePerson(id, people);
    if (r == null) {
      ignored++;
      continue;
    }
    counts[r] = (counts[r] ?? 0) + 1;
  }
  return { counts, total: picks.length - ignored, ignored };
}

export interface Ranked {
  id: string;
  count: number;
  rank: number;
}

/** Standard competition ranking (1, 2, 2, 4). */
export function rank(counts: Record<string, number>): Ranked[] {
  const sorted = Object.entries(counts).sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  );
  let lastCount = -1;
  let lastRank = 0;
  return sorted.map(([id, count], i) => {
    if (count !== lastCount) {
      lastRank = i + 1;
      lastCount = count;
    }
    return { id, count, rank: lastRank };
  });
}

export function winners(counts: Record<string, number>): string[] {
  const r = rank(counts);
  return r.filter((x) => x.rank === 1 && x.count > 0).map((x) => x.id);
}

export interface Shortlist {
  /** Ids that are clearly in the top N. */
  ids: string[];
  /** Ids tied at the cutoff; the admin decides whether to include them. */
  tiedAtCutoff: string[];
}

export function suggestShortlist(
  counts: Record<string, number>,
  n = 5,
): Shortlist {
  const r = rank(counts);
  if (r.length <= n) return { ids: r.map((x) => x.id), tiedAtCutoff: [] };
  const cutoffCount = r[n - 1].count;
  const crossesCutoff = r[n].count === cutoffCount;
  if (!crossesCutoff)
    return { ids: r.slice(0, n).map((x) => x.id), tiedAtCutoff: [] };
  return {
    ids: r.filter((x) => x.count > cutoffCount).map((x) => x.id),
    tiedAtCutoff: r.filter((x) => x.count === cutoffCount).map((x) => x.id),
  };
}

export function percent(count: number, total: number): number {
  return total === 0 ? 0 : Math.round((count / total) * 1000) / 10;
}

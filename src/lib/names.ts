import type { DirectoryEntry } from "./types";

// Kazakh + Russian Cyrillic → Latin, tuned so that typical spellings of the same
// name collapse to one key ("Айдана" / "Aidana" / "Aydana" → "aidana").
const CYR: Record<string, string> = {
  а: "a",
  ә: "a",
  б: "b",
  в: "v",
  г: "g",
  ғ: "g",
  д: "d",
  е: "e",
  ё: "e",
  ж: "zh",
  з: "z",
  и: "i",
  й: "i",
  к: "k",
  қ: "k",
  л: "l",
  м: "m",
  н: "n",
  ң: "n",
  о: "o",
  ө: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ұ: "u",
  ү: "u",
  ф: "f",
  х: "kh",
  һ: "h",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "sh",
  ъ: "",
  ы: "y",
  і: "i",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
};

/** Lowercase, transliterate, strip accents/punctuation, unify common Latin variants. */
export function normalizeName(raw: string): string {
  const lower = raw.trim().toLowerCase();
  let out = "";
  for (const ch of lower) out += CYR[ch] ?? ch;
  return out
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z\s-]/g, "")
    .replace(/[\s-]+/g, " ")
    .replace(/(^|\s)y(?=[aeiou])/g, "$1") // yerlan / Ерлан → erlan
    .replace(/([aeiou])y/g, "$1i") // aydana / Айдана → aidana, maya → maia
    .replace(/kh/g, "h")
    .replace(/j/g, "zh")
    .trim();
}

/** Tidy display form: trimmed, single spaces, first letter of each part capitalised. */
export function tidyName(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((w) => (w ? w[0].toLocaleUpperCase() + w.slice(1) : w))
    .join(" ");
}

export function personKey(
  firstName: string,
  lastName: string,
  year: number | null,
): string {
  return [normalizeName(firstName), normalizeName(lastName), year ?? "t"].join(
    "|",
  );
}

export function displayName(
  p: Pick<DirectoryEntry, "firstName" | "lastName">,
): string {
  return [p.firstName, p.lastName].filter(Boolean).join(" ");
}

export function yearLabel(year: number | null): string {
  return year == null
    ? "Teacher"
    : `${year}${["st", "nd", "rd", "th"][Math.min(year, 4) - 1]} year`;
}

/** Levenshtein distance, small inputs only. */
function distance(a: string, b: string): number {
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(
        dp[j] + 1,
        dp[j - 1] + 1,
        prev + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      prev = tmp;
    }
  }
  return dp[b.length];
}

/** Score how well a typed query matches a person; lower is better, Infinity = no match. */
function score(query: string, p: DirectoryEntry): number {
  const q = normalizeName(query);
  if (!q) return Infinity;
  const first = normalizeName(p.firstName);
  const last = normalizeName(p.lastName);
  const full = `${first} ${last}`.trim();
  if (full.startsWith(q) || last.startsWith(q)) return 0;
  const [qFirst, ...rest] = q.split(" ");
  const qLast = rest.join(" ");
  if (first.startsWith(qFirst) && (!qLast || last.startsWith(qLast))) return 1;
  const tolerance = q.length <= 4 ? 1 : 2;
  const d = Math.min(
    distance(qFirst, first.slice(0, qFirst.length + 1)),
    distance(qFirst, first),
  );
  return d <= tolerance ? 2 + d : Infinity;
}

export interface SuggestFilter {
  role: DirectoryEntry["role"];
  year?: number | null;
}

/** People from the directory that likely match what the voter is typing. */
export function suggest(
  query: string,
  people: DirectoryEntry[],
  f: SuggestFilter,
  limit = 6,
): DirectoryEntry[] {
  return people
    .filter((p) => p.role === f.role && (f.year == null || p.year === f.year))
    .map((p) => ({ p, s: score(query, p) }))
    .filter((x) => x.s < Infinity)
    .sort(
      (a, b) => a.s - b.s || displayName(a.p).localeCompare(displayName(b.p)),
    )
    .slice(0, limit)
    .map((x) => x.p);
}

/** Likely duplicate groups among people, for the admin merge tool. */
export function duplicateGroups<T extends DirectoryEntry & { key?: string }>(
  people: T[],
): T[][] {
  const byFirstYear = new Map<string, T[]>();
  for (const p of people) {
    const k = `${normalizeName(p.firstName)}|${p.year ?? "t"}`;
    byFirstYear.set(k, [...(byFirstYear.get(k) ?? []), p]);
  }
  return [...byFirstYear.values()].filter((g) => {
    if (g.length < 2) return false;
    // Two different known last names are different people.
    const lasts = new Set(
      g.map((p) => normalizeName(p.lastName)).filter(Boolean),
    );
    return lasts.size <= 1;
  });
}

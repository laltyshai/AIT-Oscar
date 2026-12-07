// Demo mode: the whole site runs in the browser with sample data, no Firebase needed.
// On automatically when no Firebase API key was given at build time (e.g. GitHub Pages
// before the secrets are added), or explicitly with VITE_DEMO=true.
// Choices are stored in this browser's localStorage only.
import { Timestamp } from "firebase/firestore";
import { tidyName } from "./names";
import { winners } from "./tally";
import type {
  Category,
  DirectoryEntry,
  EventConfig,
  NomineeType,
  Person,
  Results,
} from "./types";

export const DEMO =
  import.meta.env.VITE_DEMO === "true" ||
  !import.meta.env.VITE_FIREBASE_API_KEY;

export type DemoPhase = "nominate" | "vote" | "reveal";
type Round = "nominations" | "votes";

interface Store {
  phase: DemoPhase;
  picks: Record<Round, Record<string, string>>;
  people: Record<string, DirectoryEntry & { status: Person["status"] }>;
}

const KEY = "winter-awards-demo-v1";

function read(): Store {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "") as Store;
    if (s && s.picks && s.people) return s;
  } catch {
    // first visit or unreadable: start fresh
  }
  return {
    phase: "nominate",
    picks: { nominations: {}, votes: {} },
    people: {},
  };
}

function write(s: Store) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export function demoPhase(): DemoPhase {
  return read().phase;
}

const PHASE_PAGE: Record<DemoPhase, string> = {
  nominate: "nominate",
  vote: "vote",
  reveal: "results",
};

/** Switch what the demo shows and open that stage's page (a full load, so everything starts fresh). */
export function setDemoPhase(phase: DemoPhase) {
  write({ ...read(), phase });
  location.assign(`${import.meta.env.BASE_URL}${PHASE_PAGE[phase]}`);
}

/** Forget this browser's demo picks and write-ins. */
export function resetDemo() {
  write({
    phase: read().phase,
    picks: { nominations: {}, votes: {} },
    people: {},
  });
  location.reload();
}

// ---------- sample content ----------
const H = 3_600_000;
const SCHEDULES: Record<DemoPhase, number[]> = {
  // hours from now: nominations open, close, vote opens, closes, reveal
  nominate: [-24, 48, 72, 120, 144],
  vote: [-96, -48, -24, 48, 72],
  reveal: [-144, -120, -96, -48, -1],
};

export function demoConfig(): EventConfig {
  const [a, b, c, d, e] = SCHEDULES[demoPhase()].map((h) =>
    Timestamp.fromMillis(Date.now() + h * H),
  );
  return {
    title: "AIT Winter Awards",
    subtitle: "Celebrating the people who made 2026",
    nominateOpensAt: a,
    nominateClosesAt: b,
    voteOpensAt: c,
    voteClosesAt: d,
    revealAt: e,
  };
}

const person = (
  id: string,
  firstName: string,
  lastName: string,
  year: number | null,
): DirectoryEntry => ({
  id,
  firstName,
  lastName,
  year,
  role: year === null ? "teacher" : "student",
});

export const DEMO_PEOPLE: DirectoryEntry[] = [
  person("s1", "Aidana", "Karimova", 2),
  person("s2", "Erlan", "Sadykov", 3),
  person("s3", "Dias", "", 1),
  person("s4", "Madina", "Omarova", 4),
  person("s5", "Timur", "Bekov", 2),
  person("s6", "Aruzhan", "", 1),
  person("s7", "Nursultan", "Abenov", 3),
  person("s8", "Kamila", "Ivanova", 4),
  person("t1", "Gulnara", "Akhmetova", null),
  person("t2", "Askar", "Zhumabayev", null),
  person("t3", "Elena", "Petrova", null),
];

const CATS: [string, string, string, NomineeType, string[]][] = [
  [
    "debugger",
    "Best Debugger",
    "Finds the bug while everyone else is still reading the stack trace.",
    "student",
    ["s1", "s2", "s3", "s4", "s5"],
  ],
  [
    "friday",
    "Fearless Friday Deployer",
    "Ships to production at 5 pm on a Friday and somehow it works.",
    "student",
    ["s2", "s5", "s7", "s8", "s6"],
  ],
  [
    "groupchat",
    "Group Chat Hero",
    "Answers every 'is there a deadline tomorrow?' at 2 am.",
    "student",
    ["s4", "s1", "s6", "s7", "s3"],
  ],
  [
    "buddy",
    "Best Study Buddy",
    "The one you want next to you before the algorithms exam.",
    "student",
    ["s8", "s3", "s1", "s2", "s5"],
  ],
  [
    "rising",
    "Rising Star",
    "A first- or second-year who already codes like a senior.",
    "student",
    ["s3", "s6", "s1", "s5"],
  ],
  [
    "vibes",
    "Main Character Energy",
    "Walks into the lab like it's a movie scene.",
    "student",
    ["s7", "s4", "s8", "s2", "s1"],
  ],
  [
    "teacher",
    "Teacher of the Year",
    "The teacher who made the hardest subject make sense.",
    "teacher",
    ["t1", "t2", "t3"],
  ],
];

export function demoCategories(): Category[] {
  const shortlisted = demoPhase() !== "nominate";
  return CATS.map(([id, title, description, nomineeType, shortlist], i) => ({
    id,
    title,
    description,
    order: i + 1,
    nomineeType,
    shortlist: shortlisted ? shortlist : [],
    archived: false,
  }));
}

// Made-up vote counts for the reveal, in shortlist order; the visitor's own vote is added on top.
const BASE_COUNTS = [
  [14, 12, 7, 5, 3],
  [9, 13, 6, 4, 2],
  [16, 8, 8, 5, 1],
  [11, 10, 6, 3, 3],
  [12, 9, 4, 2],
  [15, 7, 6, 6, 2],
  [18, 9, 6],
];

export function demoResults(): Results | null {
  if (demoPhase() !== "reveal") return null;
  const store = read();
  const byId = Object.fromEntries(DEMO_PEOPLE.map((p) => [p.id, p]));
  const categories = demoCategories().map((c, i) => {
    const counts: Record<string, number> = {};
    c.shortlist.forEach((id, j) => (counts[id] = BASE_COUNTS[i][j] ?? 0));
    const mine = store.picks.votes[c.id];
    if (mine && mine in counts) counts[mine] += 1;
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    return {
      catId: c.id,
      title: c.title,
      winnerIds: winners(counts),
      counts,
      total,
    };
  });
  return { categories, people: byId };
}

// ---------- the visitor's own ballot ----------
export function demoLoadPicks(round: Round): Record<string, string> {
  return { ...read().picks[round] };
}

export function demoSavePick(
  round: Round,
  catId: string,
  personId: string | null,
) {
  const s = read();
  if (personId) s.picks[round][catId] = personId;
  else delete s.picks[round][catId];
  write(s);
}

export function demoOwnPerson(id: string) {
  return read().people[id] ?? null;
}

/** A write-in: stored as "waiting for approval", one per nomination (replaced if changed). */
export function demoAddPerson(
  catId: string,
  np: {
    firstName: string;
    lastName: string;
    year: number | null;
    role: NomineeType;
  },
): string {
  const s = read();
  const id = `demo_${catId}`;
  s.people[id] = {
    id,
    firstName: tidyName(np.firstName),
    lastName: tidyName(np.lastName),
    year: np.role === "teacher" ? null : np.year,
    role: np.role,
    status: "pending",
  };
  s.picks.nominations[catId] = id;
  write(s);
  return id;
}

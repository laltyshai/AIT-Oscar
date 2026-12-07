import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firebase";
import { personKey, tidyName } from "./names";
import {
  DEMO,
  DEMO_PEOPLE,
  demoAddPerson,
  demoCategories,
  demoConfig,
  demoLoadPicks,
  demoOwnPerson,
  demoResults,
  demoSavePick,
} from "./demo";
import type {
  Category,
  DirectoryEntry,
  EventConfig,
  NomineeType,
  Person,
  Results,
} from "./types";

export type Round = "nominations" | "votes";

export async function loadConfig(): Promise<EventConfig | null> {
  if (DEMO) return demoConfig();
  const s = await getDoc(doc(db, "config", "event"));
  return s.exists() ? (s.data() as EventConfig) : null;
}

export async function loadCategories(
  includeArchived = false,
): Promise<Category[]> {
  if (DEMO) return demoCategories();
  const s = await getDocs(collection(db, "categories"));
  return s.docs
    .map((d): Category => {
      const x = d.data() as Partial<Category>;
      return {
        id: d.id,
        title: x.title ?? "Untitled",
        description: x.description ?? "",
        order: x.order ?? 0,
        nomineeType: x.nomineeType ?? "student",
        shortlist: x.shortlist ?? [],
        archived: x.archived ?? false,
      };
    })
    .filter((c) => includeArchived || !c.archived)
    .sort((a, b) => a.order - b.order);
}

export interface Directory {
  people: DirectoryEntry[];
  /** Merged-away person id → surviving person id. */
  aliases: Record<string, string>;
}

export async function loadDirectory(): Promise<Directory> {
  if (DEMO) return { people: DEMO_PEOPLE, aliases: {} };
  const s = await getDoc(doc(db, "directory", "approved"));
  if (!s.exists()) return { people: [], aliases: {} };
  const d = s.data();
  return {
    people: (d.people ?? []) as DirectoryEntry[],
    aliases: (d.aliases ?? {}) as Record<string, string>,
  };
}

/** Results are only readable once the reveal time has passed; returns null before that. */
export async function loadResults(): Promise<Results | null> {
  if (DEMO) return demoResults();
  try {
    const s = await getDoc(doc(db, "results", "final"));
    return s.exists() ? (s.data() as Results) : null;
  } catch {
    return null; // permission-denied before reveal
  }
}

/** This voter's existing picks for a round, keyed by category id. */
export async function loadMyPicks(
  uid: string,
  round: Round,
  cats: Category[],
): Promise<Record<string, string>> {
  if (DEMO) return demoLoadPicks(round);
  const out: Record<string, string> = {};
  await Promise.all(
    cats.map(async (c) => {
      const s = await getDoc(doc(db, "categories", c.id, round, uid));
      if (s.exists()) out[c.id] = s.data().personId as string;
    }),
  );
  return out;
}

/** A person the voter wrote in themselves (still pending), so their ballot can show the name. */
export async function loadOwnPerson(
  personId: string,
): Promise<(DirectoryEntry & { status: Person["status"] }) | null> {
  if (DEMO) return demoOwnPerson(personId);
  try {
    const s = await getDoc(doc(db, "people", personId));
    if (!s.exists()) return null;
    const p = s.data() as Person;
    return {
      id: s.id,
      firstName: p.firstName,
      lastName: p.lastName,
      year: p.year,
      role: p.role,
      status: p.status,
    };
  } catch {
    return null;
  }
}

export interface NewPerson {
  firstName: string;
  lastName: string;
  year: number | null;
  role: NomineeType;
}

/**
 * Save a Round 1 write-in. If it's a new name, the pending person and the pick are
 * written together in one batch so the rules can see both.
 * Ids for voter-created people are "{uid}_{catId}" (then _2.._9), which the rules enforce.
 */
export async function saveNomination(
  uid: string,
  catId: string,
  pick: { existingId: string } | { newPerson: NewPerson },
  previousPickId?: string,
): Promise<string> {
  if (DEMO) {
    if ("existingId" in pick) {
      demoSavePick("nominations", catId, pick.existingId);
      return pick.existingId;
    }
    return demoAddPerson(catId, pick.newPerson);
  }
  const batch = writeBatch(db);
  let personId: string;
  if ("existingId" in pick) {
    personId = pick.existingId;
  } else {
    // If the voter is replacing a name they wrote in here and it's still pending, edit it
    // in place rather than leaving an orphan entry in the admin's approval queue.
    const own = previousPickId?.startsWith(`${uid}_${catId}`)
      ? await readOwn(previousPickId)
      : null;
    const reuse = own?.status === "pending" ? own : null;
    personId = reuse ? previousPickId! : await freeOwnPersonId(uid, catId);
    const np = pick.newPerson;
    const firstName = tidyName(np.firstName);
    const lastName = tidyName(np.lastName);
    const year = np.role === "teacher" ? null : np.year;
    const ref = doc(db, "people", personId);
    const existing = reuse ? { exists: () => true, data: () => reuse } : null;
    batch.set(ref, {
      firstName,
      lastName,
      year,
      role: np.role,
      key: personKey(firstName, lastName, year),
      status: "pending",
      mergedInto: null,
      createdBy: uid,
      createdAt: existing?.exists()
        ? existing.data().createdAt
        : serverTimestamp(),
    });
  }
  batch.set(doc(db, "categories", catId, "nominations", uid), {
    personId,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
  return personId;
}

async function readOwn(
  id: string,
): Promise<(Person & { createdAt: unknown }) | null> {
  try {
    const s = await getDoc(doc(db, "people", id));
    return s.exists() ? (s.data() as Person & { createdAt: unknown }) : null;
  } catch {
    return null;
  }
}

/** First "{uid}_{catId}[_n]" id this voter hasn't used yet. */
async function freeOwnPersonId(uid: string, catId: string): Promise<string> {
  const candidates = [
    `${uid}_${catId}`,
    ...[2, 3, 4, 5, 6, 7, 8, 9].map((n) => `${uid}_${catId}_${n}`),
  ];
  for (const id of candidates) {
    try {
      const s = await getDoc(doc(db, "people", id));
      if (!s.exists()) return id;
    } catch {
      // Unreadable means it exists and was changed by the admin; try the next id.
    }
  }
  throw new Error(
    "You've added the maximum number of new names in this nomination. Pick one from the suggestions instead.",
  );
}

export async function saveVote(
  uid: string,
  catId: string,
  personId: string,
): Promise<void> {
  if (DEMO) return demoSavePick("votes", catId, personId);
  const batch = writeBatch(db);
  batch.set(doc(db, "categories", catId, "votes", uid), {
    personId,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function clearPick(
  uid: string,
  catId: string,
  round: Round,
): Promise<void> {
  if (DEMO) return demoSavePick(round, catId, null);
  await deleteDoc(doc(db, "categories", catId, round, uid));
}

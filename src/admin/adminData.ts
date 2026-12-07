import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { personKey, tidyName } from "../lib/names";
import { resolvePerson, tally, winners } from "../lib/tally";
import type {
  Category,
  DirectoryEntry,
  EventConfig,
  NomineeType,
  Person,
  Results,
} from "../lib/types";
import type { Round } from "../lib/data";

export interface PickDoc {
  uid: string;
  personId: string;
  updatedAt: Date | null;
}

export type PicksByCat = Record<string, PickDoc[]>;

export async function isAdmin(uid: string): Promise<boolean> {
  try {
    return (await getDoc(doc(db, "admins", uid))).exists();
  } catch {
    return false;
  }
}

export async function loadPeople(): Promise<Person[]> {
  const s = await getDocs(collection(db, "people"));
  return s.docs.map((d): Person => {
    const x = d.data() as Omit<Person, "id">;
    return {
      ...x,
      id: d.id,
      lastName: x.lastName ?? "",
      mergedInto: x.mergedInto ?? null,
    };
  });
}

export async function loadPicks(
  cats: Category[],
  round: Round,
): Promise<PicksByCat> {
  const out: PicksByCat = {};
  await Promise.all(
    cats.map(async (c) => {
      const s = await getDocs(collection(db, "categories", c.id, round));
      out[c.id] = s.docs.map((d) => ({
        uid: d.id,
        personId: d.data().personId as string,
        updatedAt: (d.data().updatedAt as Timestamp | null)?.toDate() ?? null,
      }));
    }),
  );
  return out;
}

// ---------- config ----------
export async function saveConfig(c: EventConfig): Promise<void> {
  await setDoc(doc(db, "config", "event"), c);
}

export function defaultConfig(): EventConfig {
  const day = 86_400_000;
  const start = new Date();
  start.setMinutes(0, 0, 0);
  const at = (d: number) => Timestamp.fromMillis(start.getTime() + d * day);
  return {
    title: "AIT Winter Awards",
    subtitle: "Celebrating the people who made this year",
    nominateOpensAt: at(0),
    nominateClosesAt: at(5),
    voteOpensAt: at(6),
    voteClosesAt: at(10),
    revealAt: at(12),
  };
}

// ---------- categories ----------
function newCategoryId(title: string): string {
  // No underscores: voter-created people ids are "{uid}_{catId}" and the rules split on "_".
  const slug = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
  const rand = Math.random().toString(36).slice(2, 6);
  return slug ? `${slug}-${rand}` : `cat-${rand}`;
}

export async function createCategory(input: {
  title: string;
  description: string;
  nomineeType: NomineeType;
  order: number;
}): Promise<void> {
  await setDoc(doc(db, "categories", newCategoryId(input.title)), {
    ...input,
    shortlist: [],
    archived: false,
  });
}

export async function updateCategory(
  id: string,
  patch: Partial<Omit<Category, "id">>,
): Promise<void> {
  await updateDoc(doc(db, "categories", id), patch);
}

export async function deleteCategory(id: string): Promise<void> {
  await deleteDoc(doc(db, "categories", id));
}

// ---------- people ----------
/** Rebuild the public autocomplete list. Call after every approve / hide / merge / edit. */
export async function rebuildDirectory(people: Person[]): Promise<void> {
  const map = new Map(people.map((p) => [p.id, p]));
  const approved: DirectoryEntry[] = people
    .filter((p) => p.status === "approved" && !p.mergedInto)
    .map((p) => ({
      id: p.id,
      firstName: p.firstName,
      lastName: p.lastName ?? "",
      year: p.year,
      role: p.role,
    }))
    .sort((a, b) => a.firstName.localeCompare(b.firstName));
  const aliases: Record<string, string> = {};
  for (const p of people) {
    if (!p.mergedInto) continue;
    const target = resolvePerson(p.id, map);
    if (target && map.get(target)?.status === "approved")
      aliases[p.id] = target;
  }
  await setDoc(doc(db, "directory", "approved"), {
    people: approved,
    aliases,
    updatedAt: serverTimestamp(),
  });
}

export async function setStatus(
  ids: string[],
  status: Person["status"],
): Promise<void> {
  const batch = writeBatch(db);
  for (const id of ids) batch.update(doc(db, "people", id), { status });
  await batch.commit();
}

export async function editPerson(
  p: Person,
  patch: { firstName: string; lastName: string; year: number | null },
): Promise<void> {
  const firstName = tidyName(patch.firstName);
  const lastName = tidyName(patch.lastName);
  const year = p.role === "teacher" ? null : patch.year;
  await updateDoc(doc(db, "people", p.id), {
    firstName,
    lastName,
    year,
    key: personKey(firstName, lastName, year),
  });
}

/** Merge duplicates into one surviving person; their votes follow automatically in every tally. */
export async function mergePeople(
  sourceIds: string[],
  targetId: string,
): Promise<void> {
  const batch = writeBatch(db);
  for (const id of sourceIds) {
    if (id === targetId) continue;
    batch.update(doc(db, "people", id), {
      mergedInto: targetId,
      status: "approved",
    });
  }
  batch.update(doc(db, "people", targetId), {
    status: "approved",
    mergedInto: null,
  });
  await batch.commit();
}

export async function unmerge(id: string): Promise<void> {
  await updateDoc(doc(db, "people", id), {
    mergedInto: null,
    status: "pending",
  });
}

// ---------- tallies ----------
export function roundTally(
  picks: PickDoc[] | undefined,
  people: Map<string, Person>,
  onlyIds?: string[],
) {
  const ids = (picks ?? [])
    .map((p) => p.personId)
    .filter((id) => !onlyIds || onlyIds.includes(id));
  return tally(ids, people);
}

/** Unique voters across all categories of a round. */
export function uniqueVoters(picks: PicksByCat): number {
  const s = new Set<string>();
  for (const list of Object.values(picks)) for (const p of list) s.add(p.uid);
  return s.size;
}

// ---------- results ----------
export async function publishResults(
  cats: Category[],
  votes: PicksByCat,
  people: Person[],
): Promise<Results> {
  const map = new Map(people.map((p) => [p.id, p]));
  const mentioned: Record<string, DirectoryEntry> = {};
  const categories = cats
    .filter((c) => !c.archived && c.shortlist.length > 0)
    .map((c) => {
      const t = roundTally(votes[c.id], map, c.shortlist);
      // Shortlisted people with zero votes still appear in the breakdown.
      const counts: Record<string, number> = {};
      for (const id of c.shortlist) counts[id] = t.counts[id] ?? 0;
      for (const id of Object.keys(counts)) {
        const p = map.get(id);
        if (p)
          mentioned[id] = {
            id,
            firstName: p.firstName,
            lastName: p.lastName ?? "",
            year: p.year,
            role: p.role,
          };
      }
      return {
        catId: c.id,
        title: c.title,
        winnerIds: winners(counts),
        counts,
        total: t.total,
      };
    });
  const results: Results = { categories, people: mentioned };
  await setDoc(doc(db, "results", "final"), {
    ...results,
    publishedAt: serverTimestamp(),
  });
  return results;
}

export async function loadPublished(): Promise<
  (Results & { publishedAt?: Timestamp }) | null
> {
  const s = await getDoc(doc(db, "results", "final"));
  return s.exists()
    ? (s.data() as Results & { publishedAt?: Timestamp })
    : null;
}

export async function unpublishResults(): Promise<void> {
  await deleteDoc(doc(db, "results", "final"));
}

import { api } from "./api";
import type {
  Category,
  DirectoryEntry,
  EventConfig,
  NomineeType,
  Person,
  Results,
} from "./types";

export type Round = "nominations" | "votes";

export interface EventData {
  config: EventConfig | null;
  categories: Category[];
  directory: DirectoryEntry[];
  /** Merged-away person id → surviving person id. */
  aliases: Record<string, string>;
}

export const loadEvent = () => api<EventData>("GET", "/data/event");

/** Results are only readable once the reveal time has passed; `null` before that. */
export const loadResults = () => api<Results | null>("GET", "/data/results");

export type OwnPerson = DirectoryEntry & { status: Person["status"] };

export interface MyPicks {
  /** Category id → person id. */
  picks: Record<string, string>;
  /** People this voter wrote in themselves, by id (still pending, so not in the directory). */
  own: Record<string, OwnPerson>;
  /** Ids of picked people the organiser has hidden. */
  hidden: string[];
}

export const loadMyPicks = (round: Round) =>
  api<MyPicks>("GET", `/data/picks/${round}`);

export interface NewPerson {
  firstName: string;
  lastName: string;
  year: number | null;
  role: NomineeType;
}

/** Saves this voter's write-in for a category: an existing name or a new one. Returns the person id. */
export async function saveNomination(
  catId: string,
  pick: { existingId: string } | { newPerson: NewPerson },
): Promise<string> {
  const saved = await api<{ personId: string }>(
    "PUT",
    `/data/nominations/${catId}`,
    pick,
  );
  return saved.personId;
}

export async function saveVote(catId: string, personId: string) {
  await api("PUT", `/data/votes/${catId}`, { personId });
}

export async function clearPick(catId: string, round: Round) {
  await api("DELETE", `/data/${round}/${catId}`);
}

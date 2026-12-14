import { api } from "../lib/api";
import { tally } from "../lib/tally";
import type {
  Category,
  EventConfig,
  NomineeType,
  Person,
  PersonStatus,
  Results,
} from "../lib/types";
import type { Round } from "../lib/data";

export interface PickDoc {
  uid: string;
  personId: string;
  updatedAt: string | null;
}

export type PicksByCat = Record<string, PickDoc[]>;

export async function loadConfig(): Promise<EventConfig | null> {
  return (
    await api<{ config: EventConfig | null }>("GET", "/admin/data/config")
  ).config;
}

export async function loadCategories(): Promise<Category[]> {
  return (
    await api<{ categories: Category[] }>("GET", "/admin/data/categories")
  ).categories;
}

export async function loadPeople(): Promise<Person[]> {
  return (await api<{ people: Person[] }>("GET", "/admin/data/people")).people;
}

export async function loadPicks(round: Round): Promise<PicksByCat> {
  return (await api<{ picks: PicksByCat }>("GET", `/admin/data/picks/${round}`))
    .picks;
}

// ---------- config ----------
export async function saveConfig(c: EventConfig): Promise<void> {
  await api("PUT", "/admin/data/config", c);
}

export function defaultConfig(): EventConfig {
  const day = 86_400_000;
  const start = new Date();
  start.setMinutes(0, 0, 0);
  const at = (d: number) => new Date(start.getTime() + d * day).toISOString();
  return {
    nominateOpensAt: at(0),
    nominateClosesAt: at(5),
    voteOpensAt: at(6),
    voteClosesAt: at(10),
    revealAt: at(12),
  };
}

// ---------- categories ----------
export async function createCategory(input: {
  title: string;
  description: string;
  nomineeType: NomineeType;
  order: number;
}): Promise<void> {
  await api("POST", "/admin/data/categories", input);
}

export async function updateCategory(
  id: string,
  patch: Partial<Omit<Category, "id">>,
): Promise<void> {
  await api("PUT", `/admin/data/categories/${id}`, patch);
}

export async function deleteCategory(id: string): Promise<void> {
  await api("DELETE", `/admin/data/categories/${id}`);
}

// ---------- people ----------
export async function setStatus(
  ids: string[],
  status: PersonStatus,
): Promise<void> {
  await api("POST", "/admin/data/people/status", { ids, status });
}

export async function editPerson(
  p: Person,
  patch: { firstName: string; lastName: string; year: number | null },
): Promise<void> {
  await api("PUT", `/admin/data/people/${p.id}`, patch);
}

/** Merge duplicates into one surviving person; their votes follow automatically in every tally. */
export async function mergePeople(
  sourceIds: string[],
  targetId: string,
): Promise<void> {
  await api("POST", "/admin/data/merges", { sourceIds, targetId });
}

export async function unmerge(id: string): Promise<void> {
  await api("DELETE", `/admin/data/merges/${id}`);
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
export type PublishedResults = Results & { publishedAt?: string };

/** Counts the votes on the server and publishes the tallies. */
export async function publishResults(): Promise<Results> {
  return (await api<{ results: Results }>("POST", "/admin/data/results"))
    .results;
}

export async function loadPublished(): Promise<PublishedResults | null> {
  const r = await api<{ results: Results | null; publishedAt: string | null }>(
    "GET",
    "/admin/data/results",
  );
  return r.results
    ? { ...r.results, publishedAt: r.publishedAt ?? undefined }
    : null;
}

export async function unpublishResults(): Promise<void> {
  await api("DELETE", "/admin/data/results");
}

const SERVER_MESSAGES: Record<string, string> = {
  "A first name is required.": "Нужно указать имя.",
  "Choose at least one other entry to merge.":
    "Выберите хотя бы одну другую запись для объединения.",
  "That merge would make two entries point at each other.":
    "Такое объединение создаст цикл: две записи ссылались бы друг на друга.",
  "The shortlist names someone who does not exist.":
    "В шорт-листе указан несуществующий человек.",
  "Organisers only.": "Доступно только организаторам.",
};

/** A Russian message for an API failure: known server texts are translated, others fall back. */
export function adminMessage(e: unknown, fallback: string): string {
  const message = e instanceof Error ? e.message : "";
  return SERVER_MESSAGES[message] ?? fallback;
}

export type NomineeType = "student" | "teacher";
export type PersonStatus = "pending" | "approved" | "hidden";

/** The five moments of the event, as ISO 8601 strings. */
export interface EventConfig {
  nominateOpensAt: string;
  nominateClosesAt: string;
  voteOpensAt: string;
  voteClosesAt: string;
  revealAt: string;
}

export interface Category {
  id: string;
  title: string;
  description: string;
  order: number;
  nomineeType: NomineeType;
  shortlist: string[];
  archived: boolean;
}

export interface Person {
  id: string;
  firstName: string;
  lastName: string;
  year: number | null;
  role: NomineeType;
  key: string;
  status: PersonStatus;
  mergedInto: string | null;
  createdBy: string;
}

/** Slim public entry used for autocomplete and display. */
export interface DirectoryEntry {
  id: string;
  firstName: string;
  lastName: string;
  year: number | null;
  role: NomineeType;
}

export interface Pick {
  personId: string;
}

export interface CategoryResult {
  catId: string;
  title: string;
  winnerIds: string[];
  counts: Record<string, number>;
  total: number;
}

export interface Results {
  categories: CategoryResult[];
  /** Names of everyone mentioned, so the results page needs no other reads. */
  people: Record<string, DirectoryEntry>;
}

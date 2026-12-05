import type { Timestamp } from "firebase/firestore";

export type NomineeType = "student" | "teacher";
export type PersonStatus = "pending" | "approved" | "hidden";

export interface EventConfig {
  title: string;
  subtitle: string;
  nominateOpensAt: Timestamp;
  nominateClosesAt: Timestamp;
  voteOpensAt: Timestamp;
  voteClosesAt: Timestamp;
  revealAt: Timestamp;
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

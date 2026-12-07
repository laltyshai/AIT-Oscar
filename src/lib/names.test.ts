import { describe, expect, it } from "vitest";
import {
  duplicateGroups,
  normalizeName,
  personKey,
  suggest,
  tidyName,
  yearLabel,
} from "./names";
import type { DirectoryEntry } from "./types";

const people: DirectoryEntry[] = [
  {
    id: "a",
    firstName: "Aidana",
    lastName: "Karimova",
    year: 2,
    role: "student",
  },
  { id: "b", firstName: "Aibek", lastName: "", year: 3, role: "student" },
  {
    id: "c",
    firstName: "Erlan",
    lastName: "Sadykov",
    year: 2,
    role: "student",
  },
  {
    id: "t",
    firstName: "Gulnara",
    lastName: "Akhmetova",
    year: null,
    role: "teacher",
  },
];

describe("normalizeName", () => {
  it("collapses case, spaces and Cyrillic/Latin spellings", () => {
    expect(normalizeName("  AIDANA  ")).toBe("aidana");
    expect(normalizeName("Айдана")).toBe(normalizeName("Aidana"));
    expect(normalizeName("Aydana")).toBe(normalizeName("Aidana"));
    expect(normalizeName("Ерлан")).toBe(normalizeName("Yerlan"));
    expect(normalizeName("Ахметова")).toBe(normalizeName("Akhmetova"));
    expect(normalizeName("Zhanna")).toBe(normalizeName("Жанна"));
  });
});

describe("tidyName / personKey / yearLabel", () => {
  it("tidies display names", () => {
    expect(tidyName("  aidana   karimova ")).toBe("Aidana Karimova");
  });
  it("keys differ by year", () => {
    expect(personKey("Aidana", "", 2)).not.toBe(personKey("Aidana", "", 3));
    expect(personKey("Айдана", "", 2)).toBe(personKey("aidana", "", 2));
  });
  it("labels years", () => {
    expect(yearLabel(1)).toBe("1st year");
    expect(yearLabel(4)).toBe("4th year");
    expect(yearLabel(null)).toBe("Teacher");
  });
});

describe("suggest", () => {
  it("matches prefixes, Cyrillic input and small typos", () => {
    expect(
      suggest("aid", people, { role: "student" }).map((p) => p.id),
    ).toEqual(["a"]);
    expect(
      suggest("Айда", people, { role: "student" }).map((p) => p.id),
    ).toEqual(["a"]);
    expect(
      suggest("Adiana", people, { role: "student" }).map((p) => p.id),
    ).toContain("a");
    expect(
      suggest("karim", people, { role: "student" }).map((p) => p.id),
    ).toEqual(["a"]);
  });
  it("filters by role and year", () => {
    expect(
      suggest("ai", people, { role: "student", year: 3 }).map((p) => p.id),
    ).toEqual(["b"]);
    expect(suggest("gul", people, { role: "student" })).toEqual([]);
    expect(
      suggest("gul", people, { role: "teacher" }).map((p) => p.id),
    ).toEqual(["t"]);
  });
});

describe("duplicateGroups", () => {
  it("groups same first name + year unless last names conflict", () => {
    const g = duplicateGroups([
      { id: "1", firstName: "Aidana", lastName: "", year: 2, role: "student" },
      {
        id: "2",
        firstName: "Айдана",
        lastName: "Karimova",
        year: 2,
        role: "student",
      },
      {
        id: "3",
        firstName: "Aidana",
        lastName: "Karimova",
        year: 3,
        role: "student",
      },
      {
        id: "4",
        firstName: "Erlan",
        lastName: "Sadykov",
        year: 2,
        role: "student",
      },
      {
        id: "5",
        firstName: "Erlan",
        lastName: "Omarov",
        year: 2,
        role: "student",
      },
    ]);
    expect(g.map((x) => x.map((p) => p.id).sort())).toEqual([["1", "2"]]);
  });
});

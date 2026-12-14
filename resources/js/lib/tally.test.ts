import { describe, expect, it } from "bun:test";
import {
  percent,
  rank,
  resolvePerson,
  suggestShortlist,
  tally,
  winners,
} from "./tally";
import type { Person } from "./types";

function person(id: string, extra: Partial<Person> = {}): Person {
  return {
    id,
    firstName: id,
    lastName: "",
    year: 1,
    role: "student",
    key: id,
    status: "approved",
    mergedInto: null,
    createdBy: "x",
    ...extra,
  };
}

const people = new Map(
  [
    person("a"),
    person("a2", { mergedInto: "a", status: "pending" }),
    person("a3", { mergedInto: "a2" }),
    person("b"),
    person("h", { status: "hidden" }),
    person("loop1", { mergedInto: "loop2" }),
    person("loop2", { mergedInto: "loop1" }),
  ].map((p) => [p.id, p]),
);

describe("resolvePerson", () => {
  it("follows merge chains", () => {
    expect(resolvePerson("a3", people)).toBe("a");
  });
  it("drops hidden, unknown and cyclic entries", () => {
    expect(resolvePerson("h", people)).toBeNull();
    expect(resolvePerson("nope", people)).toBeNull();
    expect(resolvePerson("loop1", people)).toBeNull();
  });
});

describe("tally", () => {
  it("adds merged votes to the survivor and ignores hidden", () => {
    const t = tally(["a", "a2", "a3", "b", "h", "nope"], people);
    expect(t.counts).toEqual({ a: 3, b: 1 });
    expect(t.total).toBe(4);
    expect(t.ignored).toBe(2);
  });
});

describe("rank / winners", () => {
  it("uses competition ranking and reports joint winners", () => {
    expect(rank({ x: 5, y: 5, z: 2 }).map((r) => r.rank)).toEqual([1, 1, 3]);
    expect(winners({ x: 5, y: 5, z: 2 }).sort()).toEqual(["x", "y"]);
    expect(winners({ x: 0, y: 0 })).toEqual([]);
  });
});

describe("suggestShortlist", () => {
  it("takes the top 5 when there is no tie at the cutoff", () => {
    const s = suggestShortlist({ a: 9, b: 8, c: 7, d: 6, e: 5, f: 4 });
    expect(s.ids).toEqual(["a", "b", "c", "d", "e"]);
    expect(s.tiedAtCutoff).toEqual([]);
  });
  it("flags ties across fifth place", () => {
    const s = suggestShortlist({ a: 9, b: 8, c: 7, d: 6, e: 3, f: 3, g: 1 });
    expect(s.ids).toEqual(["a", "b", "c", "d"]);
    expect(s.tiedAtCutoff.sort()).toEqual(["e", "f"]);
  });
  it("returns everyone when fewer than 5", () => {
    expect(suggestShortlist({ a: 1, b: 2 }).ids).toEqual(["b", "a"]);
  });
});

describe("percent", () => {
  it("rounds to one decimal and handles zero", () => {
    expect(percent(1, 3)).toBe(33.3);
    expect(percent(0, 0)).toBe(0);
  });
});

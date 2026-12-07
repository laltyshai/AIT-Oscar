// Security-rules tests. Run with `npm run test:rules` (starts the Firestore emulator).
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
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
  type Firestore,
} from "firebase/firestore";

let env: RulesTestEnvironment;
const H = 3_600_000;
const at = (offsetH: number) => Timestamp.fromMillis(Date.now() + offsetH * H);

type Phase = "nominate" | "vote" | "waiting" | "reveal";
const SCHEDULES: Record<Phase, number[]> = {
  // nominateOpens, nominateCloses, voteOpens, voteCloses, reveal (hours from now)
  nominate: [-1, 1, 2, 3, 4],
  vote: [-4, -3, -1, 1, 2],
  waiting: [-6, -5, -4, -3, 1],
  reveal: [-6, -5, -4, -3, -1],
};

async function seed(phase: Phase) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const [a, b, c, d, e] = SCHEDULES[phase].map(at);
    await setDoc(doc(db, "config/event"), {
      title: "Test",
      subtitle: "",
      nominateOpensAt: a,
      nominateClosesAt: b,
      voteOpensAt: c,
      voteClosesAt: d,
      revealAt: e,
    });
    await setDoc(doc(db, "admins/admin"), {});
    await setDoc(doc(db, "categories/best"), {
      title: "Best",
      description: "",
      order: 1,
      nomineeType: "student",
      shortlist: ["p1"],
      archived: false,
    });
    await setDoc(doc(db, "categories/prof"), {
      title: "Prof",
      description: "",
      order: 2,
      nomineeType: "teacher",
      shortlist: [],
      archived: false,
    });
    const base = {
      lastName: "",
      key: "k",
      mergedInto: null,
      createdBy: "someone",
      createdAt: Timestamp.now(),
    };
    await setDoc(doc(db, "people/p1"), {
      ...base,
      firstName: "Aidana",
      year: 2,
      role: "student",
      status: "approved",
    });
    await setDoc(doc(db, "people/p2"), {
      ...base,
      firstName: "Erlan",
      year: 3,
      role: "student",
      status: "approved",
    });
    await setDoc(doc(db, "people/hid"), {
      ...base,
      firstName: "Joke",
      year: 1,
      role: "student",
      status: "hidden",
    });
    await setDoc(doc(db, "people/t1"), {
      ...base,
      firstName: "Gulnara",
      year: null,
      role: "teacher",
      status: "approved",
    });
    await setDoc(doc(db, "results/final"), { categories: [], people: {} });
    await setDoc(doc(db, "categories/best/votes/other"), {
      personId: "p1",
      updatedAt: Timestamp.now(),
    });
  });
}

const voter = (uid = "alice"): Firestore =>
  env
    .authenticatedContext(uid, { firebase: { sign_in_provider: "anonymous" } })
    .firestore() as unknown as Firestore;
const admin = (): Firestore =>
  env
    .authenticatedContext("admin", { email: "admin@uni.edu" })
    .firestore() as unknown as Firestore;

function newPerson(uid: string, extra: Record<string, unknown> = {}) {
  return {
    firstName: "Dana",
    lastName: "",
    year: 1,
    role: "student",
    key: "dana||1",
    status: "pending",
    mergedInto: null,
    createdBy: uid,
    createdAt: serverTimestamp(),
    ...extra,
  };
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-winter-awards",
    firestore: {
      rules: readFileSync("firestore.rules", "utf8"),
      host: "127.0.0.1",
      port: 8080,
    },
  });
});
afterAll(async () => env?.cleanup());
beforeEach(async () => env.clearFirestore());

describe("round 1: nominations", () => {
  beforeEach(() => seed("nominate"));

  it("a voter nominates an existing approved person", async () => {
    await assertSucceeds(
      setDoc(doc(voter(), "categories/best/nominations/alice"), {
        personId: "p1",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it("a voter writes in a new person and nominates them in one batch", async () => {
    const db = voter();
    const b = writeBatch(db);
    b.set(doc(db, "people/alice_best"), newPerson("alice"));
    b.set(doc(db, "categories/best/nominations/alice"), {
      personId: "alice_best",
      updatedAt: serverTimestamp(),
    });
    await assertSucceeds(b.commit());
  });

  it("can't write someone else's ballot", async () => {
    await assertFails(
      setDoc(doc(voter(), "categories/best/nominations/bob"), {
        personId: "p1",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it("can't nominate a hidden person or the wrong role", async () => {
    await assertFails(
      setDoc(doc(voter(), "categories/best/nominations/alice"), {
        personId: "hid",
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      setDoc(doc(voter(), "categories/prof/nominations/alice"), {
        personId: "p1",
        updatedAt: serverTimestamp(),
      }),
    );
    await assertSucceeds(
      setDoc(doc(voter(), "categories/prof/nominations/alice"), {
        personId: "t1",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it("can't add extra fields or fake the timestamp", async () => {
    await assertFails(
      setDoc(doc(voter(), "categories/best/nominations/alice"), {
        personId: "p1",
        updatedAt: serverTimestamp(),
        weight: 100,
      }),
    );
    await assertFails(
      setDoc(doc(voter(), "categories/best/nominations/alice"), {
        personId: "p1",
        updatedAt: Timestamp.fromMillis(0),
      }),
    );
  });

  it("can't self-approve, use someone else's id, or exceed the id pattern", async () => {
    await assertFails(
      setDoc(
        doc(voter(), "people/alice_best"),
        newPerson("alice", { status: "approved" }),
      ),
    );
    await assertFails(
      setDoc(doc(voter(), "people/bob_best"), newPerson("alice")),
    );
    await assertFails(
      setDoc(doc(voter(), "people/alice_nosuchcat"), newPerson("alice")),
    );
    await assertFails(
      setDoc(doc(voter(), "people/alice_best_10"), newPerson("alice")),
    );
    await assertSucceeds(
      setDoc(doc(voter(), "people/alice_best_2"), newPerson("alice")),
    );
  });

  it("validates student year and teacher role", async () => {
    await assertFails(
      setDoc(
        doc(voter(), "people/alice_best"),
        newPerson("alice", { year: 5 }),
      ),
    );
    await assertFails(
      setDoc(
        doc(voter(), "people/alice_best"),
        newPerson("alice", { year: null }),
      ),
    );
    await assertFails(
      setDoc(
        doc(voter(), "people/alice_prof"),
        newPerson("alice", { role: "teacher", year: 2 }),
      ),
    );
    await assertSucceeds(
      setDoc(
        doc(voter(), "people/alice_prof"),
        newPerson("alice", { role: "teacher", year: null }),
      ),
    );
  });

  it("the author can fix a pending entry but not approve it", async () => {
    const db = voter();
    await setDoc(doc(db, "people/alice_best"), newPerson("alice"));
    const snap = await getDoc(doc(db, "people/alice_best"));
    await assertSucceeds(
      setDoc(
        doc(db, "people/alice_best"),
        newPerson("alice", {
          firstName: "Dana K",
          createdAt: snap.data()!.createdAt,
        }),
      ),
    );
    await assertFails(
      updateDoc(doc(db, "people/alice_best"), { status: "approved" }),
    );
  });

  it("voters can't list people, but can read their own and check free ids", async () => {
    await assertFails(getDocs(collection(voter(), "people")));
    await assertFails(getDoc(doc(voter(), "people/p1")));
    await assertSucceeds(getDoc(doc(voter(), "people/alice_best_3")));
  });

  it("no voting in round 2 yet", async () => {
    await assertFails(
      setDoc(doc(voter(), "categories/best/votes/alice"), {
        personId: "p1",
        updatedAt: serverTimestamp(),
      }),
    );
  });
});

describe("round 2: votes", () => {
  beforeEach(() => seed("vote"));

  it("votes only for shortlisted people", async () => {
    await assertSucceeds(
      setDoc(doc(voter(), "categories/best/votes/alice"), {
        personId: "p1",
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      setDoc(doc(voter(), "categories/best/votes/alice"), {
        personId: "p2",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it("can change and clear their own vote, not others'", async () => {
    const db = voter();
    await assertSucceeds(
      setDoc(doc(db, "categories/best/votes/alice"), {
        personId: "p1",
        updatedAt: serverTimestamp(),
      }),
    );
    await assertSucceeds(getDoc(doc(db, "categories/best/votes/alice")));
    await assertSucceeds(deleteDoc(doc(db, "categories/best/votes/alice")));
    await assertFails(getDoc(doc(db, "categories/best/votes/other")));
    await assertFails(deleteDoc(doc(db, "categories/best/votes/other")));
  });

  it("nobody but admins can read the vote list", async () => {
    await assertFails(getDocs(collection(voter(), "categories/best/votes")));
    await assertSucceeds(getDocs(collection(admin(), "categories/best/votes")));
  });

  it("round 1 is closed", async () => {
    await assertFails(
      setDoc(doc(voter(), "categories/best/nominations/alice"), {
        personId: "p1",
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      setDoc(doc(voter(), "people/alice_best"), newPerson("alice")),
    );
  });

  it("voters can't edit config, categories or results", async () => {
    await assertFails(
      updateDoc(doc(voter(), "config/event"), { title: "Hacked" }),
    );
    await assertFails(
      updateDoc(doc(voter(), "categories/best"), { shortlist: ["p2"] }),
    );
    await assertFails(
      setDoc(doc(voter(), "results/final"), { categories: [] }),
    );
    await assertFails(setDoc(doc(voter(), "admins/alice"), {}));
  });
});

describe("results", () => {
  it("are hidden before the reveal, even after voting closes", async () => {
    await seed("waiting");
    await assertFails(getDoc(doc(voter(), "results/final")));
    await assertFails(
      setDoc(doc(voter(), "categories/best/votes/alice"), {
        personId: "p1",
        updatedAt: serverTimestamp(),
      }),
    );
    await assertSucceeds(getDoc(doc(admin(), "results/final")));
    await assertSucceeds(
      setDoc(doc(admin(), "results/final"), { categories: [], people: {} }),
    );
  });

  it("are public after the reveal", async () => {
    await seed("reveal");
    await assertSucceeds(getDoc(doc(voter(), "results/final")));
    await assertSucceeds(
      getDoc(
        doc(
          env.unauthenticatedContext().firestore() as unknown as Firestore,
          "results/final",
        ),
      ),
    );
  });
});

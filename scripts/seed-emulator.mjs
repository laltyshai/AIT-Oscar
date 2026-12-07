// Seeds the LOCAL emulators with demo data. Never touches a real Firebase project.
// Usage (emulators must be running: `npm run emulators`):
//   npm run seed                 -> Round 1 open
//   npm run seed -- vote         -> Round 2 open (shortlists built)
//   npm run seed -- reveal       -> results published and public
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, setDoc, Timestamp } from "firebase/firestore";

const PROJECT = "demo-winter-awards";
// Emulator-only demo organiser account.
const ADMIN_EMAIL = "admin@demo.test";
const ADMIN_PASSWORD = "winter-demo-2026";

const phase = process.argv[2] ?? "nominate";
const H = 3_600_000;
const at = (h) => Timestamp.fromMillis(Date.now() + h * H);
const schedules = {
  nominate: [-1, 48, 72, 120, 144],
  vote: [-72, -24, -1, 48, 96],
  reveal: [-96, -72, -48, -24, -0.01],
};
if (!schedules[phase])
  throw new Error(`Unknown phase "${phase}". Use nominate, vote or reveal.`);

async function adminUid() {
  const base = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1";
  const body = JSON.stringify({
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    returnSecureToken: true,
  });
  const headers = { "Content-Type": "application/json" };
  let r = await fetch(`${base}/accounts:signUp?key=demo-key`, {
    method: "POST",
    headers,
    body,
  });
  if (!r.ok)
    r = await fetch(`${base}/accounts:signInWithPassword?key=demo-key`, {
      method: "POST",
      headers,
      body,
    });
  if (!r.ok) throw new Error(`Auth emulator: ${await r.text()}`);
  return (await r.json()).localId;
}

const categories = [
  [
    "debugger",
    "Best Debugger",
    "Finds the bug while everyone else is still reading the stack trace.",
    "student",
  ],
  [
    "friday",
    "Fearless Friday Deployer",
    "Ships to production at 5 pm on a Friday and somehow it works.",
    "student",
  ],
  [
    "groupchat",
    "Group Chat Hero",
    "Answers every 'is there a deadline tomorrow?' at 2 am.",
    "student",
  ],
  [
    "buddy",
    "Best Study Buddy",
    "The one you want next to you before the algorithms exam.",
    "student",
  ],
  [
    "rising",
    "Rising Star",
    "A first- or second-year who already codes like a senior.",
    "student",
  ],
  [
    "vibes",
    "Main Character Energy",
    "Walks into the lab like it's a movie scene.",
    "student",
  ],
  [
    "teacher",
    "Teacher of the Year",
    "The teacher who made the hardest subject make sense.",
    "teacher",
  ],
];

const people = [
  ["s1", "Aidana", "Karimova", 2],
  ["s2", "Erlan", "Sadykov", 3],
  ["s3", "Dias", "", 1],
  ["s4", "Madina", "Omarova", 4],
  ["s5", "Timur", "Bekov", 2],
  ["s6", "Aruzhan", "", 1],
  ["s7", "Nursultan", "Abenov", 3],
  ["s8", "Kamila", "Ivanova", 4],
  ["t1", "Gulnara", "Akhmetova", null],
  ["t2", "Askar", "Zhumabayev", null],
  ["t3", "Elena", "Petrova", null],
];

const env = await initializeTestEnvironment({
  projectId: PROJECT,
  firestore: { host: "127.0.0.1", port: 8080 },
});
await env.clearFirestore();
const uid = await adminUid();

await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  const [a, b, c, d, e] = schedules[phase].map(at);
  await setDoc(doc(db, "config/event"), {
    title: "AIT Winter Awards",
    subtitle: "Celebrating the people who made 2026",
    nominateOpensAt: a,
    nominateClosesAt: b,
    voteOpensAt: c,
    voteClosesAt: d,
    revealAt: e,
  });
  await setDoc(doc(db, `admins/${uid}`), { email: ADMIN_EMAIL });

  const base = {
    mergedInto: null,
    createdBy: "seed",
    createdAt: Timestamp.now(),
    status: "approved",
  };
  for (const [id, firstName, lastName, year] of people) {
    await setDoc(doc(db, `people/${id}`), {
      ...base,
      firstName,
      lastName,
      year,
      role: year === null ? "teacher" : "student",
      key: `${firstName.toLowerCase()}|${lastName.toLowerCase()}|${year ?? "t"}`,
    });
  }
  // Pending write-ins for the approval queue, including a likely duplicate.
  await setDoc(doc(db, "people/voterx_debugger"), {
    ...base,
    status: "pending",
    createdBy: "voterx",
    firstName: "Aidana",
    lastName: "",
    year: 2,
    role: "student",
    key: "aidana||2",
  });
  await setDoc(doc(db, "people/votery_vibes"), {
    ...base,
    status: "pending",
    createdBy: "votery",
    firstName: "Zarina",
    lastName: "",
    year: 3,
    role: "student",
    key: "zarina||3",
  });

  const students = people.filter((p) => p[3] !== null).map((p) => p[0]);
  const teachers = people.filter((p) => p[3] === null).map((p) => p[0]);
  const shortlists = {};
  for (const [i, [id, title, description, type]] of categories.entries()) {
    const pool = type === "teacher" ? teachers : students;
    shortlists[id] =
      phase === "nominate" ? [] : pool.slice(0, Math.min(5, pool.length));
    await setDoc(doc(db, `categories/${id}`), {
      title,
      description,
      order: i + 1,
      nomineeType: type,
      shortlist: shortlists[id],
      archived: false,
    });
    // Fake ballots skewed toward the first few people.
    for (let v = 0; v < 40; v++) {
      const pick = pool[Math.floor(Math.pow(Math.random(), 1.8) * pool.length)];
      const when = Timestamp.fromMillis(Date.now() - Math.random() * 30 * H);
      await setDoc(doc(db, `categories/${id}/nominations/voter${v}`), {
        personId: pick,
        updatedAt: when,
      });
      if (phase !== "nominate") {
        const sl = shortlists[id];
        await setDoc(doc(db, `categories/${id}/votes/voter${v}`), {
          personId: sl[Math.floor(Math.pow(Math.random(), 1.5) * sl.length)],
          updatedAt: when,
        });
      }
    }
  }
  await setDoc(doc(db, "people/voterx_debugger"), {
    ...base,
    status: "pending",
    createdBy: "voterx",
    firstName: "Aidana",
    lastName: "",
    year: 2,
    role: "student",
    key: "aidana||2",
  });
  await setDoc(doc(db, "categories/debugger/nominations/voterx"), {
    personId: "voterx_debugger",
    updatedAt: Timestamp.now(),
  });

  await setDoc(doc(db, "directory/approved"), {
    people: people.map(([id, firstName, lastName, year]) => ({
      id,
      firstName,
      lastName,
      year,
      role: year === null ? "teacher" : "student",
    })),
    aliases: {},
  });
});

await env.cleanup();
console.log(
  `Seeded phase "${phase}". Admin sign-in for the emulator: ${ADMIN_EMAIL} (password in scripts/seed-emulator.mjs)`,
);
if (phase === "reveal")
  console.log(
    "Open /admin/results and click Publish to create the public results.",
  );

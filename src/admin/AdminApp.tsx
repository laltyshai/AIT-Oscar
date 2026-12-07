import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { Link, NavLink, Route, Routes } from "react-router-dom";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import { auth } from "../lib/firebase";
import { loadCategories, loadConfig } from "../lib/data";
import { phaseAt, type Phase } from "../lib/phase";
import type { Category, EventConfig, Person } from "../lib/types";
import { isAdmin, loadPeople, loadPicks, type PicksByCat } from "./adminData";
import Overview from "./Overview";
import Schedule from "./Schedule";
import Categories from "./Categories";
import People from "./People";
import Shortlist from "./Shortlist";
import Publish from "./Publish";
import "./admin.css";
import { SEAL } from "../lib/asset";
import { DEMO } from "../lib/demo";

interface AdminState {
  config: EventConfig | null;
  categories: Category[];
  people: Person[];
  peopleById: Map<string, Person>;
  nominations: PicksByCat;
  votes: PicksByCat;
  phase: Phase | null;
  refresh: () => Promise<void>;
  refreshing: boolean;
}

const Ctx = createContext<AdminState | null>(null);
export function useAdmin(): AdminState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAdmin outside provider");
  return v;
}

export default function AdminApp() {
  if (DEMO) return <DemoAdminNotice />;
  return <RealAdminApp />;
}

function DemoAdminNotice() {
  return (
    <div className="admin admin-gate">
      <img src={SEAL} alt="" width={56} height={56} />
      <h1>Organiser dashboard</h1>
      <p>
        This copy of the site is a demo with sample data, so there's no
        dashboard yet. Once the site is connected to Firebase, organisers sign
        in here to add nominations, approve names, build the shortlist, watch
        the statistics and publish the results.
      </p>
      <Link to="/" className="btn btn-primary">
        Back to the voting site
      </Link>
    </div>
  );
}

function RealAdminApp() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(
    () =>
      onAuthStateChanged(auth, async (u) => {
        setUser(u);
        setAllowed(u && !u.isAnonymous ? await isAdmin(u.uid) : null);
      }),
    [],
  );

  if (user === undefined)
    return <p className="loading">Checking your session…</p>;
  if (!user || user.isAnonymous) return <Login />;
  if (allowed === null) return <p className="loading">Checking access…</p>;
  if (!allowed)
    return (
      <div className="admin admin-gate">
        <h1>No admin access</h1>
        <p>
          You're signed in as {user.email}, but this account isn't an organiser.
          Ask the project owner to add a document with your user id in the{" "}
          <code>admins</code> collection:
        </p>
        <p>
          <code>{user.uid}</code>
        </p>
        <button className="btn btn-ghost" onClick={() => signOut(auth)}>
          Sign out
        </button>
      </div>
    );
  return <Dashboard user={user} />;
}

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch {
      setErr("That email and password don't match an organiser account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin admin-gate">
      <img src={SEAL} alt="" width={56} height={56} />
      <h1>Organiser sign in</h1>
      <form onSubmit={submit} className="stack">
        <label>
          <span className="field-label">Email</span>
          <input
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label>
          <span className="field-label">Password</span>
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {err && (
          <p className="field-error" role="alert">
            {err}
          </p>
        )}
        <button className="btn btn-primary" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <Link to="/">Back to the voting site</Link>
    </div>
  );
}

function Dashboard({ user }: { user: User }) {
  const [data, setData] = useState<
    Omit<AdminState, "refresh" | "refreshing" | "phase" | "peopleById">
  >({
    config: null,
    categories: [],
    people: [],
    nominations: {},
    votes: {},
  });
  const [refreshing, setRefreshing] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      const [config, categories, people] = await Promise.all([
        loadConfig(),
        loadCategories(true),
        loadPeople(),
      ]);
      const [nominations, votes] = await Promise.all([
        loadPicks(categories, "nominations"),
        loadPicks(categories, "votes"),
      ]);
      setData({ config, categories, people, nominations, votes });
    } catch (e) {
      console.error(e);
      setError(
        "Couldn't load data. Check your connection and that this account is an admin.",
      );
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const value = useMemo<AdminState>(
    () => ({
      ...data,
      peopleById: new Map(data.people.map((p) => [p.id, p])),
      phase: data.config ? phaseAt(data.config) : null,
      refresh,
      refreshing,
    }),
    [data, refresh, refreshing],
  );

  const pending = data.people.filter(
    (p) => p.status === "pending" && !p.mergedInto,
  ).length;

  return (
    <Ctx.Provider value={value}>
      <div className="admin">
        <header className="admin-top">
          <Link to="/admin" className="brand">
            <img src={SEAL} alt="" width={26} height={26} />
            <span>Organiser dashboard</span>
          </Link>
          <div className="admin-top-actions">
            <button
              className="btn btn-ghost"
              onClick={refresh}
              disabled={refreshing}
            >
              {refreshing ? "Refreshing…" : "Refresh data"}
            </button>
            <span className="muted admin-user">{user.email}</span>
            <button className="btn btn-quiet" onClick={() => signOut(auth)}>
              Sign out
            </button>
          </div>
        </header>
        <nav className="admin-nav" aria-label="Dashboard sections">
          <NavLink end to="/admin">
            Overview
          </NavLink>
          <NavLink to="/admin/schedule">Schedule</NavLink>
          <NavLink to="/admin/nominations">Nominations</NavLink>
          <NavLink to="/admin/people">
            People{pending > 0 && <span className="badge">{pending}</span>}
          </NavLink>
          <NavLink to="/admin/shortlist">Shortlist</NavLink>
          <NavLink to="/admin/results">Results</NavLink>
          <a href={import.meta.env.BASE_URL} target="_blank" rel="noreferrer">
            Open voting site
          </a>
        </nav>
        <main className="admin-main">
          {error && (
            <div className="notice notice-error" role="alert">
              <p>{error}</p>
            </div>
          )}
          <Routes>
            <Route index element={<Overview />} />
            <Route path="schedule" element={<Schedule />} />
            <Route path="nominations" element={<Categories />} />
            <Route path="people" element={<People />} />
            <Route path="shortlist" element={<Shortlist />} />
            <Route path="results" element={<Publish />} />
          </Routes>
        </main>
      </div>
    </Ctx.Provider>
  );
}

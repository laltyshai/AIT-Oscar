import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Link, router, usePage } from "@inertiajs/react";
import { LocaleProvider } from "../i18n/LocaleContext";
import { phaseAt, type Phase } from "../lib/phase";
import type { Category, EventConfig, Person } from "../lib/types";
import {
  loadCategories,
  loadConfig,
  loadPeople,
  loadPicks,
  type PicksByCat,
} from "./adminData";
import Overview from "./Overview";
import Schedule from "./Schedule";
import Categories from "./Categories";
import People from "./People";
import Shortlist from "./Shortlist";
import Publish from "./Publish";
import { SEAL } from "../lib/asset";

export type Section =
  "overview" | "schedule" | "nominations" | "people" | "shortlist" | "results";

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

const PATHS: Record<Section, string> = {
  overview: "/admin",
  schedule: "/admin/schedule",
  nominations: "/admin/nominations",
  people: "/admin/people",
  shortlist: "/admin/shortlist",
  results: "/admin/results",
};

function NavLink({
  section,
  current,
  children,
}: {
  section: Section;
  current: Section;
  children: ReactNode;
}) {
  const active = section === current;
  return (
    <Link
      href={PATHS[section]}
      className={active ? "active" : undefined}
      aria-current={active ? "page" : undefined}
      preserveState
    >
      {children}
    </Link>
  );
}

export function AdminGate({ children }: { children: ReactNode }) {
  return (
    <LocaleProvider forced="ru">
      <div className="admin admin-gate">
        <img src={SEAL} alt="" width={56} height={56} />
        {children}
      </div>
    </LocaleProvider>
  );
}

export default function Dashboard({ section }: { section: Section }) {
  const { user } = usePage<{ user: { email: string } | null }>().props;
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
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      const [config, categories, people, nominations, votes] =
        await Promise.all([
          loadConfig(),
          loadCategories(),
          loadPeople(),
          loadPicks("nominations"),
          loadPicks("votes"),
        ]);
      setData({ config, categories, people, nominations, votes });
      setLoaded(true);
    } catch (e) {
      console.error(e);
      setError(
        "Не удалось загрузить данные. Проверьте соединение и войдите заново.",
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
          <Link href="/admin" className="brand">
            <img src={SEAL} alt="" width={26} height={26} />
            <span>Панель организатора</span>
          </Link>
          <div className="admin-top-actions">
            <button
              className="btn btn-ghost"
              onClick={refresh}
              disabled={refreshing}
            >
              {refreshing ? "Обновление…" : "Обновить данные"}
            </button>
            <span className="muted admin-user">{user?.email}</span>
            <button
              className="btn btn-quiet"
              onClick={() => router.post("/admin/logout")}
            >
              Выйти
            </button>
          </div>
        </header>
        <nav className="admin-nav" aria-label="Разделы панели">
          <NavLink section="overview" current={section}>
            Обзор
          </NavLink>
          <NavLink section="schedule" current={section}>
            Расписание
          </NavLink>
          <NavLink section="nominations" current={section}>
            Номинации
          </NavLink>
          <NavLink section="people" current={section}>
            Люди{pending > 0 && <span className="badge">{pending}</span>}
          </NavLink>
          <NavLink section="shortlist" current={section}>
            Шорт-лист
          </NavLink>
          <NavLink section="results" current={section}>
            Результаты
          </NavLink>
          <a href="/" target="_blank" rel="noreferrer">
            Открыть сайт голосования
          </a>
        </nav>
        <main className="admin-main">
          {error && (
            <div className="notice notice-error" role="alert">
              <p>{error}</p>
            </div>
          )}
          {!loaded && !error && <p className="loading">Загрузка…</p>}
          {loaded && section === "overview" && <Overview />}
          {loaded && section === "schedule" && <Schedule />}
          {loaded && section === "nominations" && <Categories />}
          {loaded && section === "people" && <People />}
          {loaded && section === "shortlist" && <Shortlist />}
          {loaded && section === "results" && <Publish />}
        </main>
      </div>
    </Ctx.Provider>
  );
}

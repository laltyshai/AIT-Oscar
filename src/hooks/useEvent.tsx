import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { loadCategories, loadConfig, loadDirectory } from "../lib/data";
import { phaseAt, type Phase } from "../lib/phase";
import type { Category, DirectoryEntry, EventConfig } from "../lib/types";

interface EventState {
  loading: boolean;
  error: string | null;
  config: EventConfig | null;
  categories: Category[];
  directory: DirectoryEntry[];
  aliases: Record<string, string>;
  phase: Phase;
  now: Date;
}

const Ctx = createContext<EventState | null>(null);

export function EventProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Omit<EventState, "phase" | "now">>({
    loading: true,
    error: null,
    config: null,
    categories: [],
    directory: [],
    aliases: {},
  });
  const now = useNow(1000);

  useEffect(() => {
    let alive = true;
    Promise.all([loadConfig(), loadCategories(), loadDirectory()])
      .then(([config, categories, dir]) => {
        if (alive)
          setState({
            loading: false,
            error: null,
            config,
            categories,
            directory: dir.people,
            aliases: dir.aliases,
          });
      })
      .catch((e: unknown) => {
        console.error(e);
        if (alive)
          setState((s) => ({
            ...s,
            loading: false,
            error:
              "We couldn't reach the voting server. Check your connection and reload the page.",
          }));
      });
    return () => {
      alive = false;
    };
  }, []);

  const phase: Phase = state.config ? phaseAt(state.config, now) : "before";
  const value = useMemo(() => ({ ...state, phase, now }), [state, phase, now]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useEvent(): EventState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useEvent outside EventProvider");
  return v;
}

export function useNow(intervalMs: number): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

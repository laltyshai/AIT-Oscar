import { lazy, Suspense } from "react";
import { Link, NavLink, Route, Routes } from "react-router-dom";
import { EventProvider, useEvent } from "./hooks/useEvent";
import { SnowCap } from "./components/SnowEdge";
import ChristmasLights from "./components/ChristmasLights";
import DemoBar from "./components/DemoBar";
import { DEMO } from "./lib/demo";
import Home from "./pages/Home";
import Nominate from "./pages/Nominate";
import Vote from "./pages/Vote";
import Results from "./pages/Results";
import { SEAL } from "./lib/asset";

const AdminApp = lazy(() => import("./admin/AdminApp"));

export default function App() {
  return (
    <Routes>
      <Route
        path="/admin/*"
        element={
          <Suspense fallback={<p className="loading">Loading dashboard…</p>}>
            <AdminApp />
          </Suspense>
        }
      />
      <Route
        path="*"
        element={
          <EventProvider>
            <VoterShell />
          </EventProvider>
        }
      />
    </Routes>
  );
}

function VoterShell() {
  const ev = useEvent();
  const title = ev.config?.title ?? "Winter Awards";
  return (
    <div className="shell">
      <header className="topbar">
        <Link to="/" className="brand">
          <img src={SEAL} alt="" width={28} height={28} />
          <span>{title}</span>
        </Link>
        <nav aria-label="Main">
          {ev.phase === "nominate" && (
            <NavLink to="/nominate">Nominate</NavLink>
          )}
          {ev.phase === "vote" && <NavLink to="/vote">Vote</NavLink>}
          {(ev.phase === "waiting" || ev.phase === "reveal") && (
            <NavLink to="/results">Results</NavLink>
          )}
        </nav>
        <ChristmasLights />
      </header>
      <main id="main">
        {ev.loading ? (
          <p className="loading">Warming up…</p>
        ) : ev.error ? (
          <div className="notice notice-error" role="alert">
            <p>{ev.error}</p>
          </div>
        ) : !ev.config ? (
          <div className="notice">
            <p>The awards haven't been set up yet. Check back soon.</p>
          </div>
        ) : (
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/nominate" element={<Nominate />} />
            <Route path="/vote" element={<Vote />} />
            <Route path="/results" element={<Results />} />
            <Route path="*" element={<Home />} />
          </Routes>
        )}
      </main>
      {DEMO && <DemoBar />}
      <footer className="footer">
        <SnowCap />
        <p>
          Your ballot is remembered by this browser. You can change it until the
          round closes.
        </p>
      </footer>
    </div>
  );
}

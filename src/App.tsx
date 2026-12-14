import { lazy, Suspense } from "react";
const Benchmark = lazy(() =>
  import("./benchmark").then((module) => ({
    default: module.BrowserAiBenchmark,
  })),
);
const Dashboard = lazy(() =>
  import("./benchmark/capability-dashboard/CapabilityDashboard").then(
    (module) => ({ default: module.CapabilityDashboard }),
  ),
);
/** Read-only evidence exploration is isolated from benchmark initialization and autorun. */
export function App() {
  const dashboard =
    new URLSearchParams(window.location.search).get("view") === "dashboard";
  return (
    <>
      <nav className="app-navigation" aria-label="BML views">
        <a href="?view=dashboard" aria-current={dashboard ? "page" : undefined}>
          Model comparison
        </a>
        <a href="?" aria-current={!dashboard ? "page" : undefined}>
          Evaluate &amp; build tests
        </a>
      </nav>
      <Suspense fallback={<p role="status">Loading BML view…</p>}>
        {dashboard ? <Dashboard /> : <Benchmark />}
      </Suspense>
    </>
  );
}

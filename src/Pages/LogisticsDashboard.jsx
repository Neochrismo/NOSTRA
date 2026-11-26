import { deliveryTime } from "../lib/shipping";
import RateCardSummary from "../components/RateCardSummary";
import ProviderBookings from "../components/ProviderBookings";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { logisticsRequest } from "../lib/logistics-api";
export default function LogisticsDashboard() {
  const { user, loading } = useAuth(),
    [state, setState] = useState(null),
    [attempt, setAttempt] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    logisticsRequest("/dashboard", { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted)
          setState({ owner: userId, attempt, ...result });
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setState({ owner: userId, attempt, error: e.message });
      });
    return () => controller.abort();
  }, [userId, attempt]);
  useEffect(() => {
    const refresh = () => setAttempt((n) => n + 1);
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  const current =
      state && state.owner === userId && state.attempt === attempt
        ? state
        : null,
    data = current?.data;
  return (
    <main className="max-w-6xl mx-auto p-4 sm:p-8 min-h-[70vh]">
      <Link to="/dashboard" className="underline text-green-800">
        ← Your dashboards
      </Link>
      <Link
        to="/order-problems"
        className="inline-block text-sm underline text-green-800 mb-3"
      >
        Order problems &amp; responses
      </Link>
      <h1 className="text-3xl font-bold my-5">Logistics dashboard</h1>
      {loading ? (
        <p>Checking your session…</p>
      ) : !user ? (
        <Link to="/login" state={{ from: "/logistics" }} className="underline">
          Sign in
        </Link>
      ) : !current ? (
        <p>Loading your dashboard…</p>
      ) : current.error ? (
        <section className="border rounded-xl p-5 space-y-4">
          <p role="alert">{current.error}</p>
          <Link
            className="block underline text-green-800"
            to="/logistics/register"
          >
            View registration / application status
          </Link>
          <button
            className="underline"
            onClick={() => setAttempt((n) => n + 1)}
          >
            Check access again
          </button>
        </section>
      ) : (
        <>
          <section className="bg-green-50 rounded-xl p-5 mb-6">
            <h2 className="text-xl font-bold">{data.provider.displayName}</h2>
            <p className="my-2">
              Approved scope: {data.provider.approvedScope} · Dashboard active
            </p>
            <p>
              {data.provider.isActive
                ? "Available for deliveries"
                : "New delivery availability paused"}
            </p>
            <button
              disabled={busy}
              className="border border-green-800 rounded-lg px-4 py-2 my-3"
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  await logisticsRequest("/availability", {
                    method: "PATCH",
                    body: { isActive: !data.provider.isActive },
                  });
                  setAttempt((n) => n + 1);
                } catch (e) {
                  setError(e.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy
                ? "Saving…"
                : data.provider.isActive
                  ? "Pause availability"
                  : "Resume availability"}
            </button>
            <Link className="block underline" to="/logistics/register">
              Apply to update or expand coverage
            </Link>
            {error && (
              <p role="alert" className="text-red-700">
                {error}
              </p>
            )}
          </section>
          <section className="border rounded-xl p-4 mb-6 space-y-2">
            <h2 className="text-xl font-bold">Current fleet capacity</h2>
            <button
              type="button"
              className="underline text-green-800"
              onClick={() => setAttempt((n) => n + 1)}
            >
              Refresh capacity
            </button>
            {data.capacity?.unresolved && (
              <p className="text-amber-800">
                An older active booking has no measured load or uses a changed
                fleet. Automatic matching is paused until it is resolved.
              </p>
            )}
            {data.capacity?.vehicles.map((v) => (
              <p key={v.id}>
                {v.name}: {Number(v.reservedWeightKg).toFixed(1)} kg reserved /{" "}
                {v.totalWeightKg} kg total ·{" "}
                {Number(v.availableWeightKg).toFixed(1)} kg free across{" "}
                {v.fleetCount} vehicle(s)
              </p>
            ))}
            <p className="text-xs text-stone-500">
              Free capacity is also checked against each vehicle, its current
              route, package size and handling requirements. Reservations
              include the 10% safety allowance.
            </p>
          </section>
          <h2 className="text-2xl font-bold mb-4">
            Approved service areas & rates
          </h2>
          <div className="grid sm:grid-cols-2 gap-4 mb-8">
            {data.areas.map((a) => (
              <section key={a.id} className="border rounded-xl p-4">
                <p className="font-semibold">
                  From{" "}
                  {[a.originCity, a.originRegion, a.originCountry]
                    .filter(Boolean)
                    .join(", ") || "Pickup coverage not specified"}{" "}
                  → {[a.city, a.region, a.country].filter(Boolean).join(", ")}
                </p>
                <RateCardSummary value={a.rateCard} currency={a.currency} />
                <p className="text-sm">Estimated travel {deliveryTime(a)}</p>
              </section>
            ))}
          </div>
          <h2 className="text-2xl font-bold mb-4">Assigned deliveries</h2>
          <ProviderBookings />
        </>
      )}
    </main>
  );
}

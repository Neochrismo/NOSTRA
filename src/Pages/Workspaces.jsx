import AccountActions from "../components/AccountActions";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { sellerRequest } from "../lib/seller-api";
import { logisticsRequest } from "../lib/logistics-api";
import { authRequest } from "../lib/auth-api";
import Footer from "../components/Footer";
export default function Workspaces() {
  const { user, loading, refreshUser } = useAuth(),
    [state, setState] = useState(null),
    [attempt, setAttempt] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    Promise.all([
      sellerRequest("/profile", { signal: controller.signal }),
      logisticsRequest("/profile", { signal: controller.signal }),
    ])
      .then(([seller, logistics]) => {
        if (!controller.signal.aborted)
          setState({
            owner: user.id,
            attempt,
            seller: seller.data.profile,
            logistics: logistics.data,
          });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({ owner: user.id, attempt, error: error.message });
      });
    return () => controller.abort();
  }, [user, attempt]);
  const checking =
    !state || state.owner !== user?.id || state.attempt !== attempt;
  const seller =
      state && user && state.owner === user.id && state.attempt === attempt
        ? state.seller
        : null,
    provider =
      state && user && state.owner === user.id && state.attempt === attempt
        ? state.logistics?.provider
        : null;
  return (
    <>
      <main className="max-w-6xl mx-auto p-4 sm:p-8 min-h-[70vh]">
        <Link
          to="/order-problems"
          className="inline-block text-sm underline text-green-800 mb-3"
        >
          Order problems &amp; responses
        </Link>
        <h1 className="text-3xl font-bold mb-3">Your dashboards</h1>
        <AccountActions />
        <Link
          to="/messages"
          className="inline-block underline text-green-800 mb-4"
        >
          Your messages
        </Link>
        <p className="text-stone-600 mb-6">
          Choose how you use ABAROVIA. Buying, selling and logistics are
          independent. Seller and logistics operations are activated by an
          administrator after review.
        </p>
        {loading ? (
          <p>Checking your session…</p>
        ) : !user ? (
          <p>
            <Link
              to="/login"
              state={{ from: "/dashboard" }}
              className="underline"
            >
              Sign in
            </Link>{" "}
            to manage your account.
          </p>
        ) : (
          <>
            <button
              className="underline text-sm mb-5"
              onClick={() => {
                setAttempt((n) => n + 1);
                void refreshUser().catch((e) => setError(e.message));
              }}
            >
              Refresh dashboard access
            </button>
            {state?.error && (
              <p role="alert" className="text-red-700 mb-4">
                {state.error}
              </p>
            )}
            {error && (
              <p role="alert" className="text-red-700 mb-4">
                {error}
              </p>
            )}
            <div className="grid md:grid-cols-3 gap-5">
              <section className="border rounded-xl p-5 space-y-3">
                <h2 className="text-xl font-bold">Buying</h2>
                <p className="text-sm text-stone-600">
                  Browse offers, keep a cart and track purchases. This is
                  optional for sellers and logistics providers.
                </p>
                {user.roles.includes("BUYER") ? (
                  <>
                    <p className="text-green-800 font-medium">Buying enabled</p>
                    <Link
                      className="block underline text-green-800"
                      to="/orders"
                    >
                      Your orders
                    </Link>
                    <Link className="block underline text-green-800" to="/cart">
                      Your cart
                    </Link>
                  </>
                ) : (
                  <button
                    disabled={busy}
                    className="bg-green-800 text-white rounded-lg px-4 py-3"
                    onClick={async () => {
                      setBusy(true);
                      setError("");
                      try {
                        await authRequest("/enable-buying", {
                          method: "POST",
                          body: {},
                        });
                        await refreshUser();
                      } catch (error) {
                        setError(error.message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    {busy ? "Enabling…" : "Enable buying"}
                  </button>
                )}
              </section>
              <section className="border rounded-xl p-5 space-y-3">
                <h2 className="text-xl font-bold">Selling</h2>
                <p className="text-sm text-stone-600">
                  Manage your listings and buyer orders after seller
                  verification and admin activation.
                </p>
                <p className="font-medium">
                  {seller?.dashboardEnabled &&
                  seller.verificationStatus === "VERIFIED" &&
                  !seller.deletedAt
                    ? "Dashboard active"
                    : checking
                      ? "Checking access…"
                      : seller
                        ? "Awaiting verification / activation"
                        : "Not registered"}
                </p>
                <Link to="/seller" className="block underline text-green-800">
                  Open seller dashboard
                </Link>
                <Link to="/sell" className="block underline text-green-800">
                  {seller ? "Prepare listings" : "Register as a seller"}
                </Link>
              </section>
              <section className="border rounded-xl p-5 space-y-3">
                <h2 className="text-xl font-bold">Logistics</h2>
                <p className="text-sm text-stone-600">
                  Operate solely as a delivery provider. Apply for local,
                  national or international coverage.
                </p>
                <p className="font-medium">
                  {provider?.dashboardEnabled &&
                  provider.verificationStatus === "VERIFIED"
                    ? "Dashboard active"
                    : checking
                      ? "Checking access…"
                      : provider
                        ? "Application / activation pending"
                        : "Not registered"}
                </p>
                <Link
                  to="/logistics"
                  className="block underline text-green-800"
                >
                  Open logistics dashboard
                </Link>
                <Link
                  to="/logistics/register"
                  className="block underline text-green-800"
                >
                  {provider
                    ? "View or expand application"
                    : "Register as a logistics provider"}
                </Link>
              </section>
            </div>
            {user.roles.includes("ADMIN") && (
              <Link
                to="/admin"
                className="inline-block bg-green-950 text-white rounded-lg px-5 py-3 mt-6"
              >
                Open admin dashboard
              </Link>
            )}
          </>
        )}
      </main>
      <Footer />
    </>
  );
}

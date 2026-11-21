import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { authRequest } from "../lib/auth-api";
import SEO from "../components/SEO";
import { Helmet } from "react-helmet-async";

export default function VerifyEmail() {
  const location = useLocation();
  const [token] = useState(
    () => new URLSearchParams(window.location.hash.slice(1)).get("token") || "",
  );
  const [deliveryConfigured, setDeliveryConfigured] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    authRequest("/email-status", { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted)
          setDeliveryConfigured(result.configured);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  const [email, setEmail] = useState(location.state?.email || "");
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [verified, setVerified] = useState(false);
  async function run(path, body) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await authRequest(path, { method: "POST", body });
      setMessage(result.message);
      if (path === "/verify-email") {
        setVerified(true);
        window.history.replaceState(
          window.history.state,
          "",
          window.location.pathname,
        );
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <SEO title="Verify your email" url="/verify-email" noindex />
      <Helmet>
        <meta name="referrer" content="no-referrer" />
      </Helmet>
      <main className="max-w-lg mx-auto px-4 py-10">
        <h1 className="text-3xl font-bold">Verify your email</h1>
        <p className="mt-4 text-stone-600">
          Confirm your email before signing in as a buyer, seller or logistics
          provider. The email link expires after 30 minutes. Check your spam
          folder too.
        </p>
        {deliveryConfigured === false && (
          <p
            role="status"
            className="mt-4 rounded-lg bg-amber-50 p-3 text-amber-950"
          >
            ABAROVIA’s email delivery is not configured yet. Verification emails
            cannot be delivered until setup is complete. Your account cannot
            sign in until its email is verified.
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-red-50 p-3 text-red-800"
          >
            {error}
          </p>
        )}
        {message && (
          <p
            role="status"
            className="mt-4 rounded-lg bg-green-50 p-3 text-green-900"
          >
            {message}
          </p>
        )}
        {token && !verified && (
          <button
            disabled={busy}
            className="mt-5 rounded-lg bg-green-800 px-5 py-3 text-white disabled:opacity-50"
            onClick={() => run("/verify-email", { token })}
          >
            {busy ? "Confirming…" : "Confirm my email address"}
          </button>
        )}
        {!verified && (
          <form
            className="space-y-4 mt-6"
            onSubmit={(e) => {
              e.preventDefault();
              void run("/resend-verification", { email });
            }}
          >
            <label className="block font-medium">
              Email address
              <input
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-2 block w-full rounded-lg border p-3"
              />
            </label>
            <button
              disabled={busy}
              className="rounded-lg border border-green-800 px-4 py-3 text-green-900 disabled:opacity-50"
            >
              {busy ? "Please wait…" : "Resend verification email"}
            </button>
            <p className="text-sm text-stone-500">
              Wait at least one minute between requests. Requesting a new link
              replaces the previous one.
            </p>
          </form>
        )}
        <Link
          to="/login"
          className="inline-block mt-6 text-green-800 underline"
        >
          {verified ? "Continue to sign in" : "Back to sign in"}
        </Link>
      </main>
    </>
  );
}

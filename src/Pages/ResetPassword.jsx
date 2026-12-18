import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import SEO from "../components/SEO";
import { LoginForm } from "../components/Login";
import {
  confirmPasswordReset,
  parseResetLink,
  passwordErrors,
} from "../lib/password-reset";

export default function ResetPassword() {
  // Read once: the fragment is removed from the address bar right after.
  const [link] = useState(() => parseResetLink(window.location.hash));
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [expired, setExpired] = useState(false);
  const [doneEmail, setDoneEmail] = useState(null);
  const inFlight = useRef(false);

  useEffect(() => {
    // Keep the one-use token out of history, bookmarks and shared screenshots.
    if (window.location.hash)
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname,
      );
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (inFlight.current || !link) return;
    const problem = passwordErrors(password, confirmation);
    if (problem) {
      setError(problem);
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await confirmPasswordReset({ ...link, password });
      setPassword("");
      setConfirmation("");
      setDoneEmail(result?.email || "");
    } catch (failure) {
      setError(failure.message);
      setExpired(failure.code === "INVALID_RESET_LINK");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <SEO title="Choose a new password" url="/reset-password" noindex />
      <Helmet>
        <meta name="referrer" content="no-referrer" />
      </Helmet>
      <main className="mx-auto min-h-[70vh] max-w-lg px-4 py-8">
        <h1 className="text-3xl font-bold">
          {doneEmail !== null ? "Password changed" : "Choose a new password"}
        </h1>
        {doneEmail !== null ? (
          <>
            <p role="status" className="mb-5 mt-4 text-green-900">
              Your password was changed and you were signed out on every
              device. Sign in with your new password.
            </p>
            <LoginForm initialEmail={doneEmail} verified />
          </>
        ) : !link ? (
          <div role="alert" className="mt-5 rounded-lg bg-amber-50 p-4 text-amber-900">
            <p>
              This password reset link is incomplete. Open the link from your
              most recent ABAROVIA email again, or request a new one.
            </p>
            <Link
              to="/forgot-password"
              className="mt-3 inline-block font-semibold text-green-800 underline"
            >
              Request a new reset link
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <p className="text-stone-600">
              Use 12 to 128 characters. Changing your password signs you out on
              every device.
            </p>
            <label className="block text-sm font-medium">
              New password
              <input
                required
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError("");
                }}
                className="mt-2 block w-full rounded-lg border p-3"
              />
            </label>
            <label className="block text-sm font-medium">
              Confirm new password
              <input
                required
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                maxLength={128}
                value={confirmation}
                onChange={(event) => {
                  setConfirmation(event.target.value);
                  setError("");
                }}
                className="mt-2 block w-full rounded-lg border p-3"
              />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={showPassword}
                onChange={(event) => setShowPassword(event.target.checked)}
              />
              Show passwords
            </label>
            {error && (
              <div role="alert" className="text-sm text-red-800">
                <p>{error}</p>
                {expired && (
                  <Link
                    to="/forgot-password"
                    className="mt-2 inline-block font-semibold text-green-800 underline"
                  >
                    Request a new reset link
                  </Link>
                )}
              </div>
            )}
            <button
              type="submit"
              disabled={busy || expired}
              className="w-full rounded-lg bg-green-800 py-3 font-semibold text-white disabled:opacity-50"
            >
              {busy ? "Saving…" : "Save new password"}
            </button>
          </form>
        )}
      </main>
    </>
  );
}

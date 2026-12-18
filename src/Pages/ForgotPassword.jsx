import { useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import SEO from "../components/SEO";
import { useFormBotCheck } from "../components/FormBotCheck";
import { requestPasswordReset } from "../lib/password-reset";

export default function ForgotPassword() {
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const inFlight = useRef(false);
  const bot = useFormBotCheck("password_reset", "Password reset security check");

  async function submit(event) {
    event.preventDefault();
    if (inFlight.current) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (!bot.ready) {
      setError("Complete the security check first.");
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await requestPasswordReset(email, bot.fields());
      setSent(result?.message || "Check your inbox for a password reset link.");
      bot.afterSubmit();
    } catch (failure) {
      setError(failure.message);
      bot.afterSubmit(failure);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <SEO title="Reset your password" url="/forgot-password" noindex />
      <main className="flex min-h-[75vh] items-center justify-center bg-stone-50 px-4 py-8">
        <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-lg sm:p-8">
          <h1 className="mb-3 text-center text-2xl font-bold text-stone-900">
            Forgot your password?
          </h1>
          {sent ? (
            <>
              <p role="status" className="rounded-lg bg-green-50 p-4 text-green-900">
                {sent}
              </p>
              <p className="mt-4 text-sm text-stone-600">
                The link expires in 30 minutes and works once. If nothing
                arrives within a few minutes, check your spam folder or{" "}
                <button
                  type="button"
                  className="text-green-800 underline"
                  onClick={() => setSent("")}
                >
                  send another link
                </button>
                .
              </p>
            </>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <p className="text-sm text-stone-600">
                Enter the email address you use for ABAROVIA. We’ll email you a
                link to choose a new password.
              </p>
              <label className="block text-sm font-medium">
                Email address
                <input
                  required
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setError("");
                  }}
                  className="mt-2 block w-full rounded-lg border p-3"
                />
              </label>
              {bot.element}
              {error && (
                <p role="alert" className="text-sm text-red-800">
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={busy || !bot.ready}
                className="w-full rounded-lg bg-green-800 py-3 font-semibold text-white disabled:opacity-50"
              >
                {busy ? "Sending…" : "Email me a reset link"}
              </button>
            </form>
          )}
          <p className="mt-5 text-sm text-stone-600">
            Remembered it?{" "}
            <Link
              to="/login"
              state={{ email, from: location.state?.from }}
              className="text-green-800 underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </main>
    </>
  );
}

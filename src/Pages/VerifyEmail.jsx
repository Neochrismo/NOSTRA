import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { authRequest } from "../lib/auth-api";
import {
  pendingVerificationEmail,
  rememberVerificationEmail,
  verifyEmailButton,
} from "../lib/email-verification";
import { LoginForm } from "../components/Login";
import SEO from "../components/SEO";
import { useFormBotCheck } from "../components/FormBotCheck";

export default function VerifyEmail() {
  const location = useLocation();
  const [token] = useState(
    () =>
      new URLSearchParams(window.location.hash.slice(1)).get("token") ||
      new URLSearchParams(window.location.search).get("token") ||
      "",
  );
  const [email, setEmail] = useState(
    location.state?.email || pendingVerificationEmail(),
  );
  const [code, setCode] = useState("");
  const [phase, setPhase] = useState(token ? "checking" : "code");
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [cooldown, setCooldown] = useState(
    location.state?.verificationSent ? 60 : 0,
  );
  const [blocked, setBlocked] = useState(false);
  const [buttonAttempt, setButtonAttempt] = useState(0);
  const [buttonRetry, setButtonRetry] = useState(false);
  const inFlight = useRef(false);
  const bot = useFormBotCheck(
    "resend_verification",
    "Resend verification security check",
  );

  function complete(result) {
    setVerifiedEmail(result.email || email);
    setPhase("verified");
    setError("");
    rememberVerificationEmail("");
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname,
    );
  }

  useEffect(() => {
    if (!token) return;
    let active = true;
    verifyEmailButton(token)
      .then((result) => {
        if (!active) return;
        setVerifiedEmail(result.email || "");
        setPhase("verified");
        setError("");
        rememberVerificationEmail("");
        window.history.replaceState(
          window.history.state,
          "",
          window.location.pathname,
        );
      })
      .catch((failure) => {
        if (active) {
          setPhase("code");
          setError(failure.message);
          setButtonRetry(!failure.status || failure.status >= 500);
        }
      });
    return () => {
      active = false;
    };
  }, [token, buttonAttempt]);

  useEffect(() => {
    if (!cooldown) return;
    const timer = window.setTimeout(
      () => setCooldown((value) => Math.max(0, value - 1)),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function submitCode(event) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      complete(
        await authRequest("/verify-email", {
          method: "POST",
          body: { email: email.trim().toLowerCase(), code },
        }),
      );
    } catch (failure) {
      setError(failure.message);
      if (failure.code === "CODE_ATTEMPTS_EXCEEDED") setBlocked(true);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function resend() {
    if (inFlight.current || cooldown) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter your email address first.");
      return;
    }
    if (!bot.ready) {
      setError("Complete the security check before requesting a new code.");
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await authRequest("/resend-verification", {
        method: "POST",
        body: { email: email.trim().toLowerCase(), ...bot.fields() },
      });
      bot.afterSubmit();
      setMessage(result.message);
      setCooldown(60);
      setBlocked(false);
      setCode("");
      rememberVerificationEmail(email.trim().toLowerCase());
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
      <SEO title="Verify your email" url="/verify-email" noindex />
      <Helmet>
        <meta name="referrer" content="no-referrer" />
      </Helmet>
      <main className="mx-auto min-h-[70vh] max-w-lg px-4 py-8">
        <h1 className="text-3xl font-bold">
          {phase === "verified" ? "Email verified" : "Verify your email"}
        </h1>
        {phase === "checking" && (
          <p
            role="status"
            className="mt-5 rounded-lg bg-green-50 p-4 text-green-900"
          >
            Verifying your email automatically…
          </p>
        )}
        {phase === "verified" ? (
          <>
            <p role="status" className="mb-5 mt-4 text-green-900">
              Your email is verified. Sign in below to continue.
            </p>
            <LoginForm initialEmail={verifiedEmail} verified />
            <Link
              to="/login"
              state={{ email: verifiedEmail, from: location.state?.from }}
              className="mt-5 inline-block text-sm text-green-800 underline"
            >
              Open the sign-in page
            </Link>
          </>
        ) : (
          phase === "code" && (
            <>
              <p className="mt-4 text-stone-600">
                Enter the six-digit code from your ABAROVIA email. You can also
                use the Verify email button in that email. Both expire after 30
                minutes.
              </p>
              <form onSubmit={submitCode} className="mt-6 space-y-4">
                <label className="block text-sm font-medium">
                  Email address
                  <input
                    required
                    type="email"
                    autoComplete="email"
                    value={email}
                    maxLength={254}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setError("");
                      setBlocked(false);
                    }}
                    className="mt-2 block w-full rounded-lg border p-3"
                  />
                </label>
                <label className="block text-sm font-medium">
                  Verification code
                  <input
                    required
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={code}
                    disabled={blocked}
                    onChange={(event) => {
                      setCode(
                        event.target.value.replace(/\D/g, "").slice(0, 6),
                      );
                      setError("");
                    }}
                    placeholder="000000"
                    className="mt-2 block w-full rounded-lg border p-3 text-center text-2xl tracking-[0.4em]"
                  />
                </label>
                {error && (
                  <p role="alert" className="text-sm text-red-800">
                    {error}
                  </p>
                )}
                <button
                  disabled={busy || blocked || code.length !== 6}
                  className="w-full rounded-lg bg-green-800 px-4 py-3 font-semibold text-white disabled:opacity-50"
                >
                  {busy ? "Please wait…" : "Verify email"}
                </button>
              </form>
              {token && buttonRetry && (
                <button
                  type="button"
                  className="mt-4 text-sm text-green-800 underline"
                  onClick={() => {
                    setError("");
                    setButtonRetry(false);
                    setPhase("checking");
                    setButtonAttempt((value) => value + 1);
                  }}
                >
                  Retry the email verification button
                </button>
              )}
              {message && (
                <p role="status" className="mt-4 text-sm text-green-900">
                  {message}
                </p>
              )}
              <div className="mt-6 border-t pt-4 text-sm text-stone-600">
                <p>Didn’t receive a code? Check your spam folder.</p>
                {!cooldown && bot.element && (
                  <div className="mt-3">{bot.element}</div>
                )}
                <button
                  type="button"
                  onClick={resend}
                  disabled={busy || cooldown > 0 || !bot.ready}
                  className="mt-2 text-green-800 underline disabled:text-stone-400"
                >
                  {cooldown
                    ? `Resend code in ${cooldown}s`
                    : "Resend verification code"}
                </button>
              </div>
              <Link
                to="/login"
                state={{ email, from: location.state?.from }}
                className="mt-5 inline-block text-sm text-green-800 underline"
              >
                Already verified? Sign in
              </Link>
            </>
          )
        )}
      </main>
    </>
  );
}

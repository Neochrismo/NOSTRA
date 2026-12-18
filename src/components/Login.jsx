import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { loadLoginOptions } from "../lib/login-options.js";
import LoginBotCheck from "./LoginBotCheck";
import { waitForService } from "../lib/service-request.js";

export function LoginForm({ initialEmail = "", verified = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [credentials, setCredentials] = useState({
    email: initialEmail || location.state?.email || "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [humanConfirmed, setHumanConfirmed] = useState(false);
  const [botToken, setBotToken] = useState("");
  const [botError, setBotError] = useState("");
  const [botCycle, setBotCycle] = useState(0);
  const [botStatus, setBotStatus] = useState("idle");
  const [options, setOptions] = useState(null);
  const [serverRequiresChallenge, setServerRequiresChallenge] = useState(false);
  const [optionsAttempt, setOptionsAttempt] = useState(0);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const inFlight = useRef(false);
  const connectionRequest = useRef(null);
  const handleBotError = useCallback((message) => setBotError(message), []);
  const needsChallenge = serverRequiresChallenge || options?.required === true;
  const humanVerified = needsChallenge ? Boolean(botToken) : humanConfirmed;

  useEffect(() => () => connectionRequest.current?.abort(), []);

  useEffect(() => {
    if (!submitting) return;
    const timer = setTimeout(() => setConnecting(true), 4000);
    return () => clearTimeout(timer);
  }, [submitting]);

  useEffect(() => {
    const controller = new AbortController();
    loadLoginOptions({ signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) {
          setOptions(result);
          setServerRequiresChallenge(result.required);
          setBotError("");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setBotError(
            "Could not load the sign-in security settings. Your entered details are kept. Retry below.",
          );
      });
    return () => controller.abort();
  }, [optionsAttempt]);

  function change(event) {
    event.target.setCustomValidity("");
    setCredentials((previous) => ({
      ...previous,
      [event.target.name]: event.target.value,
    }));
    setError("");
  }

  async function submit(event) {
    event.preventDefault();
    if (inFlight.current) return;
    if (!humanVerified) {
      setError("Complete the I’m not a robot check before signing in.");
      return;
    }
    // The backend validates every login. A stalled settings request must not
    // block an attempt; a backend challenge requirement still fails closed.
    if (needsChallenge && !botToken) {
      setError("Complete the security check before signing in.");
      return;
    }
    inFlight.current = true;
    setSubmitting(true);
    setConnecting(false);
    setError("");
    const controller = new AbortController();
    connectionRequest.current = controller;
    try {
      // Wake the service with a safe read before sending the one-use login.
      await waitForService({ signal: controller.signal });
      if (controller.signal.aborted) return;
      const account = await login({
        email: credentials.email.trim().toLowerCase(),
        password: credentials.password,
        rememberMe,
        humanConfirmed: humanVerified,
        ...(botToken ? { botToken } : {}),
      });
      const from = location.state?.from;
      const target =
        typeof from === "string" &&
        from.startsWith("/") &&
        !from.startsWith("//") &&
        !from.includes(":")
          ? from
          : account.primaryWorkspace === "LOGISTICS"
            ? "/logistics"
            : account.primaryWorkspace === "SELLER"
              ? "/seller"
              : "/dashboard";
      navigate(target, {
        replace: true,
        state: from ? { resumeBrowse: true } : undefined,
      });
    } catch (failure) {
      if (controller.signal.aborted) return;
      if (failure.code === "EMAIL_NOT_VERIFIED")
        navigate("/verify-email", {
          state: { email: credentials.email, from: location.state?.from },
        });
      else setError(failure.message);
      if (failure.code?.startsWith("BOT_CHECK_")) {
        setServerRequiresChallenge(true);
        setOptions(null);
        try {
          const refreshed = await loadLoginOptions();
          setOptions(refreshed);
          setServerRequiresChallenge(refreshed.required);
        } catch {
          setBotError("Could not refresh the security check. Please retry.");
        }
      }
      // A security token is one-use, including when the password was wrong.
      setBotToken("");
      setBotCycle((value) => value + 1);
    } finally {
      connectionRequest.current = null;
      inFlight.current = false;
      setSubmitting(false);
      setConnecting(false);
    }
  }

  return (
    <div className="w-full rounded-2xl bg-white p-5 shadow-lg sm:p-8">
      <h2 className="mb-5 text-center text-2xl font-bold text-stone-900">
        {verified ? "Sign in to your verified account" : "Welcome back"}
      </h2>
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-medium">
          Email address
          <input
            required
            type="email"
            name="email"
            autoComplete="email"
            maxLength={254}
            value={credentials.email}
            onChange={change}
            className="mt-2 block w-full rounded-lg border p-3"
          />
        </label>
        <label className="block text-sm font-medium">
          Password
          <input
            required
            type={showPassword ? "text" : "password"}
            name="password"
            autoComplete="current-password"
            maxLength={128}
            value={credentials.password}
            onChange={change}
            className="mt-2 block w-full rounded-lg border p-3"
          />
        </label>
        <div className="flex flex-wrap justify-between gap-3 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={showPassword}
              onChange={(event) => setShowPassword(event.target.checked)}
            />
            Show password
          </label>
          <Link
            to="/forgot-password"
            state={{ email: credentials.email, from: location.state?.from }}
            className="text-green-800 underline"
          >
            Forgot your password?
          </Link>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(event) => setRememberMe(event.target.checked)}
            />
            Remember me
          </label>
        </div>
        <div className="rounded-lg border bg-stone-50 p-3">
          {!needsChallenge && (options || botError) && (
            <label className="flex items-center gap-3 font-medium">
              <input
                required
                type="checkbox"
                checked={humanConfirmed}
                onChange={(event) => {
                  setHumanConfirmed(event.target.checked);
                  setBotStatus(event.target.checked ? "loading" : "idle");
                  setBotToken("");
                  setBotError("");
                  setBotCycle((value) => value + 1);
                  setError("");
                }}
                className="h-5 w-5"
              />
              I’m not a robot
            </label>
          )}
          {needsChallenge && options?.siteKey && (
            <div>
              <LoginBotCheck
                siteKey={options.siteKey}
                cycle={botCycle}
                onToken={setBotToken}
                onError={handleBotError}
                onStatus={setBotStatus}
              />
            </div>
          )}
          {needsChallenge && !botError && !botToken && (
            <p role="status" className="mt-2 text-xs text-stone-600">
              {botStatus === "interactive"
                ? "Complete the security check above."
                : "Checking your browser… If this does not finish, a retry option will appear."}
            </p>
          )}
          {humanVerified && (
            <p role="status" className="mt-2 text-xs text-green-800">
              {botToken
                ? "Security check complete. You can sign in."
                : "Confirmation checked. You can sign in."}
            </p>
          )}
          {!options && !botError && (!humanConfirmed || needsChallenge) && (
            <p role="status" className="mt-2 text-xs text-stone-600">
              Loading sign-in security settings…
            </p>
          )}
          {needsChallenge && options && !options.siteKey && (
            <p role="alert" className="mt-2 text-sm text-red-800">
              The security check is temporarily unavailable. Please try again
              shortly.
            </p>
          )}
          {botError && (
            <p role="alert" className="mt-2 text-sm text-red-800">
              {botError}
            </p>
          )}
          {botError && (
            <button
              type="button"
              className="mt-2 text-sm text-green-800 underline"
              onClick={() => {
                setBotError("");
                setBotToken("");
                setBotCycle((value) => value + 1);
                if (!options) setOptionsAttempt((value) => value + 1);
                setBotStatus("loading");
              }}
            >
              {options
                ? "Retry security check"
                : "Retry loading security settings"}
            </button>
          )}
        </div>
        {submitting && connecting && (
          <p role="status" className="text-sm text-stone-600">
            Connecting to the service… This can take about a minute after a
            quiet period. Your details are kept; please keep this page open.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-red-800">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={submitting || !humanVerified}
          className="w-full rounded-lg bg-green-800 py-3 font-semibold text-white disabled:opacity-50"
        >
          {submitting ? "Signing in…" : "Sign in"}
        </button>
      </form>
      {!verified && (
        <p className="mt-5 text-sm">
          <Link
            to="/verify-email"
            state={{ email: credentials.email }}
            className="text-green-800 underline"
          >
            Enter your email verification code
          </Link>
        </p>
      )}
      <p className="mt-5 text-sm text-stone-600">
        Need an account?{" "}
        <Link
          to="/signup"
          state={{ from: location.state?.from }}
          className="text-green-800 underline"
        >
          Sign up
        </Link>
      </p>
    </div>
  );
}

export default function Login() {
  return (
    <main className="flex min-h-[75vh] items-center justify-center bg-stone-50 px-4 py-8">
      <div className="w-full max-w-md">
        <LoginForm />
      </div>
    </main>
  );
}

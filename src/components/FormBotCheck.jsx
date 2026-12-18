import { useCallback, useEffect, useState } from "react";
import LoginBotCheck from "./LoginBotCheck";
import { loadFormBotOptions } from "../lib/login-options.js";

// Turnstile for the registration, resend-verification and password-reset
// forms. The widget appears only when the backend requires it
// (SIGNUP_BOT_CHECK_REQUIRED). The backend validates every request, so slow
// settings never block a submission; a BOT_CHECK_* answer shows the widget.
export function useFormBotCheck(action, label) {
  const [options, setOptions] = useState(null);
  const [forced, setForced] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [token, setToken] = useState("");
  const [cycle, setCycle] = useState(0);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const handleError = useCallback((message) => setError(message), []);

  useEffect(() => {
    const controller = new AbortController();
    loadFormBotOptions({ signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        setOptions(result);
        setError("");
      })
      .catch((failure) => {
        if (controller.signal.aborted) return;
        setOptions(null);
        setError(
          failure.message?.includes("security check")
            ? failure.message
            : "Could not load the security settings. Your details are kept. Retry below.",
        );
      });
    return () => controller.abort();
  }, [attempt]);

  const required = forced || options?.required === true;
  const ready = !required || Boolean(token);

  const reset = useCallback(() => {
    setToken("");
    setCycle((value) => value + 1);
  }, []);

  // Call after every submission: tokens are single use.
  const afterSubmit = useCallback(
    (failure) => {
      if (failure?.code?.startsWith?.("BOT_CHECK_")) {
        setForced(true);
        setAttempt((value) => value + 1);
      }
      reset();
    },
    [reset],
  );

  const fields = () =>
    required && token ? { humanConfirmed: true, botToken: token } : {};

  const retry = () => {
    setError("");
    reset();
    if (!options) setAttempt((value) => value + 1);
    setStatus("loading");
  };

  const element = required && (
    <div className="rounded-lg border bg-stone-50 p-3">
      {options?.siteKey && (
        <LoginBotCheck
          siteKey={options.siteKey}
          action={action}
          label={label}
          cycle={cycle}
          onToken={setToken}
          onError={handleError}
          onStatus={setStatus}
        />
      )}
      {!error && !token && (
        <p role="status" className="mt-2 text-xs text-stone-600">
          {!options
            ? "Loading the security check…"
            : status === "interactive"
              ? "Complete the security check above."
              : "Checking your browser… If this does not finish, a retry option will appear."}
        </p>
      )}
      {token && (
        <p role="status" className="mt-2 text-xs text-green-800">
          Security check complete.
        </p>
      )}
      {error && (
        <>
          <p role="alert" className="mt-2 text-sm text-red-800">
            {error}
          </p>
          <button
            type="button"
            className="mt-2 text-sm text-green-800 underline"
            onClick={retry}
          >
            {options ? "Retry security check" : "Retry loading security settings"}
          </button>
        </>
      )}
    </div>
  );

  return { ready, required, fields, afterSubmit, element };
}

const SCRIPT_URL =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export function createChallengeLoader({
  document,
  getApi,
  setTimer = setTimeout,
  clearTimer = clearTimeout,
  timeoutMs = 15000,
}) {
  let pending;
  return function load() {
    if (getApi()?.render) return Promise.resolve(getApi());
    if (pending) return pending;
    pending = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      let settled = false;
      let timer;
      function finish(error) {
        if (settled) return;
        settled = true;
        clearTimer(timer);
        script.onload = null;
        script.onerror = null;
        if (error) {
          script.remove();
          reject(error);
        } else resolve(getApi());
      }
      script.src = SCRIPT_URL;
      script.async = true;
      script.onload = () =>
        finish(
          getApi()?.render
            ? null
            : Error("The security check did not load. Please retry."),
        );
      script.onerror = () =>
        finish(
          Error(
            "The security check could not connect. Check your connection and use Retry security check.",
          ),
        );
      timer = setTimer(
        () =>
          finish(
            Error(
              "The security check took too long to load. Use Retry security check.",
            ),
          ),
        timeoutMs,
      );
      try {
        document.head.append(script);
      } catch {
        finish(Error("The security check could not start. Please retry."));
      }
    }).catch((error) => {
      pending = null;
      throw error;
    });
    return pending;
  };
}

let sharedLoader;
export function loadLoginChallenge() {
  sharedLoader ||= createChallengeLoader({
    document: window.document,
    getApi: () => window.turnstile,
  });
  return sharedLoader();
}

export function startLoginChallenge({
  api,
  element,
  siteKey,
  action = "login",
  onToken,
  onError,
  onStatus = () => {},
  setTimer = setTimeout,
  clearTimer = clearTimeout,
  timeoutMs = 45000,
  interactionMs = 120000,
}) {
  let active = true;
  let widget;
  let removed = false;
  let timer;
  let timerVersion = 0;
  let verified = false;
  const clear = () => {
    timerVersion++;
    clearTimer(timer);
  };
  const remove = () => {
    if (widget === undefined || removed) return;
    removed = true;
    try {
      api.remove(widget);
    } catch {
      /* A removed iframe must not prevent recovery. */
    }
  };
  function fail(message) {
    if (!active) return;
    active = false;
    clear();
    onToken("");
    onStatus("error");
    onError(message);
    remove();
  }
  function watch(milliseconds) {
    clear();
    const version = timerVersion;
    timer = setTimer(() => {
      if (active && !verified && version === timerVersion)
        fail(
          "The security check is taking too long. Use Retry security check. Your entered details are kept.",
        );
    }, milliseconds);
  }
  onToken("");
  onError("");
  onStatus("checking");
  watch(timeoutMs);
  try {
    widget = api.render(element, {
      sitekey: siteKey,
      action,
      theme: "light",
      size: element.clientWidth < 300 ? "compact" : "flexible",
      retry: "never",
      "refresh-expired": "manual",
      "refresh-timeout": "manual",
      "response-field": false,
      callback: (token) => {
        if (!active) return;
        if (!token)
          return fail("The security check did not finish. Please retry.");
        verified = true;
        clear();
        onError("");
        onToken(token);
        onStatus("verified");
      },
      "before-interactive-callback": () => {
        if (!active || verified) return;
        onStatus("interactive");
        watch(interactionMs);
      },
      "after-interactive-callback": () => {
        if (!active || verified) return;
        onStatus("checking");
        watch(timeoutMs);
      },
      "expired-callback": () =>
        fail(
          "The security check expired. Use Retry security check before signing in.",
        ),
      "timeout-callback": () =>
        fail(
          "The security check timed out. Use Retry security check. Your entered details are kept.",
        ),
      "unsupported-callback": () =>
        fail(
          "This browser cannot complete the security check. Open this page in an up-to-date Safari, Chrome or Firefox browser.",
        ),
      "error-callback": (code) => {
        const configurationError = [
          "110100",
          "110110",
          "110200",
          "400020",
          "400021",
          "400070",
        ].includes(String(code));
        fail(
          configurationError
            ? "The security check is not configured for this website address. Please contact customersupport@abarovia.com."
            : "The security check could not finish. Use Retry security check, or open this page directly in Safari or Chrome.",
        );
      },
    });
    if (!active) remove();
  } catch {
    fail("The security check could not start. Use Retry security check.");
  }
  return () => {
    active = false;
    clear();
    remove();
  };
}

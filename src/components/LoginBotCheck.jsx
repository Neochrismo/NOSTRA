import { useEffect, useRef } from "react";

let scriptRequest;
function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!scriptRequest) {
    scriptRequest = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src =
        "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      const timeout = setTimeout(() => {
        script.remove();
        reject(
          Error(
            "The security check timed out. Check your connection and retry.",
          ),
        );
      }, 15000);
      script.onload = () => {
        clearTimeout(timeout);
        window.turnstile
          ? resolve(window.turnstile)
          : reject(Error("The security check did not load."));
      };
      script.onerror = () => {
        clearTimeout(timeout);
        script.remove();
        reject(
          Error(
            "The security check could not load. Check your connection and retry.",
          ),
        );
      };
      document.head.append(script);
    }).catch((error) => {
      scriptRequest = null;
      throw error;
    });
  }
  return scriptRequest;
}

export default function LoginBotCheck({ siteKey, cycle, onToken, onError }) {
  const target = useRef(null);
  useEffect(() => {
    let active = true;
    let widget;
    loadTurnstile()
      .then((api) => {
        if (!active) return;
        widget = api.render(target.current, {
          sitekey: siteKey,
          action: "login",
          theme: "light",
          size: "flexible",
          callback: (token) => {
            if (active) {
              onError("");
              onToken(token);
            }
          },
          "expired-callback": () => {
            if (active) onToken("");
          },
          "error-callback": () => {
            if (active) {
              onToken("");
              onError(
                "The security check needs another try. Use Retry security check.",
              );
            }
          },
        });
      })
      .catch((error) => {
        if (active) onError(error.message);
      });
    return () => {
      active = false;
      if (widget !== undefined) window.turnstile?.remove(widget);
    };
  }, [siteKey, cycle, onToken, onError]);
  return (
    <div
      ref={target}
      className="min-h-16 w-full"
      aria-label="Login security check"
    />
  );
}

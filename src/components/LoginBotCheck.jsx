import { useEffect, useRef } from "react";
import {
  loadLoginChallenge,
  startLoginChallenge,
} from "../lib/login-challenge.js";

export default function LoginBotCheck({
  siteKey,
  cycle,
  onToken,
  onError,
  onStatus,
}) {
  const target = useRef(null);
  useEffect(() => {
    let active = true;
    let dispose;
    loadLoginChallenge()
      .then((api) => {
        if (!active) return;
        dispose = startLoginChallenge({
          api,
          element: target.current,
          siteKey,
          onToken,
          onError,
          onStatus,
        });
      })
      .catch((error) => {
        if (!active) return;
        onToken("");
        onStatus("error");
        onError(error.message);
      });
    return () => {
      active = false;
      dispose?.();
    };
  }, [siteKey, cycle, onToken, onError, onStatus]);
  return (
    <div
      ref={target}
      className="min-h-16 w-full"
      aria-label="Login security check"
    />
  );
}

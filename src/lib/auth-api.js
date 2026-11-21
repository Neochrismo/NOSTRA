import { requestWithDeadline } from "./request-signal.js";
import { API_BASE } from "./api-base.js";
const base = API_BASE;
export async function authRequest(
  path,
  { body, method = "GET", signal, timeoutMs = 30000 } = {},
) {
  if (
    body?.password &&
    typeof window !== "undefined" &&
    !window.isSecureContext
  )
    throw new Error(
      "Open ABAROVIA using HTTPS before entering your password. HTTP is allowed only on localhost for development.",
    );
  return requestWithDeadline(
    async (requestSignal) => {
      const response = await fetch(`${base}/auth${path}`, {
        method,
        credentials: "include",
        signal: requestSignal,
        cache: "no-store",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const payload = response.status === 204 ? null : await response.json();
      if (!response.ok) {
        const error = new Error(
          payload?.error?.details?.[0]?.message ||
            payload?.error?.message ||
            "Unable to complete the request.",
        );
        error.status = response.status;
        error.code = payload?.error?.code;
        error.details = payload?.error?.details || [];
        throw error;
      }
      return payload?.data;
    },
    { signal, milliseconds: timeoutMs },
  );
}

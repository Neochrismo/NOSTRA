import { requestWithDeadline } from "./request-signal.js";
import { API_BASE } from "./api-base.js";
import { serviceJson, connectionError } from "./service-request.js";
const base = API_BASE;
export async function authRequest(
  path,
  { body, method = "GET", signal, timeoutMs = 30000 } = {},
) {
  if (
    (body?.password || body?.currentPassword || body?.newPassword) &&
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
      const payload = await serviceJson(response);
      return payload?.data;
    },
    { signal, milliseconds: timeoutMs },
  ).catch((error) => {
    throw connectionError(error);
  });
}

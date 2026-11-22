import { requestWithDeadline } from "./request-signal.js";
import { serviceJson, connectionError } from "./service-request.js";
import { API_BASE } from "./api-base.js";
export async function notificationRequest(
  path = "",
  { method = "GET", body, signal } = {},
) {
  return requestWithDeadline(
    async (requestSignal) => {
      const response = await fetch(API_BASE + "/notifications" + path, {
        method,
        credentials: "include",
        cache: "no-store",
        signal: requestSignal,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      return serviceJson(response);
    },
    { signal, milliseconds: 15000 },
  ).catch((error) => {
    throw connectionError(error);
  });
}
export const refreshNotifications = () =>
  window.dispatchEvent(new Event("nostra:notifications"));

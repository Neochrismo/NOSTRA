import { API_BASE } from "./api-base.js";
import { requestWithDeadline } from "./request-signal.js";

const transientStatuses = new Set([408, 500, 502, 503, 504]);

function unavailable(status) {
  return Object.assign(
    new Error(
      "We could not connect to the service. Please try again shortly. Your entered details are kept.",
    ),
    {
      code: "SERVICE_UNAVAILABLE",
      status,
    },
  );
}

// A hosting startup page is HTML, not an API result. Never show its parsing
// exception or content to the user, and never mistake it for a successful login.
export async function serviceJson(response) {
  if (response.status === 204) return null;
  let payload;
  try {
    if (response.headers?.get("content-type")?.includes("text/html"))
      throw unavailable(response.status);
    payload = await response.json();
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw unavailable(response.status);
  }
  if (!payload || typeof payload !== "object")
    throw unavailable(response.status);
  if (!response.ok) {
    const error = new Error(
      payload.error?.details?.[0]?.message ||
        payload.error?.message ||
        "Unable to complete the request. Please try again.",
    );
    error.status = response.status;
    error.code = payload.error?.code;
    error.details = payload.error?.details || [];
    throw error;
  }
  return payload;
}

export function connectionError(error) {
  if (
    error.name === "AbortError" ||
    typeof error.code === "string" ||
    error.status
  )
    return error;
  return unavailable();
}

function pause(milliseconds, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    const cancel = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", cancel);
      resolve();
    }, milliseconds);
    signal?.addEventListener("abort", cancel, { once: true });
  });
}

// Only reads are repeated. Never replay a login, registration, order or payment.
export async function serviceGet(
  path,
  { signal, attempts = 2, timeoutMs = 45000, retryDelayMs = 1000 } = {},
) {
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await requestWithDeadline(
        async (requestSignal) => {
          const response = await fetch(`${API_BASE}${path}`, {
            signal: requestSignal,
            credentials: "include",
            cache: "no-store",
          });
          return serviceJson(response);
        },
        { signal, milliseconds: timeoutMs },
      );
    } catch (failure) {
      if (signal?.aborted) throw signal.reason || failure;
      const error = connectionError(failure);
      const retryable =
        transientStatuses.has(error.status) ||
        ((!error.status || error.status < 400) &&
          ["REQUEST_TIMEOUT", "SERVICE_UNAVAILABLE"].includes(error.code));
      if (!retryable || attempt === attempts - 1) throw error;
      await pause(retryDelayMs, signal);
    }
  }
}

export function waitForService(options) {
  return serviceGet("/ready", options);
}

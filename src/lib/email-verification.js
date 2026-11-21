import { authRequest } from "./auth-api.js";

// React may mount effects twice. Share the same one-use verification request.
let currentRequest;
export function verifyEmailButton(token, retry = false) {
  if (!retry && currentRequest?.token === token) return currentRequest.promise;
  const promise = authRequest("/verify-email", {
    method: "POST",
    body: { token },
  }).catch((error) => {
    if (currentRequest?.promise === promise) currentRequest = undefined;
    throw error;
  });
  currentRequest = { token, promise };
  return promise;
}

export function pendingVerificationEmail() {
  try {
    return sessionStorage.getItem("abarovia-pending-email") || "";
  } catch {
    return "";
  }
}

export function rememberVerificationEmail(email) {
  try {
    if (email) sessionStorage.setItem("abarovia-pending-email", email);
    else sessionStorage.removeItem("abarovia-pending-email");
  } catch {
    /* The form remains usable when device storage is unavailable. */
  }
}

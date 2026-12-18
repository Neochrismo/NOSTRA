import { authRequest } from "./auth-api.js";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[a-f0-9]{64}$/i;

// Reads the id and token from the emailed link's fragment
// (/reset-password/#id=…&token=…). Returns null when either is missing or
// malformed, so a mangled link shows guidance instead of a failed request.
export function parseResetLink(hash) {
  const params = new URLSearchParams(String(hash || "").replace(/^#/, ""));
  const id = params.get("id") || "";
  const token = params.get("token") || "";
  return UUID.test(id) && TOKEN.test(token) ? { id, token } : null;
}

export function passwordErrors(password, confirmation) {
  if (password.length < 12 || password.length > 128)
    return "Use a password with 12 to 128 characters.";
  if (password !== confirmation) return "Passwords do not match.";
  return "";
}

export function requestPasswordReset(email, botFields = {}) {
  return authRequest("/password-reset/request", {
    method: "POST",
    body: { email: email.trim().toLowerCase(), ...botFields },
  });
}

export function confirmPasswordReset({ id, token, password }) {
  return authRequest("/password-reset/confirm", {
    method: "POST",
    body: { id, token, password },
  });
}

export function changePassword({ currentPassword, newPassword }) {
  return authRequest("/change-password", {
    method: "POST",
    body: { currentPassword, newPassword },
  });
}

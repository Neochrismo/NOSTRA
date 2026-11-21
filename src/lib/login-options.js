import { authRequest } from "./auth-api.js";

export function parseLoginOptions(value) {
  if (
    !value ||
    typeof value.required !== "boolean" ||
    (value.required &&
      (typeof value.siteKey !== "string" || !value.siteKey.trim()))
  ) {
    throw Error(
      "The sign-in security settings are unavailable. Please retry below.",
    );
  }
  return {
    required: value.required,
    siteKey: value.required ? value.siteKey : null,
  };
}

export async function loadLoginOptions({ signal } = {}) {
  const options = await authRequest("/login-options", {
    signal,
    timeoutMs: 15000,
  });
  return parseLoginOptions(options);
}

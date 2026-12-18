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

// Settings for the registration, resend-verification and password-reset
// forms. An older backend that does not report them needs no check there.
export function parseFormBotOptions(value) {
  const forms = value?.forms;
  if (!forms || forms.required !== true) return { required: false, siteKey: null };
  if (typeof forms.siteKey !== "string" || !forms.siteKey.trim())
    throw Error(
      "The security check is temporarily unavailable. Please try again shortly.",
    );
  return { required: true, siteKey: forms.siteKey };
}

export async function loadFormBotOptions({ signal } = {}) {
  const options = await authRequest("/login-options", {
    signal,
    timeoutMs: 15000,
  });
  return parseFormBotOptions(options);
}

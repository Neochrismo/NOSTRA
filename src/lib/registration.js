export function normalizeRegistrationPhone(value) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return trimmed.replace(/[\s().-]/g, "").replace(/^00/, "+");
}

export function registrationErrors(form) {
  const errors = {};
  if (!form.firstName.trim() || !form.lastName.trim())
    errors.name = "Enter your first and last names.";
  if (!form.accountType)
    errors.accountType = "Choose how you would like to use the website.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
    errors.email = "Enter a valid email address.";
  const phone = normalizeRegistrationPhone(form.phone);
  if (phone && !/^\+[1-9][0-9]{7,14}$/.test(phone))
    errors.phone =
      "Include the country code, for example +2348012345678. Spaces and hyphens are accepted.";
  if (form.password.length < 12 || form.password.length > 128)
    errors.password = "Use a password with 12 to 128 characters.";
  if (form.password !== form.confirmPassword)
    errors.confirmPassword = "Passwords do not match.";
  if (!form.termsAgreed)
    errors.termsAgreed =
      "Please agree to the terms before creating your account.";
  return errors;
}

export function normalizeCaptureContentType(value) {
  if (typeof value !== "string") return value;
  return value.split(";", 1)[0].trim().toLowerCase();
}

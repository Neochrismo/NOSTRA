// Relative requests work on localhost, a phone on Wi-Fi, or behind a reverse proxy.
export const API_BASE = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');
export function absoluteMediaUrl(path) {
  const pageOrigin = globalThis.location?.origin || 'http://localhost:5173';
  return new URL(path, new URL(`${API_BASE}/`, pageOrigin)).href;
}

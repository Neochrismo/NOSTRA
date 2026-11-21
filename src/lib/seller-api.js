import {requestSignal} from './request-signal.js';
import { API_BASE } from './api-base.js';
const base = API_BASE;
export async function sellerRequest(path, { method = 'GET', body, signal } = {}) {
  const response = await fetch(`${base}/seller${path}`, { method, credentials: 'include',
     signal:requestSignal(signal,30000),
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined });
  const result = await response.json();
  if (!response.ok) {
    const details = result.error?.details?.map((d) => `${d.field}: ${d.message}`).join(' ');
    const error = new Error(details || result.error?.message || 'Unable to complete the request.');
    error.status = response.status;
    error.details = result.error?.details || [];
    throw error;
  }
  return result;
}

import { requestWithDeadline } from "./request-signal.js";
import { serviceJson, connectionError } from "./service-request.js";
import { startAdminLoad } from "./admin-data.js";
import { useEffect, useState } from "react";
import { API_BASE } from "./api-base.js";
export async function adminRequest(
  path,
  { method = "GET", body, signal } = {},
) {
  return requestWithDeadline(
    async (requestSignal) => {
      const response = await fetch(`${API_BASE}/admin${path}`, {
        method,
        credentials: "include",
        cache: "no-store",
        signal: requestSignal,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      return (await serviceJson(response)) || {};
    },
    { signal, milliseconds: 30000 },
  ).catch((error) => {
    throw connectionError(error);
  });
}
export function useAdminData(path, attempt = 0) {
  const [state, setState] = useState(null);
  const key = `${path}:${attempt}`;
  useEffect(() => {
    const load = startAdminLoad({
      path,
      request: adminRequest,
      onResult: (result) => setState({ ...result, key }),
      onError: (error) => setState({ key, error }),
    });
    return () => load.cancel();
  }, [path, key]);
  return state?.key === key ? state : { loading: true };
}
export const dateText = (value) =>
  value ? new Date(value).toLocaleString() : "";
export const reviewLabel = (value) =>
  ({
    PENDING: "Awaiting approval",
    CHANGES_REQUESTED: "Changes requested",
    APPROVED: "Approved",
    SUSPENDED: "Suspended",
    DRAFT: "Draft",
  })[value] ||
  String(value || "")
    .replaceAll("_", " ")
    .toLowerCase();

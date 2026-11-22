export function validateAdminData(path, result) {
  const pathname = path.split("?")[0];
  const objectView =
    pathname === "/overview" || /^\/orders\/[^/]+$/.test(pathname);
  const data = result?.data;
  const valid = objectView
    ? data && typeof data === "object" && !Array.isArray(data)
    : Array.isArray(data) &&
      data.every(
        (row) =>
          row &&
          typeof row === "object" &&
          !Array.isArray(row) &&
          typeof row.id === "string" &&
          row.id.length > 0,
      );
  if (!valid)
    throw Error("The server returned incomplete records. Please retry.");
  if (
    result.pagination &&
    (!Number.isInteger(result.pagination.page) ||
      result.pagination.page < 1 ||
      !Number.isFinite(result.pagination.total) ||
      result.pagination.total < 0 ||
      typeof result.pagination.hasNextPage !== "boolean")
  )
    throw Error("The server returned incomplete pagination. Please retry.");
  return result;
}

// Both checks matter: abort the network request and ignore results from transports
// that finish after cancellation. Each effect owns its own request generation.
export function startAdminLoad({ path, request, onResult, onError }) {
  const controller = new AbortController();
  let active = true;
  const promise = Promise.resolve()
    .then(() => {
      if (!active) return;
      return request(path, { signal: controller.signal });
    })
    .then((result) => {
      if (active && !controller.signal.aborted)
        onResult(validateAdminData(path, result));
    })
    .catch((error) => {
      if (active && !controller.signal.aborted) onError(error.message);
    });
  return {
    promise,
    cancel() {
      active = false;
      controller.abort();
    },
  };
}

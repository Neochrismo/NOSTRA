import { pageNumber } from "./browse-state.js";

export function cataloguePagination(params, pages) {
  const current = Math.min(pageNumber(params.get("page")), Math.max(1, pages));
  const canonicalParams = new URLSearchParams(params);
  if (current > 1) canonicalParams.set("page", String(current));
  else canonicalParams.delete("page");
  return {
    current,
    canonicalParams,
    changed: canonicalParams.toString() !== params.toString(),
  };
}

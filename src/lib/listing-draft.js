import { newShippingDetails } from "./shipping.js";
import { createDraftId } from "./draft-id.js";
export const emptyListingFields = {
  shippingDetails: newShippingDetails(),
  deliveryMode: "FLEXIBLE",
  categoryId: "",
  subcategoryId: "",
  catalogueProductId: "",
  customProductName: "",
  title: "",
  description: "",
  grade: "",
  price: "",
  currency: "NGN",
  unit: "KG",
  unitLabel: "",
  stockQuantity: "",
  minOrderQuantity: "1",
  images: "",
  originCountry: "NG",
  originState: "",
  originLga: "",
};
export const editableKeys = [
  "shippingDetails",
  "deliveryMode",
  "title",
  "description",
  "grade",
  "price",
  "currency",
  "unit",
  "unitLabel",
  "stockQuantity",
  "minOrderQuantity",
  "originCountry",
  "originState",
  "originLga",
];
export function listingFields(profile, initial) {
  const fields = {
    ...emptyListingFields,
    originCountry: profile.country,
    originState: profile.state || "",
    originLga: profile.lga || "",
  };
  if (initial) {
    fields.shippingDetails = initial.shippingDetails || null;
    for (const key of Object.keys(fields))
      if (initial[key] != null && key !== "images") fields[key] = initial[key];
    for (const optional of ["grade", "unitLabel", "originState", "originLga"])
      fields[optional] = initial[optional] || "";
    fields.categoryId =
      initial.catalogueProduct?.subcategory?.category?.id || "";
    fields.subcategoryId = initial.subcategoryId;
  }
  return fields;
}
export function createListingDraft(key, userId, profile, initial) {
  const id = createDraftId();
  return {
    key,
    userId,
    clientDraftId: id,
    captureKey: `${userId}:captures:${id}`,
    productId: initial?.id || null,
    serverVersion: initial?.updatedAt || null,
    serverStatus: initial?.status || "DRAFT",
    fields: listingFields(profile, initial),
    dirty: !initial,
    wantsSync: false,
    wantsPublish: false,
  };
}
const stable = (value) =>
  JSON.stringify(
    value && typeof value === "object"
      ? Object.fromEntries(
          Object.keys(value)
            .filter((key) => value[key] !== undefined)
            .sort()
            .map((key) => [key, JSON.parse(stable(value[key]) ?? "null")]),
        )
      : value,
  );
const canonical = (v) =>
  String(v ?? "")
    .trim()
    .replace(/(\.[0-9]*?)0+$/, "$1")
    .replace(/\.$/, "");
export function matchesServer(fields, initial) {
  return editableKeys.every((k) => {
    if (k === "shippingDetails")
      return stable(fields[k] ?? null) === stable(initial[k] ?? null);
    if (k === "unitLabel" && fields.unit !== "OTHER") return true;
    const normalize = (v) =>
      k === "deliveryMode"
        ? String(v || "FLEXIBLE")
        : ["price", "stockQuantity", "minOrderQuantity"].includes(k)
          ? canonical(v)
          : ["currency", "originCountry"].includes(k)
            ? String(v ?? "")
                .trim()
                .toUpperCase()
            : String(v ?? "").trim();
    return normalize(fields[k]) === normalize(initial[k]);
  });
}
export function restoreListingDraft(saved, fallback, initial) {
  if (
    !saved ||
    saved.userId !== fallback.userId ||
    (initial && saved.productId !== initial.id)
  )
    return fallback;
  const value = {
    ...saved,
    fields: { ...fallback.fields, ...saved.fields },
    alreadySubmitted: initial ? false : Boolean(saved.alreadySubmitted),
    captureKey: saved.captureKey || saved.key,
    serverStatus: initial?.status || saved.serverStatus || "DRAFT",
  };
  if (!initial) return value;
  if (!saved.dirty || matchesServer(saved.fields, initial)) {
    value.fields = {
      ...saved.fields,
      ...Object.fromEntries(
        editableKeys.map((k) => [
          k,
          initial[k] ??
            (k === "shippingDetails"
              ? null
              : k === "deliveryMode"
                ? "FLEXIBLE"
                : ""),
        ]),
      ),
      subcategoryId: initial.subcategoryId || saved.fields.subcategoryId,
      catalogueProductId:
        initial.catalogueProductId || saved.fields.catalogueProductId,
      categoryId:
        initial.catalogueProduct?.subcategory?.category?.id ||
        saved.fields.categoryId ||
        fallback.fields.categoryId,
    };
    value.dirty = false;
    value.serverVersion = initial.updatedAt;
    if (
      ["PENDING", "APPROVED"].includes(initial.reviewStatus) &&
      saved.wantsPublish &&
      saved.wantsSync
    ) {
      value.wantsSync = false;
      value.wantsPublish = false;
      value.alreadySubmitted = true;
    }
  }
  return value;
}
export function mergeListingCaptures(local, remote, serverKnown = false) {
  const rows = new Map(
    remote.map((c) => [c.id, { ...c, serverRegistered: true }]),
  );
  for (const capture of local) {
    const server = rows.get(capture.id);
    rows.set(capture.id, {
      ...capture,
      ...server,
      blob: capture.blob,
      ...(!server && serverKnown ? { status: undefined } : {}),
    });
  }
  return [...rows.values()];
}

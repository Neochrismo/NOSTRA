import test from "node:test";
import assert from "node:assert/strict";
import {
  requestLocation,
  deliveryTime,
  newShippingDetails,
} from "../src/lib/shipping.js";
import {
  emptyListingFields,
  createListingDraft,
  matchesServer,
  restoreListingDraft,
} from "../src/lib/listing-draft.js";
import { deliveryAreaKey } from "../src/lib/delivery-selection.js";

test("removing optional dimensions reconciles with the JSON response without repeated draft saves", () => {
  const initial = {
    ...emptyListingFields,
    shippingDetails: newShippingDetails(),
  };
  assert(
    matchesServer(
      {
        ...initial,
        shippingDetails: {
          ...initial.shippingDetails,
          dimensionsCm: undefined,
        },
      },
      initial,
    ),
  );
});

test("location is requested only by calling the helper and permission denial has a manual fallback", async () => {
  let calls = 0;
  const browser = {
    isSecureContext: true,
    navigator: {
      geolocation: {
        getCurrentPosition(resolve, reject, options) {
          calls++;
          assert.equal(options.timeout, 10000);
          reject({ code: 1 });
        },
      },
    },
  };
  assert.equal(calls, 0);
  await assert.rejects(requestLocation(browser), /declined.*manually/);
  assert.equal(calls, 1);
  await assert.rejects(requestLocation({ isSecureContext: false }), /HTTPS/);
});

test("location points are limited to coordinate precision used by orders", async () => {
  const point = await requestLocation({
    isSecureContext: true,
    navigator: {
      geolocation: {
        getCurrentPosition(done) {
          done({ coords: { latitude: 6.123456789, longitude: 3.123456789 } });
        },
      },
    },
  });
  assert.deepEqual(point, { latitude: 6.123457, longitude: 3.123457 });
});

test("a stalled location request times out without applying a late point", async () => {
  let expire, success;
  const promise = requestLocation(
    {
      isSecureContext: true,
      navigator: {
        geolocation: {
          getCurrentPosition(done) {
            success = done;
          },
        },
      },
    },
    {
      setTimeout(fn) {
        expire = fn;
        return 1;
      },
      clearTimeout() {},
    },
  );
  expire();
  await assert.rejects(promise, /taking too long/);
  success({ coords: { latitude: 1, longitude: 2 } });
});

test("a changed or removed location invalidates reviewed delivery selections", () => {
  const shipping = {
    shippingCountry: "NG",
    shippingRegion: "Lagos",
    shippingCity: "Ikeja",
  };
  const key = deliveryAreaKey(shipping);
  const located = {
    ...shipping,
    shippingLatitude: 6.6,
    shippingLongitude: 3.3,
  };
  assert.notEqual(key, deliveryAreaKey(located));
  assert.notEqual(
    deliveryAreaKey(located),
    deliveryAreaKey({ ...located, shippingLatitude: 6.7 }),
  );
  assert.equal(
    key,
    deliveryAreaKey({
      ...shipping,
      shippingLatitude: undefined,
      shippingLongitude: undefined,
    }),
  );
});

test("delivery estimates support hours while preserving old day-based orders", () => {
  assert.equal(
    deliveryTime({ estimatedMinutesMin: 60, estimatedMinutesMax: 180 }),
    "1–3 hours",
  );
  assert.equal(
    deliveryTime({ estimatedDaysMin: 2, estimatedDaysMax: 4 }),
    "2–4 days",
  );
});

test("shipment-only edits are dirty, survive restoration and reconcile without object-order sensitivity", () => {
  const profile = { country: "NG" },
    shipping = newShippingDetails();
  const initial = {
    ...emptyListingFields,
    id: "listing",
    unit: "KG",
    status: "DRAFT",
    shippingDetails: shipping,
    updatedAt: "2026-11-26T00:00:00Z",
  };
  const draft = createListingDraft("user:listing", "user", profile, initial);
  assert(matchesServer(draft.fields, initial));
  const changed = {
    ...draft,
    dirty: true,
    fields: {
      ...draft.fields,
      shippingDetails: { ...shipping, fragile: true },
    },
  };
  assert(!matchesServer(changed.fields, initial));
  assert.equal(
    restoreListingDraft(changed, draft, initial).fields.shippingDetails.fragile,
    true,
  );
  assert(
    matchesServer(draft.fields, {
      ...initial,
      shippingDetails: Object.fromEntries(Object.entries(shipping).reverse()),
    }),
  );
});

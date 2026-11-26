import { createDraftId } from "./draft-id.js";
export const weightUnits = { KG: 1, GRAM: 0.001, TONNE: 1000 };
export const newShippingDetails = () => ({
  unitWeightKg: 1,
  fragile: false,
  stackable: true,
  temperature: "AMBIENT",
  urgent: false,
  bulkiness: "SMALL",
  preparationHours: 0,
  harvestedOnOrder: false,
});

export function deliveryTime(option) {
  const min = option.estimatedMinutesMin ?? option.estimatedDaysMin * 1440;
  const max = option.estimatedMinutesMax ?? option.estimatedDaysMax * 1440;
  if (!Number.isFinite(min) || !Number.isFinite(max))
    return "Confirm timing with the provider";
  const divisor = max < 1440 ? 60 : 1440;
  const label = divisor === 60 ? "hours" : "days";
  return `${Number((min / divisor).toFixed(2))}–${Number((max / divisor).toFixed(2))} ${label}`;
}

export function parseShipping(value) {
  try {
    return typeof value === "string" ? JSON.parse(value) : value;
  } catch {
    return null;
  }
}

// Called only by an explicit user action; never request location on page load.
export function requestLocation(browser = globalThis, timers = globalThis) {
  return new Promise((resolve, reject) => {
    if (!browser.isSecureContext || !browser.navigator?.geolocation) {
      reject(
        new Error(
          "Location needs HTTPS and browser support. You can enter your address manually.",
        ),
      );
      return;
    }
    let settled = false;
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      timers.clearTimeout(deadline);
      fn(value);
    };
    const deadline = timers.setTimeout(
      () =>
        finish(
          reject,
          new Error(
            "Location is taking too long. Retry or enter your address manually.",
          ),
        ),
      15000,
    );
    browser.navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        finish(resolve, {
          latitude: Number(coords.latitude.toFixed(6)),
          longitude: Number(coords.longitude.toFixed(6)),
        }),
      (error) =>
        finish(
          reject,
          new Error(
            error.code === 1
              ? "Location permission was declined. Enter your address manually."
              : "Your location could not be found. Retry or enter your address manually.",
          ),
        ),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  });
}

export function newRateCard(vehicles) {
  return {
    baseFee: "0",
    distanceMode: "ROUTE",
    includedKm: 0,
    perKm: "0",
    bands: [],
    fragileFee: "0",
    urgentFee: "0",
    loadingFee: "0",
    vehicles: vehicles
      ? structuredClone(vehicles)
      : [
          {
            id: createDraftId(),
            name: "",
            type: "VAN",
            minWeightKg: 0,
            maxWeightKg: "",
            fleetCount: 1,
            maxUnits: "",
            maxVolumeM3: null,
            maxBulkiness: "SMALL",
            fragile: false,
            nonStackable: false,
            temperatures: ["AMBIENT"],
            fee: "0",
            perKg: "0",
          },
        ],
  };
}

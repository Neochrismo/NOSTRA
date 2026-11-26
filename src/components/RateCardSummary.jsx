import { parseShipping } from "../lib/shipping";
import { formatMoney } from "../lib/commerce-api";

export default function RateCardSummary({ value, currency }) {
  const card = parseShipping(value);
  if (!card?.vehicles?.length)
    return (
      <p className="text-sm text-amber-800">
        Vehicle capacities and rate card need updating before automatic delivery
        quotes are available.
      </p>
    );
  return (
    <div className="text-sm space-y-2 mt-3">
      <p>
        Pickup {formatMoney(card.baseFee, currency)} ·{" "}
        {card.distanceMode === "ROUTE"
          ? "Zone pricing"
          : card.distanceMode === "PER_KM"
            ? `${formatMoney(card.perKm, currency)} / estimated km after ${card.includedKm} km`
            : "Estimated distance bands"}
      </p>
      {card.bands?.map((b, i) => (
        <p key={i}>
          Up to {b.upToKm} km: {formatMoney(b.fee, currency)}
        </p>
      ))}
      {card.vehicles.map((v) => (
        <div key={v.id} className="border-l-2 border-green-700 pl-3">
          <p className="font-semibold">
            {v.name} · {v.fleetCount} vehicle(s)
          </p>
          <p>
            {v.minWeightKg}–{v.maxWeightKg} kg per vehicle · {v.maxUnits}{" "}
            packaged units{v.maxVolumeM3 ? ` · ${v.maxVolumeM3} m³` : ""} ·{" "}
            {v.maxBulkiness.toLowerCase()} packages
          </p>
          <p>
            {v.temperatures.join(", ").toLowerCase()}
            {v.fragile ? " · fragile goods" : ""}
            {v.nonStackable ? " · non-stackable goods" : ""}
          </p>
          <p>
            Dispatch {formatMoney(v.fee, currency)} +{" "}
            {formatMoney(v.perKg, currency)} / kg
          </p>
        </div>
      ))}
      <p>
        Surcharges: fragile {formatMoney(card.fragileFee, currency)}, urgent{" "}
        {formatMoney(card.urgentFee, currency)}, loading{" "}
        {formatMoney(card.loadingFee, currency)}.
      </p>
    </div>
  );
}

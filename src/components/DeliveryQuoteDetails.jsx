import { deliveryTime } from "../lib/shipping";
import { formatMoney } from "../lib/commerce-api";

export default function DeliveryQuoteDetails({ option }) {
  if (option.method === "DIRECT_ARRANGEMENT") return null;
  return (
    <span className="block text-xs text-stone-600 space-y-1 mt-2">
      <span className="block">Estimated travel: {deliveryTime(option)}</span>
      {option.providerId && (
        <span className="block">
          {option.providerRatingCount > 0
            ? `★ ${Number(option.providerRatingAvg).toFixed(1)} · ${option.providerRatingCount} reviews`
            : "No company reviews yet"}
        </span>
      )}
      {option.vehicle && (
        <span className="block">
          {option.vehicle.name} · {option.vehicle.minWeightKg}–
          {option.vehicle.maxWeightKg} kg capacity ·{" "}
          {Number(option.availableWeightKg).toFixed(1)} kg currently available
        </span>
      )}
      {option.shipment?.ready && (
        <span className="block">
          Your load: {option.shipment.weightKg} kg (
          {option.shipment.capacityWeightKg} kg reserved with safety allowance).
          Preparation: up to {option.shipment.preparationHours} hours.
        </span>
      )}
      {option.distanceBasis === "STRAIGHT_LINE_ESTIMATE" && (
        <span className="block">
          Estimated straight-line distance: {option.distanceKm} km. This is not
          a measured road route.
        </span>
      )}
      {option.breakdown?.map((line, i) => (
        <span className="block" key={i}>
          {line.label}: {formatMoney(line.amount, option.currency)}
        </span>
      ))}
    </span>
  );
}

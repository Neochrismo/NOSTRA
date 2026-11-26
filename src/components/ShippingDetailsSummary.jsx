import { parseShipping, weightUnits } from "../lib/shipping";
import { displayUnit } from "../lib/product-unit";
export default function ShippingDetailsSummary({ listing }) {
  const data = parseShipping(listing.shippingDetails);
  if (!data) return null;
  return (
    <div className="text-sm text-stone-600 mt-4 space-y-1">
      <p>
        Estimated packed weight:{" "}
        {weightUnits[listing.unit] ?? data.unitWeightKg} kg /{" "}
        {displayUnit(listing)}.
      </p>
      <p>
        {data.temperature.toLowerCase()} transport ·{" "}
        {data.fragile ? "fragile" : "standard handling"} ·{" "}
        {data.stackable ? "stackable" : "do not stack"} ·{" "}
        {data.bulkiness.toLowerCase()} packages
        {data.urgent ? " · urgent delivery required" : ""}.
      </p>
      <p>
        Preparation: up to {data.preparationHours} hours
        {data.harvestedOnOrder ? " · harvested / prepared after ordering" : ""}.
      </p>
      {data.dimensionsCm && (
        <p>
          Packed dimensions: {data.dimensionsCm.length} ×{" "}
          {data.dimensionsCm.width} × {data.dimensionsCm.height} cm per unit.
        </p>
      )}
    </div>
  );
}

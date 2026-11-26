import { newRateCard } from "../lib/shipping";
const field = "block w-full rounded-lg border p-2.5 mt-1 bg-white";
export default function RateCardEditor({ value, onChange }) {
  const card = value || newRateCard();
  const set = (patch) => onChange({ ...card, ...patch });
  const vehicle = (index, patch) =>
    set({
      vehicles: card.vehicles.map((v, i) =>
        i === index ? { ...v, ...patch } : v,
      ),
    });
  const number = (event) =>
    event.target.value === "" ? "" : Number(event.target.value);
  return (
    <div className="space-y-4 mt-5 border-t pt-4">
      <h4 className="font-bold">Vehicle fleet & pricing</h4>
      <p className="text-sm">
        Enter your actual fleet. Reuse the same fleet on other routes: an
        occupied vehicle cannot be counted again on another route. Active
        bookings use capacity until completed, declined, cancelled or an unpaid
        reservation expires.
      </p>
      <label className="block text-sm">
        Distance pricing
        <select
          className={field}
          value={card.distanceMode}
          onChange={(e) => set({ distanceMode: e.target.value })}
        >
          <option value="ROUTE">Agreed zone price (no GPS needed)</option>
          <option value="PER_KM">
            Per km of estimated straight-line distance
          </option>
          <option value="BANDS">
            Bands of estimated straight-line distance
          </option>
        </select>
      </label>
      <div className="grid sm:grid-cols-2 gap-3">
        {[
          ["baseFee", "Base / pickup fee"],
          ["fragileFee", "Fragile handling surcharge"],
          ["urgentFee", "Urgent surcharge"],
          ["loadingFee", "Loading / offloading fee"],
          ...(card.distanceMode === "PER_KM"
            ? [["perKm", "Fee per estimated km"]]
            : []),
        ].map(([key, label]) => (
          <label className="text-sm" key={key}>
            {label}
            <input
              className={field}
              type="number"
              required
              min="0"
              max="99999999.99"
              step="0.01"
              value={card[key]}
              onChange={(e) => set({ [key]: e.target.value })}
            />
          </label>
        ))}
      </div>
      {card.distanceMode === "PER_KM" && (
        <label className="block text-sm">
          First kilometres included
          <input
            className={field}
            type="number"
            required
            min="0"
            max="50000"
            step="0.1"
            value={card.includedKm}
            onChange={(e) => set({ includedKm: number(e) })}
          />
        </label>
      )}
      {card.distanceMode === "BANDS" && (
        <div className="space-y-3">
          <p className="text-sm">
            Enter increasing upper limits. Destinations beyond the last band are
            unavailable.
          </p>
          {card.bands.map((band, index) => (
            <div className="grid grid-cols-2 gap-3" key={index}>
              {[
                ["upToKm", "Up to km"],
                ["fee", "Band fee"],
              ].map(([key, label]) => (
                <label className="text-sm" key={key}>
                  {label}
                  <input
                    className={field}
                    type="number"
                    required
                    min={key === "fee" ? "0" : "0.1"}
                    max={key === "fee" ? "99999999.99" : "50000"}
                    step={key === "fee" ? "0.01" : "0.1"}
                    value={band[key]}
                    onChange={(e) =>
                      set({
                        bands: card.bands.map((b, i) =>
                          i === index
                            ? {
                                ...b,
                                [key]:
                                  key === "fee" ? e.target.value : number(e),
                              }
                            : b,
                        ),
                      })
                    }
                  />
                </label>
              ))}
            </div>
          ))}
          <button
            className="underline text-sm"
            type="button"
            disabled={card.bands.length >= 12}
            onClick={() =>
              set({ bands: [...card.bands, { upToKm: "", fee: "0" }] })
            }
          >
            Add distance band
          </button>
          {card.bands.length > 0 && (
            <button
              className="underline text-sm ml-4"
              type="button"
              onClick={() => set({ bands: card.bands.slice(0, -1) })}
            >
              Remove last band
            </button>
          )}
        </div>
      )}
      {card.vehicles.map((v, index) => (
        <fieldset
          className="border rounded-lg p-3 space-y-3 min-w-0"
          key={v.id}
        >
          <legend className="font-semibold">Vehicle tier {index + 1}</legend>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="text-sm">
              Tier name
              <input
                className={field}
                required
                minLength={2}
                maxLength={80}
                value={v.name}
                onChange={(e) => vehicle(index, { name: e.target.value })}
              />
            </label>
            <label className="text-sm">
              Vehicle type
              <select
                className={field}
                value={v.type}
                onChange={(e) => vehicle(index, { type: e.target.value })}
              >
                {[
                  "BIKE",
                  "TRICYCLE",
                  "VAN",
                  "PICKUP",
                  "LIGHT_TRUCK",
                  "HEAVY_TRUCK",
                ].map((type) => (
                  <option value={type} key={type}>
                    {type.replaceAll("_", " ").toLowerCase()}
                  </option>
                ))}
              </select>
            </label>
            {[
              [
                "minWeightKg",
                "Minimum combined load (kg)",
                0,
                1000000,
                "0.001",
              ],
              [
                "maxWeightKg",
                "Maximum load per vehicle (kg)",
                0.001,
                1000000,
                "0.001",
              ],
              ["fleetCount", "Number of these vehicles", 1, 1000, "1"],
              [
                "maxUnits",
                "Maximum packaged units per vehicle",
                1,
                1000000,
                "1",
              ],
            ].map(([key, label, min, max, step]) => (
              <label className="text-sm" key={key}>
                {label}
                <input
                  className={field}
                  type="number"
                  required
                  min={min}
                  max={max}
                  step={step}
                  value={v[key]}
                  onChange={(e) => vehicle(index, { [key]: number(e) })}
                />
              </label>
            ))}
            <label className="text-sm">
              Maximum volume (m³, optional)
              <input
                className={field}
                type="number"
                min="0.001"
                max="1000"
                step="0.001"
                value={v.maxVolumeM3 ?? ""}
                onChange={(e) =>
                  vehicle(index, {
                    maxVolumeM3:
                      e.target.value === "" ? null : Number(e.target.value),
                  })
                }
              />
            </label>
            <label className="text-sm">
              Largest package size
              <select
                className={field}
                value={v.maxBulkiness}
                onChange={(e) =>
                  vehicle(index, { maxBulkiness: e.target.value })
                }
              >
                {["SMALL", "MEDIUM", "LARGE"].map((size) => (
                  <option key={size} value={size}>
                    {size.toLowerCase()}
                  </option>
                ))}
              </select>
            </label>
            {[
              ["fee", "Vehicle dispatch fee"],
              ["perKg", "Fee per kg of actual declared weight"],
            ].map(([key, label]) => (
              <label className="text-sm" key={key}>
                {label}
                <input
                  className={field}
                  required
                  type="number"
                  min="0"
                  max="99999999.99"
                  step="0.01"
                  value={v[key]}
                  onChange={(e) => vehicle(index, { [key]: e.target.value })}
                />
              </label>
            ))}
          </div>
          {[
            ["fragile", "Can safely carry fragile goods"],
            ["nonStackable", "Can carry non-stackable packages"],
          ].map(([key, label]) => (
            <label className="flex items-center gap-3 text-sm" key={key}>
              <input
                type="checkbox"
                checked={v[key]}
                onChange={(e) => vehicle(index, { [key]: e.target.checked })}
              />
              {label}
            </label>
          ))}
          <p className="text-sm font-medium">
            Supported temperatures (select at least one)
          </p>
          {["AMBIENT", "CHILLED", "FROZEN"].map((temp) => (
            <label className="flex items-center gap-3 text-sm" key={temp}>
              <input
                type="checkbox"
                checked={v.temperatures.includes(temp)}
                onChange={(e) =>
                  vehicle(index, {
                    temperatures: e.target.checked
                      ? [...v.temperatures, temp]
                      : v.temperatures.filter((t) => t !== temp),
                  })
                }
              />
              {temp.toLowerCase()}
            </label>
          ))}
          {card.vehicles.length > 1 && (
            <button
              className="underline text-red-700 text-sm"
              type="button"
              onClick={() =>
                set({ vehicles: card.vehicles.filter((_, i) => i !== index) })
              }
            >
              Remove vehicle tier
            </button>
          )}
        </fieldset>
      ))}
      <button
        className="underline text-green-800"
        type="button"
        disabled={card.vehicles.length >= 12}
        onClick={() =>
          set({ vehicles: [...card.vehicles, ...newRateCard().vehicles] })
        }
      >
        Add another vehicle tier
      </button>
    </div>
  );
}

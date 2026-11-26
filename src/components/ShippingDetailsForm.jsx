import { newShippingDetails, weightUnits } from "../lib/shipping";

const field = "block w-full rounded-lg border p-3 mt-1 bg-white";
export default function ShippingDetailsForm({ unit, value, onChange }) {
  const data = value || newShippingDetails();
  const fixed = weightUnits[unit];
  const set = (patch) =>
    onChange({
      ...data,
      ...patch,
      unitWeightKg: fixed ?? patch.unitWeightKg ?? data.unitWeightKg,
    });
  return (
    <fieldset className="border rounded-xl p-4 space-y-4 min-w-0 sm:col-span-3">
      <legend className="font-bold px-1">Shipping weight & handling</legend>
      <p className="text-sm text-stone-600">
        These details are per one selling unit. Buyers still order in your
        selected unit. Vehicle matching includes a 10% weight safety allowance.
      </p>
      <label className="block text-sm">
        Estimated kg per selling unit *
        <input
          className={field}
          type="number"
          min="0.001"
          max="1000000"
          step="0.001"
          required
          readOnly={fixed != null}
          value={fixed ?? data.unitWeightKg}
          onChange={(e) =>
            set({
              unitWeightKg: e.target.value === "" ? "" : Number(e.target.value),
            })
          }
        />
      </label>
      {fixed == null && (
        <p className="text-xs text-stone-600">
          Weigh a typical filled unit, including packaging. Do not use a guessed
          conversion from litres, bags or baskets.
        </p>
      )}
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="text-sm">
          Temperature
          <select
            className={field}
            value={data.temperature}
            onChange={(e) => set({ temperature: e.target.value })}
          >
            {["AMBIENT", "CHILLED", "FROZEN"].map((v) => (
              <option key={v} value={v}>
                {v.toLowerCase()}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Space per selling unit
          <select
            className={field}
            value={data.bulkiness}
            onChange={(e) => set({ bulkiness: e.target.value })}
          >
            {["SMALL", "MEDIUM", "LARGE"].map((v) => (
              <option key={v} value={v}>
                {v.toLowerCase()}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Preparation time (hours) *
          <input
            className={field}
            type="number"
            required
            min="0"
            max="4320"
            step="0.5"
            value={data.preparationHours}
            onChange={(e) =>
              set({
                preparationHours:
                  e.target.value === "" ? "" : Number(e.target.value),
              })
            }
          />
        </label>
      </div>
      {[
        ["fragile", "Fragile goods"],
        ["stackable", "Units can be stacked safely"],
        ["urgent", "Needs urgent / same-day delivery"],
        ["harvestedOnOrder", "Harvested or prepared after an order"],
      ].map(([key, label]) => (
        <label className="flex gap-3 items-center text-sm" key={key}>
          <input
            type="checkbox"
            checked={data[key]}
            onChange={(e) => set({ [key]: e.target.checked })}
          />
          {label}
        </label>
      ))}
      <label className="flex gap-3 items-center text-sm">
        <input
          type="checkbox"
          checked={Boolean(data.dimensionsCm)}
          onChange={(e) =>
            set({
              dimensionsCm: e.target.checked
                ? { length: "", width: "", height: "" }
                : undefined,
            })
          }
        />
        Add packed dimensions (recommended for bulky goods)
      </label>
      {data.dimensionsCm && (
        <div className="grid grid-cols-3 gap-3">
          {["length", "width", "height"].map((key) => (
            <label className="text-xs" key={key}>
              {key} (cm)
              <input
                className={field}
                type="number"
                required
                min="0.1"
                max="5000"
                step="0.1"
                value={data.dimensionsCm[key]}
                onChange={(e) =>
                  set({
                    dimensionsCm: {
                      ...data.dimensionsCm,
                      [key]:
                        e.target.value === "" ? "" : Number(e.target.value),
                    },
                  })
                }
              />
            </label>
          ))}
        </div>
      )}
      {!value && (
        <button
          type="button"
          className="underline text-green-800"
          onClick={() => set({})}
        >
          Confirm these handling details
        </button>
      )}
    </fieldset>
  );
}

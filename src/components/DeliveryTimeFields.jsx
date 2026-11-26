const field = "block w-full rounded-lg border p-3 mt-1 bg-white";
export default function DeliveryTimeFields({ value, onChange }) {
  const min =
    value.estimatedMinutesMin ?? Number(value.estimatedDaysMin || 1) * 1440;
  const max =
    value.estimatedMinutesMax ?? Number(value.estimatedDaysMax || 3) * 1440;
  const divisor = max < 1440 || min < 1440 ? 60 : 1440;
  const update = (a, b) =>
    onChange({
      estimatedMinutesMin: a,
      estimatedMinutesMax: b,
      estimatedDaysMin: Math.max(1, Math.ceil(a / 1440)),
      estimatedDaysMax: Math.max(1, Math.ceil(b / 1440)),
    });
  return (
    <div className="space-y-3">
      <label className="block text-sm">
        Delivery estimate unit
        <select
          className={field}
          value={divisor}
          onChange={(e) => {
            const d = Number(e.target.value);
            update(d, d * 3);
          }}
        >
          <option value={60}>Hours</option>
          <option value={1440}>Days</option>
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        {[
          ["Minimum", min],
          ["Maximum", max],
        ].map(([label, minutes], i) => (
          <label className="text-sm" key={label}>
            {label} {divisor === 60 ? "hours" : "days"}
            <input
              className={field}
              required
              type="number"
              min={1 / divisor}
              max={259200 / divisor}
              step={divisor === 60 ? "any" : "1"}
              value={minutes / divisor}
              onChange={(e) => {
                const n = Math.round(Number(e.target.value) * divisor);
                update(i ? min : n, i ? n : max);
              }}
            />
          </label>
        ))}
      </div>
      <p className="text-xs text-stone-500">
        Travel estimate after goods are ready. Preparation time is shown
        separately. Existing orders retain their agreed estimate.
      </p>
    </div>
  );
}

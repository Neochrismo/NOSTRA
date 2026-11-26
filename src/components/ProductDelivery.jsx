import { useState, useRef } from "react";
import { API_BASE } from "../lib/api-base";
import { formatMoney } from "../lib/commerce-api";
import LocationButton from "./LocationButton";
import DeliveryQuoteDetails from "./DeliveryQuoteDetails";
export default function ProductDelivery({
  offer,
  initiallyOpen = false,
  compact = false,
}) {
  const [open, setOpen] = useState(initiallyOpen),
    [destination, setDestination] = useState({
      country: "NG",
      region: "",
      city: "",
    });
  const [quantity, setQuantity] = useState(String(offer.minOrderQuantity || 1));
  const [point, setPoint] = useState(),
    [state, setState] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const request = useRef(0);
  const key = JSON.stringify([offer.id, destination, quantity, point]),
    current = state?.key === key ? state.data : null;
  return (
    <section className="border-t border-stone-100 mt-5 pt-4">
      <button
        type="button"
        className="text-green-800 font-semibold text-sm py-3"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? "Hide delivery options" : "Check delivery before ordering"}
      </button>
      {open && (
        <div className="rounded-xl bg-stone-50 border p-4">
          <p className="text-sm text-stone-600 mb-3">
            Check services for this quantity. Items from the same seller are
            combined at checkout. You can also agree delivery directly in chat.
          </p>
          <form
            className={compact ? "grid gap-3" : "grid sm:grid-cols-3 gap-3"}
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              const id = ++request.current;
              setBusy(true);
              setError("");
              try {
                const query = {
                  ...destination,
                  quantity,
                  ...(point
                    ? { latitude: point.latitude, longitude: point.longitude }
                    : {}),
                };
                const response = await fetch(
                  API_BASE +
                    "/products/" +
                    offer.id +
                    "/delivery-options?" +
                    new URLSearchParams(query),
                  { signal: AbortSignal.timeout(20000) },
                );
                const result = await response.json();
                if (!response.ok)
                  throw new Error(
                    result.error?.message ||
                      "Delivery options could not be checked.",
                  );
                if (id === request.current)
                  setState({ key, data: result.data });
              } catch (e) {
                if (id === request.current) setError(e.message);
              } finally {
                if (id === request.current) setBusy(false);
              }
            }}
          >
            {[
              ["country", "Destination country code"],
              ["region", "Destination state / region"],
              ["city", "Destination city"],
            ].map(([k, label]) => (
              <label key={k} className="text-xs font-medium">
                {label}
                <input
                  required
                  maxLength={k === "country" ? 2 : 100}
                  minLength={k === "country" ? 2 : 1}
                  className="w-full bg-white border rounded-lg p-2.5 mt-1"
                  value={destination[k]}
                  onChange={(e) => {
                    setDestination((v) => ({ ...v, [k]: e.target.value }));
                    setPoint(undefined);
                  }}
                />
              </label>
            ))}
            <label className="text-xs font-medium">
              Quantity in selling units
              <input
                type="number"
                required
                min={offer.minOrderQuantity || 0.001}
                max="1000000000"
                step="0.001"
                className="w-full bg-white border rounded-lg p-2.5 mt-1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </label>
            <div className="sm:col-span-3">
              <LocationButton
                value={point}
                onChange={setPoint}
                disabled={busy}
              />
            </div>
            <button
              disabled={busy}
              className="rounded-lg bg-green-800 text-white py-3 px-4 font-semibold text-sm"
            >
              {busy ? "Finding services…" : "Find delivery services"}
            </button>
          </form>
          {error && (
            <p role="alert" className="text-red-700 text-sm mt-3">
              {error}
            </p>
          )}
          {current && (
            <div className="space-y-2 mt-4">
              {!current.shipment?.ready && (
                <p className="text-sm text-amber-800">
                  {current.shipment?.reason}
                </p>
              )}
              {current.options.map((o) => (
                <div
                  key={o.optionId}
                  className="rounded-lg bg-white border p-3"
                >
                  <p className="text-sm font-semibold">{o.name}</p>
                  <p className="text-xs text-stone-600 mt-1">
                    {o.method === "DIRECT_ARRANGEMENT"
                      ? "Agree delivery and any separate fee in chat before placing your order."
                      : formatMoney(o.fee, o.currency)}
                  </p>
                  <DeliveryQuoteDetails option={o} />
                </div>
              ))}
              {!current.options.some(
                (o) => o.method === "BUYER_SELECTED_LOGISTICS",
              ) && (
                <p className="text-xs text-stone-500">
                  No approved provider with suitable remaining capacity
                  currently matches this load and route. Check location details
                  or discuss delivery with the seller.
                </p>
              )}
              <p className="text-xs text-stone-500">
                Availability and prices are checked again at checkout.
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

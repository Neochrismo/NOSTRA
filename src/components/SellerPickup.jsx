import LocationButton from "./LocationButton";
import { useEffect, useState } from "react";
import { sellerRequest } from "../lib/seller-api";
const blank = {
  country: "NG",
  region: "",
  city: "",
  address: "",
  contactName: "",
  contactPhone: "",
};
export default function SellerPickup() {
  const [state, setState] = useState(null),
    [form, setForm] = useState(null),
    [attempt, setAttempt] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    sellerRequest("/delivery-options/pickup", { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) {
          setState(result);
          setForm(result.data || blank);
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [attempt]);
  return (
    <section className="border rounded-xl p-5 mb-7">
      <h2 className="text-xl font-bold mb-3">Pickup location for logistics</h2>
      <p className="text-sm text-stone-600 mb-4">
        ABAROVIA matches provider routes using this location. Your street
        address and contact details are shared with your assigned provider after
        payment. Changes apply to future bookings.
      </p>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-green-800">
          {message}
        </p>
      )}
      {!form ? (
        <button className="underline" onClick={() => setAttempt((n) => n + 1)}>
          Load pickup details
        </button>
      ) : (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            setBusy(true);
            setError("");
            setMessage("");
            try {
              const result = await sellerRequest("/delivery-options/pickup", {
                method: "PUT",
                body: { location: form, expectedUpdatedAt: state.updatedAt },
              });
              setState(result);
              setForm(result.data);
              setMessage("Pickup location saved.");
            } catch (e) {
              setError(e.message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <fieldset disabled={busy} className="grid sm:grid-cols-2 gap-4">
            {[
              ["country", "Pickup country code"],
              ["region", "Pickup state / region"],
              ["city", "Pickup city"],
              ["address", "Pickup street address"],
              ["contactName", "Pickup contact name"],
              ["contactPhone", "Pickup contact phone"],
            ].map(([key, label]) => (
              <label key={key} className="text-sm font-medium">
                {label} *
                <input
                  className="block border rounded-lg p-3 w-full mt-1"
                  required
                  minLength={key === "address" ? 5 : 2}
                  maxLength={
                    key === "country" ? 2 : key === "address" ? 250 : 100
                  }
                  type={key === "contactPhone" ? "tel" : "text"}
                  value={form[key]}
                  onChange={(e) =>
                    setForm((v) => ({ ...v, [key]: e.target.value }))
                  }
                />
              </label>
            ))}
          </fieldset>
          <LocationButton
            value={form.coordinates}
            disabled={busy}
            onChange={(coordinates) => setForm((v) => ({ ...v, coordinates }))}
          />
          <button
            disabled={busy}
            className="bg-green-800 text-white rounded-lg px-4 py-3"
          >
            {busy ? "Saving…" : "Save pickup location"}
          </button>
        </form>
      )}
    </section>
  );
}

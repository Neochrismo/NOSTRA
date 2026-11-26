import DeliveryTimeFields from "../components/DeliveryTimeFields";
import { deliveryTime } from "../lib/shipping";
import SellerPickup from "../components/SellerPickup";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { sellerRequest } from "../lib/seller-api";
import { formatMoney } from "../lib/commerce-api";
import Footer from "../components/Footer";
const fresh = {
  name: "Standard delivery",
  country: "NG",
  region: "",
  city: "",
  currency: "NGN",
  fee: "",
  estimatedDaysMin: "1",
  estimatedDaysMax: "3",
  isActive: true,
};
const inputClass = "block w-full rounded-lg border p-3 mt-1 bg-white";
function Options() {
  const [state, setState] = useState(null),
    [attempt, setAttempt] = useState(0),
    [form, setForm] = useState(fresh),
    [editing, setEditing] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    sellerRequest("/delivery-options", { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setState({ attempt, ...result });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({ attempt, error: error.message });
      });
    return () => controller.abort();
  }, [attempt]);
  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const body = {
        ...form,
        estimatedDaysMin: Number(form.estimatedDaysMin),
        estimatedDaysMax: Number(form.estimatedDaysMax),
        ...(editing ? { expectedUpdatedAt: editing.updatedAt } : {}),
      };
      await sellerRequest(
        `/delivery-options${editing ? "/" + editing.id : ""}`,
        { method: editing ? "PATCH" : "POST", body },
      );
      setMessage(
        editing
          ? "Delivery option updated. Existing orders keep their agreed price."
          : "Delivery option saved. It is available to matching buyers at checkout.",
      );
      setEditing(null);
      setForm(fresh);
      setAttempt((n) => n + 1);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  if (state?.attempt !== attempt)
    return <p role="status">Loading delivery options…</p>;
  if (state.error)
    return (
      <div role="alert">
        <p>{state.error}</p>
        <button
          onClick={() => setAttempt((n) => n + 1)}
          className="underline mt-3"
        >
          Try again
        </button>
      </div>
    );
  return (
    <div className="grid lg:grid-cols-2 gap-7">
      <section>
        <h2 className="text-xl font-bold mb-4">Your delivery services</h2>
        {!state.data.length && (
          <p className="text-stone-600 mb-4">
            No delivery options yet. Buyers can choose a provider or arrange
            delivery directly with you. Add your own services if you offer
            delivery.
          </p>
        )}
        <div className="space-y-4">
          {state.data.map((option) => (
            <article key={option.id} className="border rounded-xl p-4">
              <div className="flex justify-between gap-3">
                <h3 className="font-bold">{option.name}</h3>
                <span
                  className={`text-sm ${option.isActive ? "text-green-800" : "text-stone-500"}`}
                >
                  {option.isActive ? "Active" : "Inactive"}
                </span>
              </div>
              <p className="text-green-800 font-bold mt-2">
                {formatMoney(option.fee, option.currency)} per order from your
                shop
              </p>
              <p className="text-sm mt-2">
                Coverage: {option.country}
                {option.region ? ` / ${option.region}` : " — nationwide"}
                {option.city ? ` / ${option.city}` : ""}
              </p>
              <p className="text-sm mt-1">
                Estimated travel {deliveryTime(option)} after goods are ready
              </p>
              <button
                disabled={busy}
                onClick={() => {
                  setEditing(option);
                  setForm({
                    name: option.name,
                    country: option.country,
                    region: option.region || "",
                    city: option.city || "",
                    currency: option.currency,
                    fee: String(option.fee),
                    estimatedDaysMin: String(option.estimatedDaysMin),
                    estimatedDaysMax: String(option.estimatedDaysMax),
                    estimatedMinutesMin: option.estimatedMinutesMin,
                    estimatedMinutesMax: option.estimatedMinutesMax,
                    isActive: option.isActive,
                  });
                  setError("");
                }}
                className="text-sm underline text-green-800 mt-3"
              >
                Edit / deactivate
              </button>
            </article>
          ))}
        </div>
      </section>
      <form onSubmit={save} className="border rounded-xl p-5 h-fit space-y-4">
        <h2 className="text-xl font-bold">
          {editing ? "Edit delivery option" : "Add delivery option"}
        </h2>
        <p className="text-sm text-stone-600">
          You arrange this delivery. The fee covers all items purchased from
          your shop in one order, in the specified currency. Create separate
          options for different areas or services such as Standard and Express.
        </p>
        <fieldset disabled={busy} className="space-y-4 disabled:opacity-60">
          <label className="block text-sm">
            Service name *
            <input
              required
              minLength={2}
              maxLength={80}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputClass}
            />
          </label>
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block text-sm">
              Destination country code *
              <input
                required
                minLength={2}
                maxLength={2}
                placeholder="NG"
                value={form.country}
                onChange={(e) =>
                  setForm({ ...form, country: e.target.value.toUpperCase() })
                }
                className={inputClass}
              />
            </label>
            <label className="block text-sm">
              Currency *
              <input
                required
                minLength={3}
                maxLength={3}
                value={form.currency}
                onChange={(e) =>
                  setForm({ ...form, currency: e.target.value.toUpperCase() })
                }
                className={inputClass}
              />
            </label>
          </div>
          <label className="block text-sm">
            State / region
            <input
              required={Boolean(form.city)}
              maxLength={100}
              placeholder="Leave blank for nationwide delivery"
              value={form.region}
              onChange={(e) => setForm({ ...form, region: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block text-sm">
            City / locality
            <input
              maxLength={100}
              placeholder="Leave blank for the whole state / region"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block text-sm">
            Delivery fee per order *
            <input
              type="number"
              required
              min="0"
              max="9999999999.99"
              step="0.01"
              value={form.fee}
              onChange={(e) => setForm({ ...form, fee: e.target.value })}
              className={inputClass}
            />
            <span className="text-xs text-stone-500">
              Enter 0 only if you offer free delivery to this area.
            </span>
          </label>
          <DeliveryTimeFields
            value={form}
            onChange={(patch) => setForm({ ...form, ...patch })}
          />
          <label className="flex gap-3 items-center text-sm">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            Available to buyers
          </label>
          <div className="flex gap-4">
            <button className="rounded-lg bg-green-800 text-white px-4 py-3">
              {busy ? "Saving…" : "Save delivery option"}
            </button>
            {editing && (
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setForm(fresh);
                }}
                className="underline"
              >
                Cancel edit
              </button>
            )}
          </div>
        </fieldset>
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
      </form>
    </div>
  );
}
export default function SellerDeliveryOptions() {
  const { user, loading } = useAuth();
  return (
    <>
      <main className="max-w-6xl mx-auto p-4 sm:p-8">
        <Link to="/sell" className="text-green-800 underline">
          ← Seller workspace
        </Link>
        <h1 className="text-3xl font-bold my-6">Delivery options & pricing</h1>
        {loading ? (
          <p>Checking your session…</p>
        ) : user ? (
          <>
            <SellerPickup key={`pickup:${user.id}`} />
            <Options key={user.id} />
          </>
        ) : (
          <p>
            <Link
              to="/login"
              state={{ from: "/sell/delivery" }}
              className="underline"
            >
              Sign in
            </Link>{" "}
            to manage seller delivery options.
          </p>
        )}
      </main>
      <Footer />
    </>
  );
}

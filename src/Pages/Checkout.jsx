import LocationButton from "../components/LocationButton";
import DeliveryQuoteDetails from "../components/DeliveryQuoteDetails";
import { createDraftId } from "../lib/draft-id";
import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { commerceRequest, formatMoney } from "../lib/commerce-api";
import {
  deliveryAreaKey,
  deliverySelectionSummary,
} from "../lib/delivery-selection";
import { displayUnit } from "../lib/product-unit";
import Footer from "../components/Footer";
function CheckoutForm({ user }) {
  const navigate = useNavigate(),
    { cartData, loading, checkoutCompleted } = useCart();
  const [quote, setQuote] = useState(null),
    [selections, setSelections] = useState({}),
    [agreements, setAgreements] = useState({}),
    [busy, setBusy] = useState(""),
    [error, setError] = useState("");
  const intent = useRef(null),
    lock = useRef(false);
  const [shipping, setShipping] = useState({
    shippingName: user.name || "",
    shippingPhone: user.phone || "",
    shippingAddress1: "",
    shippingAddress2: "",
    shippingLandmark: "",
    shippingCity: "",
    shippingRegion: "",
    shippingCountry: "NG",
    shippingPostalCode: "",
  });
  const areaKey = deliveryAreaKey(shipping),
    current = quote?.areaKey === areaKey,
    summary = deliverySelectionSummary(current ? quote : null, selections);
  async function review() {
    if (lock.current) return;
    if (
      !/^[A-Za-z]{2}$/.test(shipping.shippingCountry.trim()) ||
      !shipping.shippingRegion.trim() ||
      !shipping.shippingCity.trim()
    ) {
      setError(
        "Enter your destination country code, state/region and city to see delivery options.",
      );
      return;
    }
    lock.current = true;
    setBusy("review");
    setError("");
    try {
      const result = await commerceRequest("/checkout/quote", {
        method: "POST",
        body: {
          destination: {
            ...(shipping.shippingLatitude != null
              ? {
                  coordinates: {
                    latitude: shipping.shippingLatitude,
                    longitude: shipping.shippingLongitude,
                  },
                }
              : {}),
            country: shipping.shippingCountry.trim(),
            region: shipping.shippingRegion.trim(),
            city: shipping.shippingCity.trim(),
          },
        },
      });
      setQuote({ ...result.data, areaKey });
      setSelections({});
      setAgreements({});
    } catch (error) {
      setError(error.message);
    } finally {
      lock.current = false;
      setBusy("");
    }
  }
  async function submit(event) {
    event.preventDefault();
    if (lock.current) return;
    if (
      !current ||
      !summary.complete ||
      quote.delivery.groups.some(
        (g) => selections[g.sellerId] === "direct" && !agreements[g.sellerId],
      )
    ) {
      setError(
        "Choose delivery for every seller and confirm any direct arrangements already agreed with them.",
      );
      return;
    }
    lock.current = true;
    setBusy("order");
    setError("");
    try {
      const details = Object.fromEntries(
        Object.entries(shipping).map(([key, value]) => [
          key,
          typeof value === "string" ? value.trim() : value,
        ]),
      );
      const deliverySelections = quote.delivery.groups.map((group) => ({
        sellerId: group.sellerId,
        optionId: selections[group.sellerId],
        ...(selections[group.sellerId] === "direct"
          ? { directArrangementConfirmed: Boolean(agreements[group.sellerId]) }
          : {}),
      }));
      const signature = JSON.stringify({
        quoteId: quote.id,
        shipping: details,
        deliverySelections,
      });
      if (intent.current?.signature !== signature)
        intent.current = { signature, key: createDraftId() };
      const result = await commerceRequest("/checkout/orders", {
        method: "POST",
        body: {
          quoteId: quote.id,
          idempotencyKey: intent.current.key,
          shipping: details,
          deliverySelections,
        },
      });
      checkoutCompleted();
      navigate(
        `/orders/${result.data.id}${result.data.paymentEnvironment === "SIMULATION" ? "/payment" : ""}`,
        { replace: true, state: { created: true } },
      );
    } catch (error) {
      setError(error.message);
    } finally {
      lock.current = false;
      setBusy("");
    }
  }
  if (loading) return <p role="status">Loading your saved cart…</p>;
  if (!cartData.items.length)
    return (
      <p>
        Your cart is empty.{" "}
        <Link to="/orders" className="underline text-green-800">
          Check your orders
        </Link>{" "}
        or{" "}
        <Link to="/" className="underline text-green-800">
          explore products
        </Link>
        .
      </p>
    );
  const items =
    quote?.items ||
    cartData.items.map((item) => ({ ...item, unitPrice: item.price }));
  return (
    <div className="grid lg:grid-cols-2 gap-7">
      <form onSubmit={submit} className="space-y-5">
        <h2 className="text-xl font-bold">Delivery details</h2>
        <fieldset
          disabled={Boolean(busy)}
          className="space-y-4 disabled:opacity-60"
        >
          {[
            ["shippingName", "Recipient name", true, 100],
            ["shippingPhone", "Phone number", true, 25],
            ["shippingAddress1", "Street address", true, 200],
            ["shippingAddress2", "Address line 2", false, 200],
            ["shippingLandmark", "Landmark", false, 200],
            ["shippingCity", "City / locality", true, 100],
            ["shippingRegion", "State / region", true, 100],
            ["shippingCountry", "Country code", true, 2],
            ["shippingPostalCode", "Postal code", false, 30],
          ].map(([key, label, required, maxLength]) => (
            <label key={key} className="block text-sm font-medium">
              {label}
              {required ? " *" : ""}
              <input
                name={key}
                required={required}
                minLength={
                  required && key !== "shippingPhone"
                    ? key === "shippingAddress1"
                      ? 5
                      : 2
                    : undefined
                }
                maxLength={maxLength}
                type={key === "shippingPhone" ? "tel" : "text"}
                autoComplete={
                  {
                    shippingName: "name",
                    shippingPhone: "tel",
                    shippingAddress1: "address-line1",
                    shippingAddress2: "address-line2",
                    shippingCity: "address-level2",
                    shippingRegion: "address-level1",
                    shippingCountry: "country",
                    shippingPostalCode: "postal-code",
                  }[key] || "off"
                }
                value={shipping[key]}
                onChange={(event) =>
                  setShipping((previous) => ({
                    ...previous,
                    [key]: event.target.value,
                    ...([
                      "shippingCountry",
                      "shippingRegion",
                      "shippingCity",
                      "shippingAddress1",
                    ].includes(key)
                      ? {
                          shippingLatitude: undefined,
                          shippingLongitude: undefined,
                        }
                      : {}),
                  }))
                }
                className="block w-full border rounded-lg p-3 mt-1"
              />
            </label>
          ))}
          <LocationButton
            disabled={Boolean(busy)}
            value={
              shipping.shippingLatitude != null
                ? {
                    latitude: shipping.shippingLatitude,
                    longitude: shipping.shippingLongitude,
                  }
                : undefined
            }
            onChange={(point) =>
              setShipping((v) => ({
                ...v,
                shippingLatitude: point?.latitude,
                shippingLongitude: point?.longitude,
              }))
            }
          />
          <button
            type="button"
            onClick={review}
            className="border border-green-800 text-green-800 rounded-lg px-4 py-3"
          >
            {busy === "review"
              ? "Checking delivery…"
              : quote
                ? "Refresh prices & delivery options"
                : "Check prices & delivery options"}
          </button>
          {quote && !current && (
            <p role="status" className="text-amber-800 text-sm">
              Your delivery area changed. Check prices and delivery options
              again.
            </p>
          )}
          {current && (
            <section
              className="space-y-4"
              aria-label="Choose delivery services"
            >
              <h2 className="text-xl font-bold">Choose delivery</h2>
              <p className="text-sm">
                Read the{" "}
                <Link
                  to="/terms#buyers"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-green-800"
                >
                  buyer terms
                </Link>
                , including delivery and complaints, and the{" "}
                <Link
                  to="/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-green-800"
                >
                  Privacy Policy
                </Link>
                .
              </p>
              <p className="text-sm text-stone-600">
                Choose one arrangement for each seller. You can use a delivery
                service or arrange delivery directly with the seller. Service
                fees cover all items from that shop; estimates start after
                confirmed payment.
              </p>
              {quote.delivery.groups.map((group) => (
                <section key={group.sellerId} className="rounded-xl border p-4">
                  <h3 className="font-semibold mb-3">{group.sellerName}</h3>
                  {!group.options.length ? (
                    <p role="alert" className="text-sm text-amber-900">
                      This seller has no delivery option for your destination
                      and currency. Choose another address or remove their items
                      from the cart.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {group.options.map((option) => (
                        <label
                          key={option.optionId}
                          className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer ${selections[group.sellerId] === option.optionId ? "border-green-700 bg-green-50" : "border-stone-200"}`}
                        >
                          <input
                            type="radio"
                            name={`delivery-${group.sellerId}`}
                            aria-label={`${group.sellerName}: ${option.name}`}
                            checked={
                              selections[group.sellerId] === option.optionId
                            }
                            onChange={() =>
                              setSelections((previous) => ({
                                ...previous,
                                [group.sellerId]: option.optionId,
                              }))
                            }
                            className="mt-1"
                          />
                          <span>
                            <span className="font-semibold">{option.name}</span>
                            <DeliveryQuoteDetails option={option} />
                            <span className="block font-medium text-green-800 mt-1">
                              {option.method === "DIRECT_ARRANGEMENT"
                                ? "No delivery fee added at checkout"
                                : Number(option.fee) === 0
                                  ? "Free delivery"
                                  : formatMoney(option.fee, option.currency)}
                            </span>
                            <span className="block text-sm text-stone-600 mt-1">
                              {option.method === "DIRECT_ARRANGEMENT"
                                ? "Agree the delivery cost, pickup and timing with the seller in Messages. No ABAROVIA logistics provider will be booked."
                                : `${option.method === "BUYER_SELECTED_LOGISTICS" ? "Approved ABAROVIA provider" : "Seller-arranged service"}`}
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                  {selections[group.sellerId] === "direct" && (
                    <label className="flex items-start gap-3 bg-amber-50 border border-amber-100 rounded-lg p-3 mt-3 text-sm">
                      <input
                        type="checkbox"
                        className="mt-1 shrink-0"
                        checked={Boolean(agreements[group.sellerId])}
                        onChange={(e) =>
                          setAgreements((v) => ({
                            ...v,
                            [group.sellerId]: e.target.checked,
                          }))
                        }
                      />
                      <span>
                        I have agreed delivery arrangements and any separate
                        delivery cost with this seller before placing this
                        order.
                      </span>
                    </label>
                  )}
                </section>
              ))}
            </section>
          )}
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm leading-relaxed">
            <strong>Development checkout</strong>
            <p className="mt-2">
              No money will be taken. Delivery fees come from the selected
              service. Direct arrangements add no delivery charge here; any
              separate cost must be agreed with the seller. New test orders can
              continue to the payment simulator. No live payment provider is
              connected. Stock is reserved for 15 minutes; sellers cannot
              dispatch an unpaid order.
            </p>
          </div>
          {!summary.complete && (
            <p className="text-sm text-stone-600">
              Check delivery for your destination, then choose a service for
              every seller to enable ordering.
            </p>
          )}
          <button
            className="w-full bg-green-800 text-white rounded-lg px-4 py-3 disabled:opacity-50"
            disabled={
              Boolean(busy) ||
              !current ||
              !summary.complete ||
              quote?.delivery.groups.some(
                (g) =>
                  selections[g.sellerId] === "direct" &&
                  !agreements[g.sellerId],
              )
            }
          >
            {busy === "order" ? "Placing order…" : "Create order & continue"}
          </button>
        </fieldset>
        {error && (
          <div role="alert" className="text-red-700">
            <p>{error}</p>
            <button
              type="button"
              disabled={Boolean(busy)}
              className="underline mt-2 mr-4"
              onClick={review}
            >
              Review current prices & delivery again
            </button>
            <Link to="/orders" className="underline">
              Check order history
            </Link>
          </div>
        )}
      </form>
      <aside className="border rounded-xl p-5 h-fit space-y-4 lg:sticky lg:top-24">
        <h2 className="text-xl font-bold">Review your order</h2>
        {[...new Set(items.map((i) => i.sellerId))].map((id) => (
          <section key={id} className="border-t pt-3">
            <h3 className="text-sm font-semibold text-stone-600">
              Sold by {items.find((i) => i.sellerId === id).sellerName}
            </h3>
            {items
              .filter((i) => i.sellerId === id)
              .map((item) => (
                <div key={item.productId} className="mt-3">
                  <p className="font-medium">{item.title}</p>
                  <p className="text-sm">
                    {item.quantity} {displayUnit(item)} ×{" "}
                    {formatMoney(item.unitPrice, item.currency)}
                  </p>
                  {item.grade && (
                    <p className="text-sm text-stone-500">
                      Grade: {item.grade}
                    </p>
                  )}
                  <p className="font-semibold">
                    {formatMoney(item.lineTotal, item.currency)}
                  </p>
                </div>
              ))}
          </section>
        ))}
        <p className="border-t pt-4 flex justify-between gap-3">
          <span>Products subtotal</span>
          <strong>
            {formatMoney(
              quote?.subtotal || cartData.subtotal,
              quote?.currency || cartData.currency,
            )}
          </strong>
        </p>
        <p className="flex justify-between gap-3">
          <span>Delivery</span>
          <strong>
            {current && summary.complete
              ? formatMoney(summary.shippingTotal, quote.currency)
              : "Choose arrangements"}
          </strong>
        </p>
        {current && summary.complete && (
          <p className="border-t pt-4 flex justify-between gap-3 text-lg">
            <span>Products + delivery</span>
            <strong className="text-green-800">
              {formatMoney(summary.total, quote.currency)}
            </strong>
          </p>
        )}
        <p className="text-xs text-stone-500">
          No payment is collected. Direct-arrangement delivery costs are
          excluded from this total.
        </p>
        {quote?.expiresAt && current && (
          <p className="text-xs text-stone-500">
            Prices reviewed until{" "}
            {new Date(quote.expiresAt).toLocaleTimeString()}. Availability and
            delivery prices are checked again when placing your order.
          </p>
        )}
        <Link to="/cart" className="inline-block underline text-green-800">
          Edit cart
        </Link>
      </aside>
    </div>
  );
}
export default function Checkout() {
  const { user, loading } = useAuth();
  return (
    <>
      <main className="max-w-5xl mx-auto p-4 sm:p-8 min-h-[65vh]">
        <Link to="/cart" className="underline text-green-800">
          ← Cart
        </Link>
        <h1 className="text-3xl font-bold my-6">Checkout</h1>
        {loading ? (
          <p>Checking your session…</p>
        ) : user ? (
          user.roles.includes("BUYER") ? (
            <CheckoutForm key={user.id} user={user} />
          ) : (
            <p>
              <Link to="/dashboard" className="underline">
                Enable buying
              </Link>{" "}
              to use checkout.
            </p>
          )
        ) : (
          <p>
            <Link
              to="/login"
              state={{ from: "/checkout" }}
              className="underline"
            >
              Sign in
            </Link>{" "}
            to check out.
          </p>
        )}
      </main>
      <Footer />
    </>
  );
}

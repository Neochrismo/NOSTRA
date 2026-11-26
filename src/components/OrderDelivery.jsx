import { deliveryTime } from "../lib/shipping";
import DeliveryQuoteDetails from "./DeliveryQuoteDetails";
import { formatMoney } from "../lib/commerce-api";
export default function OrderDelivery({
  snapshot,
  amount,
  currency,
  plan,
  paymentStatus,
}) {
  let option;
  try {
    option = typeof snapshot === "string" ? JSON.parse(snapshot) : snapshot;
  } catch {
    /* Legacy orders may not have a snapshot. */
  }
  if (!option)
    return (
      <p className="text-sm text-stone-500 mt-3">
        Delivery pricing was not recorded for this earlier order.
      </p>
    );
  const direct = option.method === "DIRECT_ARRANGEMENT";
  let history = [];
  try {
    history = JSON.parse(plan?.bookingHistory || "[]");
  } catch {
    /* Keep the saved order readable. */
  }
  return (
    <div className="rounded-lg bg-stone-50 p-3 mt-3 text-sm">
      <p className="font-semibold">
        {direct
          ? "Delivery arranged directly with seller"
          : `Delivery: ${plan?.providerNameSnapshot || option.name} · ${formatMoney(amount ?? option.fee, currency || option.currency)}`}
      </p>
      {direct ? (
        <p className="mt-1 text-stone-600">
          No delivery fee collected at checkout and no ABAROVIA provider booked.
          Agree any separate cost and timing in your order conversation.
        </p>
      ) : (
        <p className="mt-1 text-stone-600">
          {option.method === "BUYER_SELECTED_LOGISTICS"
            ? "Approved logistics provider"
            : "Seller-arranged delivery"}{" "}
          · Estimated travel {deliveryTime(option)} after goods are ready.
        </p>
      )}
      {option.shipment && <DeliveryQuoteDetails option={option} />}
      {plan && (
        <>
          <p className="font-medium mt-2">
            Delivery status:{" "}
            {paymentStatus === "PAID"
              ? plan.bookingStatus.replaceAll("_", " ")
              : "Awaiting payment — not dispatched"}
          </p>
          {paymentStatus === "PAID" &&
            history.map((e, i) => (
              <p key={i} className="mt-1 text-xs text-stone-600">
                {e.status.replaceAll("_", " ")} ·{" "}
                {new Date(e.at).toLocaleString()} · {e.note}
              </p>
            ))}
        </>
      )}
    </div>
  );
}

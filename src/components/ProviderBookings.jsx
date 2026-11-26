import DeliveryQuoteDetails from "./DeliveryQuoteDetails";
import { useEffect, useState } from "react";
import { logisticsRequest } from "../lib/logistics-api";
export default function ProviderBookings() {
  const [state, setState] = useState(null),
    [page, setPage] = useState(1),
    [attempt, setAttempt] = useState(0),
    [busy, setBusy] = useState(false),
    [note, setNote] = useState(""),
    [open, setOpen] = useState(null),
    [action, setAction] = useState(""),
    [error, setError] = useState(""),
    key = `${page}:${attempt}`;
  useEffect(() => {
    const controller = new AbortController();
    logisticsRequest(`/bookings?page=${page}`, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setState({ key, ...result });
      })
      .catch((e) => {
        if (!controller.signal.aborted) setState({ key, error: e.message });
      });
    return () => controller.abort();
  }, [page, key]);
  if (state?.key !== key) return <p>Loading assigned deliveries…</p>;
  if (state.error) return <p role="alert">{state.error}</p>;
  return (
    <>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      <button
        className="underline mb-4"
        onClick={() => setAttempt((n) => n + 1)}
      >
        Refresh deliveries
      </button>
      {!state.data.length ? (
        <p className="border rounded-xl p-5">
          No paid deliveries have been assigned yet.
        </p>
      ) : (
        <div className="space-y-4">
          {state.data.map((job) => {
            let route = {},
              history = [];
            try {
              route = JSON.parse(job.routeSnapshot);
              history = JSON.parse(job.bookingHistory);
            } catch {
              /* Legacy booking */
            }
            const actions =
              {
                REQUESTED: [
                  ["ACCEPT", "Accept delivery"],
                  ["DECLINE", "Decline delivery"],
                ],
                ACCEPTED: [
                  ["COLLECT", "Confirm collection"],
                  ["ISSUE", "Report a problem"],
                ],
                COLLECTED: [
                  ["IN_TRANSIT", "Mark in transit"],
                  ["ISSUE", "Report a problem"],
                ],
                IN_TRANSIT: [
                  ["DELIVER", "Confirm delivered"],
                  ["ISSUE", "Report a problem"],
                ],
              }[job.bookingStatus] || [];
            const order = job.sellerOrder.order;
            return (
              <article key={job.id} className="border rounded-xl p-5 space-y-3">
                <h3 className="font-bold">
                  Delivery {job.id.slice(0, 8)} ·{" "}
                  {job.bookingStatus.replaceAll("_", " ")}
                </h3>
                {order.paymentEnvironment === "SIMULATION" && (
                  <p className="text-sm text-amber-900 bg-amber-50 p-3 rounded-lg">
                    Test delivery — no money collected. Do not collect or
                    deliver real goods.
                  </p>
                )}
                <p>
                  {job.currency} {job.quotedAmount} · Seller order:{" "}
                  {job.sellerOrder.status}
                </p>
                <DeliveryQuoteDetails option={route} />
                <p className="text-xs text-stone-600">
                  Check the declared load before collection. If its actual
                  weight, size or handling needs differ significantly, report a
                  delivery problem for review. Do not exceed your vehicle
                  capacity or change the agreed fee without an approved
                  resolution.
                </p>
                <p className="text-sm">
                  <strong>Pickup:</strong>{" "}
                  {[
                    route.pickup?.address,
                    route.pickup?.city,
                    route.pickup?.region,
                    route.pickup?.country,
                  ]
                    .filter(Boolean)
                    .join(", ")}{" "}
                  · {route.pickup?.contactName} {route.pickup?.contactPhone}
                </p>
                <p className="text-sm">
                  <strong>Deliver to:</strong> {order.shippingName} ·{" "}
                  {order.shippingPhone}
                  <br />
                  {[
                    "shippingAddress1",
                    "shippingAddress2",
                    "shippingLandmark",
                    "shippingCity",
                    "shippingRegion",
                    "shippingCountry",
                  ]
                    .map((k) => order[k])
                    .filter(Boolean)
                    .join(", ")}
                </p>
                {history.map((e, i) => (
                  <p key={i} className="text-xs text-stone-500">
                    {e.status} · {new Date(e.at).toLocaleString()} · {e.note}
                  </p>
                ))}
                <div className="flex flex-wrap gap-4">
                  {actions.map(([value, label]) => (
                    <button
                      key={value}
                      disabled={busy}
                      className="underline text-green-800"
                      onClick={() => {
                        setOpen(job.id);
                        setAction(value);
                        setNote("");
                        setError("");
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {open === job.id && (
                  <form
                    className="space-y-3"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (busy) return;
                      setBusy(true);
                      setError("");
                      try {
                        await logisticsRequest(`/bookings/${job.id}`, {
                          method: "PATCH",
                          body: {
                            action,
                            expectedUpdatedAt: job.updatedAt,
                            note,
                          },
                        });
                        setOpen(null);
                        setNote("");
                        setAttempt((n) => n + 1);
                      } catch (e) {
                        setError(e.message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <label className="text-sm block">
                      Delivery update / reason
                      <textarea
                        required
                        minLength={3}
                        maxLength={500}
                        className="border rounded-lg p-3 w-full"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                      />
                    </label>
                    <button
                      disabled={busy}
                      className="bg-green-800 text-white rounded-lg px-4 py-2"
                    >
                      {busy ? "Saving…" : "Confirm update"}
                    </button>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
      <div className="flex gap-5 my-5">
        <button disabled={page === 1} onClick={() => setPage((n) => n - 1)}>
          Previous
        </button>
        <span>Page {page}</span>
        <button
          disabled={!state.pagination.hasNextPage}
          onClick={() => setPage((n) => n + 1)}
        >
          Next
        </button>
      </div>
    </>
  );
}

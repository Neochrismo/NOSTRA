import OrderDelivery from "../../components/OrderDelivery";
import AdminVerificationReview from "./AdminVerificationReview";
import { useState } from "react";
import { adminRequest, useAdminData, dateText } from "../../lib/admin-api";
import {
  PageTitle,
  Filters,
  Pager,
  LoadingState,
  Empty,
  Badge,
  Facts,
  DecisionForm,
  Notice,
} from "./AdminUI";
const configs = {
  sellers: {
    title: "Seller verification",
    description:
      "Review private identity evidence and business registration before verifying a seller. Individual product listings require their own approval.",
    statuses: ["PENDING", "VERIFIED", "REJECTED", "CLOSED", "ALL"],
    search: true,
  },
  users: {
    title: "User accounts",
    description:
      "Find registered users and restore or suspend access. Suspending an account hides its offers and signs it out. Administrator accounts are protected.",
    statuses: ["ALL", "ACTIVE", "SUSPENDED"],
    search: true,
  },
  reports: {
    title: "Marketplace reports",
    description:
      "Investigate reported sellers, record your findings and resolve the report. Any account restriction is a separate decision in User accounts.",
    statuses: ["OPEN", "REVIEWING", "UPHELD", "DISMISSED", "ALL"],
  },
  orders: {
    title: "Order oversight",
    description:
      "Inspect checkout records and seller fulfilment status. Buyers create unpaid checkout orders; stock reservations expire automatically. Sellers manage fulfilment after payment is confirmed.",
    statuses: [
      "ALL",
      "PENDING",
      "PAID",
      "PROCESSING",
      "SHIPPED",
      "DELIVERED",
      "COMPLETED",
      "CANCELLED",
      "DISPUTED",
      "REFUNDED",
    ],
    search: true,
    placeholder: "Enter full order ID",
  },
  disputes: {
    title: "Dispute casework",
    description:
      "Review the reason and evidence, record case notes and identify whose response is needed. Financial resolutions and refunds require the settlement workflow.",
    statuses: [
      "ALL",
      "OPEN",
      "REVIEWING",
      "WAITING_FOR_BUYER",
      "WAITING_FOR_SELLER",
      "RESOLVED_FOR_BUYER",
      "RESOLVED_FOR_SELLER",
      "RESOLVED_SPLIT",
      "CLOSED",
    ],
  },
  logistics: {
    title: "Logistics providers",
    description:
      "Review provider registrations and service areas. Verify providers or disable their availability.",
    statuses: ["ALL", "PENDING", "VERIFIED", "REJECTED"],
    search: true,
  },
  finance: {
    title: "Payments & refund records",
    description:
      "Monitor wallet fundings, withdrawals, transfers, escrow and refunds. Payment provider execution and ledger settlement controls are not connected yet.",
    statuses: ["REFUNDS", "FUNDINGS", "WITHDRAWALS", "TRANSFERS", "ESCROWS"],
  },
  activity: {
    title: "Admin activity history",
    description:
      "A permanent record of review decisions, account restrictions and catalogue changes. Each action records the administrator, time and reason.",
    search: true,
    placeholder: "Search action, record type or full record ID",
  },
};
function Evidence({ urls = [] }) {
  return (
    <div className="flex flex-wrap gap-3">
      {urls
        .filter((url) => {
          try {
            return new URL(url).protocol === "https:";
          } catch {
            return false;
          }
        })
        .map((url, i) => (
          <a
            key={url}
            href={url}
            target="_blank"
            rel="noreferrer"
            className="underline text-green-800"
          >
            Evidence {i + 1} ↗
          </a>
        ))}
    </div>
  );
}
function OrderDetails({ id }) {
  const state = useAdminData(`/orders/${id}`);
  return (
    <>
      <LoadingState state={state} />
      {state.data && (
        <div className="mt-4 border-t pt-4">
          <h3 className="font-semibold">Delivery and items</h3>
          <Facts
            items={[
              ["Recipient", state.data.shippingName],
              ["Phone", state.data.shippingPhone],
              [
                "Delivery address",
                [
                  state.data.shippingAddress1,
                  state.data.shippingAddress2,
                  state.data.shippingLandmark,
                  state.data.shippingCity,
                  state.data.shippingRegion,
                  state.data.shippingCountry,
                ]
                  .filter(Boolean)
                  .join(", "),
              ],
              ["Subtotal", state.data.subtotal],
              ["Shipping", state.data.shippingTotal],
              ["Tax", state.data.taxTotal],
              ["Discount", state.data.discountTotal],
            ]}
          />
          {state.data.sellerOrders?.map((s) => (
            <section key={s.id} className="bg-stone-50 p-4 rounded-lg mt-3">
              <p className="font-semibold">
                {s.seller?.name} · {s.status}
              </p>
              {s.items?.map((i) => (
                <p key={i.id} className="text-sm">
                  {i.titleSnapshot || i.productTitle || i.productId} · Quantity{" "}
                  {i.quantity} · {i.unitPrice}
                </p>
              ))}
              <OrderDelivery
                snapshot={s.deliverySnapshot}
                amount={s.shippingAmount}
                currency={s.currency}
              />
            </section>
          ))}
        </div>
      )}
    </>
  );
}
export default function AdminRecords({ kind }) {
  const config = configs[kind];
  const [status, setStatus] = useState(config.statuses?.[0] || "ALL");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState(null);
  const [message, setMessage] = useState("");
  const state = useAdminData(
    `/${kind}?${new URLSearchParams({ status, page, q })}`,
    attempt,
  );
  const save = async (row, body) => {
    await adminRequest(`/${kind}/${row.id}`, {
      method: "PATCH",
      body: { ...body, expectedUpdatedAt: row.updatedAt },
    });
    setMessage("Decision saved.");
    setAttempt((n) => n + 1);
    setOpen(null);
  };
  return (
    <>
      <PageTitle title={config.title}>{config.description}</PageTitle>
      <Notice>{message}</Notice>
      <Filters
        statusLabel={kind === "finance" ? "Record type" : "Status"}
        options={config.statuses}
        status={status}
        onStatus={(v) => {
          setStatus(v);
          setPage(1);
        }}
        onSearch={
          config.search
            ? (v) => {
                setQ(v);
                setPage(1);
              }
            : undefined
        }
        placeholder={config.placeholder}
      />
      <LoadingState state={state} retry={() => setAttempt((n) => n + 1)} />
      <div className="space-y-4">
        {state.data?.map((row) => {
          const title =
            kind === "sellers" || kind === "logistics"
              ? row.displayName
              : kind === "users"
                ? row.name
                : kind === "activity"
                  ? row.action
                  : kind === "orders"
                    ? `Order ${row.id.slice(0, 8)}`
                    : kind === "reports"
                      ? row.reason?.replaceAll("_", " ")
                      : kind === "finance"
                        ? `${row.currency} ${row.amount ?? row.grossAmount}`
                        : `Dispute ${row.id.slice(0, 8)}`;
          const statusText =
            row.paymentEnvironment === "SIMULATION"
              ? `TEST · ${row.status}`
              : row.verificationStatus ||
                row.status ||
                (kind === "users"
                  ? row.isActive
                    ? "Active"
                    : "Suspended"
                  : row.entityType);
          const user =
            row.seller || row.user || row.buyer || row.reporter || row.openedBy;
          let facts = [
            ["Created", dateText(row.createdAt)],
            ["Contact", user?.email],
            ["Name", user?.name],
          ];
          if (kind === "sellers")
            facts.push(
              ["Seller name", row.seller?.name],
              [
                "Location",
                [row.lga, row.state, row.country].filter(Boolean).join(", "),
              ],
              ["Type", row.kind],
              ["Dashboard", row.dashboardEnabled ? "Active" : "Inactive"],
              ["Last review", dateText(row.verifiedAt)],
            );
          if (kind === "users")
            facts.push(
              ["Email", row.email],
              ["Phone", row.phone],
              ["Roles", row.roles?.map((r) => r.role).join(", ")],
            );
          if (kind === "reports")
            facts.push(
              ["Reported seller", row.targetSeller?.name],
              ["Seller contact", row.targetSeller?.email],
              ["Resolved", dateText(row.resolvedAt)],
            );
          if (kind === "orders")
            facts.push(
              ["Payment", row.paymentStatus || "Not recorded"],
              ["Reservation expires", dateText(row.reservationExpiresAt)],
              ["Total", `${row.currency} ${row.total}`],
              ["Seller orders", row.sellerOrders?.length],
            );
          if (kind === "disputes")
            facts.push(
              ["Order", row.sellerOrder?.orderId],
              ["Seller order", row.sellerOrderId],
              [
                "Order total",
                `${row.sellerOrder?.currency} ${row.sellerOrder?.total}`,
              ],
            );
          if (kind === "logistics")
            facts.push(
              ["Availability", row.isActive ? "Enabled" : "Disabled"],
              [
                "Service areas",
                row.serviceAreas
                  ?.map(
                    (s) =>
                      `${s.destinationCode}${s.isActive ? "" : " (disabled)"}`,
                  )
                  .join(", ") || "No service areas",
              ],
              ["Rating", `${row.ratingAvg} (${row.ratingCount} reviews)`],
            );
          if (kind === "finance")
            facts.push(
              ["Record ID", row.id],
              ["Wallet", row.walletId],
              ["Sender wallet", row.senderWalletId],
              ["Recipient wallet", row.recipientWalletId],
              ["Provider", row.provider],
              ["Escrow", row.escrowId],
              ["Seller order", row.sellerOrderId],
              ["Platform fee", row.platformFee],
              ["Seller net amount", row.sellerNetAmount],
              ["Reason", row.reason],
            );
          if (kind === "activity")
            facts.push(
              ["Administrator", row.actor?.name || "Former account"],
              ["Account", row.actor?.email],
              ["Record ID", row.entityId],
            );
          const accountProtected =
            kind === "users" && row.roles?.some((r) => r.role === "ADMIN");
          const actionable =
            (kind === "users" && !accountProtected) ||
            (kind === "sellers" && !row.deletedAt) ||
            kind === "logistics" ||
            (kind === "reports" &&
              !["UPHELD", "DISMISSED"].includes(row.status)) ||
            (kind === "disputes" &&
              typeof row.status === "string" &&
              !row.status.startsWith("RESOLVED") &&
              row.status !== "CLOSED");
          let options = [];
          if (kind === "users")
            options = [
              {
                value: row.isActive ? "SUSPEND" : "RESTORE",
                label: row.isActive
                  ? "Suspend account and revoke sessions"
                  : "Restore account access",
              },
            ];
          if (kind === "sellers")
            options = [
              { value: "VERIFIED", label: "Verify shop" },
              {
                value: "REJECTED",
                label: "Reject verification / request corrections",
              },
              { value: "PENDING", label: "Return to pending verification" },
            ];
          if (kind === "reports")
            options = [
              { value: "REVIEWING", label: "Mark as under review" },
              { value: "UPHELD", label: "Uphold report" },
              { value: "DISMISSED", label: "Dismiss report" },
            ];
          if (kind === "disputes")
            options = [
              { value: "REVIEWING", label: "Reviewing case" },
              {
                value: "WAITING_FOR_BUYER",
                label: "Waiting for buyer response",
              },
              {
                value: "WAITING_FOR_SELLER",
                label: "Waiting for seller response",
              },
            ];
          if (kind === "logistics")
            options = [
              { value: "VERIFY", label: "Verify and enable provider" },
              { value: "REJECT", label: "Reject and disable provider" },
              { value: "DISABLE", label: "Disable availability" },
              { value: "ENABLE", label: "Enable availability" },
            ];
          let details;
          try {
            details = JSON.parse(row.details || "{}");
            if (!details || typeof details !== "object") details = {};
          } catch {
            details = { note: row.details };
          }
          return (
            <article
              key={row.id}
              className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-6"
            >
              <div className="flex justify-between flex-wrap gap-3">
                <h2 className="text-lg font-bold break-words">{title}</h2>
                <Badge>
                  {row.deletedAt
                    ? "Closed"
                    : String(statusText || "").replaceAll("_", " ")}
                </Badge>
              </div>
              <Facts items={facts} />
              {row.description && (
                <p className="whitespace-pre-wrap text-sm mb-3">
                  {row.description}
                </p>
              )}
              {row.comment && (
                <p className="whitespace-pre-wrap mb-3">{row.comment}</p>
              )}
              {kind === "disputes" && (
                <>
                  <p className="whitespace-pre-wrap mb-3">{row.reason}</p>
                  <Evidence urls={row.evidenceUrls} />
                </>
              )}
              {(row.verificationNote || row.resolutionNote) && (
                <p className="border-l-2 border-green-700 pl-3 text-sm mb-3">
                  Reviewer message: {row.verificationNote || row.resolutionNote}
                </p>
              )}
              {kind === "activity" && (
                <dl className="bg-stone-50 rounded-lg p-3 text-sm space-y-1">
                  {Object.entries(details).map(([key, value]) => (
                    <div key={key} className="break-words">
                      <dt className="inline font-semibold">{key}: </dt>
                      <dd className="inline">
                        {typeof value === "object"
                          ? JSON.stringify(value)
                          : String(value)}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              {(actionable || kind === "orders") && (
                <button
                  className="text-sm underline font-semibold text-green-800"
                  onClick={() => setOpen(open === row.id ? null : row.id)}
                >
                  {open === row.id ? "Close" : "Open details & actions"}
                </button>
              )}
              {open === row.id && kind === "orders" && (
                <OrderDetails id={row.id} />
              )}{" "}
              {open === row.id && kind === "sellers" && (
                <AdminVerificationReview
                  profileId={row.id}
                  onReviewed={() => {
                    setMessage("Verification decision saved.");
                    setAttempt((n) => n + 1);
                  }}
                />
              )}
              {open === row.id &&
                kind === "sellers" &&
                row.verificationStatus === "VERIFIED" && (
                  <DecisionForm
                    key={`access:${row.updatedAt}`}
                    label="Seller dashboard access"
                    options={[
                      {
                        value: row.dashboardEnabled ? "DISABLE" : "ENABLE",
                        label: row.dashboardEnabled
                          ? "Suspend seller dashboard"
                          : "Activate seller dashboard (requires approved identity review)",
                      },
                    ]}
                    onSave={async (decision, note) => {
                      await adminRequest(`/sellers/${row.id}/access`, {
                        method: "PATCH",
                        body: {
                          dashboardEnabled: decision === "ENABLE",
                          expectedUpdatedAt: row.updatedAt,
                          note,
                        },
                      });
                      setMessage("Seller dashboard access updated.");
                      setAttempt((n) => n + 1);
                      setOpen(null);
                    }}
                  />
                )}
              {open === row.id &&
                kind === "sellers" &&
                row.verificationStatus === "VERIFIED" && (
                  <DecisionForm
                    label="Seller verification restriction"
                    options={[
                      {
                        value: "PENDING",
                        label: "Require fresh identity verification",
                      },
                      {
                        value: "REJECTED",
                        label: "Revoke seller verification",
                      },
                    ]}
                    onSave={async (verificationStatus, note) =>
                      save(row, { verificationStatus, note })
                    }
                  />
                )}
              {open === row.id && actionable && kind !== "sellers" && (
                <DecisionForm
                  key={`${row.id}:${row.updatedAt}`}
                  options={options}
                  onSave={async (decision, note) => {
                    const body =
                      kind === "users"
                        ? { isActive: decision === "RESTORE", note }
                        : kind === "sellers"
                          ? { verificationStatus: decision, note }
                          : kind === "logistics"
                            ? {
                                verificationStatus:
                                  decision === "VERIFY"
                                    ? "VERIFIED"
                                    : decision === "REJECT"
                                      ? "REJECTED"
                                      : row.verificationStatus,
                                isActive: ["VERIFY", "ENABLE"].includes(
                                  decision,
                                ),
                                note,
                              }
                            : { status: decision, note };
                    await save(row, body);
                  }}
                />
              )}
              {accountProtected && (
                <p className="text-xs text-stone-500">
                  Protected administrator account. Administrator access is
                  assigned through the server setup command.
                </p>
              )}
            </article>
          );
        })}
      </div>
      {state.data?.length === 0 && <Empty />}
      <Pager pagination={state.pagination} onPage={setPage} />
    </>
  );
}

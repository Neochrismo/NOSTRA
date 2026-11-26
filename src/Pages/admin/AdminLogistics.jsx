import { deliveryTime } from "../../lib/shipping";
import RateCardSummary from "../../components/RateCardSummary";
import { useState } from "react";
import { adminRequest, useAdminData, dateText } from "../../lib/admin-api";
import { logisticsDocuments } from "../../lib/logistics-api";
import { API_BASE } from "../../lib/api-base";
import {
  PageTitle,
  Pager,
  LoadingState,
  Empty,
  Badge,
  Facts,
  DecisionForm,
  Notice,
} from "./AdminUI";
export default function AdminLogistics() {
  const [tab, setTab] = useState("applications"),
    [status, setStatus] = useState("PENDING"),
    [page, setPage] = useState(1),
    [attempt, setAttempt] = useState(0),
    [open, setOpen] = useState(null),
    [message, setMessage] = useState("");
  const state = useAdminData(
    `/logistics/${tab}?${new URLSearchParams(tab === "applications" ? { state: status, page } : { page })}`,
    attempt,
  );
  return (
    <>
      <PageTitle title="Logistics approval & activation">
        Review official documents, requested coverage and delivery rates.
        Approval activates the provider dashboard. Expansion requests preserve
        previously approved coverage while awaiting review.
      </PageTitle>
      <Notice>{message}</Notice>
      <div className="flex gap-3 mb-5">
        {[
          ["applications", "Applications"],
          ["providers", "Providers & access"],
        ].map(([value, label]) => (
          <button
            key={value}
            className={`rounded-lg border px-4 py-2 ${tab === value ? "bg-green-800 text-white" : "bg-white"}`}
            onClick={() => {
              setTab(value);
              setPage(1);
              setOpen(null);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "applications" && (
        <label className="block mb-5">
          Application status{" "}
          <select
            className="border rounded-lg p-2"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
              setOpen(null);
            }}
          >
            {[
              "PENDING",
              "APPROVED",
              "CHANGES_REQUESTED",
              "DRAFT",
              "EXPIRED",
              "ALL",
            ].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      )}
      <LoadingState state={state} retry={() => setAttempt((n) => n + 1)} />
      <div className="space-y-5">
        {state.data?.map((row) => (
          <article key={row.id} className="bg-white border rounded-xl p-5">
            <div className="flex justify-between gap-3">
              <h2 className="text-xl font-bold">
                {tab === "applications"
                  ? row.details.displayName
                  : row.displayName}
              </h2>
              <Badge>{row.state || row.verificationStatus}</Badge>
            </div>
            <Facts
              items={
                tab === "applications"
                  ? [
                      ["Applicant", row.provider?.user?.name],
                      ["Account email", row.provider?.user?.email],
                      ["Request", row.requestType],
                      ["Requested scope", row.requestedScope],
                      ["Submitted", dateText(row.submittedAt)],
                      ["Current approved scope", row.provider?.approvedScope],
                      [
                        "Existing dashboard",
                        row.provider?.dashboardEnabled ? "Active" : "Inactive",
                      ],
                    ]
                  : [
                      ["Contact", row.user?.email],
                      ["Approved scope", row.approvedScope],
                      [
                        "Dashboard",
                        row.dashboardEnabled ? "Active" : "Inactive",
                      ],
                      ["Availability", row.isActive ? "Available" : "Paused"],
                    ]
              }
            />
            {row.reviewNote && (
              <p className="border-l-4 pl-3 my-3">
                Review note: {row.reviewNote}
              </p>
            )}
            <button
              className="underline text-green-800"
              onClick={() => setOpen(open === row.id ? null : row.id)}
            >
              {open === row.id ? "Close" : "Review details & actions"}
            </button>
            {open === row.id && tab === "applications" && (
              <div className="mt-5 space-y-4">
                <h3 className="font-bold">Provider details</h3>
                <Facts
                  items={Object.entries(row.details).map(([k, v]) => [
                    {
                      displayName: "Provider",
                      contactName: "Contact person",
                      contactPhone: "Phone",
                      contactEmail: "Email",
                      country: "Country",
                      region: "Region",
                      city: "City",
                      address: "Address",
                      description: "Service description",
                    }[k] || k,
                    v,
                  ])}
                />
                <h3 className="font-bold">Requested areas & rates</h3>
                {row.areas.map((a, i) => (
                  <div key={i} className="border rounded-lg p-3">
                    From{" "}
                    {[a.originCity, a.originRegion, a.originCountry]
                      .filter(Boolean)
                      .join(", ") || "Pickup coverage not specified"}{" "}
                    → {[a.city, a.region, a.country].filter(Boolean).join(", ")}{" "}
                    · {a.currency} · Estimated travel {deliveryTime(a)}
                    <RateCardSummary value={a.rateCard} currency={a.currency} />
                  </div>
                ))}
                <h3 className="font-bold">Private official documents</h3>
                <p className="text-sm text-stone-600">
                  Confirm authenticity and that each document supports this
                  provider and requested coverage. Document access and decisions
                  are recorded.
                </p>
                {logisticsDocuments(row.requestedScope).map(([slot, label]) => (
                  <p key={slot}>
                    {row.evidence[slot] && !row.purgedAt ? (
                      <a
                        className="underline text-green-800"
                        href={`${API_BASE.replace(/\/api$/, "")}${row.evidence[slot].url}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {label} ↗
                      </a>
                    ) : (
                      `${label}: not available`
                    )}
                  </p>
                ))}
                <p className="text-xs text-stone-500">
                  Document retention ends {dateText(row.retentionExpiresAt)}.
                </p>
                {row.state === "PENDING" && (
                  <DecisionForm
                    key={row.updatedAt}
                    label="Logistics application decision"
                    options={[
                      {
                        value: "APPROVE",
                        label:
                          "Approve evidence, coverage and activate dashboard",
                      },
                      {
                        value: "RETURN",
                        label:
                          "Request corrections (existing approved coverage stays active)",
                      },
                    ]}
                    onSave={async (decision, note) => {
                      if (note.trim().length < 10)
                        throw new Error(
                          "Explain the decision in at least 10 characters.",
                        );
                      await adminRequest(`/logistics/applications/${row.id}`, {
                        method: "PATCH",
                        body: {
                          decision,
                          note,
                          expectedUpdatedAt: row.updatedAt,
                        },
                      });
                      setMessage(
                        "Review saved. Approved applications activate the logistics dashboard.",
                      );
                      setAttempt((n) => n + 1);
                      setOpen(null);
                    }}
                  />
                )}
              </div>
            )}
            {open === row.id && tab === "providers" && (
              <DecisionForm
                key={row.updatedAt}
                label="Dashboard access"
                options={[
                  {
                    value: row.dashboardEnabled ? "DISABLE" : "ENABLE",
                    label: row.dashboardEnabled
                      ? "Suspend provider dashboard and availability"
                      : "Activate dashboard (requires approved application)",
                  },
                ]}
                onSave={async (decision, note) => {
                  await adminRequest(`/logistics/providers/${row.id}/access`, {
                    method: "PATCH",
                    body: {
                      dashboardEnabled: decision === "ENABLE",
                      note,
                      expectedUpdatedAt: row.updatedAt,
                    },
                  });
                  setMessage("Provider dashboard access updated.");
                  setAttempt((n) => n + 1);
                  setOpen(null);
                }}
              />
            )}
          </article>
        ))}
      </div>
      {state.data?.length === 0 && <Empty />}
      <Pager pagination={state.pagination} onPage={setPage} />
    </>
  );
}

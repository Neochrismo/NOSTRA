import RateCardEditor from "../components/RateCardEditor";
import DeliveryTimeFields from "../components/DeliveryTimeFields";
import { newRateCard, parseShipping } from "../lib/shipping";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  logisticsRequest,
  uploadLogisticsDocument,
  logisticsDocuments,
} from "../lib/logistics-api";
import { API_BASE } from "../lib/api-base";
const blankDetails = {
  displayName: "",
  contactName: "",
  contactPhone: "",
  contactEmail: "",
  description: "",
  country: "NG",
  region: "",
  city: "",
  address: "",
};
const blankArea = (vehicles) => ({
  rateCard: newRateCard(vehicles),
  originCountry: "NG",
  originRegion: "",
  originCity: "",
  country: "NG",
  region: "",
  city: "",
  currency: "NGN",
  fee: "0",
  estimatedDaysMin: 1,
  estimatedDaysMax: 3,
});
const field = "border border-stone-300 rounded-lg p-3 w-full bg-white";
function ApplicationForm({ data, reload }) {
  const active = data.applications.find((a) =>
    ["DRAFT", "PENDING"].includes(a.state),
  );
  const last = data.applications[0];
  const [application, setApplication] = useState(active || null);
  const [details, setDetails] = useState(
    active?.details ||
      last?.details || {
        ...blankDetails,
        ...Object.fromEntries(
          Object.keys(blankDetails).map((k) => [
            k,
            data.provider?.[k] || blankDetails[k],
          ]),
        ),
      },
  );
  const [scope, setScope] = useState(
    active?.requestedScope || data.provider?.approvedScope || "LOCAL",
  );
  const [areas, setAreas] = useState(
    active?.areas?.map((a) => ({
      ...a,
      rateCard: a.rateCard || newRateCard(),
    })) ||
      (data.provider?.serviceAreas?.some((a) => a.isActive)
        ? data.provider.serviceAreas.filter((a) => a.isActive)
        : null
      )?.map(
        ({
          originCountry,
          originRegion,
          originCity,
          country,
          region,
          city,
          currency,
          fee,
          estimatedDaysMin,
          estimatedDaysMax,
          estimatedMinutesMin,
          estimatedMinutesMax,
          rateCard,
        }) => ({
          originCountry: originCountry || "NG",
          originRegion: originRegion || "",
          originCity: originCity || "",
          country: country || "NG",
          region: region || "",
          city: city || "",
          currency: currency || "NGN",
          fee: String(fee ?? ""),
          estimatedDaysMin,
          estimatedDaysMax,
          estimatedMinutesMin,
          estimatedMinutesMax,
          rateCard: parseShipping(rateCard) || newRateCard(),
        }),
      ) || [blankArea()],
  );
  const [dirty, setDirty] = useState(false),
    [consent, setConsent] = useState(false),
    [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const locked = application?.state === "PENDING";
  const run = async (label, fn) => {
    setBusy(label);
    setError("");
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };
  const setDetail = (key, value) => {
    setDetails((d) => ({ ...d, [key]: value }));
    setDirty(true);
  };
  const patchArea = (index, patch) => {
    setAreas((rows) =>
      rows.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
    setDirty(true);
  };
  const setArea = (index, key, value) => {
    setAreas((a) =>
      a.map((row, i) => (i === index ? { ...row, [key]: value } : row)),
    );
    setDirty(true);
  };
  const docs = logisticsDocuments(scope),
    ready =
      application?.state === "DRAFT" &&
      !dirty &&
      consent &&
      docs.every(([slot]) => application.evidence[slot]);
  return (
    <>
      <p className="mb-5 text-stone-600">
        Register without becoming a seller or buyer. An administrator reviews
        your official documents, coverage and rates before activating your
        logistics dashboard. Expansion requests keep your currently approved
        service available.
      </p>
      {data.provider?.approvedScope && (
        <p className="bg-green-50 p-4 rounded-lg mb-4">
          Current approved scope: {data.provider.approvedScope}. This form
          requests updated or expanded coverage.
        </p>
      )}
      {last?.reviewNote && (
        <p className="border-l-4 border-green-800 p-3 mb-4">
          Latest review: {last.reviewNote}
        </p>
      )}
      {!data.enabled && (
        <p role="alert">
          Private document submission is temporarily unavailable. Please try
          again later.
        </p>
      )}
      {application && (
        <p className="font-semibold mb-4">
          Application: {application.state.replaceAll("_", " ")}
        </p>
      )}
      {locked && (
        <p className="bg-amber-50 p-4 mb-4">
          Your application has been submitted for review. Your dashboard
          activates after approval. You can check its status from Your
          dashboards.
        </p>
      )}
      {error && (
        <p role="alert" className="text-red-700 p-3 bg-red-50 mb-4">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-green-800 p-3 bg-green-50 mb-4">
          {message}
        </p>
      )}
      <p className="text-sm mb-5">
        Read the{" "}
        <Link
          to="/terms#logistics"
          target="_blank"
          rel="noopener noreferrer"
          className="underline text-green-800"
        >
          logistics provider terms
        </Link>{" "}
        and{" "}
        <Link
          to="/privacy"
          target="_blank"
          rel="noopener noreferrer"
          className="underline text-green-800"
        >
          Privacy Policy
        </Link>{" "}
        before supplying documents.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run("Saving", async () => {
            const body = {
              details,
              requestedScope: scope,
              areas: areas.map((a) => ({
                ...a,
                fee: a.rateCard?.baseFee || a.fee || "0",
              })),
            };
            const result = await logisticsRequest(
              application ? `/applications/${application.id}` : "/applications",
              {
                method: application ? "PATCH" : "POST",
                body: application
                  ? { ...body, expectedUpdatedAt: application.updatedAt }
                  : body,
              },
            );
            setApplication(result.data);
            setDirty(false);
            setMessage(
              "Application saved. Add the required documents below, then submit for review.",
            );
          });
        }}
        className="space-y-5"
      >
        <fieldset disabled={locked || Boolean(busy)} className="space-y-5">
          <legend className="text-xl font-bold mb-4">Provider details</legend>
          <div className="grid sm:grid-cols-2 gap-4">
            {[
              ["displayName", "Business / provider name"],
              ["contactName", "Contact person"],
              ["contactPhone", "Phone with country code"],
              ["contactEmail", "Contact email"],
              ["country", "Base country code (e.g. NG)"],
              ["region", "Base state / region"],
              ["city", "Base city"],
              ["address", "Business address"],
            ].map(([key, label]) => (
              <label key={key} className="block text-sm font-medium">
                {label}
                <input
                  required
                  maxLength={
                    key === "country" ? 2 : key === "address" ? 250 : 254
                  }
                  type={
                    key === "contactEmail"
                      ? "email"
                      : key === "contactPhone"
                        ? "tel"
                        : "text"
                  }
                  className={field}
                  value={details[key]}
                  onChange={(e) => setDetail(key, e.target.value)}
                />
              </label>
            ))}
          </div>
          <label className="block text-sm font-medium">
            Describe your delivery service
            <textarea
              required
              minLength={10}
              maxLength={2000}
              className={field}
              value={details.description}
              onChange={(e) => setDetail("description", e.target.value)}
            />
          </label>
          <label className="block font-medium">
            Requested coverage
            <select
              className={field}
              value={scope}
              onChange={(e) => {
                setScope(e.target.value);
                setDirty(true);
                setConsent(false);
              }}
            >
              {["LOCAL", "NATIONAL", "INTERNATIONAL"].map((s) => (
                <option
                  key={s}
                  disabled={
                    Boolean(data.provider?.approvedScope) &&
                    ["LOCAL", "NATIONAL", "INTERNATIONAL"].indexOf(s) <
                      ["LOCAL", "NATIONAL", "INTERNATIONAL"].indexOf(
                        data.provider.approvedScope,
                      )
                  }
                  value={s}
                >
                  {s[0] + s.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </label>
          <p className="text-sm text-stone-600">
            Local areas must be within your base state / region. National
            coverage stays within your base country. For wider coverage, request
            international approval.
          </p>
          <h2 className="text-xl font-bold">Service areas & delivery rates</h2>
          <p className="text-sm">
            Set pickup and destination coverage, then configure vehicle
            capacities and the charges used for new quotes. Leave city empty for
            region coverage; national providers may leave both region and city
            empty for country coverage.
          </p>
          {areas.map((a, index) => (
            <section key={index} className="border rounded-xl p-4">
              <h3 className="font-semibold mb-3">Service area {index + 1}</h3>
              <div className="grid sm:grid-cols-3 gap-3">
                {[
                  ["originCountry", "Pickup country code"],
                  ["originRegion", "Pickup state / region"],
                  ["originCity", "Pickup city"],
                  ["country", "Destination country code"],
                  ["region", "Destination state / region"],
                  ["city", "Destination city"],
                  ["currency", "Currency code"],
                ].map(([key, label]) => (
                  <label key={key} className="text-sm">
                    {label}
                    <input
                      className={field}
                      required={
                        ![
                          "region",
                          "city",
                          "originRegion",
                          "originCity",
                        ].includes(key)
                      }
                      maxLength={
                        ["country", "originCountry"].includes(key)
                          ? 2
                          : key === "currency"
                            ? 3
                            : 100
                      }
                      type={key.startsWith("estimated") ? "number" : "text"}
                      min={key.startsWith("estimated") ? 1 : undefined}
                      max={key.startsWith("estimated") ? 180 : undefined}
                      inputMode={key === "fee" ? "decimal" : undefined}
                      value={a[key]}
                      onChange={(e) =>
                        setArea(
                          index,
                          key,
                          key.startsWith("estimated")
                            ? Number(e.target.value)
                            : e.target.value,
                        )
                      }
                    />
                  </label>
                ))}
              </div>
              <DeliveryTimeFields
                value={a}
                onChange={(patch) => patchArea(index, patch)}
              />
              <RateCardEditor
                value={a.rateCard}
                onChange={(rateCard) => setArea(index, "rateCard", rateCard)}
              />
              {index > 0 && (
                <button
                  type="button"
                  className="underline text-sm mt-3"
                  onClick={() =>
                    setArea(index, "rateCard", {
                      ...(a.rateCard || newRateCard()),
                      vehicles: structuredClone(areas[0].rateCard.vehicles),
                    })
                  }
                >
                  Use the same fleet as service area 1 (shared capacity)
                </button>
              )}
              {areas.length > 1 && (
                <button
                  type="button"
                  className="text-red-700 underline mt-3"
                  onClick={() => {
                    setAreas((rows) => rows.filter((_, i) => i !== index));
                    setDirty(true);
                  }}
                >
                  Remove area
                </button>
              )}
            </section>
          ))}
          {areas.length < 20 && (
            <button
              type="button"
              className="underline"
              onClick={() => {
                setAreas((a) => [...a, blankArea(a[0]?.rateCard?.vehicles)]);
                setDirty(true);
              }}
            >
              Add service area
            </button>
          )}
          <button
            disabled={!data.enabled}
            className="block bg-green-800 text-white rounded-lg px-5 py-3"
          >
            {busy === "Saving"
              ? "Saving…"
              : application
                ? "Save application changes"
                : "Save application & add documents"}
          </button>
        </fieldset>
      </form>
      {application && (
        <section className="mt-7 border-t pt-6 space-y-4">
          <h2 className="text-xl font-bold">Private verification documents</h2>
          <p className="text-sm text-stone-600">
            JPG, PNG or PDF, up to 12 MB each. These are available only to you
            and authorised reviewers. Documents are kept for up to 180 days
            while pending, then 90 days after review.
          </p>
          {dirty && (
            <p className="text-amber-800">
              Save your application changes before uploading documents or
              submitting.
            </p>
          )}
          {docs.map(([slot, label]) => (
            <div key={slot} className="border rounded-lg p-4">
              <label className="block font-medium mb-2" htmlFor={slot}>
                {label} *
              </label>
              {application.evidence[slot] && (
                <a
                  className="underline text-green-800 block mb-2"
                  href={`${API_BASE.replace(/\/api$/, "")}${application.evidence[slot].url}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  View saved document
                </a>
              )}
              {!locked && (
                <input
                  id={slot}
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  disabled={Boolean(busy) || dirty}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file)
                      void run(`Uploading ${label}`, async () => {
                        setApplication(
                          await uploadLogisticsDocument(
                            application.id,
                            slot,
                            file,
                          ),
                        );
                        setMessage("Document saved privately.");
                      });
                  }}
                />
              )}
            </div>
          ))}
          {!locked && (
            <>
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={consent}
                  disabled={Boolean(busy)}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                <span>
                  I confirm these details and documents are accurate, and
                  consent to private review for logistics verification.
                </span>
              </label>
              <p className="text-sm">
                {docs.filter(([slot]) => application.evidence[slot]).length} /{" "}
                {docs.length} documents saved. Save any changes and confirm the
                declaration to submit.
              </p>
              <button
                disabled={!ready || Boolean(busy)}
                className="bg-green-800 disabled:bg-stone-300 text-white rounded-lg px-5 py-3"
                onClick={() =>
                  void run("Submitting", async () => {
                    const result = await logisticsRequest(
                      `/applications/${application.id}/submit`,
                      {
                        method: "POST",
                        body: { consentVersion: data.consentVersion },
                      },
                    );
                    setApplication(result.data);
                    setMessage(
                      "Thank you. Your application has been sent for administrator review.",
                    );
                  })
                }
              >
                Submit logistics application for review
              </button>
            </>
          )}
          {busy && <p role="status">{busy}…</p>}
          {["DRAFT", "PENDING"].includes(application.state) && (
            <button
              disabled={Boolean(busy)}
              className="block text-red-700 underline"
              onClick={() =>
                void run("Cancelling", async () => {
                  await logisticsRequest(
                    `/applications/${application.id}/cancel`,
                    { method: "POST", body: {} },
                  );
                  reload();
                })
              }
            >
              Cancel this application
            </button>
          )}
        </section>
      )}
    </>
  );
}
export default function LogisticsRegistration() {
  const { user, loading } = useAuth(),
    [state, setState] = useState(null),
    [attempt, setAttempt] = useState(0),
    userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    logisticsRequest("/profile", { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted)
          setState({ owner: userId, attempt, ...result });
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setState({ owner: userId, attempt, error: e.message });
      });
    return () => controller.abort();
  }, [userId, attempt]);
  const current =
    state && state.owner === userId && state.attempt === attempt ? state : null;
  return (
    <main className="max-w-4xl mx-auto p-4 sm:p-8 min-h-[70vh]">
      <Link to="/dashboard" className="underline text-green-800">
        ← Your dashboards
      </Link>
      <h1 className="text-3xl font-bold my-5">Logistics registration</h1>
      {loading ? (
        <p>Checking your account…</p>
      ) : !user ? (
        <Link
          to="/login"
          state={{ from: "/logistics/register" }}
          className="underline"
        >
          Sign in to register
        </Link>
      ) : !current ? (
        <p>Loading your application…</p>
      ) : current.error ? (
        <>
          <p role="alert">{current.error}</p>
          <button onClick={() => setAttempt((n) => n + 1)}>Retry</button>
        </>
      ) : (
        <ApplicationForm
          key={`${userId}:${attempt}`}
          data={current.data}
          reload={() => setAttempt((n) => n + 1)}
        />
      )}
    </main>
  );
}

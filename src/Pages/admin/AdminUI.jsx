import { useRef, useState } from "react";
import { synchronizeDecision } from "../../lib/admin-form-state.js";
export const inputStyle =
  "w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-700";
export const buttonStyle =
  "inline-flex items-center justify-center rounded-lg bg-green-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-900 disabled:opacity-50";
export function Badge({ children }) {
  return (
    <span className="inline-flex rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-stone-700">
      {children}
    </span>
  );
}
export function PageTitle({
  eyebrow = "Marketplace management",
  title,
  children,
}) {
  return (
    <header className="mb-7">
      <p className="text-xs uppercase tracking-widest font-bold text-green-800 mb-2">
        {eyebrow}
      </p>
      <h1 className="text-3xl sm:text-4xl font-bold text-stone-900">{title}</h1>
      {children && (
        <p className="text-stone-600 max-w-3xl mt-3 leading-relaxed">
          {children}
        </p>
      )}
    </header>
  );
}
export function Notice({ error, children }) {
  return children ? (
    <p
      role={error ? "alert" : "status"}
      className={`rounded-xl border p-4 mb-5 ${error ? "bg-red-50 border-red-200 text-red-800" : "bg-green-50 border-green-200 text-green-900"}`}
    >
      {children}
    </p>
  ) : null;
}
export function LoadingState({ state, retry }) {
  return state.loading ? (
    <p
      role="status"
      className="p-8 bg-white rounded-xl border border-stone-200"
    >
      Loading records…
    </p>
  ) : state.error ? (
    <div
      role="alert"
      className="p-6 border border-red-200 rounded-xl bg-red-50"
    >
      <p>{state.error}</p>
      {retry && (
        <button className="underline mt-3" onClick={retry}>
          Try again
        </button>
      )}
    </div>
  ) : null;
}
export function Empty({ children = "There are no records in this view." }) {
  return (
    <div className="bg-white border border-dashed border-stone-300 rounded-2xl p-10 text-center text-stone-600">
      {children}
    </div>
  );
}
export function Pager({ pagination, onPage }) {
  return pagination ? (
    <div className="flex flex-wrap justify-between items-center gap-4 mt-6 text-sm text-stone-600">
      <span>
        {pagination.total} records · Page {pagination.page}
      </span>
      <div className="flex gap-4">
        <button
          className="underline disabled:opacity-40"
          disabled={pagination.page <= 1}
          onClick={() => onPage(pagination.page - 1)}
        >
          Previous
        </button>
        <button
          className="underline disabled:opacity-40"
          disabled={!pagination.hasNextPage}
          onClick={() => onPage(pagination.page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  ) : null;
}
export function Filters({
  options,
  status,
  onStatus,
  onSearch,
  statusLabel = "Status",
  placeholder = "Search by name or email",
}) {
  const [q, setQ] = useState("");
  return (
    <div className="bg-white border border-stone-200 rounded-xl p-4 flex flex-wrap items-end gap-4 mb-6">
      {options && (
        <label className="text-sm font-medium min-w-48">
          {statusLabel}
          <select
            className={`${inputStyle} mt-1`}
            value={status}
            onChange={(e) => onStatus(e.target.value)}
          >
            {options.map((s) => (
              <option key={s} value={s}>
                {s === "ALL"
                  ? "All statuses"
                  : s.replaceAll("_", " ").toLowerCase()}
              </option>
            ))}
          </select>
        </label>
      )}
      {onSearch && (
        <form
          className="flex flex-1 min-w-56 gap-3 items-end"
          onSubmit={(e) => {
            e.preventDefault();
            onSearch(q);
          }}
        >
          <label className="flex-1 text-sm font-medium">
            Search
            <input
              className={`${inputStyle} mt-1`}
              value={q}
              maxLength={100}
              placeholder={placeholder}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <button className={buttonStyle}>Search</button>
        </form>
      )}
    </div>
  );
}
export function DecisionForm({
  options,
  onSave,
  disabled = false,
  label = "Review decision",
}) {
  const [selection, setSelection] = useState(() =>
    synchronizeDecision(null, options),
  );
  const current = synchronizeDecision(selection, options);
  // Synchronize before children render, including when a removed option returns later.
  if (current !== selection) setSelection(current);
  const decision = current.value;
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saving = useRef(false);
  async function submit(event) {
    event.preventDefault();
    if (disabled || saving.current || !decision) return;
    if (note.trim().length < 3) {
      setError("Explain this decision in at least three characters.");
      return;
    }
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      await onSave(decision, note.trim());
      setNote("");
    } catch (failure) {
      setError(failure.message);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  return (
    <form
      className="mt-5 pt-5 border-t border-stone-200 space-y-3"
      onSubmit={submit}
    >
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="text-sm font-medium">
          {label}
          <select
            disabled={disabled || busy}
            className={inputStyle + " mt-1"}
            value={decision}
            onChange={(event) =>
              setSelection({ ...current, value: event.target.value })
            }
          >
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Reason / message *
          <textarea
            disabled={disabled || busy}
            className={inputStyle + " mt-1"}
            required
            minLength={3}
            maxLength={2000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Explain this decision"
          />
        </label>
      </div>
      {error && <Notice error>{error}</Notice>}
      <button disabled={disabled || busy || !decision} className={buttonStyle}>
        {busy ? "Saving decision…" : "Confirm decision"}
      </button>
    </form>
  );
}
export function Facts({ items }) {
  return (
    <dl className="grid sm:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-4 text-sm my-5">
      {items
        .filter(([, v]) => v !== null && v !== undefined && v !== "")
        .map(([name, value]) => (
          <div key={name}>
            <dt className="text-stone-500 mb-1">{name}</dt>
            <dd className="text-stone-900 break-words font-medium">
              {String(value)}
            </dd>
          </div>
        ))}
    </dl>
  );
}

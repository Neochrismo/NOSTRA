
import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { validateSellerProfile } from "../lib/seller-form";

const inputStyle =
  "w-full rounded-lg border border-gray-300 bg-white p-3 text-stone-900 outline-none transition focus:border-green-700 focus:ring-2 focus:ring-green-700/20 aria-invalid:border-red-600 aria-invalid:focus:ring-red-600/20";

const PROFILE_FIELDS = [
  "name",
  "kind",
  "displayName",
  "description",
  "country",
  "state",
  "lga",
];

const FIELD_CONFIG = [
  {
    key: "name",
    label: "Your full name",
    maxLength: 100,
    autoComplete: "name",
  },
  {
    key: "displayName",
    label: "Seller or business name",
    maxLength: 100,
    autoComplete: "organization",
  },
  {
    key: "description",
    label: "About your farm or business",
    maxLength: 2000,
    multiline: true,
  },
  {
    key: "country",
    label: "Country code (e.g. NG)",
    maxLength: 2,
    autoComplete: "country",
  },
  {
    key: "state",
    label: "State / region",
    maxLength: 100,
    autoComplete: "address-level1",
  },
  {
    key: "lga",
    label: "LGA / locality",
    maxLength: 100,
    autoComplete: "address-level2",
  },
];

function createInitialDetails(profile = {}) {
  const details = Object.fromEntries(
    PROFILE_FIELDS.map((key) => [
      key,
      typeof profile?.[key] === "string"
        ? profile[key]
        : "",
    ])
  );

  // Keep the selected option consistent with the state.
  if (!["INDIVIDUAL", "BUSINESS"].includes(details.kind)) {
    details.kind = "INDIVIDUAL";
  }

  return details;
}

function Field({ label, error, children, required = true }) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1 block font-medium text-stone-800"
      >
        {label}
        {required && (
          <span className="ml-1 text-red-600" aria-hidden="true">
            *
          </span>
        )}
      </label>

      {children({
        id,
        errorId: error ? errorId : undefined,
        invalid: Boolean(error),
      })}

      {error && (
        <p
          id={errorId}
          role="alert"
          className="mt-1 text-sm text-red-600"
        >
          {error}
        </p>
      )}
    </div>
  );
}

export default function ShopDetailsForm({
  profile = {},
  requestMode = false,
  onSubmit,
  onCancel,
}) {
  const [details, setDetails] = useState(() =>
    createInitialDetails(profile)
  );

  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  function clearFieldError(field) {
    setErrors((previous) => {
      if (!previous[field]) return previous;

      const next = { ...previous };
      delete next[field];

      return next;
    });

    setMessage("");
  }

  function updateField(field, value) {
    setDetails((previous) => ({
      ...previous,
      [field]: value,
    }));

    clearFieldError(field);
  }

  function updateReason(value) {
    setReason(value);
    clearFieldError("reason");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (busy) return;

    const normalizedDetails = {
      ...details,
      name: details.name.trim(),
      displayName: details.displayName.trim(),
      description: details.description.trim(),
      country: details.country.trim().toUpperCase(),
      state: details.state.trim(),
      lga: details.lga.trim(),
    };

    const normalizedReason = reason.trim();

    const validationErrors = {
      ...validateSellerProfile(normalizedDetails),
    };

    if (requestMode && normalizedReason.length < 10) {
      validationErrors.reason =
        "Explain the requested changes in at least 10 characters.";
    }

    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      setMessage("Please correct the highlighted fields.");
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      await onSubmit(normalizedDetails, normalizedReason);
    } catch (error) {
      setMessage(
        error?.message ||
          "Unable to save shop details. Please try again."
      );

      if (Array.isArray(error?.details)) {
        const serverErrors = {};

        error.details.forEach((detail) => {
          if (detail?.field && detail?.message) {
            serverErrors[detail.field] = detail.message;
          }
        });

        setErrors(serverErrors);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-busy={busy}
      className="max-w-2xl space-y-4"
    >
      <p className="text-sm text-stone-600">
        Read the{" "}
        <Link
          to="/terms#sellers"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-green-800 underline"
        >
          seller terms
        </Link>{" "}
        and{" "}
        <Link
          to="/privacy"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-green-800 underline"
        >
          Privacy Policy
        </Link>{" "}
        before registering your shop or providing
        verification information.
      </p>

      {message && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >
          {message}
        </p>
      )}

      <Field label="Seller type" error={errors.kind}>
        {({ id, errorId, invalid }) => (
          <select
            id={id}
            name="kind"
            required
            disabled={busy}
            value={details.kind}
            aria-invalid={invalid}
            aria-describedby={errorId}
            onChange={(event) =>
              updateField("kind", event.target.value)
            }
            className={inputStyle}
          >
            <option value="INDIVIDUAL">
              Individual
            </option>

            <option value="BUSINESS">
              Business
            </option>
          </select>
        )}
      </Field>

      {FIELD_CONFIG.map((field) => (
        <Field
          key={field.key}
          label={field.label}
          error={errors[field.key]}
        >
          {({ id, errorId, invalid }) =>
            field.multiline ? (
              <textarea
                id={id}
                name={field.key}
                required
                disabled={busy}
                rows={5}
                maxLength={field.maxLength}
                value={details[field.key]}
                aria-invalid={invalid}
                aria-describedby={errorId}
                onChange={(event) =>
                  updateField(
                    field.key,
                    event.target.value
                  )
                }
                className={`${inputStyle} resize-y`}
              />
            ) : (
              <input
                id={id}
                name={field.key}
                type="text"
                required
                disabled={busy}
                maxLength={field.maxLength}
                autoComplete={field.autoComplete}
                value={details[field.key]}
                aria-invalid={invalid}
                aria-describedby={errorId}
                onChange={(event) =>
                  updateField(
                    field.key,
                    event.target.value
                  )
                }
                className={inputStyle}
              />
            )
          }
        </Field>
      ))}

      {requestMode && (
        <Field
          label="Reason for these changes"
          error={errors.reason}
        >
          {({ id, errorId, invalid }) => (
            <textarea
              id={id}
              name="reason"
              required
              disabled={busy}
              rows={4}
              maxLength={2000}
              minLength={10}
              value={reason}
              aria-invalid={invalid}
              aria-describedby={errorId}
              onChange={(event) =>
                updateReason(event.target.value)
              }
              placeholder="Explain why you want to update your shop details."
              className={`${inputStyle} resize-y`}
            />
          )}
        </Field>
      )}

      <div className="flex flex-wrap items-center gap-4 pt-2">
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-green-700 px-5 py-3 font-semibold text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy
            ? "Saving…"
            : requestMode
              ? "Submit edit request"
              : "Save shop details"}
        </button>

        {onCancel && (
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-lg px-3 py-2 text-stone-700 underline hover:text-stone-900 disabled:opacity-50"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

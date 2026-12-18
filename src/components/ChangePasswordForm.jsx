import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { changePassword, passwordErrors } from "../lib/password-reset";

const empty = { currentPassword: "", newPassword: "", confirmation: "" };

export default function ChangePasswordForm({ email }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const inFlight = useRef(false);

  function change(event) {
    setForm((previous) => ({ ...previous, [event.target.name]: event.target.value }));
    setError("");
  }

  async function submit(event) {
    event.preventDefault();
    if (inFlight.current) return;
    const problem = passwordErrors(form.newPassword, form.confirmation);
    if (problem) {
      setError(problem);
      return;
    }
    if (form.newPassword === form.currentPassword) {
      setError("Choose a password that differs from your current one.");
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      setForm(empty);
      setOpen(false);
      setMessage(result?.message || "Password changed.");
    } catch (failure) {
      setError(failure.message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const input = "mt-2 block w-full rounded-lg border p-3";

  return (
    <section className="mb-8 rounded-xl border p-5">
      <h2 className="text-xl font-bold">Password</h2>
      {message && (
        <p role="status" className="mt-3 rounded-lg bg-green-50 p-3 text-green-900">
          {message}
        </p>
      )}
      {!open ? (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setMessage("");
          }}
          className="mt-3 rounded-lg bg-green-700 px-4 py-2 text-white"
        >
          Change password
        </button>
      ) : (
        <form onSubmit={submit} className="mt-4 max-w-md space-y-4">
          {/* Lets password managers attach the new password to this account. */}
          <input type="email" name="username" autoComplete="username" value={email || ""} readOnly hidden />
          <label className="block text-sm font-medium">
            Current password
            <input
              required
              type={showPassword ? "text" : "password"}
              name="currentPassword"
              autoComplete="current-password"
              maxLength={128}
              value={form.currentPassword}
              onChange={change}
              className={input}
            />
          </label>
          <label className="block text-sm font-medium">
            New password (12 to 128 characters)
            <input
              required
              type={showPassword ? "text" : "password"}
              name="newPassword"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              value={form.newPassword}
              onChange={change}
              className={input}
            />
          </label>
          <label className="block text-sm font-medium">
            Confirm new password
            <input
              required
              type={showPassword ? "text" : "password"}
              name="confirmation"
              autoComplete="new-password"
              maxLength={128}
              value={form.confirmation}
              onChange={change}
              className={input}
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showPassword}
              onChange={(event) => setShowPassword(event.target.checked)}
            />
            Show passwords
          </label>
          <p className="text-xs text-stone-500">
            Your other devices will be signed out. Forgot your current password?{" "}
            <Link to="/forgot-password" state={{ email }} className="text-green-800 underline">
              Reset it by email
            </Link>
            .
          </p>
          {error && (
            <p role="alert" className="text-sm text-red-800">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-4">
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-green-700 px-4 py-2 text-white disabled:opacity-50"
            >
              {busy ? "Saving…" : "Save new password"}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setForm(empty);
                setError("");
              }}
              className="text-stone-600 underline"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

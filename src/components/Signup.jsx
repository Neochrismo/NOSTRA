import {
  normalizeRegistrationPhone,
  registrationErrors,
} from "../lib/registration";
import { rememberVerificationEmail } from "../lib/email-verification";
import { authRequest } from "../lib/auth-api";
import { useFormBotCheck } from "./FormBotCheck";
import React, { useRef, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";

function Signup() {
  const navigate = useNavigate(),
    location = useLocation();

  const [formData, setFormData] = useState({
    accountType: "",
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    termsAgreed: false,
  });

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [showRecovery, setShowRecovery] = useState(false);
  const bot = useFormBotCheck("register", "Sign-up security check");

  function handleChange(e) {
    const { name, value, type, checked } = e.target;
    e.target.setCustomValidity("");
    setError("");
    setShowRecovery(false);
    setFieldErrors((previous) => ({ ...previous, [name]: undefined }));
    setFormData((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function handleSignup(e) {
    e.preventDefault();

    if (inFlight.current) return;
    const errors = registrationErrors(formData);
    setFieldErrors(errors);
    setError(
      Object.entries(errors).find(([field]) => field !== "phone")?.[1] || "",
    );
    if (Object.keys(errors).length) return;
    if (!bot.ready) {
      setError("Complete the security check before creating your account.");
      return;
    }
    inFlight.current = true;
    setSubmitting(true);
    try {
      await authRequest("/register", {
        method: "POST",
        body: {
          name: `${formData.firstName.trim()} ${formData.lastName.trim()}`.trim(),
          accountType: formData.accountType,
          email: formData.email.trim().toLowerCase(),
          password: formData.password,
          termsAgreed: formData.termsAgreed,
          ...(formData.phone.trim()
            ? { phone: normalizeRegistrationPhone(formData.phone) }
            : {}),
          ...bot.fields(),
        },
      });
      bot.afterSubmit();
      rememberVerificationEmail(formData.email.trim().toLowerCase());
      navigate("/verify-email", {
        state: {
          email: formData.email.trim().toLowerCase(),
          verificationSent: true,
          from: location.state?.from,
        },
      });
    } catch (error) {
      bot.afterSubmit(error);
      setShowRecovery(
        ["ACCOUNT_EXISTS", "REQUEST_TIMEOUT"].includes(error.code),
      );
      const phoneError = error.details?.find(
        (detail) => detail.field === "phone",
      );
      if (phoneError)
        setFieldErrors((previous) => ({
          ...previous,
          phone: phoneError.message,
        }));
      else setError(error.message);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center px-4 py-6 sm:px-6 lg:px-8">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg p-5 sm:p-8">
        <h2 className="text-2xl sm:text-3xl font-bold text-center mb-6 text-gray-900">
          Create Account
        </h2>

        <form onSubmit={handleSignup} className="space-y-4">
          <label className="block text-sm font-medium">
            How would you like to start?
            <select
              required
              name="accountType"
              value={formData.accountType}
              onChange={handleChange}
              className="block w-full border rounded-lg p-3 mt-2"
            >
              <option value="">Choose an account use</option>
              <option value="BUYER">Buy products</option>
              <option value="SELLER">Sell products</option>
              <option value="LOGISTICS">
                Provide logistics / delivery only
              </option>
            </select>
            <span className="block text-xs text-stone-500 mt-2">
              You can add other roles later. Sellers and logistics providers
              need admin approval before operations.
            </span>
          </label>
          {/* Grid layout: 1 col on mobile, 2 cols on tablet/desktop */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <input
              type="text"
              name="firstName"
              placeholder="First Name"
              value={formData.firstName}
              onChange={handleChange}
              required
              className="w-full border border-gray-300 rounded-lg p-3 text-sm sm:text-base focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500"
            />
            <input
              type="text"
              name="lastName"
              placeholder="Last Name"
              value={formData.lastName}
              onChange={handleChange}
              required
              className="w-full border border-gray-300 rounded-lg p-3 text-sm sm:text-base focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>

          <input
            type="email"
            name="email"
            placeholder="Email Address"
            value={formData.email}
            onChange={handleChange}
            required
            className="w-full border border-gray-300 rounded-lg p-3 text-sm sm:text-base focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500"
          />

          <input
            type="tel"
            name="phone"
            placeholder="Phone number (optional)"
            aria-label="Phone number"
            aria-describedby="signup-phone-help"
            aria-invalid={Boolean(fieldErrors.phone)}
            autoComplete="tel"
            maxLength={30}
            value={formData.phone}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-lg p-3 text-sm sm:text-base focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500"
          />

          <p
            id="signup-phone-help"
            role={fieldErrors.phone ? "alert" : undefined}
            className={
              fieldErrors.phone
                ? "text-sm text-red-800"
                : "text-xs text-stone-500"
            }
          >
            {fieldErrors.phone ||
              "Include your country code, for example +2348012345678. Spaces and hyphens are accepted."}
          </p>

          <input
            type={showPassword ? "text" : "password"}
            name="password"
            minLength={12}
            maxLength={128}
            autoComplete="new-password"
            placeholder="Password (at least 12 characters)"
            value={formData.password}
            onChange={handleChange}
            required
            className="w-full border border-gray-300 rounded-lg p-3 text-sm sm:text-base focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500"
          />

          <input
            type={showPassword ? "text" : "password"}
            name="confirmPassword"
            placeholder="Confirm Password"
            value={formData.confirmPassword}
            onChange={handleChange}
            required
            className="w-full border border-gray-300 rounded-lg p-3 text-sm sm:text-base focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500"
          />

          <label className="flex items-center gap-2 text-xs sm:text-sm cursor-pointer text-gray-700 select-none">
            <input
              type="checkbox"
              checked={showPassword}
              onChange={() => setShowPassword(!showPassword)}
              className="h-4 w-4 rounded text-green-600 focus:ring-green-500"
            />
            Show Password
          </label>

          {error && (
            <p role="alert" className="text-red-500 text-xs sm:text-sm">
              {error}
            </p>
          )}
          {showRecovery && (
            <p className="text-sm text-stone-600">
              If your account was already created, you can{" "}
              <Link
                to="/verify-email"
                state={{
                  email: formData.email.trim().toLowerCase(),
                  from: location.state?.from,
                }}
                className="text-green-800 underline"
              >
                verify your email
              </Link>{" "}
              or{" "}
              <Link
                to="/login"
                state={{
                  email: formData.email.trim().toLowerCase(),
                  from: location.state?.from,
                }}
                className="text-green-800 underline"
              >
                sign in
              </Link>
              . Otherwise, check your email and phone number and try again.
            </p>
          )}

          <label className="flex items-start gap-2 text-xs sm:text-sm cursor-pointer text-gray-600 select-none">
            <input
              type="checkbox"
              name="termsAgreed"
              checked={formData.termsAgreed}
              onChange={handleChange}
              required
              className="mt-0.5 h-4 w-4 shrink-0 rounded text-green-600 focus:ring-green-500"
            />
            <span>
              I agree to the{" "}
              <Link
                to="/terms"
                target="_blank"
                rel="noopener noreferrer"
                className="text-green-800 underline"
              >
                Terms and Conditions
              </Link>
              , including the terms for my chosen role, and acknowledge the{" "}
              <Link
                to="/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-green-800 underline"
              >
                Privacy Policy
              </Link>
              . Both open in a new tab so this form stays here.
            </span>
          </label>

          {bot.element}

          <button
            type="submit"
            disabled={submitting || !bot.ready}
            className="w-full bg-green-600 text-white py-3 rounded-lg hover:bg-green-700 transition font-semibold cursor-pointer text-sm sm:text-base shadow-sm hover:shadow active:scale-[0.99]"
          >
            {submitting ? "Creating account…" : "Create Account"}
          </button>
        </form>

        <p className="text-center mt-6 text-xs sm:text-sm text-gray-600">
          Already have an account?{" "}
          <Link
            to="/login"
            state={{ from: location.state?.from }}
            className="text-green-600 font-semibold hover:underline"
          >
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}

export default Signup;

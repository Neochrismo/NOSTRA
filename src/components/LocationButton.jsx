import { useRef, useEffect, useState } from "react";
import { requestLocation } from "../lib/shipping";

export default function LocationButton({ value, onChange, disabled = false }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return (
    <div className="space-y-2 text-sm">
      <p>
        Location is optional. Your browser asks permission when you choose this
        button. Check that the point is your intended pickup or delivery
        address.
      </p>
      <button
        type="button"
        disabled={disabled || busy}
        className="underline text-green-800 disabled:opacity-50"
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const point = await requestLocation();
            if (mounted.current) onChange(point);
          } catch (e) {
            if (mounted.current) setError(e.message);
          } finally {
            if (mounted.current) setBusy(false);
          }
        }}
      >
        {busy ? "Finding your location…" : "Use my current location"}
      </button>
      {value && (
        <p>
          Selected point: {value.latitude}, {value.longitude}.{" "}
          <button
            type="button"
            disabled={disabled}
            className="underline"
            onClick={() => onChange(undefined)}
          >
            Remove location
          </button>
        </p>
      )}
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      <p className="text-xs text-stone-500">
        You can use a manual address with zone-priced services. Distance-priced
        services need a location point.
      </p>
    </div>
  );
}

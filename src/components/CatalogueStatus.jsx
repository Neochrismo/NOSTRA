import { useCatalogue } from "../context/catalogue-context";
import { useEffect, useState } from "react";
export default function CatalogueStatus() {
  const { loading, error, retry } = useCatalogue();
  const [connecting, setConnecting] = useState(false);
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setConnecting(true), 4000);
    return () => clearTimeout(timer);
  }, [loading]);
  if (loading)
    return (
      <p role="status" className="max-w-7xl mx-auto p-8">
        {connecting
          ? "Connecting to the marketplace… This can take about a minute after a quiet period. We’re retrying automatically."
          : "Loading catalogue…"}
      </p>
    );
  if (error)
    return (
      <div role="alert" className="max-w-7xl mx-auto p-8">
        <p>
          We couldn’t connect to the marketplace. Please check your connection
          and try again shortly.
        </p>
        <button
          onClick={() => {
            setConnecting(false);
            retry();
          }}
          className="mt-3 text-green-700 underline"
        >
          Try again
        </button>
      </div>
    );
  return null;
}

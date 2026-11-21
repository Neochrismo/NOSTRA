import { Component, Suspense } from "react";
import { Link, useLocation } from "react-router-dom";

function PageLoading() {
  return (
    <section
      role="status"
      aria-live="polite"
      data-browse-ready="false"
      className="mx-auto min-h-48 max-w-7xl px-4 py-10 sm:px-8"
    >
      <p className="text-sm text-stone-600">Loading page…</p>
    </section>
  );
}

class PageErrorBoundary extends Component {
  state = { failed: false, pathname: this.props.pathname };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  static getDerivedStateFromProps(props, state) {
    if (props.pathname !== state.pathname) {
      return { failed: false, pathname: props.pathname };
    }
    return null;
  }

  render() {
    if (this.state.failed) {
      return (
        <section role="alert" className="mx-auto max-w-7xl px-4 py-10 sm:px-8">
          <h1 className="text-xl font-semibold">This page couldn’t open</h1>
          <p className="mt-2 text-sm text-stone-600">
            Check your connection, then reload this page to try again.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-green-800 px-4 py-2 text-white"
            >
              Reload page
            </button>
            <Link to="/" className="text-sm text-green-800 underline">
              Back to home
            </Link>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

export default function PageLoadBoundary({ children }) {
  const { pathname } = useLocation();

  return (
    <PageErrorBoundary pathname={pathname}>
      <Suspense fallback={<PageLoading />}>{children}</Suspense>
    </PageErrorBoundary>
  );
}

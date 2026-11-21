import ActivityLinks from "../../components/ActivityLinks";
import { Link, NavLink, Route, Routes } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useAdminData } from "../../lib/admin-api";
import { lazy, useState } from "react";
import PageLoadBoundary from "../../components/PageLoadBoundary";
import { PageTitle, LoadingState } from "./AdminUI";
const AdminReviews = lazy(() => import("./AdminReviews"));
const AdminOrderPayments = lazy(() => import("./AdminOrderPayments"));
const OrderProblems = lazy(() => import("../OrderProblems"));
const AdminDeliveries = lazy(() => import("./AdminDeliveries"));
const AdminLogistics = lazy(() => import("./AdminLogistics"));
const ListingReview = lazy(() => import("../ListingReview"));
const AdminRecords = lazy(() => import("./AdminRecords"));
const AdminCatalogue = lazy(() => import("./AdminCatalogue"));
const AdminShopRequests = lazy(() => import("./AdminShopRequests"));

const navigation = [
  ["", "Overview"],
  ["listings", "Product approvals"],
  ["sellers", "Seller verification"],
  ["seller-deletions", "Seller deletion requests"],
  ["shop-requests", "Shop edit requests"],
  ["users", "User accounts"],
  ["catalogue", "Catalogue"],
  ["reports", "Reports"],
  ["orders", "Orders"],
  ["disputes", "Disputes"],
  ["deliveries", "Delivery bookings"],
  ["logistics", "Logistics providers"],
  ["reviews", "Purchase reviews"],
  ["order-payments", "Order payment tests"],
  ["finance", "Payments & refunds"],
  ["activity", "Activity history"],
];
function Overview() {
  const [attempt, setAttempt] = useState(0);
  const state = useAdminData("/overview", attempt);
  const cards = [
    ["productsPending", "Products awaiting review", "listings"],
    ["sellersPending", "Shops awaiting verification", "sellers"],
    ["sellerDeletionRequests", "Seller deletion requests", "seller-deletions"],
    ["shopRequests", "Shop edit & deletion requests", "shop-requests"],
    ["openReports", "Open reports", "reports"],
    ["users", "Registered accounts", "users"],
    ["inactiveAccounts", "Suspended accounts", "users"],
    ["publishedProducts", "Approved active listings", "listings"],
    ["catalogueProducts", "Catalogue products", "catalogue"],
    ["orders", "Orders", "orders"],
    ["logisticsPending", "Providers awaiting review", "logistics"],
  ];
  return (
    <>
      <PageTitle title="Your marketplace at a glance">
        Review submissions, support your sellers and keep track of marketplace
        activity.
      </PageTitle>
      <LoadingState state={state} retry={() => setAttempt((n) => n + 1)} />
      {state.data && (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {cards.map(([key, label, path]) => (
            <Link
              to={`/admin/${path}`}
              key={key}
              className="bg-white rounded-2xl border border-stone-200 p-6 hover:border-green-700 transition shadow-sm"
            >
              <p className="text-stone-600 text-sm">{label}</p>
              <p className="text-4xl font-bold text-green-950 mt-4">
                {state.data[key]}
              </p>
              <p className="text-xs text-green-800 mt-5 font-semibold">
                Open workspace →
              </p>
            </Link>
          ))}
        </div>
      )}
      <aside className="mt-7 border-l-4 border-green-800 bg-white rounded-r-xl p-5 text-sm text-stone-600">
        <h2 className="font-bold text-stone-900 mb-2">Review checklist</h2>
        <p>
          Check product details and live media before approving. Explain
          requested changes clearly. Shop verification and product approval are
          separate reviews.
        </p>
      </aside>
    </>
  );
}
export default function AdminDashboard() {
  const { user, loading } = useAuth();
  if (loading)
    return <main className="p-8">Checking administrator access…</main>;
  if (!user)
    return (
      <main className="p-8">
        <h1 className="text-2xl font-bold">Admin sign in</h1>
        <p className="mt-3">Sign in with an administrator account.</p>
        <Link
          to="/login"
          state={{ from: "/admin" }}
          className="underline text-green-800"
        >
          Sign in
        </Link>
      </main>
    );
  if (!user.roles.includes("ADMIN"))
    return (
      <main className="p-8">
        <h1 className="text-2xl font-bold">Administrator access required</h1>
        <p className="my-4">
          This account does not have permission to manage the marketplace.
        </p>
        <Link to="/" className="underline">
          Back to marketplace
        </Link>
      </main>
    );
  return (
    <div className="min-h-screen bg-[#f6f5f0] text-stone-800">
      <header className="bg-green-950 text-white px-5 sm:px-8 py-5 flex flex-wrap justify-between items-center gap-4">
        <Link to="/admin" className="text-xl font-bold tracking-wide">
          ABAROVIA{" "}
          <span className="text-xs font-medium text-green-200 ml-2">ADMIN</span>
        </Link>
        <div className="flex flex-wrap gap-2 items-center text-sm">
          <ActivityLinks />
          <span className="hidden sm:block text-green-100">{user.name}</span>
          <Link
            to="/"
            className="rounded-lg border border-green-700 px-3 py-2 hover:bg-green-900"
          >
            View marketplace ↗
          </Link>
        </div>
      </header>
      <div className="lg:grid lg:grid-cols-[245px_minmax(0,1fr)] max-w-[1600px] mx-auto">
        <aside className="p-4 lg:p-6 lg:border-r border-stone-200">
          <p className="text-xs uppercase tracking-widest text-stone-500 font-bold mb-4 hidden lg:block">
            Workspace
          </p>
          <nav
            aria-label="Admin navigation"
            className="flex flex-nowrap overflow-x-auto gap-2 lg:flex-col lg:overflow-visible lg:sticky lg:top-6 pb-2"
          >
            {navigation.map(([path, label]) => (
              <NavLink
                end={path === ""}
                key={path}
                to={`/admin${path ? `/${path}` : ""}`}
                className={({ isActive }) =>
                  `shrink-0 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium ${isActive ? "bg-green-800 text-white shadow-sm" : "text-stone-600 hover:bg-stone-200"}`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
        </aside>
        <main className="min-w-0 p-5 sm:p-8 lg:p-10">
          <PageLoadBoundary>
            <Routes>
              <Route index element={<Overview />} />
              <Route path="disputes" element={<OrderProblems admin />} />
              <Route
                path="disputes/:caseId"
                element={<OrderProblems admin />}
              />
              <Route path="reviews" element={<AdminReviews />} />
              <Route path="order-payments" element={<AdminOrderPayments />} />
              <Route path="deliveries" element={<AdminDeliveries />} />
              <Route path="logistics" element={<AdminLogistics />} />
              <Route path="listings" element={<ListingReview />} />
              <Route path="catalogue" element={<AdminCatalogue />} />
              <Route
                path="shop-requests"
                element={<AdminShopRequests key="all" />}
              />
              <Route
                path="seller-deletions"
                element={
                  <AdminShopRequests key="delete" requestType="DELETE" />
                }
              />
              {[
                "sellers",
                "users",
                "reports",
                "orders",
                "finance",
                "activity",
              ].map((kind) => (
                <Route
                  key={kind}
                  path={kind}
                  element={<AdminRecords key={kind} kind={kind} />}
                />
              ))}
              <Route
                path="*"
                element={
                  <>
                    <h1>Admin page not found</h1>
                    <Link to="/admin">Open overview</Link>
                  </>
                }
              />
            </Routes>
          </PageLoadBoundary>
        </main>
      </div>
    </div>
  );
}

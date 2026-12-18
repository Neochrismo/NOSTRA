import { lazy } from "react";
import PageLoadBoundary from "./components/PageLoadBoundary";
import NotFound from "./Pages/NotFound";
import BrowseNavigation, {
  ContinueBrowsing,
} from "./components/BrowseNavigation";
import RouteSEO from "./components/RouteSEO";
import NotificationsProvider from "./context/NotificationsProvider";
import CatalogueProvider from "./context/CatalogueProvider";
import { Routes, Route, useLocation } from "react-router-dom";

import Home from "./Pages/Home";
import { CartProvider } from "./context/CartContext";
import FloatingFilter from "./components/FloatingFilter";
import Navbar from "./components/Navbar";
import { ToastProvider } from "./context/ToastContext";
import { WishlistProvider } from "./context/WishListContext";

const LegalPage = lazy(() => import("./Pages/LegalPage"));
const VerifyEmail = lazy(() => import("./Pages/VerifyEmail"));
const ForgotPassword = lazy(() => import("./Pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./Pages/ResetPassword"));
const SearchPage = lazy(() => import("./Pages/SearchPage"));
const OrderPayment = lazy(() => import("./Pages/OrderPayment"));
const OrderProblems = lazy(() => import("./Pages/OrderProblems"));
const Notifications = lazy(() => import("./Pages/Notifications"));
const Messages = lazy(() => import("./Pages/Messages"));
const Workspaces = lazy(() => import("./Pages/Workspaces"));
const SellerDashboard = lazy(() => import("./Pages/SellerDashboard"));
const LogisticsRegistration = lazy(
  () => import("./Pages/LogisticsRegistration"),
);
const LogisticsDashboard = lazy(() => import("./Pages/LogisticsDashboard"));
const SellerDeliveryOptions = lazy(
  () => import("./Pages/SellerDeliveryOptions"),
);
const Checkout = lazy(() => import("./Pages/Checkout"));
const SellerListingPreview = lazy(() => import("./Pages/SellerListingPreview"));
const AdminDashboard = lazy(() => import("./Pages/admin/AdminDashboard"));
const ProfileSettings = lazy(() => import("./Pages/ProfileSettings"));
const SellerPage = lazy(() => import("./Pages/SellerPage"));
const CategoryPage = lazy(() => import("./Pages/ApiCataloguePage"));
const SubcategoryPage = CategoryPage;
const ProductDetails = lazy(() => import("./Pages/CatalogueDetails"));
const CartPage = lazy(() => import("./Pages/CartPage"));
const Signup = lazy(() => import("./components/Signup"));
const Login = lazy(() => import("./components/Login"));
const WishlistPage = lazy(() => import("./Pages/WishListPage"));
const OrderHistory = lazy(() => import("./Pages/OrderHistory"));

function App() {
  const location = useLocation();
  const workspaceArea =
    /^\/(verify-email|forgot-password|reset-password|terms|privacy|search|order-problems|dashboard|seller|logistics|sell|messages|notifications|checkout|cart|orders|profile|login|signup|products|product)(\/|$)/.test(
      location.pathname,
    );
  const adminArea =
    location.pathname === "/admin" || location.pathname.startsWith("/admin/");
  return (
    <CatalogueProvider>
      <NotificationsProvider>
        <RouteSEO />
        <BrowseNavigation />
        <CartProvider>
          <WishlistProvider>
            <ToastProvider>
              {!adminArea && <Navbar />}
              {!adminArea && !workspaceArea && <FloatingFilter />}
              <div
                data-route-content
                className={
                  adminArea
                    ? ""
                    : "pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0"
                }
              >
                {!adminArea && <ContinueBrowsing />}
                <PageLoadBoundary>
                  <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/search" element={<SearchPage />} />
                    <Route path="/admin/*" element={<AdminDashboard />} />
                    <Route path="/profile" element={<ProfileSettings />} />
                    <Route path="/order-problems" element={<OrderProblems />} />
                    <Route
                      path="/order-problems/:caseId"
                      element={<OrderProblems />}
                    />
                    <Route path="/notifications" element={<Notifications />} />
                    <Route path="/messages" element={<Messages />} />
                    <Route
                      path="/messages/:conversationId"
                      element={<Messages />}
                    />
                    <Route path="/dashboard" element={<Workspaces />} />
                    <Route path="/seller" element={<SellerDashboard />} />
                    <Route path="/logistics" element={<LogisticsDashboard />} />
                    <Route
                      path="/logistics/register"
                      element={<LogisticsRegistration />}
                    />
                    <Route path="/sell" element={<SellerPage />} />
                    <Route
                      path="/sell/listings/:listingId"
                      element={<SellerListingPreview />}
                    />
                    <Route path="/login" element={<Login />} />
                    <Route path="/signup" element={<Signup />} />
                    <Route path="/verify-email" element={<VerifyEmail />} />
                    <Route
                      path="/forgot-password"
                      element={<ForgotPassword />}
                    />
                    <Route path="/reset-password" element={<ResetPassword />} />
                    <Route path="/terms" element={<LegalPage kind="terms" />} />
                    <Route
                      path="/privacy"
                      element={<LegalPage kind="privacy" />}
                    />
                    <Route path="/cart" element={<CartPage />} />
                    <Route path="/checkout" element={<Checkout />} />
                    <Route
                      path="/orders/:orderId/payment"
                      element={<OrderPayment />}
                    />
                    <Route path="/orders/:orderId" element={<OrderHistory />} />
                    <Route
                      path="/sell/delivery"
                      element={<SellerDeliveryOptions />}
                    />
                    <Route
                      path="/sell/orders"
                      element={<OrderHistory seller />}
                    />
                    <Route path="/wishlist" element={<WishlistPage />} />
                    <Route path="/orders" element={<OrderHistory />} />
                    {/* 2. Specific Product Route (Must stay ABOVE /:categorySlug) */}
                    <Route
                      path="/products/:productId"
                      element={<ProductDetails />}
                    />
                    <Route
                      path="/product/:productId"
                      element={<ProductDetails />}
                    />

                    {/* 3. Explicit Category/Subcategory Prefix Routes */}
                    <Route
                      path="/category/:categorySlug"
                      element={<CategoryPage />}
                    />
                    <Route
                      path="/subcategory/:subcategorySlug"
                      element={<SubcategoryPage />}
                    />
                    <Route
                      path="/category/:categorySlug/:subcategorySlug"
                      element={<SubcategoryPage />}
                    />

                    {/* 4. Catch-all Dynamic Category/Subcategory Routes (Must stay at the BOTTOM) */}
                    <Route
                      path="/:categorySlug/:subcategorySlug"
                      element={<SubcategoryPage />}
                    />
                    <Route path="/:categorySlug" element={<CategoryPage />} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </PageLoadBoundary>
              </div>
            </ToastProvider>
          </WishlistProvider>
        </CartProvider>
      </NotificationsProvider>
    </CatalogueProvider>
  );
}

export default App;

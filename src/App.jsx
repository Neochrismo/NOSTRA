import NotFound from './Pages/NotFound';
import BrowseNavigation, {ContinueBrowsing} from './components/BrowseNavigation';
import SearchPage from './Pages/SearchPage';
import RouteSEO from './components/RouteSEO';
import OrderPayment from './Pages/OrderPayment';
import OrderProblems from './Pages/OrderProblems';
import Notifications from './Pages/Notifications';
import NotificationsProvider from './context/NotificationsProvider';
import Messages from './Pages/Messages';
import Workspaces from './Pages/Workspaces';
import SellerDashboard from './Pages/SellerDashboard';
import LogisticsRegistration from './Pages/LogisticsRegistration';
import LogisticsDashboard from './Pages/LogisticsDashboard';
import SellerDeliveryOptions from './Pages/SellerDeliveryOptions';
import Checkout from './Pages/Checkout';
import SellerListingPreview from './Pages/SellerListingPreview';
import AdminDashboard from './Pages/admin/AdminDashboard';
import ProfileSettings from "./Pages/ProfileSettings";
import SellerPage from "./Pages/SellerPage";
import CatalogueProvider from "./context/CatalogueProvider";
import { Routes, Route, useLocation } from "react-router-dom";

import Home from "./Pages/Home";
import CategoryPage from "./Pages/ApiCataloguePage";
import SubcategoryPage from "./Pages/ApiCataloguePage";
import ProductDetails from "./Pages/CatalogueDetails";
import CartPage from "./Pages/CartPage";
import { CartProvider } from "./context/CartContext";
import FloatingFilter from "./components/FloatingFilter";
import Navbar from "./components/Navbar";
import Signup from "./components/Signup";
import Login from "./components/Login";
import { ToastProvider } from "./context/ToastContext";
import { WishlistProvider } from "./context/WishListContext";
import WishlistPage from "./Pages/WishListPage";
import OrderHistory from "./Pages/OrderHistory";

function App() {
  const location = useLocation();
  const workspaceArea = /^\/(search|order-problems|dashboard|seller|logistics|sell|messages|notifications|checkout|cart|orders|profile|login|signup|products|product)(\/|$)/.test(location.pathname);
  const adminArea = location.pathname === "/admin" || location.pathname.startsWith("/admin/");
  return (
    <CatalogueProvider><NotificationsProvider><RouteSEO/><BrowseNavigation/>
    <CartProvider>
      <WishlistProvider>
        <ToastProvider>
        {!adminArea && <Navbar />}
      {!adminArea && !workspaceArea && <FloatingFilter />}
      <div data-route-content className={adminArea?'':'pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0'}>{!adminArea&&<ContinueBrowsing/>}<Routes>
        <Route path="/" element={<Home />} /><Route path="/search" element={<SearchPage/>}/>
        <Route path="/admin/*" element={<AdminDashboard />} />
        <Route path="/profile" element={<ProfileSettings />} />
        <Route path="/order-problems" element={<OrderProblems/>}/><Route path="/order-problems/:caseId" element={<OrderProblems/>}/><Route path="/notifications" element={<Notifications/>}/><Route path="/messages" element={<Messages/>}/>
        <Route path="/messages/:conversationId" element={<Messages/>}/>
        <Route path="/dashboard" element={<Workspaces />} />
        <Route path="/seller" element={<SellerDashboard />} />
        <Route path="/logistics" element={<LogisticsDashboard />} />
        <Route path="/logistics/register" element={<LogisticsRegistration />} />
        <Route path="/sell" element={<SellerPage />} />
        <Route path="/sell/listings/:listingId" element={<SellerListingPreview />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/orders/:orderId/payment" element={<OrderPayment/>}/><Route path="/orders/:orderId" element={<OrderHistory />} />
        <Route path="/sell/delivery" element={<SellerDeliveryOptions />} />
        <Route path="/sell/orders" element={<OrderHistory seller />} />
        <Route path="/wishlist" element={<WishlistPage />} />
        <Route path="/orders" element={<OrderHistory />} />
        {/* 2. Specific Product Route (Must stay ABOVE /:categorySlug) */}
        <Route path="/products/:productId" element={<ProductDetails />} />
        <Route path="/product/:productId" element={<ProductDetails />} />

        {/* 3. Explicit Category/Subcategory Prefix Routes */}
        <Route path="/category/:categorySlug" element={<CategoryPage />} />
        <Route path="/subcategory/:subcategorySlug" element={<SubcategoryPage />} />
        <Route path="/category/:categorySlug/:subcategorySlug" element={<SubcategoryPage />} />

        {/* 4. Catch-all Dynamic Category/Subcategory Routes (Must stay at the BOTTOM) */}
        <Route path="/:categorySlug/:subcategorySlug" element={<SubcategoryPage />} />
        <Route path="/:categorySlug" element={<CategoryPage />} />
      <Route path="*" element={<NotFound/>}/></Routes></div>
      </ToastProvider>
      </WishlistProvider>
    </CartProvider>
    </NotificationsProvider></CatalogueProvider>
  );
}

export default App;

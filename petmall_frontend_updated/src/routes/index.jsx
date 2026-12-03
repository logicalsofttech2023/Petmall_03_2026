import { lazy, Suspense } from 'react';
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { isLoggedIn } from '@/shared/utils/auth';

// Pages are code-split: each one loads only when its route is opened.
const HomePage = lazy(() => import('@/user/pages/HomePage'));
const LoginPage = lazy(() => import('@/user/pages/LoginPage'));
const RegisterPage = lazy(() => import('@/user/pages/RegisterPage'));
const VerifyOtpPage = lazy(() => import('@/user/pages/VerifyOtpPage'));
const ForgotPasswordPage = lazy(() => import('@/user/pages/ForgotPasswordPage'));
const LegalPage = lazy(() => import('@/user/pages/LegalPage'));
const SelectLocationMapPage = lazy(() => import('@/user/pages/SelectLocationMapPage'));
const AllCategoryListing = lazy(() => import('@/user/pages/AllCategoryListing'));
const SubCategoryListing = lazy(() => import('@/user/pages/SubCategoryListing'));
const SubCategoryMain = lazy(() => import('@/user/pages/SubCategoryMain'));
const SubCategoryMainByVendor = lazy(() => import('@/user/pages/SubCategoryMainByVendor'));
const ProviderServicesPage = lazy(() => import('@/user/pages/ProviderServicesPage'));
const CreateBookingPage = lazy(() => import('@/user/pages/CreateBookingPage'));
const BookingDetailsPage = lazy(() => import('@/user/pages/BookingDetailsPage'));
const BookingHistoryPage = lazy(() => import('@/user/pages/BookingHistoryPage'));
const SubmitWarrantyClaim = lazy(() => import('@/user/pages/SubmitWarrantyClaim'));
const ProfilePage = lazy(() => import('@/user/pages/ProfilePage'));

const RestaurantCategories = lazy(() => import('@/restaurant/pages/RestaurantCategories'));
const RestaurantListing = lazy(() => import('@/restaurant/pages/RestaurantListing'));
const RestaurantDetail = lazy(() => import('@/restaurant/pages/RestaurantDetail'));
const RestaurantCheckout = lazy(() => import('@/restaurant/pages/RestaurantCheckout'));

const placeholder = (name) => lazy(() => import('@/user/pages/placeholderPages').then((m) => ({ default: m[name] })));
const ServiceDetailsPage = placeholder('ServiceDetailsPage');
const EditProfilePage = placeholder('EditProfilePage');
const SettingsPage = placeholder('SettingsPage');
const NotificationsPage = placeholder('NotificationsPage');
const WishlistPage = placeholder('WishlistPage');
const PaymentPage = placeholder('PaymentPage');
const PaymentHistoryPage = placeholder('PaymentHistoryPage');
const ChatPage = placeholder('ChatPage');
const AIAssistantPage = placeholder('AIAssistantPage');
const SupportPage = placeholder('SupportPage');
const TicketDetailsPage = placeholder('TicketDetailsPage');

/** Logged-out users go to login; after login they come back to where they were. */
const ProtectedRoute = () => {
  const location = useLocation();
  return isLoggedIn() ? <Outlet /> : <Navigate to="/auth/login" replace state={{ from: location }} />;
};

const PageLoader = () => (
  <div className="flex min-h-[60vh] items-center justify-center">
    <div className="h-10 w-10 animate-spin rounded-full border-2 border-gray-200 border-t-[#FC8019]" />
  </div>
);

const NotFound = () => (
  <div className="flex min-h-[70vh] items-center justify-center">
    <div className="text-center">
      <h1 className="mb-4 text-4xl font-bold text-gray-800">404</h1>
      <p className="mb-4 text-lg text-gray-600">Page not found</p>
      <Link to="/" className="text-blue-500 hover:underline">
        Go back to home
      </Link>
    </div>
  </div>
);

const AppRoutes = () => (
  <Suspense fallback={<PageLoader />}>
    <Routes>
      {/* Public */}
      <Route path="/" element={<HomePage />} />
      <Route path="/service/:id" element={<ServiceDetailsPage />} />
      <Route path="/terms" element={<LegalPage />} />
      <Route path="/privacy-policy" element={<LegalPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/forget-password" element={<Navigate to="/forgot-password" replace />} />
      <Route path="/auth">
        <Route index element={<Navigate to="login" replace />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="otp-verification" element={<VerifyOtpPage />} />
        <Route path="forgot-password" element={<Navigate to="/forgot-password" replace />} />
      </Route>

      {/* Logged in */}
      <Route element={<ProtectedRoute />}>
        <Route path="/select-location" element={<SelectLocationMapPage />} />

        {/* Services */}
        <Route path="/all-categories" element={<AllCategoryListing />} />
        <Route path="/sub-categories/:categoryId?/:subCategoryId?" element={<SubCategoryListing />} />
        <Route path="/services/:categorySlug" element={<SubCategoryMain />} />
        <Route path="/services/:categorySlug/:subCategorySlug" element={<SubCategoryListing />} />
        <Route path="/services/:categorySlug/by/:vendorSlug" element={<SubCategoryMainByVendor />} />

        {/* Restaurant */}
        <Route path="/restaurant">
          <Route index element={<Navigate to="categories" replace />} />
          <Route path="categories" element={<RestaurantCategories />} />
          <Route path="list" element={<Navigate to="/restaurant/categories" replace />} />
          <Route path="list/:subcategoryId" element={<RestaurantListing />} />
          <Route path="detail/:restaurantId" element={<RestaurantDetail />} />
          <Route path="checkout" element={<RestaurantCheckout />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        {/* Dashboard */}
        <Route path="/dashboard">
          <Route index element={<Navigate to="bookings" replace />} />
          <Route path="bookings" element={<BookingHistoryPage />} />
          <Route path="bookings/history" element={<BookingHistoryPage />} />
          <Route path="bookings/create" element={<CreateBookingPage />} />
          <Route path="bookings/warranty/claim" element={<SubmitWarrantyClaim />} />
          <Route path="bookings/:id" element={<BookingDetailsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="profile/edit" element={<EditProfilePage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="wishlist" element={<WishlistPage />} />
          <Route path="payments" element={<PaymentPage />} />
          <Route path="payments/history" element={<PaymentHistoryPage />} />
          <Route path="chat" element={<ChatPage />} />
          <Route path="ai-assistant" element={<AIAssistantPage />} />
          <Route path="support" element={<SupportPage />} />
          <Route path="support/:ticketId" element={<TicketDetailsPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        {/* Provider page: /:categorySlug/:id — keep last, it matches any 2-segment URL */}
        <Route path="/:categorySlug/:id" element={<ProviderServicesPage />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  </Suspense>
);

export default AppRoutes;

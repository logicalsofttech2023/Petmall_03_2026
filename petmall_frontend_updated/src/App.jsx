import { BrowserRouter, useLocation } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import Header from '@/user/components/layout/Header';
import Footer from '@/user/components/layout/Footer';
import ScrollToTop from '@/shared/components/ScrollToTop';
import AppRoutes from '@/routes';
import { SearchDataProvider } from '@/user/context/SearchDataContext';
import '@/styles/globals.css';
import '@/styles/index.css';

const Layout = () => {
  const { pathname } = useLocation();
  // /auth aur /select-location (full-screen map) par Header/Footer nahi
  const showChrome =
    !pathname.startsWith('/auth') && pathname !== '/select-location' && pathname !== '/forgot-password';

  return (
    <>
      <ScrollToTop />
      {showChrome && <Header />}
      <AppRoutes />
      {showChrome && <Footer />}
    </>
  );
};

const App = () => (
  <BrowserRouter>
    <SearchDataProvider>
      <Layout />
    </SearchDataProvider>
    <ToastContainer />
  </BrowserRouter>
);

export default App;
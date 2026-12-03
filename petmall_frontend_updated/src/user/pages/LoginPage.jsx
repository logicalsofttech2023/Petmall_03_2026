import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { FiShield } from 'react-icons/fi';
import logo from '@/assets/images/bHyyve.png';
import { toast } from 'react-toastify';

import { loginWithPassword, requestLoginOtp, getErrorMessage } from '@/user/api/petmallApi';
import LoginForm from '@/user/components/auth/LoginForm';
import OtpVerifyForm from '@/user/components/auth/OtpVerifyForm';
import { detectUserLocation, getUserLocation } from '@/shared/utils/location';
import useUserLocation from '@/shared/hooks/useUserLocation';

const LoginPage = () => {
  const navigate = useNavigate();
  const routeLocation = useLocation();
  // Register ke baad pata hota hai kaunsa login method hai (otp | password)
  const initialMethod = routeLocation.state?.loginMethod === 'password' ? 'password' : 'otp';
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  // Location always comes from localStorage (userLocation_v2)
  const userLocation = useUserLocation();

  const [isLoadingLocation, setIsLoadingLocation] = useState(false);
  const [locationError, setLocationError] = useState('');

  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [otpData, setOtpData] = useState(null);

  useEffect(() => {
    try {
      const userStr = localStorage.getItem('user') || localStorage.getItem('userData');

      let isLoggedIn = false;

      if (userStr && userStr !== 'undefined' && userStr !== 'null') {
        try {
          const user = JSON.parse(userStr);
          if (user && (user.id || user._id || user.userid)) {
            isLoggedIn = true;
          }
        } catch {
          // corrupt stored user -> treat as logged out
        }
      }

      if (isLoggedIn) {
        navigate('/', { replace: true });
        return;
      }
    } catch (err) {
      console.error('Auth check error:', err);
    }

    setIsCheckingAuth(false);
  }, []);

  useEffect(() => {
    let isMounted = true;

    const fetchRealLocation = async () => {
      setIsLoadingLocation(true);
      setLocationError('');

      try {
        // Already saved -> use it. Otherwise detect once and SAVE to localStorage;
        // the page then reads it back from localStorage (never straight from Google).
        if (getUserLocation()) return;
        await detectUserLocation();
      } catch (err) {
        if (!isMounted) return;
        console.error('❌ [LoginPage] Location error:', err.message);
        setLocationError(err.message || 'Failed to get location');
      } finally {
        if (isMounted) setIsLoadingLocation(false);
      }
    };

    fetchRealLocation();

    return () => {
      isMounted = false;
    };
  }, []);

  // credentials: { method: 'otp', phone } | { method: 'password', email, password }
  const handleLogin = async (credentials) => {
    try {
      setIsLoading(true);
      setError(null);

      if (credentials.method === 'otp') {
        const r = await requestLoginOtp(credentials.phone);
        toast.info('OTP sent to your mobile number');
        setOtpData({ phone: credentials.phone, otp: r.otp }); // r.otp sirf dev me aata hai
        return;
      }

      await loginWithPassword({ email: credentials.email, password: credentials.password });
      toast.success('Login Successfully! 🎉');
      navigate('/', { replace: true });
    } catch (err) {
      const message = getErrorMessage(err, 'Login failed');
      setError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-yellow-50 via-white to-yellow-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-yellow-500 mx-auto"></div>
          <p className="mt-4 text-slate-500 font-medium">Checking session...</p>
        </div>
      </div>
    );
  }

  const { hasLocation } = userLocation;

  return (
    <>
      <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-yellow-50 via-white to-yellow-100">
        <div className="h-1.5 bg-yellow-400" />

   

        <div className="absolute -left-44 top-20 h-96 w-96 rounded-full bg-yellow-300/30 blur-[120px]" />
        <div className="absolute -right-44 bottom-0 h-96 w-96 rounded-full bg-yellow-400/20 blur-[120px]" />

        <div className="absolute left-10 top-8 hidden lg:flex items-center gap-3">
          <img
            src={logo}
            alt="bHyyve logo"
            className="w-9 h-9 rounded-xl object-cover shadow-xs border border-yellow-400/20"
          />
          <h2 className="text-3xl font-bold text-slate-900">PetMall</h2>
        </div>

        <div className="flex flex-col items-center justify-center min-h-[calc(100vh-6px)] px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
          <div className="w-full max-w-lg rounded-[32px] border border-white/70 bg-white backdrop-blur-xl px-6 py-6 sm:px-8 sm:py-8 md:px-10 md:py-8">
            <div className="text-center">
              <img
                src={logo}
                alt="bHyyve logo"
                className="w-16 h-16 rounded-2xl object-cover mx-auto mb-4 shadow-md border-2 border-white"
              />
              <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Petmall</h1>
              <p className="mt-1.5 text-sm text-slate-500 leading-6">
                {otpData
                  ? 'Enter the 6-digit code sent to your mobile.'
                  : 'Login with mobile OTP (India) or email & password.'}
              </p>
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                {error}
              </div>
            )}

            {locationError && !hasLocation && !isLoadingLocation && (
              <div className="mt-4 rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-xs text-orange-700">
                ⚠️ {locationError}. Please enable location and refresh.
              </div>
            )}

            <div className="mt-6">
              {otpData ? (
                <OtpVerifyForm
                  phone={otpData.phone}
                  sentOtp={otpData.otp}
                  onBack={() => setOtpData(null)}
                  onSuccess={() => navigate('/', { replace: true })}
                />
              ) : (
                <LoginForm onSubmit={handleLogin} isLoading={isLoading} initialMethod={initialMethod} />
              )}
            </div>

            {!otpData && (
              <div className="mt-4 text-center">
                <p className="text-sm text-slate-500">
                  Don't have an account?{' '}
                  <Link
                    to="/auth/register"
                    className="font-semibold text-yellow-600 hover:text-yellow-500 hover:underline"
                  >
                    Sign Up
                  </Link>
                </p>
              </div>
            )}
          </div>

          <div className="mt-4 flex items-center gap-2 text-sm text-slate-500">
            <FiShield className="text-yellow-500" size={18} />
            <span>Your data is safe and secure with us</span>
          </div>
        </div>
      </div>
    </>
  );
};

export default LoginPage;
import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiShield, FiArrowLeft, FiClock, FiEye, FiEyeOff } from 'react-icons/fi';
import logo from '@/assets/images/bHyyve.png';
import { verifyLoginOtp, requestLoginOtp, getErrorMessage } from '@/user/api/petmallApi';

const OTP_LENGTH = 6;

const VerifyOtpPage = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const queryParams = new URLSearchParams(location.search);
  const phone = location.state?.phone || queryParams.get('phone');
  const initialOtp = location.state?.otp || queryParams.get('otp');
  const [sentOtp, setSentOtp] = useState(initialOtp);

  const [otp, setOtp] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [timer, setTimer] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const [showOtp, setShowOtp] = useState(false);

  useEffect(() => {
    if (!phone) {
      navigate('/auth/login');
    }
  }, [phone, navigate]);

  useEffect(() => {
    if (timer > 0) {
      const interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
      return () => clearInterval(interval);
    } else {
      setCanResend(true);
    }
  }, [timer]);

  const handleVerifyOtp = async (e) => {
    e.preventDefault();

    if (!otp || otp.length !== OTP_LENGTH) {
      setError(`Please enter a valid ${OTP_LENGTH}-digit OTP`);
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      await verifyLoginOtp({ phone, otp });
      toast.success('Login successful! 🎉');
      navigate('/', { replace: true });
    } catch (err) {
      const msg = getErrorMessage(err, 'OTP verification failed');
      setError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!canResend) return;

    setIsLoading(true);
    setError('');

    try {
      const r = await requestLoginOtp(phone);
      toast.success('OTP resent successfully!');
      setSentOtp(r.otp);
      setTimer(60);
      setCanResend(false);
      setOtp('');
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to resend OTP');
      setError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-yellow-50 via-white to-yellow-100">
      <div className="h-1.5 bg-yellow-400" />

      <div className="absolute -left-44 top-20 h-96 w-96 rounded-full bg-yellow-300/30 blur-[120px]" />
      <div className="absolute -right-44 bottom-0 h-96 w-96 rounded-full bg-yellow-400/20 blur-[120px]" />

      <div className="flex flex-col items-center justify-center min-h-[calc(100vh-6px)] px-4 py-8">
        <div className="w-full max-w-md rounded-[32px] border border-white/70 bg-white backdrop-blur-xl px-6 py-8 shadow-[0_20px_60px_rgba(0,0,0,0.08)]">
          <div className="text-center">
            <img
              src={logo}
              alt="bHyyve logo"
              className="w-16 h-16 rounded-2xl object-cover mx-auto mb-4 shadow-md border-2 border-white"
            />
            <h1 className="text-2xl font-bold text-slate-900">Verify OTP</h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Enter the 6-digit code sent to your mobile
            </p>
            <p className="text-xs text-yellow-600 font-semibold mt-1">
              📱 {phone || 'Your mobile number'}
            </p>
          </div>

          {sentOtp && (
            <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-xl">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700">Your OTP Code:</span>
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-bold text-yellow-600 tracking-widest">
                    {showOtp ? sentOtp : '••••••'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowOtp(!showOtp)}
                    className="text-slate-400 hover:text-slate-600 transition"
                  >
                    {showOtp ? <FiEyeOff className="w-4 h-4" /> : <FiEye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                ⚠️ This OTP is for testing/demo purposes only
              </p>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
              {error}
            </div>
          )}

          <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Enter OTP</label>
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, OTP_LENGTH))}
                placeholder={`Enter ${OTP_LENGTH}-digit OTP`}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-yellow-400 text-center text-2xl font-bold tracking-widest"
                maxLength={OTP_LENGTH}
                disabled={isLoading}
                autoFocus
              />
              <p className="text-xs text-slate-400 mt-2 text-center">
                OTP sent to your registered mobile number
              </p>
            </div>

            <button
              type="submit"
              disabled={isLoading || !otp || otp.length !== OTP_LENGTH}
              className={`w-full py-3 rounded-xl bg-yellow-400 hover:bg-yellow-500 text-slate-900 font-semibold transition-all duration-200 ${
                isLoading || !otp || otp.length !== OTP_LENGTH
                  ? 'opacity-50 cursor-not-allowed'
                  : 'hover:shadow-lg'
              }`}
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                      fill="none"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  Verifying...
                </span>
              ) : (
                'Verify OTP'
              )}
            </button>

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => navigate('/auth/login')}
                className="text-sm text-yellow-600 hover:underline flex items-center gap-1"
              >
                <FiArrowLeft className="w-4 h-4" />
                Back to Login
              </button>

              <button
                type="button"
                onClick={handleResendOtp}
                disabled={!canResend || isLoading}
                className={`text-sm font-semibold ${
                  canResend && !isLoading
                    ? 'text-yellow-600 hover:underline'
                    : 'text-slate-400 cursor-not-allowed'
                }`}
              >
                {canResend ? (
                  'Resend OTP'
                ) : (
                  <span className="flex items-center gap-1">
                    <FiClock className="w-3 h-3" />
                    Resend in {timer}s
                  </span>
                )}
              </button>
            </div>
          </form>

          <div className="mt-4 text-center">
            <p className="text-xs text-slate-400">
              Didn't receive the code? Check your mobile network or try again.
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 text-sm text-slate-500">
          <FiShield className="text-yellow-500" size={18} />
          <span>Your data is safe and secure with us</span>
        </div>
      </div>
    </div>
  );
};

export default VerifyOtpPage; 
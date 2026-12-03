import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { FiArrowLeft, FiClock, FiEye, FiEyeOff } from 'react-icons/fi';
import { verifyLoginOtp, requestLoginOtp, getErrorMessage } from '@/user/api/petmallApi';

const OTP_LENGTH = 6;

// phone: E.164 (+919876543210). sentOtp: sirf dev me backend se aata hai
const OtpVerifyForm = ({ phone, sentOtp: initialOtp, onBack, onSuccess }) => {
  const [sentOtp, setSentOtp] = useState(initialOtp);
  const [otp, setOtp] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [timer, setTimer] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const [showOtp, setShowOtp] = useState(false);

  useEffect(() => {
    if (timer > 0) {
      const interval = setInterval(() => setTimer((prev) => prev - 1), 1000);
      return () => clearInterval(interval);
    }
    setCanResend(true);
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
      onSuccess();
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
    <div>
      <p className="text-xs text-yellow-600 font-semibold text-center">📱 {phone}</p>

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
          <p className="text-xs text-slate-400 mt-1">⚠️ This OTP is for testing/demo purposes only</p>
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
        </div>

        <button
          type="submit"
          disabled={isLoading || otp.length !== OTP_LENGTH}
          className={`w-full py-3 rounded-xl bg-yellow-400 hover:bg-yellow-500 text-slate-900 font-semibold transition-all duration-200 ${
            isLoading || otp.length !== OTP_LENGTH ? 'opacity-50 cursor-not-allowed' : 'hover:shadow-lg'
          }`}
        >
          {isLoading ? 'Verifying...' : 'Verify OTP'}
        </button>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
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
    </div>
  );
};

export default OtpVerifyForm; 
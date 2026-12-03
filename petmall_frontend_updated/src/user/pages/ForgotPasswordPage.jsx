import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiArrowLeft, FiCheckCircle, FiMail, FiShield } from 'react-icons/fi';
import logo from '@/assets/images/bHyyve.png';
import { Button, Input } from '@/user/components/common';
import { forgotPasswordNow } from '@/user/api/userApi';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isOk = (res) => res?.result === true || res?.result === 'true' || res?.status === true;

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sentTo, setSentTo] = useState(''); // email the reset link was sent to

  const handleSubmit = async (e) => {
    e.preventDefault();
    const value = email.trim();
    if (!value) return setError('Email is required');
    if (!EMAIL_RE.test(value)) return setError('Please enter a valid email address');

    setError('');
    setIsLoading(true);
    try {
      const res = await forgotPasswordNow(value);
      const msg = res?.msg || res?.message;
      if (isOk(res)) {
        toast.success(msg || 'Password reset link has been sent to your email.');
        setSentTo(value);
      } else {
        toast.error(msg || 'Could not send reset link. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-yellow-50 via-white to-yellow-100">
      <div className="h-1.5 bg-yellow-400" />
      <div className="absolute -left-44 top-20 h-96 w-96 rounded-full bg-yellow-300/30 blur-[120px]" />
      <div className="absolute -right-44 bottom-0 h-96 w-96 rounded-full bg-yellow-400/20 blur-[120px]" />

      <div className="absolute left-10 top-8 hidden items-center gap-3 lg:flex">
        <img src={logo} alt="bHyyve logo" className="h-9 w-9 rounded-xl border border-yellow-400/20 object-cover" />
        <h2 className="text-3xl font-bold text-slate-900">Petmall </h2>
      </div>

      <div className="relative flex min-h-[calc(100vh-6px)] flex-col items-center justify-center px-4 py-6 sm:px-6 lg:px-8">
        <div className="w-full max-w-lg rounded-[32px] border border-white/70 bg-white px-6 py-6 backdrop-blur-xl sm:px-8 sm:py-8 md:px-10">
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-yellow-100 text-yellow-600 shadow-md">
              {sentTo ? <FiCheckCircle size={30} /> : <FiMail size={30} />}
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">
              {sentTo ? 'Check your email' : 'Forgot Password?'}
            </h1>
            <p className="mt-1.5 text-sm leading-6 text-slate-500">
              {sentTo ? (
                <>
                  We sent a password reset link to{' '}
                  <span className="font-semibold text-slate-800">{sentTo}</span>. Open it to set a new password.
                </>
              ) : (
                "Enter your registered email and we'll send you a link to reset your password."
              )}
            </p>
          </div>

          {sentTo ? (
            <div className="mt-6 space-y-3">
              <Button type="button" onClick={() => setSentTo('')}>
                Use a different email
              </Button>
              <p className="text-center text-xs text-slate-500">
                Didn't get it? Check your spam folder, or{' '}
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={isLoading}
                  className="font-semibold text-yellow-600 hover:text-yellow-500 hover:underline disabled:opacity-60"
                >
                  {isLoading ? 'sending...' : 'resend the link'}
                </button>
                .
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              <Input
                label="Email Address"
                type="email"
                name="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                leftIcon={<FiMail />}
                error={error}
                autoComplete="email"
                required
              />
              <Button type="submit" loading={isLoading} showArrow>
                Send Reset Link
              </Button>
            </form>
          )}

          <div className="mt-5 text-center">
            <Link
              to="/auth/login"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-yellow-600 hover:text-yellow-500 hover:underline"
            >
              <FiArrowLeft /> Back to Sign In
            </Link>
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

export default ForgotPasswordPage;

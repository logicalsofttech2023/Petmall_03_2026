import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { FiShield } from 'react-icons/fi';
import logo from '@/assets/images/bHyyve.png';

import { registerUser, getErrorMessage } from '@/user/api/petmallApi';
import RegisterForm from '@/user/components/auth/RegisterForm';
import { toast } from 'react-toastify';

const RegisterPage = () => {
  const navigate = useNavigate();

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRegister = async (userData) => {
    try {
      setIsLoading(true);
      setError('');

      // India => loginMethod 'otp', baaki countries => 'password'
      const response = await registerUser(userData);
      toast.success(response?.message || 'Registration successful. Please login.');
      navigate('/auth/login', { replace: true, state: { loginMethod: response?.loginMethod } });
    } catch (err) {
      const message = getErrorMessage(err, 'Registration Failed');
      setError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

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

          <h2 className="text-3xl font-bold text-slate-900">Petmall </h2>
        </div>

        <div className="flex flex-col items-center justify-center min-h-[calc(100vh-6px)] px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          <div
            className="
              w-full
              max-w-xl
              rounded-[32px]
              border
              border-white/70
              bg-white
              backdrop-blur-xl
              shadow-[0_20px_60px_rgba(0,0,0,0.08)]
              px-6
              py-6
              sm:px-8
              sm:py-8
              md:px-10
              md:py-8
            "
          >
            <div className="text-center">
              <img
                src={logo}
                alt="bHyyve logo"
                className="w-16 h-16 rounded-2xl object-cover mx-auto mb-4 shadow-md border-2 border-white"
              />

              <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Create Account</h1>

              <p className="mt-1.5 text-sm text-slate-500 leading-6">
                Register to get started with PetMall.
              </p>
            </div>

            <div className="mt-6">
              {error && (
                <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                  {error}
                </div>
              )}

              <RegisterForm onSubmit={handleRegister} isLoading={isLoading} />
            </div>

            <div className="mt-4 text-center">
              <p className="text-sm text-slate-500">
                Already have an account?{' '}
                <Link
                  to="/auth/login"
                  className="font-semibold text-yellow-600 hover:text-yellow-500 hover:underline"
                >
                  Sign In
                </Link>
              </p>
            </div>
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

export default RegisterPage;
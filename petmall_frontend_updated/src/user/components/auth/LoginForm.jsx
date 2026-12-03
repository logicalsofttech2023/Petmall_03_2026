import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiLock, FiMail, FiShield } from 'react-icons/fi';
import PhoneInputLib from 'react-phone-input-2';
import 'react-phone-input-2/lib/style.css';

import { Button, Input } from '@/user/components/common';
import { getCountries } from '@/user/api/petmallApi';

const PhoneInput = PhoneInputLib.default || PhoneInputLib;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Login 2 tarah se:
 *  - Mobile OTP      -> India (jin countries me backend OTP login allow karta hai)
 *  - Email + Password -> baaki sab countries
 */
const LoginForm = ({ onSubmit, isLoading = false, initialMethod = 'otp' }) => {
  const [method, setMethod] = useState(initialMethod); // 'otp' | 'password'
  const [otpCountries, setOtpCountries] = useState(['in']);

  const [phone, setPhone] = useState(''); // react-phone-input value: digits with dial code
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});

  // OTP login wali countries backend se (default India)
  useEffect(() => {
    getCountries()
      .then((list) => {
        const codes = list.filter((c) => c.otpLogin).map((c) => c.code.toLowerCase());
        if (codes.length) setOtpCountries(codes);
      })
      .catch(() => {});
  }, []);

  const validate = () => {
    const e = {};
    if (method === 'otp') {
      if (!phone || phone.length < 8) e.phone = 'Please enter a valid mobile number';
    } else {
      if (!email.trim()) e.email = 'Email is required';
      else if (!EMAIL_REGEX.test(email.trim())) e.email = 'Please enter a valid email address';
      if (!password) e.password = 'Password is required';
    }
    return e;
  };

  const switchMethod = (m) => {
    setMethod(m);
    setErrors({});
    setTouched({});
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    setTouched({ phone: true, email: true, password: true });
    if (Object.keys(e).length) return;

    try {
      if (method === 'otp') await onSubmit({ method: 'otp', phone: `+${phone}` });
      else await onSubmit({ method: 'password', email: email.trim(), password });
    } catch (error) {
      console.error('Form submission error:', error);
    }
  };

  const tabCls = (active) =>
    `flex-1 rounded-lg py-2 text-sm font-semibold transition ${
      active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
    }`;

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
        <button type="button" className={tabCls(method === 'otp')} onClick={() => switchMethod('otp')}>
          Mobile OTP
        </button>
        <button type="button" className={tabCls(method === 'password')} onClick={() => switchMethod('password')}>
          Email &amp; Password
        </button>
      </div>

      {method === 'otp' ? (
        <div className="w-full">
          <label className="mb-3 block text-[12px] font-semibold text-slate-800">
            Mobile Number <span className="text-red-500">*</span>
          </label>
          <PhoneInput
            country={otpCountries[0]}
            onlyCountries={otpCountries}
            value={phone}
            onChange={(v) => {
              setPhone(v);
              if (errors.phone) setErrors({});
            }}
            disableCountryGuess
            countryCodeEditable={false}
            inputProps={{ name: 'phone' }}
            containerStyle={{ width: '100%' }}
            inputStyle={{
              width: '100%',
              height: '48px',
              borderRadius: '12px',
              fontSize: '12px',
              borderColor: touched.phone && errors.phone ? '#f87171' : '#e2e8f0',
            }}
            buttonStyle={{ borderRadius: '12px 0 0 12px', backgroundColor: '#fff' }}
          />
          {touched.phone && errors.phone && <p className="mt-2 text-sm text-red-500">{errors.phone}</p>}
          <p className="mt-2 text-xs text-slate-400">We will send a 6-digit OTP to this number.</p>
        </div>
      ) : (
        <>
          <Input
            label="Email Address"
            type="email"
            name="email"
            placeholder="john@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
            }}
            leftIcon={<FiMail />}
            error={touched.email && errors.email}
            required
          />

          <Input
            label="Password"
            type="password"
            name="password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errors.password) setErrors((p) => ({ ...p, password: undefined }));
            }}
            leftIcon={<FiLock />}
            error={touched.password && errors.password}
            required
          />

          <div className="flex items-center justify-end">
            <Link to="/forgot-password" className="text-sm font-semibold text-yellow-600 transition hover:text-yellow-500">
              Forgot Password?
            </Link>
          </div>
        </>
      )}

      <Button type="submit" loading={isLoading} showArrow>
        {method === 'otp' ? 'Send OTP' : 'Sign In'}
      </Button>

      <div className="relative py-1">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-slate-200"></div>
        </div>
        <div className="relative flex justify-center">
          <span className="flex items-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-slate-500">
            Secure Login
            <FiShield className="text-yellow-500" />
          </span>
        </div>
      </div>

      <p className="text-center text-sm leading-5 text-slate-500">
        By signing in, you agree to our{' '}
        <Link to="/terms" target="_blank" rel="noopener noreferrer" className="font-semibold text-yellow-600 hover:underline">
          Terms
        </Link>{' '}
        &{' '}
        <Link to="/privacy-policy" target="_blank" rel="noopener noreferrer" className="font-semibold text-yellow-600 hover:underline">
          Privacy Policy
        </Link>
      </p>
    </form>
  );
};

export default LoginForm;

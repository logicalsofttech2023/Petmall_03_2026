import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { FiLock, FiMail, FiUser, FiMapPin, FiShield, FiGift } from 'react-icons/fi';
import PhoneInputLib from 'react-phone-input-2';
import 'react-phone-input-2/lib/style.css';
import { toast } from 'react-toastify';
import { Button, Input } from '@/user/components/common';
import { getCountries } from '@/user/api/petmallApi';

const PhoneInput = PhoneInputLib.default || PhoneInputLib;

const INITIAL_VALUES = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '', // library ki full value (dial code ke saath, e.g. 919876543210)
  dialCode: '91',
  country: 'IN', // ISO-2 (phone ke flag se aata hai)
  postalCode: '',
  password: '',
  referralCode: '', // optional
};

// 1 uppercase, 1 lowercase, 1 number, 1 special char, min 8 chars (backend jaisa hi rule)
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/;
const PASSWORD_MSG =
  'Password must contain at least 8 characters, including uppercase, lowercase, number and special character';

const getNationalNumber = (phone = '', dialCode = '') => (phone.startsWith(dialCode) ? phone.slice(dialCode.length) : phone);

const RegisterForm = ({ onSubmit, isLoading = false }) => {
  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [countries, setCountries] = useState([]); // backend se: otpLogin + postalRequired rules

  useEffect(() => {
    getCountries()
      .then(setCountries)
      .catch(() => {});
  }, []);

  const rule = countries.find((c) => c.code === values.country);
  // India (OTP country) => password nahi, login mobile OTP se. Baaki => password.
  const needsPassword = rule ? !rule.otpLogin : values.country !== 'IN';
  const postalRequired = rule ? rule.postalRequired : true;

  const validate = (v = values) => {
    const errs = {};
    if (!v.firstName.trim()) errs.firstName = 'First name is required';
    if (!v.lastName.trim()) errs.lastName = 'Last name is required';

    if (!v.email.trim()) errs.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) errs.email = 'Please enter a valid email address';

    const national = getNationalNumber(v.phone, v.dialCode);
    if (!national) errs.phone = 'Phone number is required';
    else if (!/^[0-9]{6,14}$/.test(national)) errs.phone = 'Please enter a valid phone number';

    if (postalRequired && !v.postalCode.trim()) errs.postalCode = 'Postal code is required';

    if (needsPassword) {
      if (!v.password) errs.password = 'Password is required';
      else if (!PASSWORD_REGEX.test(v.password)) errs.password = PASSWORD_MSG;
    }
    return errs;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handlePhoneChange = (value, country) => {
    setValues((prev) => ({
      ...prev,
      phone: value,
      dialCode: country?.dialCode || prev.dialCode,
      country: (country?.countryCode || 'in').toUpperCase(),
    }));
    if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
  };

  const handleBlur = (e) => {
    const { name } = e.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
    const newErrors = validate();
    setErrors(newErrors);
    if (name === 'password' && newErrors.password && values.password) toast.error(newErrors.password);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = validate();
    setErrors(newErrors);
    setTouched({ firstName: true, lastName: true, email: true, phone: true, postalCode: true, password: true });

    if (Object.keys(newErrors).length) {
      toast.error(newErrors.password || Object.values(newErrors)[0]);
      return;
    }

    // Payload seedha PetMall backend ke hisaab se
    const payload = {
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      email: values.email.trim(),
      country: values.country,
      phone: `+${values.phone}`,
    };
    if (values.postalCode.trim()) payload.postalCode = values.postalCode.trim();
    if (needsPassword) payload.password = values.password;
    if (values.referralCode.trim()) payload.referralCode = values.referralCode.trim();

    try {
      await onSubmit(payload);
    } catch (error) {
      console.error('Form submission error:', error);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label="First Name"
          type="text"
          name="firstName"
          placeholder="John"
          value={values.firstName}
          onChange={handleChange}
          onBlur={handleBlur}
          leftIcon={<FiUser />}
          error={touched.firstName && errors.firstName}
          required
        />

        <Input
          label="Last Name"
          type="text"
          name="lastName"
          placeholder="Doe"
          value={values.lastName}
          onChange={handleChange}
          onBlur={handleBlur}
          leftIcon={<FiUser />}
          error={touched.lastName && errors.lastName}
          required
        />
      </div>

      <Input
        label="Email Address"
        type="email"
        name="email"
        placeholder="john@example.com"
        value={values.email}
        onChange={handleChange}
        onBlur={handleBlur}
        leftIcon={<FiMail />}
        error={touched.email && errors.email}
        required
      />

      <div className="w-full">
        <label className="mb-3 block text-[12px] font-semibold text-slate-800">
          Phone Number <span className="text-red-500">*</span>
        </label>

        <PhoneInput
          country="in"
          preferredCountries={['in', 'us', 'gb', 'ae', 'ca', 'au']}
          value={values.phone}
          onChange={handlePhoneChange}
          onBlur={() => {
            setTouched((prev) => ({ ...prev, phone: true }));
            setErrors(validate());
          }}
          masks={{ in: '..... .....', ca: '... ... ....', us: '... ... ....' }}
          disableCountryGuess
          enableSearch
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
          buttonStyle={{
            borderRadius: '12px 0 0 12px',
            borderColor: touched.phone && errors.phone ? '#f87171' : '#e2e8f0',
            backgroundColor: '#fff',
          }}
          dropdownStyle={{ borderRadius: '12px', fontSize: '12px' }}
        />

        {touched.phone && errors.phone && <p className="mt-2 text-sm text-red-500">{errors.phone}</p>}
        <p className="mt-2 text-xs text-slate-400">
          {needsPassword
            ? 'Your country is detected from the phone number flag.'
            : 'You will login with a mobile OTP, no password needed.'}
        </p>
      </div>

      <Input
        label={postalRequired ? 'Postal Code' : 'Postal Code (Optional)'}
        type="text"
        name="postalCode"
        placeholder={values.country === 'IN' ? 'e.g. 452001' : 'e.g. M5V 2T6'}
        value={values.postalCode}
        onChange={handleChange}
        onBlur={handleBlur}
        leftIcon={<FiMapPin />}
        error={touched.postalCode && errors.postalCode}
        required={postalRequired}
      />

      {needsPassword && (
        <Input
          label="Password"
          type="password"
          name="password"
          placeholder="Min 8 chars: Aa, 1, @"
          value={values.password}
          onChange={handleChange}
          onBlur={handleBlur}
          leftIcon={<FiLock />}
          error={touched.password && errors.password}
          required
        />
      )}

      <Input
        label="Referral Code (Optional)"
        type="text"
        name="referralCode"
        placeholder="Enter referral code if you have one"
        value={values.referralCode}
        onChange={handleChange}
        leftIcon={<FiGift />}
      />

      <Button type="submit" loading={isLoading} showArrow>
        Register
      </Button>

      <div className="relative py-1">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-slate-200"></div>
        </div>
        <div className="relative flex justify-center">
          <span className="flex items-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-slate-500">
            Secure Registration
            <FiShield className="text-yellow-500" />
          </span>
        </div>
      </div>

      <p className="text-center text-sm leading-5 text-slate-500">
        By registering, you agree to our{' '}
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

export default RegisterForm;

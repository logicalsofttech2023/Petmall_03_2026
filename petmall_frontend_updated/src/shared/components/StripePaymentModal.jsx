import { useState, useMemo } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { FaTimes } from 'react-icons/fa';

function CheckoutForm({ amount, billing = {}, onSuccess, onError }) {
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const name = String(billing.name || '').trim();
  const email = String(billing.email || '').trim();
  const phone = String(billing.phone || '').trim();

  // Value hai -> Stripe se hide karo aur confirmPayment mein pass karo.
  // Value nahi hai -> Stripe khud puchega ('auto'), koi error nahi aayega.
  const fields = {
    billingDetails: {
      name: name ? 'never' : 'auto',
      email: email ? 'never' : 'auto',
      phone: phone ? 'never' : 'auto',
      address: {
        country: 'auto',
        postalCode: 'auto',
      },
    },
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    setLoading(true);
    setErrorMsg('');

    try {
      // Sirf wahi fields bhejo jo 'never' kiye hain
      const billing_details = {};
      if (name) billing_details.name = name;
      if (email) billing_details.email = email;
      if (phone) billing_details.phone = phone;

      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/payment-success`,
          ...(Object.keys(billing_details).length > 0 && {
            payment_method_data: { billing_details },
          }),
        },
        redirect: 'if_required',
      });

      if (error) {
        setErrorMsg(error.message || 'Payment failed');
        onError?.(error);
      } else if (paymentIntent?.status === 'succeeded') {
        onSuccess?.(paymentIntent);
      } else if (paymentIntent?.status === 'processing') {
        setErrorMsg('Payment is processing. Please wait.');
      }
    } catch (err) {
      console.error('❌ Stripe error:', err);
      setErrorMsg(err.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement
        options={{
          layout: {
            type: 'tabs',
            defaultCollapsed: false,
          },
          fields,
          wallets: {
            applePay: 'auto',
            googlePay: 'auto',
          },
        }}
      />

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3">
          <p className="text-red-600 text-sm font-medium">{errorMsg}</p>
        </div>
      )}

      <button
        type="submit"
        disabled={!stripe || loading}
        className="w-full bg-[#007AFF] hover:bg-[#0066DD] text-white py-3.5 rounded-lg font-semibold text-[15px] transition-all disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 active:scale-[0.99]"
      >
        {loading ? (
          <>
            <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
            <span>Processing...</span>
          </>
        ) : (
          <>
            <span>Pay ${Number(amount).toFixed(2)}</span>
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </>
        )}
      </button>
    </form>
  );
}

export default function StripePaymentModal({
   isOpen,
  clientSecret,
  amount,
  billingName = '',
  billingEmail = '',
  billingPhone = '',
  onSuccess,
  onError,
  onClose,
}) {

  const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY);
  const options = useMemo(() => {
    if (!clientSecret) return {};
    return {
      clientSecret,
      appearance: {
        theme: 'stripe',
        variables: {
          colorPrimary: '#007AFF',
          colorBackground: '#ffffff',
          colorText: '#000000',
          colorTextSecondary: '#6b7280',
          colorDanger: '#ef4444',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          fontSizeBase: '15px',
          spacingUnit: '4px',
          borderRadius: '8px',
        },
        rules: {
          '.Input': {
            border: '1px solid #d1d5db',
            boxShadow: 'none',
            padding: '12px 14px',
            fontSize: '15px',
            backgroundColor: '#ffffff',
            transition: 'border-color 0.15s',
          },
          '.Input:focus': {
            border: '1px solid #007AFF',
            boxShadow: '0 0 0 1px #007AFF',
            outline: 'none',
          },
          '.Input--invalid': {
            border: '1px solid #ef4444',
            boxShadow: 'none',
          },
          '.Label': {
            fontWeight: '400',
            fontSize: '15px',
            color: '#6b7280',
            marginBottom: '4px',
          },
          '.Tab': {
            border: '1px solid #d1d5db',
            padding: '10px',
            fontSize: '14px',
            fontWeight: '500',
            borderRadius: '8px',
            backgroundColor: '#ffffff',
          },
          '.Tab--selected': {
            border: '1px solid #007AFF',
            backgroundColor: '#ffffff',
            fontWeight: '600',
          },
          '.TabIcon--selected': {
            fill: '#007AFF',
          },
          '.TabLabel--selected': {
            color: '#000000',
          },
          '.Block': {
            backgroundColor: '#ffffff',
            border: '1px solid #e5e7eb',
            borderRadius: '8px',
          },
        },
      },
    };
  }, [clientSecret]);

  if (!isOpen) return null;

  if (!stripePromise || !clientSecret) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-2xl p-6 max-w-md w-full text-center shadow-xl">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Payment Failed</h3>
          <p className="text-sm text-gray-500 mb-6">
            Could not initialize payment. Please try again.
          </p>
          <button
            onClick={onClose}
            className="w-full bg-[#007AFF] hover:bg-[#0066DD] text-white py-3 rounded-lg font-semibold text-[15px] transition"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
      <div className="bg-white rounded-t-[20px] sm:rounded-[20px] w-full sm:max-w-md shadow-2xl overflow-hidden animate-slide-up max-h-[95vh] flex flex-col">
        <div className="relative px-5 pt-4 pb-5 flex-shrink-0">
          <button
            onClick={onClose}
            className="absolute top-3 left-4 w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-600 transition"
            aria-label="Close"
          >
            <FaTimes className="text-base" />
          </button>

          <h2 className="text-[22px] font-bold text-gray-900 mt-6 leading-tight">
            Add your payment information
          </h2>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-5 bg-white">
          <Elements stripe={stripePromise} options={options}>
            <CheckoutForm
              amount={amount}
              billing={{ name: billingName, email: billingEmail, phone: billingPhone }}
              onSuccess={onSuccess}
              onError={onError}
            />
          </Elements>
        </div>

        <div className="flex justify-center py-2 flex-shrink-0">
          <div className="w-32 h-1 bg-gray-300 rounded-full"></div>
        </div>
      </div>
    </div>
  );
}
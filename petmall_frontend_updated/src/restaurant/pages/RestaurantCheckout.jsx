import { useState, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  FiArrowLeft,
  FiCalendar,
  FiCheck,
  FiCheckCircle,
  FiChevronRight,
  FiClock,
  FiCreditCard,
  FiInfo,
  FiLock,
  FiMapPin,
  FiShoppingBag,
  FiTag,
  FiTruck,
  FiX,
  FiAlertCircle,
} from 'react-icons/fi';
import { FaUtensils } from 'react-icons/fa';
import {
  MdShoppingCart,
  MdDiscount,
  MdLocalOffer,
  MdCardGiftcard,
  MdAccountBalanceWallet,
  MdLocalShipping,
  MdReceiptLong,
} from 'react-icons/md';

import { IMAGE_BASE_URL, new_payment_process, get_wallet_history } from '@/user/api/userApi';
import StripePaymentModal from '@/shared/components/StripePaymentModal';
import { getUserLocation } from '@/shared/utils/location';
import { getUserId } from '@/shared/utils/auth';
import { pickCartItems, pickCartTotals } from '../utils/mappers';
import { getActiveRestaurant } from '../utils/session';
import VegMark from '../components/VegMark';
import QtyStepper from '../components/detail/QtyStepper';
import {
  RESTAURANT_CATEGORY_ID,
  applyRestaurantCoupon,
  removeRestaurantCoupon,
  getRestaurantCouponCodes,
  getRestaurantCart,
  placeRestaurantOrder,
  addRestaurantToCart,
} from '../api/restaurantApi';
import { playSuccessSound, primeSuccessSound, stopSuccessSound } from '../utils/sound';
import '../restaurant.css';

/* ───────────────────────── theme (CreateBookingPage jaisa) ───────────────────────── */
const NAVY = '#0a0a0a';
const ACCENT = '#FC8019'; // restaurant orange

const FONT = { fontFamily: 'Inter, "Segoe UI", Roboto, Arial, sans-serif' };
const API_URL = import.meta.env.VITE_API_BASE_URL;

const PRIMARY_BTN =
  'bg-gradient-to-r from-[#FC8019] to-[#ff9a3c] hover:brightness-105 text-white shadow-[0_10px_24px_-6px_rgba(252,128,25,0.55)]';

/* ───────────────────────── logging ───────────────────────── */
const log = () => {};
const logErr = (...args) => console.error('[RestaurantCheckout]', ...args);

/* ───────────────────────── helpers ───────────────────────── */
const toNum = (val) => {
  if (val === null || val === undefined || val === '') return 0;
  const n = parseFloat(String(val).replace(/[^0-9.-]/g, ''));
  return isNaN(n) ? 0 : n;
};

const money = (n) => {
  const v = Number(n) || 0;
  return `$${v.toLocaleString('en-IN', {
    minimumFractionDigits: Number.isInteger(v) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
};

const isTrue = (v) => v === true || v === 'true' || v === 1 || v === '1';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pad = (n) => String(n).padStart(2, '0');

// Local-time YYYY-MM-DD (toISOString IST me din pichhe kar deta hai)
const toApiDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseApiDate = (s) => {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, m - 1, d);
};
const formatDate = (d) => `${pad(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
const formatSlotDate = (apiDate) => {
  if (!apiDate) return '';
  const d = parseApiDate(apiDate);
  return isNaN(d.getTime()) ? apiDate : `${DAYS[d.getDay()]}, ${formatDate(d)}`;
};

// coupon API dates "DD-MM-YYYY" bhejta hai (new Date() isse parse nahi karta)
const parseCouponDate = (s) => {
  if (!s) return null;
  const m = String(s).match(/^(\d{2})-(\d{2})-(\d{4})/);
  const d = m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : new Date(s);
  return isNaN(d.getTime()) ? null : d;
};

const buildImageCandidates = (src) => {
  const out = [];
  (Array.isArray(src) ? src : [src]).forEach((img) => {
    if (!img || typeof img !== 'string') return;
    if (/^(https?:|data:)/i.test(img)) {
      out.push(img);
      return;
    }
    const clean = img.replace(/^\/+/, '');
    [API_URL, IMAGE_BASE_URL].filter(Boolean).forEach((b) => {
      const base = String(b).replace(/\/+$/, '');
      if (clean.startsWith('assets/')) out.push(`${base}/${clean}`);
      else {
        out.push(`${base}/assets/images/${clean}`);
        out.push(`${base}/${clean}`);
      }
    });
  });
  return [...new Set(out)];
};

// "HH:MM" (24h, <input type=time>) -> "04:27 PM"
const to12h = (hhmm) => {
  const m = String(hhmm || '').match(/^(\d{1,2}):(\d{2})/);
  if (!m) return '';
  const h = Number(m[1]);
  return `${pad(h % 12 || 12)}:${m[2]} ${h >= 12 ? 'PM' : 'AM'}`;
};

// abhi se ~30 min baad ka time (pickup ka default), "HH:MM"
const nowHHMM = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const defaultPickupTime = () => {
  const d = new Date(Date.now() + 30 * 60 * 1000);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const pickValue = (...vals) => {
  for (const v of vals) {
    if (v !== undefined && v !== null && String(v).trim() !== '') return v;
  }
  return null;
};

const ORDER_TYPES = [
  { id: 'delivery', label: 'Delivery', desc: 'To your door', apiLabel: 'Delivery', icon: FiTruck },
  {
    id: 'pickup',
    label: 'Pickup',
    desc: 'From restaurant',
    apiLabel: 'Pickup',
    icon: FiShoppingBag,
  },
  { id: 'dine_in', label: 'Dine In', desc: 'At restaurant', apiLabel: 'Dine In', icon: FaUtensils },
];

/* ───────────────────────── small components ───────────────────────── */
const SmartImg = ({ src, alt, className, iconClass = 'text-2xl' }) => {
  const candidates = buildImageCandidates(src);
  const key = candidates.join('|');
  const [failed, setFailed] = useState({ key: '', count: 0 });
  const i = failed.key === key ? failed.count : 0;

  if (!candidates.length || i >= candidates.length) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#fff3e8] to-[#ffe9d6]">
        <FaUtensils className={iconClass} style={{ color: ACCENT }} />
      </div>
    );
  }
  return (
    <img
      src={candidates[i]}
      alt={alt}
      className={className}
      onError={() => setFailed({ key, count: i + 1 })}
    />
  );
};

const Spinner = ({ className = 'h-5 w-5' }) => (
  <div
    className={`animate-spin rounded-full border-2 border-gray-200 ${className}`}
    style={{ borderTopColor: ACCENT }}
  />
);

const HeroStat = ({ icon: Icon, label, value, accent }) => (
  <div className="flex min-w-0 items-center gap-3 px-4 py-3">
    <span
      className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl text-[17px] ${accent ? 'bg-gradient-to-br from-[#FC8019] to-[#ff9a3c] text-white shadow-md' : 'bg-[#fff3e8] text-[#FC8019]'}`}
    >
      <Icon />
    </span>
    <div className="min-w-0">
      <p
        className={`truncate text-[15px] font-black ${accent ? 'text-[#FC8019]' : 'text-[#0a0a0a]'}`}
      >
        {value}
      </p>
      <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#8a8a8a]">{label}</p>
    </div>
  </div>
);

/** Section heading with orange bar (same as menu categories on the detail page) */
const SectionTitle = ({ title, badge }) => (
  <div className="mb-4 flex items-center gap-3 px-1">
    <span className="h-7 w-1.5 rounded-full bg-gradient-to-b from-[#FC8019] to-[#7c2d12]" />
    <h2 className="text-[18px] font-black tracking-tight text-[#0a0a0a] sm:text-[21px]">{title}</h2>
    {badge && (
      <span className="rounded-full bg-gradient-to-r from-[#FC8019] to-[#ff9a3c] px-2.5 py-0.5 text-[11px] font-black text-white shadow-sm">
        {badge}
      </span>
    )}
    <div className="h-px flex-1 bg-gradient-to-r from-[#f3d9c2] to-transparent" />
  </div>
);

const Sheet = ({ onClose, children, maxW = 'sm:max-w-md' }) => (
  <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
    <div
      onClick={onClose}
      className="absolute inset-0 bg-[#0a0a0a]/60 backdrop-blur-sm animate-fade-in"
    />
    <div
      className={`relative w-full ${maxW} bg-white rounded-t-3xl sm:rounded-3xl overflow-hidden animate-slide-up max-h-[90vh] flex flex-col shadow-2xl`}
    >
      {children}
    </div>
  </div>
);

const SheetHeader = ({ title, sub, onClose }) => (
  <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
    <div>
      <h3 className="text-lg font-extrabold" style={{ color: NAVY }}>
        {title}
      </h3>
      {sub && <p className="text-xs text-gray-500 mt-0.5">{sub}</p>}
    </div>
    <button
      onClick={onClose}
      aria-label="Close"
      className="w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-700"
    >
      <FiX />
    </button>
  </div>
);

const Row = ({ label, value, tone, onLabelClick }) => (
  <div
    className={`flex justify-between gap-3 ${
      tone === 'green' ? 'text-[#07794c]' : tone === 'purple' ? 'text-[#FC8019]' : 'text-gray-600'
    }`}
  >
    <span
      onClick={onLabelClick}
      className={onLabelClick ? 'border-b border-dashed border-gray-400 cursor-pointer' : ''}
    >
      {label}
    </span>
    <span className={`font-semibold ${tone ? '' : 'text-[#0a0a0a]'}`}>{value}</span>
  </div>
);

/** Bill row: round icon bubble, label (+ optional sub text), value */
const SummaryRow = ({ icon: Icon, label, sub, value, valueClass = 'text-[#0a0a0a]', onClick }) => (
  <div className="flex items-start gap-3">
    <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[#FFF3E8] text-[#0a0a0a]">
      <Icon className="text-[19px]" />
    </span>
    <div className="flex min-w-0 flex-1 items-start justify-between gap-3 pt-2">
      <div className="min-w-0">
        <span
          onClick={onClick}
          className={`text-[15px] text-gray-800 ${onClick ? 'cursor-pointer border-b border-dashed border-gray-400' : ''}`}
        >
          {label}
        </span>
        {sub && <p className="mt-0.5 text-xs text-gray-500">{sub}</p>}
      </div>
      <span className={`whitespace-nowrap text-[15px] font-semibold ${valueClass}`}>{value}</span>
    </div>
  </div>
);

const Banner = ({ tone, icon, children }) => {
  const styles = {
    green: 'bg-[#edf7f2] border-[#cfe9dc] text-[#07794c]',
    red: 'bg-[#fdf3f2] border-[#f9d9d7] text-[#b32306]',
    gray: 'bg-gray-50 border-gray-200 text-gray-700',
  };
  return (
    <div
      className={`flex items-center gap-2 border rounded-2xl p-3 text-sm font-medium ${styles[tone]}`}
    >
      {icon}
      <span>{children}</span>
    </div>
  );
};

const CONFETTI_COLORS = ['#FC8019', '#FFC20E', '#22C55E', '#38BDF8', '#F472B6', '#FB923C'];

const OrderSuccess = ({ restaurantName }) => {
  const [confetti] = useState(() =>
    Array.from({ length: 28 }, (_, i) => ({
      id: i,
      left: 10 + Math.random() * 80,
      delay: 0.55 + Math.random() * 0.35,
      duration: 1.2 + Math.random() * 0.9,
      drift: (Math.random() - 0.5) * 160,
      size: 5 + Math.random() * 6,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      round: i % 2 === 0,
    })),
  );

  // Order placed -> success sound (audio was unlocked on the Pay click)
  useEffect(() => {
    const t = setTimeout(playSuccessSound, 300);
    return () => {
      clearTimeout(t);
      stopSuccessSound();
    };
  }, []);

  return (
    <div className="relative text-center px-6 pt-10 pb-6 overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56">
        {confetti.map((c) => (
          <span
            key={c.id}
            className="bk-confetti absolute top-16"
            style={{
              left: `${c.left}%`,
              width: c.size,
              height: c.size,
              background: c.color,
              borderRadius: c.round ? '9999px' : '2px',
              animationDelay: `${c.delay}s`,
              animationDuration: `${c.duration}s`,
              '--drift': `${c.drift}px`,
            }}
          />
        ))}
      </div>

      <div className="relative mx-auto w-24 h-24">
        <span className="bk-ring absolute inset-0 rounded-full bg-[#22C55E]/30" />
        <div className="bk-pop relative w-24 h-24 rounded-full bg-gradient-to-br from-[#34D058] to-[#16A34A] flex items-center justify-center shadow-[0_10px_30px_rgba(34,197,94,0.45)]">
          <svg viewBox="0 0 52 52" className="w-12 h-12" fill="none">
            <path
              className="bk-check"
              d="M14 27 l8 8 l16 -18"
              stroke="#fff"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>

      <h2
        className="bk-fade mt-6 text-2xl font-extrabold"
        style={{ color: NAVY, animationDelay: '0.7s' }}
      >
        Thanks, your order has been placed
      </h2>
      <p className="bk-fade mt-1.5 text-sm text-gray-500" style={{ animationDelay: '0.85s' }}>
        Please check your email for receipt and order details.
      </p>

      {restaurantName && (
        <p className="bk-fade mt-3 text-sm text-gray-600" style={{ animationDelay: '1s' }}>
          Your order is with{' '}
          <span className="font-bold" style={{ color: NAVY }}>
            {restaurantName}
          </span>
        </p>
      )}
    </div>
  );
};

/* ───────────────────────── page ───────────────────────── */
function RestaurantCheckout() {
  const location = useLocation();
  const navigate = useNavigate();
  const userId = useMemo(() => getUserId(), []);

  const checkoutData = useMemo(
    () =>
      location.state || {
        cartItems: [],
        savings: 0,
        deliveryFee: 0,
        addresses: [],
      },
    [location.state],
  );

  const {
    restaurant: stateRestaurant,
    savings = 0,
    deliveryFee: stateDeliveryFee = 0,
    addresses: incomingAddresses = [],
  } = checkoutData;
  const restaurant = useMemo(
    () => (stateRestaurant?.id ? stateRestaurant : getActiveRestaurant() || {}),
    [stateRestaurant],
  );

  const [cartVendorId, setCartVendorId] = useState('');
  const stateVendorId = useMemo(() => {
    const raw = pickValue(
      restaurant?.id,
      restaurant?.vendor_id,
      restaurant?.vendorId,
      restaurant?._id,
    );
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? String(num) : null;
  }, [restaurant]);
  // Cart lines carry vendor_id too, so a refresh without router state still works
  const vendorId = stateVendorId || cartVendorId || null;

  /* ── cart (totals sab restaurant_get_cart API se) ── */
  const [apiTotals, setApiTotals] = useState(null);
  const [cartRefresh, setCartRefresh] = useState(0); // coupon apply/remove ke baad cart dobara fetch
  const [cartItems, setCartItems] = useState(checkoutData?.cartItems || []);
  const [cartLoading, setCartLoading] = useState(!!userId);
  const [cartLoaded, setCartLoaded] = useState(false);

  const subtotal = apiTotals?.subtotal ?? 0;
  const gst = apiTotals?.gst ?? 0;
  const platformFee = apiTotals?.platformFee ?? 0;
  const deliveryFee = apiTotals?.deliveryFee ?? stateDeliveryFee;
  const finalTotal = apiTotals?.total ?? 0;

  /* ── order details ── */
  // Order ka address_id localStorage (userLocation_v2) se aata hai; delivery me address UI nahi dikhta.
  const orderAddressId = useMemo(() => {
    const id = getUserLocation()?.address_id;
    if (id) return String(id);
    const first = Array.isArray(incomingAddresses) ? incomingAddresses[0] : null;
    return first?.id ? String(first.id) : '';
  }, [incomingAddresses]);
  const [bookingType, setBookingType] = useState('delivery');
  const [deliveryTime, setDeliveryTime] = useState(''); // restaurant_get_cart: min-max + type

  const [pickupTime, setPickupTime] = useState(defaultPickupTime); // "HH:MM"

  const pickupTimeRef = useRef(null);
  const dineInDate = useMemo(() => toApiDate(new Date()), []);
  const [dineInTime, setDineInTime] = useState(''); // "HH:MM"
  const [dineInGuests, setDineInGuests] = useState(0); // 0 = not selected
  const [dineInNote, setDineInNote] = useState('');
  const [guestOpen, setGuestOpen] = useState(false);
  const dineTimeRef = useRef(null);

  const [showWalletModal, setShowWalletModal] = useState(false);
  const [useWallet, setUseWallet] = useState(false);
  const [walletBalance, setWalletBalance] = useState(0);
  const [walletHistory, setWalletHistory] = useState([]);
  const [loadingWalletHistory, setLoadingWalletHistory] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [showStripeModal, setShowStripeModal] = useState(false);
  const [stripeClientSecret, setStripeClientSecret] = useState('');

  /* ── coupons ── */
  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [couponApplying, setCouponApplying] = useState(false);
  const [showOfferModal, setShowOfferModal] = useState(false);
  const [showBreakup, setShowBreakup] = useState(false);

  /* ── order ── */
  const [placingOrder, setPlacingOrder] = useState(false);
  const [placedOrder, setPlacedOrder] = useState(null);
  const [popup, setPopup] = useState({ show: false, type: 'error', title: '', message: '' });
  const notify = (type, title, message) => setPopup({ show: true, type, title, message });

  const orderBookingType = ORDER_TYPES.find((t) => t.id === bookingType)?.apiLabel || 'Delivery';
  const isDelivery = bookingType === 'delivery';

  /* ── restaurant_get_cart ── */
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    (async () => {
      setCartLoading(true);
      try {
        const res = await getRestaurantCart({ user_id: String(userId), orderBookingType });
        if (cancelled) return;
        log('restaurant_get_cart response', res);
        const apiT = pickCartTotals(res);
        if (apiT) setApiTotals(apiT);

        const minT = res?.minimum_delivery_time;
        const maxT = res?.maximum_delivery_time;
        if (minT || maxT) {
          const unit = res?.delivery_time_type || 'min';
          setDeliveryTime(minT && maxT ? `${minT}-${maxT} ${unit}` : `${minT || maxT} ${unit}`);
        }

        const list = pickCartItems(res);
        const vid =
          res?.vendor_id || res?.data?.vendor_id || list.find((l) => l.vendorId)?.vendorId;
        if (vid) setCartVendorId(String(vid));
        setCartItems(list);
      } catch (err) {
        logErr('restaurant_get_cart error:', err);
      } finally {
        if (!cancelled) {
          setCartLoading(false);
          setCartLoaded(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userId, orderBookingType, cartRefresh]);

  /* ── restaurant_get_coupon_codes ── */
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    (async () => {
      try {
        const res = await getRestaurantCouponCodes({ userid: String(userId) });
        if (cancelled) return;
        log('restaurant_get_coupon_codes response', res);

        const list = isTrue(res?.result) && Array.isArray(res?.data) ? res.data : [];
        const normalised = list
          .map((c) => ({
            id: String(c.id || c.coupon_id || ''),
            code: c.code || c.coupon_code || '',
            title: c.title || '',
            description: c.description || '',
            priceLabel: c.cupon_price || '',
            minAmount: toNum(c.min_amount),
            expiredAt: c.expired_at || '',
            isApplied: String(c.is_applied) === 'true',
          }))
          .filter((c) => c.id && c.code);

        setAvailableCoupons(normalised);

        // backend ke hisaab se jo coupon already applied hai use sync karo
        const applied = normalised.find((c) => c.isApplied);
        if (applied) {
          setAppliedCoupon((prev) =>
            prev?.id === applied.id
              ? prev
              : { id: applied.id, code: applied.code, title: applied.title },
          );
        }
      } catch (err) {
        logErr('restaurant_get_coupon_codes error:', err);
        if (!cancelled) setAvailableCoupons([]);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userId, cartRefresh]);
  useEffect(() => {
    if (!showWalletModal || !userId) return;
    (async () => {
      setLoadingWalletHistory(true);
      try {
        const res = await get_wallet_history({ user_id: userId });
        if (res?.wallet_amount !== undefined) setWalletBalance(toNum(res.wallet_amount));
        const list = res?.data || res?.history || res?.wallet_history || [];
        setWalletHistory(isTrue(res?.result) && Array.isArray(list) ? list : []);
      } catch (err) {
        logErr('Wallet history error:', err);
        setWalletHistory([]);
      } finally {
        setLoadingWalletHistory(false);
      }
    })();
  }, [showWalletModal, userId]);
  /* ── coupon actions ── */
  // target: coupon object (list se) ya typed code string
  const applyCoupon = async (target) => {
    if (couponApplying) return;
    setCouponError('');

    const isTyped = typeof target === 'string';
    const key = isTyped ? target.trim() : target.id;
    if (!key) return setCouponError('Please enter a coupon code');

    const listed = isTyped
      ? availableCoupons.find((c) => c.code.toUpperCase() === key.toUpperCase())
      : target;

    if (listed && subtotal < listed.minAmount) {
      return setCouponError(`Minimum order ${money(listed.minAmount)} required`);
    }
    if (listed && appliedCoupon?.id === listed.id) {
      return setCouponError('Coupon already applied');
    }

    setCouponApplying(true);
    try {
      log('retaurant_apply_coupon request', { coupon_code_id: listed?.id || key });
      const res = await applyRestaurantCoupon({
        userid: String(userId),
        coupon_code_id: String(listed?.id || key),
      });
      log('retaurant_apply_coupon response', res);

      if (isTrue(res?.result)) {
        const saved = toNum(res?.data?.discount ?? res?.discount);
        setAppliedCoupon({
          id: String(res?.data?.coupon_id || listed?.id || key),
          code: res?.data?.coupon_code || listed?.code || key.toUpperCase(),
          title: listed?.title || '',
          appliedDiscount: saved,
        });
        setCouponCode('');
        setShowOfferModal(false);
        setCartRefresh((n) => n + 1);
        notify('success', 'Coupon Applied', `You saved ${money(saved)} on this order`);
      } else {
        setCouponError(res?.msg || res?.message || 'Failed to apply coupon');
      }
    } catch (err) {
      logErr('retaurant_apply_coupon error:', err);
      setCouponError('Something went wrong. Try again.');
    } finally {
      setCouponApplying(false);
    }
  };

  /* ── item quantity (backend sets ABSOLUTE qty, 0 = remove) ── */
  const [qtyPendingId, setQtyPendingId] = useState(null);
  const changeItemQty = async (item, qty) => {
    if (qtyPendingId) return;
    const vid = item.vendorId || vendorId;
    if (!vid) return notify('error', 'Restaurant Missing', 'Please go back to the restaurant and retry.');
    setQtyPendingId(item.id);
    try {
      const res = await addRestaurantToCart({
        user_id: userId,
        vendor_id: vid,
        item_id: item.id,
        quantity: Math.max(0, qty),
        addons: item.addonIds || [],
      });
      if (isTrue(res?.result) || res?.status === true) {
        // instant UI, then totals/coupons fresh from API
        setCartItems((prev) =>
          qty > 0 ? prev.map((x) => (x.id === item.id ? { ...x, qty } : x)) : prev.filter((x) => x.id !== item.id),
        );
        setCartRefresh((n) => n + 1);
      } else {
        notify('error', 'Cart Update Failed', res?.msg || 'Could not update quantity. Please try again.');
      }
    } catch (err) {
      logErr('qty update error:', err);
      notify('error', 'Cart Update Failed', 'Something went wrong. Please try again.');
    } finally {
      setQtyPendingId(null);
    }
  };

  const handleApplyTyped = () => {
    const typed = couponCode.trim();
    if (!typed) return setCouponError('Please enter a coupon code');
    applyCoupon(typed);
  };

  const handleRemoveCoupon = async () => {
    if (couponApplying) return;
    setCouponError('');
    setCouponApplying(true);
    try {
      const res = await removeRestaurantCoupon({ userid: String(userId) });
      log('restaurant_remove_coupon response', res);
      if (isTrue(res?.result)) {
        setAppliedCoupon(null);
        setCouponCode('');
        setCartRefresh((n) => n + 1);
        notify('success', 'Coupon Removed', 'Coupon has been removed from your order.');
      } else {
        setCouponError(res?.msg || res?.message || 'Failed to remove coupon');
      }
    } catch (err) {
      logErr('restaurant_remove_coupon error:', err);
      setCouponError('Something went wrong. Try again.');
    } finally {
      setCouponApplying(false);
    }
  };

  /* ── totals ── */
  // To Pay = API ka price_final (coupon discount backend already lagata hai)
  const couponDiscount = appliedCoupon
    ? toNum(apiTotals?.discount ?? appliedCoupon.appliedDiscount)
    : 0;
  const totalSavings = savings + couponDiscount;
  const itemCount = cartItems.reduce((acc, item) => acc + item.qty, 0);
  const hasCart = cartItems.length > 0;
  const walletUsed = useWallet ? Math.min(walletBalance, finalTotal) : 0;
  const payable = Math.max(0, finalTotal - walletUsed);
  const detailsDone = isDelivery
    ? true
    : bookingType === 'pickup'
      ? !!pickupTime
      : !!dineInTime && dineInGuests > 0;

  const canOrder = hasCart && detailsDone && !cartLoading && !placingOrder && finalTotal > 0;

  const timeSlotValue =
    bookingType === 'pickup'
      ? to12h(pickupTime)
      : bookingType === 'dine_in'
        ? `${dineInDate} ${to12h(dineInTime)}`
        : '';

  /* ── restaurant_order_place ── */
  const validateOrder = () => {
    const fail = (type, title, msg) => {
      notify(type, title, msg);
      return false;
    };
    if (!vendorId)
      return fail(
        'error',
        'Restaurant Missing',
        'Restaurant information missing. Please go back and retry.',
      );
    if (!userId) return fail('warning', 'Login Required', 'Please login to place an order.');
    if (!hasCart) return fail('warning', 'Cart Empty', 'Your cart is empty.');
    if (bookingType === 'pickup') {
      if (!pickupTime)
        return fail('warning', 'Pickup Time Required', 'Please select your pickup time.');
      if (pickupTime < nowHHMM())
        return fail('warning', 'Invalid Time', 'Pickup time cannot be in the past.');
    }
    if (bookingType === 'dine_in') {
      if (!dineInTime) return fail('warning', 'Time Required', 'Please select your dine-in time.');
      if (dineInTime < nowHHMM())
        return fail('warning', 'Invalid Time', 'Dine-in time cannot be in the past.');
      if (!dineInGuests)
        return fail('warning', 'Guests Required', 'Please select number of guests.');
    }
    if (!orderAddressId)
      return fail(
        'warning',
        'Address Required',
        'Please select your location/address before placing the order.',
      );
    return true;
  };

  const handleProceed = () => {
    primeSuccessSound();
    if (validateOrder()) setShowWalletModal(true);
  };

  const closeStripe = () => {
    setShowStripeModal(false);
    setStripeClientSecret('');
  };

  const placeOrder = async (paymentDetails = {}) => {
    const amount = Number(finalTotal);
    const txnId = payable <= 0 ? 'Wallet' : String(paymentDetails.transactionId || '');
    if (!txnId)
      return notify(
        'error',
        'Payment Error',
        'Payment reference is missing. Please contact support.',
      );
    const walletType = walletUsed > 0 ? (payable > 0 ? 'wallet+stripe' : 'wallet') : 'stripe';

    const payload = {
      user_id: String(userId),
      vendor_id: String(vendorId),
      address_id: String(orderAddressId),
      finalamount: String(amount),
      payamount: String(payable),
      wallet_type: walletType,
      cat_id: RESTAURANT_CATEGORY_ID,
      transaction_id: txnId,
      payment_type: walletType.toUpperCase(),
      item_id: cartItems.map((i) => i.id).join(','),
      quantity: cartItems.map((i) => i.qty).join(','),
      orderBookingType,
      time_slot: timeSlotValue,
      table_note: bookingType === 'dine_in' ? dineInNote : '',
      guests: bookingType === 'dine_in' ? dineInGuests : '',
      delivery_charge: isDelivery ? deliveryFee : '',
    };

    log('restaurant_order_place payload', payload);
    setPlacingOrder(true);
    try {
      const res = await placeRestaurantOrder(payload);
      log('restaurant_order_place response', res);

      if (!isTrue(res?.result) && res?.status !== true) {
        return notify(
          'error',
          'Order Failed',
          res?.msg || res?.message || 'Order placement failed. Please try again.',
        );
      }

      setPlacedOrder({
        orderNumber: res?.order_number || res?.order_id || res?.data?.order_id || '',
        otp: res?.otp || '',
        restaurantName: restaurant?.name || 'Restaurant',
        items: [...cartItems],
        bookingType,
        deliveryTime: isDelivery ? deliveryTime : '',
        pickupTime: bookingType === 'pickup' ? to12h(pickupTime) : '',
        dineInDate: bookingType === 'dine_in' ? dineInDate : '',
        dineInTime: bookingType === 'dine_in' ? to12h(dineInTime) : '',
        dineInGuests: bookingType === 'dine_in' ? dineInGuests : 0,
        dineInNote: bookingType === 'dine_in' ? dineInNote : '',
        subtotal,
        gst,
        taxLabel: apiTotals?.taxLabel || 'Tax',
        showTax: apiTotals?.gst != null,
        platformFee,
        deliveryFee: isDelivery ? deliveryFee : 0,
        savings,
        couponCode: appliedCoupon?.code || '',
        couponDiscount,
        totalPaid: toNum(res?.total_amount) || amount,
        walletUsed: toNum(res?.wallet_used),
        stripePaid: toNum(res?.gateway_amount),
      });
    } catch (err) {
      logErr('restaurant_order_place error:', err);
      notify('error', 'Order Failed', 'Something went wrong. Please try again.');
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleStripePayment = async () => {
    primeSuccessSound();
    setPaymentLoading(true);
    try {
      if (payable <= 0) {
        setShowWalletModal(false);
        await placeOrder();
        return;
      }
      const amountInCents = Math.round(payable * 100);
      if (amountInCents < 50)
        return notify('warning', 'Amount Too Low', 'Minimum $0.50 required for card payment.');

      const res = await new_payment_process({
        userid: userId,
        amount: amountInCents,
        currency: 'usd',
      });
      log('new_payment_process response', res);
      if (res?.status !== 'success')
        return notify('error', 'Payment Failed', res?.message || res?.msg || 'Payment failed.');
      if (!res?.paymentIntent)
        return notify(
          'error',
          'Payment Error',
          'Payment could not be initialized. Please try again.',
        );

      setStripeClientSecret(res.paymentIntent);
      setShowWalletModal(false);
      setShowStripeModal(true);
    } catch (err) {
      logErr('Payment error:', err);
      notify('error', 'Something Went Wrong', 'Payment could not be completed. Try again.');
    } finally {
      setPaymentLoading(false);
    }
  };
  /* ───────────── screens ───────────── */
  if (placedOrder) {
    const o = placedOrder;
    const typeLabel = ORDER_TYPES.find((t) => t.id === o.bookingType)?.label || '';
    return (
      <div className="bg-gray-50/50 pb-12 lg:pb-6" style={FONT}>
        <div className="px-4 pt-4 sm:px-6 lg:px-10">
          <div className="fade-in-up w-full overflow-hidden rounded-[28px] border border-white bg-white shadow-[0_24px_60px_-16px_rgba(0,0,0,0.22)]">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#1c1917] via-[#7c2d12] to-[#FC8019]" />
            <div className="grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-center">
              <div className="lg:border-r lg:border-[#f3e6da]">
                <OrderSuccess restaurantName={o.restaurantName} />
              </div>

              <div className="space-y-5 p-5 sm:p-7">
                {(o.orderNumber || o.otp) && (
                  <div className="grid grid-cols-2 gap-3">
                    {o.orderNumber && (
                      <div className="rounded-2xl bg-[#fff7f0] p-4 ring-1 ring-[#f3e6da]">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                          Order ID
                        </p>
                        <p
                          className="mt-1 break-all text-sm font-extrabold"
                          style={{ color: NAVY }}
                        >
                          {o.orderNumber}
                        </p>
                      </div>
                    )}
                    {o.otp && (
                      <div className="rounded-2xl bg-gradient-to-br from-[#FC8019] to-[#ff9a3c] p-4 text-white shadow-md">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">
                          Order OTP
                        </p>
                        <p className="mt-1 text-xl font-extrabold tracking-widest">{o.otp}</p>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {o.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 rounded-2xl border border-[#f1e4d8] p-3"
                    >
                      <div className="h-12 w-12 flex-shrink-0 overflow-hidden rounded-xl bg-gray-100">
                        <SmartImg
                          src={item.image}
                          alt={item.name}
                          className="h-full w-full object-cover"
                          iconClass="text-lg"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold" style={{ color: NAVY }}>
                          {item.name}
                        </p>
                        <p className="text-xs text-gray-500">Qty {item.qty}</p>
                      </div>
                      <span className="text-sm font-extrabold" style={{ color: NAVY }}>
                        {money(item.price * item.qty)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5 rounded-2xl bg-[#fff7f0] p-4 ring-1 ring-[#f3e6da]">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#FC8019]">
                      <FiCalendar /> {typeLabel}
                    </p>
                    {o.bookingType === 'pickup' && (
                      <p className="text-sm font-bold" style={{ color: NAVY }}>
                        Pickup at {o.pickupTime}
                      </p>
                    )}
                    {o.bookingType === 'dine_in' && (
                      <>
                        <p className="text-sm font-bold" style={{ color: NAVY }}>
                          {formatSlotDate(o.dineInDate)}
                        </p>
                        <p className="text-sm text-gray-600">
                          {o.dineInTime} · {o.dineInGuests} guest{o.dineInGuests > 1 ? 's' : ''}
                        </p>
                      </>
                    )}
                    {o.bookingType === 'delivery' && (
                      <p className="text-sm font-bold" style={{ color: NAVY }}>
                        {o.deliveryTime || 'Home delivery'}
                      </p>
                    )}
                    {o.dineInNote && (
                      <p className="text-xs italic text-gray-500">“{o.dineInNote}”</p>
                    )}
                  </div>

                  <div className="space-y-2 rounded-2xl border border-[#f1e4d8] p-4 text-sm">
                    <Row label="Item total" value={money(o.subtotal)} />
                    {o.showTax && <Row label={o.taxLabel} value={money(o.gst)} />}
                    {o.platformFee > 0 && <Row label="Platform fee" value={money(o.platformFee)} />}
                    {o.deliveryFee > 0 && <Row label="Delivery fee" value={money(o.deliveryFee)} />}
                    {o.couponDiscount > 0 && (
                      <Row
                        label={`Coupon (${o.couponCode})`}
                        value={`-${money(o.couponDiscount)}`}
                        tone="green"
                      />
                    )}
                    <div className="flex items-baseline justify-between border-t border-dashed border-gray-200 pt-2">
                      <span className="font-bold" style={{ color: NAVY }}>
                        Total paid
                      </span>
                      <span className="text-xl font-extrabold text-[#FC8019]">
                        {money(o.totalPaid)}
                      </span>
                    </div>
                  </div>
                </div>

                {o.savings + o.couponDiscount > 0 && (
                  <Banner tone="green" icon={<FiCheckCircle className="flex-shrink-0" />}>
                    You saved {money(o.savings + o.couponDiscount)} on this order
                  </Banner>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => navigate('/restaurant/categories')}
                    className={`${PRIMARY_BTN} btn-shine rounded-2xl py-3.5 text-sm font-black uppercase tracking-wide transition`}
                  >
                    Explore more
                  </button>
                  <button
                    onClick={() => navigate('/')}
                    className="rounded-2xl border border-gray-200 bg-white py-3.5 text-sm font-bold transition hover:border-[#FC8019] hover:text-[#FC8019]"
                    style={{ color: NAVY }}
                  >
                    Go to home
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
        <PageStyles />
      </div>
    );
  }

  if (!cartLoaded && cartLoading && !hasCart) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-gray-50/50" style={FONT}>
        <div className="text-center">
          <Spinner className="mx-auto h-10 w-10" />
          <p className="mt-4 text-sm text-gray-500">Loading your cart...</p>
        </div>
        <PageStyles />
      </div>
    );
  }

  if (!hasCart) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-gray-50/50 p-4" style={FONT}>
        <div className="w-full max-w-md rounded-3xl border border-dashed border-[#FC8019]/40 bg-white p-10 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FC8019]/10 text-[#FC8019]">
            <FaUtensils className="text-2xl" />
          </div>
          <h3 className="text-xl font-black" style={{ color: NAVY }}>
            Your cart is empty
          </h3>
          <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-gray-500">
            Add dishes from the restaurant menu before placing an order.
          </p>
          <button
            onClick={() => navigate(-1)}
            className={`${PRIMARY_BTN} mt-6 rounded-2xl px-7 py-3 text-sm font-bold transition`}
          >
            Browse menu
          </button>
        </div>
        <PageStyles />
      </div>
    );
  }

  const ctaLabel = (
    <>
      <span className="text-left leading-tight">
        <span className="block text-[11px] font-black uppercase tracking-wider text-white/80">
          {itemCount} item{itemCount === 1 ? '' : 's'} · To pay
        </span>
        <span className="block text-[18px] font-black">{money(finalTotal)}</span>
      </span>
      <span className="inline-flex items-center gap-1.5 text-[13px] font-black uppercase tracking-wide">
        {placingOrder ? (
          <>
            <Spinner className="h-4 w-4" /> Placing...
          </>
        ) : (
          <>
            Place order <FiChevronRight className="text-base" />
          </>
        )}
      </span>
    </>
  );
  const ctaClass = `btn-shine flex w-full items-center justify-between rounded-2xl px-5 py-3.5 text-white transition active:scale-[0.99] ${
    canOrder
      ? 'bg-gradient-to-r from-[#0f8a65] to-[#1ba672] shadow-[0_16px_40px_-8px_rgba(15,138,101,0.55)]'
      : 'cursor-not-allowed bg-gray-300 shadow-none'
  }`;

  const steps = [
    { label: 'Order type', done: true },
    { label: isDelivery ? 'Delivery' : 'Time', done: detailsDone },
    { label: 'Payment', done: false },
  ];

  const detailsTitle = isDelivery
    ? 'Delivery time'
    : bookingType === 'pickup'
      ? 'Pickup time'
      : 'Table reservation';

  const openPicker = (ref) => {
    try {
      ref.current?.showPicker();
    } catch {
      ref.current?.focus();
    }
  };

  const pickerBtn =
    'inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 px-5 py-3 text-sm font-extrabold transition active:scale-[0.98]';

  return (
    <div
      className="bg-gray-50/50 pb-28 lg:flex lg:h-[calc(100svh-82px)] lg:flex-col lg:overflow-hidden lg:pb-4"
      style={FONT}
    >
      {/* ═══ HEADER (compact, full width) ═══ */}
      <div className="flex-shrink-0 px-4 pt-4 sm:px-6 lg:px-10">
        <div className="fade-in-up relative overflow-hidden rounded-3xl border border-white bg-white shadow-[0_18px_50px_-20px_rgba(0,0,0,0.22)]">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#1c1917] via-[#7c2d12] to-[#FC8019]" />
          <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-[#FC8019]/10 blur-3xl" />

          <div className="relative flex flex-col gap-4 p-4 xl:flex-row xl:items-center xl:justify-between xl:gap-6">
            <div className="flex min-w-0 items-center gap-3 sm:gap-4">
              <button
                onClick={() => navigate(-1)}
                aria-label="Back to menu"
                className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[#fff3e8] text-[#FC8019] transition hover:bg-[#FC8019] hover:text-white active:scale-95"
              >
                <FiArrowLeft />
              </button>
              <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#FC8019] to-[#e8730f] shadow-md ring-2 ring-white">
                {restaurant.businessLogo || restaurant.image ? (
                  <SmartImg
                    src={restaurant.businessLogo || restaurant.image}
                    alt=""
                    className="h-full w-full bg-white object-cover"
                    iconClass="text-xl"
                  />
                ) : (
                  <FaUtensils className="text-xl text-white" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-[10.5px] font-black uppercase tracking-widest text-[#FC8019]">
                  Checkout
                </p>
                <h1
                  className="truncate text-[20px] font-black capitalize leading-tight tracking-tight sm:text-[24px]"
                  style={{ color: NAVY }}
                >
                  {restaurant.name || 'Confirm your order'}
                </h1>
                {(restaurant.location || restaurant.area) && (
                  <p className="flex items-center gap-1 text-[12px] font-medium text-[#6b6b6b]">
                    <FiMapPin className="flex-shrink-0 text-[#9a9a9a]" />
                    <span className="truncate">{restaurant.location || restaurant.area}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              {/* progress */}
              <div className="flex flex-wrap items-center gap-1.5">
                {steps.map((p, i) => (
                  <span key={p.label} className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-black ${
                        p.done
                          ? 'bg-gradient-to-r from-[#FC8019] to-[#ff9a3c] text-white shadow-[0_8px_20px_-6px_rgba(252,128,25,0.6)]'
                          : 'bg-white text-[#6b6b6b] ring-1 ring-[#e8e8e8]'
                      }`}
                    >
                      {p.done ? <FiCheck /> : <span className="text-[11px]">{i + 1}</span>}
                      {p.label}
                    </span>
                    {i < steps.length - 1 && (
                      <span className="hidden h-px w-4 bg-[#f3d9c2] sm:block" />
                    )}
                  </span>
                ))}
              </div>

              {/* stats */}
              <div className="grid grid-cols-3 divide-x divide-[#f3e6da] rounded-2xl border border-[#f3e6da] bg-gradient-to-r from-[#fffaf5] to-white">
                <HeroStat icon={FiShoppingBag} label="Items" value={`${itemCount}`} />
                <HeroStat
                  icon={isDelivery ? FiTruck : FiClock}
                  label={ORDER_TYPES.find((t) => t.id === bookingType)?.label || 'Order'}
                  value={
                    isDelivery
                      ? deliveryTime || (cartLoading ? '...' : '—')
                      : bookingType === 'pickup'
                        ? to12h(pickupTime) || 'Select'
                        : dineInTime
                          ? to12h(dineInTime)
                          : 'Select'
                  }
                />
                <HeroStat icon={FiCreditCard} label="To pay" value={money(finalTotal)} accent />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ═══ BODY ═══ */}
      {/* Desktop: 3 columns that fit the screen; a column scrolls inside only if it overflows */}
      <main className="mt-4 px-4 sm:px-6 lg:min-h-0 lg:flex-1 lg:px-10">
        <div className="grid grid-cols-1 gap-5 lg:h-full lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_440px]">
          {/* ── left: order type + time ── */}
          <div className="space-y-5 uc-scroll lg:h-full lg:min-h-0 lg:overflow-y-auto lg:pr-1">
            {/* order type */}
            <section>
              <SectionTitle title="How do you want your order?" />
              <div className="grid grid-cols-3 gap-3 sm:gap-4">
                {ORDER_TYPES.map((type) => {
                  const active = bookingType === type.id;
                  const Icon = type.icon;
                  return (
                    <button
                      key={type.id}
                      type="button"
                      onClick={() => setBookingType(type.id)}
                      aria-pressed={active}
                      className={`group relative flex flex-col items-center justify-center overflow-hidden rounded-3xl p-4 text-center transition duration-300 active:scale-[0.98] ${
                        active
                          ? 'bg-gradient-to-br from-[#1c1917] via-[#7c2d12] to-[#FC8019] text-white shadow-[0_20px_40px_-18px_rgba(252,128,25,0.7)]'
                          : 'border border-[#ececec] bg-white hover:-translate-y-0.5 hover:border-[#FC8019]/30 hover:shadow-[0_14px_36px_-10px_rgba(0,0,0,0.14)]'
                      }`}
                    >
                      <span
                        className={`mb-2 flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl text-lg ${
                          active
                            ? 'bg-white/20 text-white ring-2 ring-white/30'
                            : 'bg-[#fff3e8] text-[#FC8019]'
                        }`}
                      >
                        <Icon />
                      </span>
                      <span className="min-w-0">
                        <span
                          className={`block text-[13.5px] font-black sm:text-[15px] ${active ? 'text-white' : ''}`}
                          style={active ? undefined : { color: NAVY }}
                        >
                          {type.label}
                        </span>
                        <span
                          className={`mt-0.5 hidden text-[11.5px] sm:block lg:hidden xl:block ${active ? 'text-white/75' : 'text-gray-500'}`}
                        >
                          {type.desc}
                        </span>
                      </span>
                      {active && (
                        <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[11px] text-[#FC8019]">
                          <FiCheck />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* time / reservation */}
            <section>
              <SectionTitle title={detailsTitle} />
              <div className="rounded-3xl border border-[#ececec] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-5">
                {isDelivery && (
                  <div className="flex items-center gap-4">
                    <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-[#fff3e8] text-xl text-[#FC8019]">
                      <FiTruck />
                    </span>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#8a8a8a]">
                        Estimated delivery
                      </p>
                      <p className="text-[18px] font-black" style={{ color: NAVY }}>
                        {deliveryTime || (cartLoading ? 'Loading...' : '—')}
                      </p>
                    </div>
                  </div>
                )}

                {bookingType === 'pickup' && (
                  <div className="grid gap-3 sm:grid-cols-[1fr_240px] sm:items-center">
                    <div>
                      <p className="text-sm font-bold" style={{ color: NAVY }}>
                        When will you pick it up?
                      </p>
                      <p className="text-xs text-gray-500">Choose a time later than now.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openPicker(pickupTimeRef)}
                      className={`${pickerBtn} ${pickupTime ? 'border-[#FC8019] bg-[#fff7f0] text-[#FC8019]' : 'border-dashed border-[#FC8019]/50 text-[#FC8019]'}`}
                    >
                      <FiClock />
                      {pickupTime ? to12h(pickupTime) : 'Select time'}
                    </button>
                    <input
                      ref={pickupTimeRef}
                      type="time"
                      value={pickupTime}
                      min={nowHHMM()}
                      onChange={(e) => setPickupTime(e.target.value)}
                      className="sr-only"
                      tabIndex={-1}
                    />
                  </div>
                )}

                {bookingType === 'dine_in' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <span className="mb-2 block text-sm font-bold" style={{ color: NAVY }}>
                          Time
                        </span>
                        <button
                          type="button"
                          onClick={() => openPicker(dineTimeRef)}
                          className={`${pickerBtn} ${dineInTime ? 'border-[#FC8019] bg-[#fff7f0] text-[#FC8019]' : 'border-dashed border-[#FC8019]/50 text-[#FC8019]'}`}
                        >
                          <FiClock />
                          {dineInTime ? to12h(dineInTime) : 'Select time'}
                        </button>
                        <input
                          ref={dineTimeRef}
                          type="time"
                          value={dineInTime}
                          min={nowHHMM()}
                          onChange={(e) => setDineInTime(e.target.value)}
                          className="sr-only"
                          tabIndex={-1}
                        />
                      </div>

                      <div className="relative">
                        <span className="mb-2 block text-sm font-bold" style={{ color: NAVY }}>
                          Guests
                        </span>
                        <button
                          type="button"
                          onClick={() => setGuestOpen((v) => !v)}
                          className={`${pickerBtn} ${dineInGuests ? 'border-[#FC8019] bg-[#fff7f0] text-[#FC8019]' : 'border-dashed border-[#FC8019]/50 text-[#FC8019]'}`}
                        >
                          {dineInGuests
                            ? `${dineInGuests} guest${dineInGuests > 1 ? 's' : ''}`
                            : 'Select guests'}
                          <FiChevronRight
                            className={`transition-transform ${guestOpen ? '-rotate-90' : 'rotate-90'}`}
                          />
                        </button>
                        {guestOpen && (
                          <>
                            <div
                              className="fixed inset-0 z-20"
                              onClick={() => setGuestOpen(false)}
                            />
                            <div className="absolute z-30 mt-2 grid w-full grid-cols-5 gap-1.5 rounded-2xl border border-[#f1e4d8] bg-white p-2 shadow-xl">
                              {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
                                <button
                                  key={n}
                                  type="button"
                                  onClick={() => {
                                    setDineInGuests(n);
                                    setGuestOpen(false);
                                  }}
                                  className={`rounded-xl py-2 text-sm font-bold transition ${
                                    dineInGuests === n
                                      ? 'bg-[#FC8019] text-white'
                                      : 'text-gray-800 hover:bg-[#fff3e8]'
                                  }`}
                                >
                                  {n}
                                </button>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {dineInGuests > 0 && (
                      <textarea
                        rows={2}
                        placeholder="Any special request? (optional)"
                        value={dineInNote}
                        onChange={(e) => setDineInNote(e.target.value)}
                        className="w-full rounded-2xl border-2 border-[#f1e4d8] bg-white px-4 py-3 text-sm text-gray-800 placeholder:text-gray-400 focus:border-[#FC8019] focus:outline-none"
                      />
                    )}
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* ── right: items + coupon + bill ── */}
          <aside className="space-y-4 uc-scroll lg:h-full lg:min-h-0 lg:overflow-y-auto lg:pr-1">
            {/* items */}
            <section>
              <SectionTitle
                title="Your items"
                badge={`${itemCount} ${itemCount === 1 ? 'item' : 'items'}`}
              />
              <div className="grid grid-cols-1 gap-3 uc-scroll sm:grid-cols-2 lg:max-h-[34vh] lg:grid-cols-1 lg:overflow-y-auto lg:pr-1">
                {cartItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 rounded-3xl border border-[#ececec] bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition hover:border-[#FC8019]/30 hover:shadow-[0_14px_36px_-10px_rgba(0,0,0,0.14)]"
                  >
                    <div className="h-[72px] w-[72px] flex-shrink-0 overflow-hidden rounded-2xl bg-[#f5f5f5] shadow-sm">
                      <SmartImg
                        src={item.image}
                        alt={item.name}
                        className="h-full w-full object-cover"
                        iconClass="text-xl"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="mb-1">
                        {typeof item.isVeg === 'boolean' && (
                          <VegMark isVeg={item.isVeg} size={13} />
                        )}
                      </div>
                      <h4
                        className="line-clamp-2 text-[14.5px] font-bold leading-snug"
                        style={{ color: NAVY }}
                      >
                        {item.name}
                      </h4>
                      <p className="mt-0.5 text-xs font-semibold text-gray-500">
                        {money(item.price)} × {item.qty}
                      </p>
                    </div>
                    <div className="flex flex-shrink-0 flex-col items-end gap-2">
                      <span className="text-[14px] font-black text-[#FC8019]">
                        {money(item.price * item.qty)}
                      </span>
                      <div className="w-[96px]">
                        <QtyStepper
                          qty={item.qty}
                          busy={qtyPendingId === item.id}
                          onDec={() => changeItemQty(item, item.qty - 1)}
                          onInc={() => changeItemQty(item, item.qty + 1)}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* coupon ticket */}
            <div className="overflow-hidden rounded-3xl bg-white shadow-[0_10px_30px_-14px_rgba(0,0,0,0.25)] ring-1 ring-[#f1e4d8]">
              <div className="flex">
                <div className="relative flex w-[76px] flex-shrink-0 flex-col items-center justify-center bg-gradient-to-br from-[#FC8019] to-[#e8590c] text-white">
                  <FiTag className="text-2xl" />
                  <span className="mt-1 text-[10px] font-black uppercase tracking-widest text-white/85">
                    Promo
                  </span>
                  <span className="absolute -right-2 -top-2 h-4 w-4 rounded-full bg-gray-50" />
                  <span className="absolute -bottom-2 -right-2 h-4 w-4 rounded-full bg-gray-50" />
                </div>
                <div className="min-w-0 flex-1 border-l-2 border-dashed border-[#f1e4d8] p-4">
                  <p className="text-sm font-black" style={{ color: NAVY }}>
                    {appliedCoupon ? 'Coupon applied 🎉' : 'Have a promo code?'}
                  </p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Enter code"
                      value={appliedCoupon ? appliedCoupon.code : couponCode}
                      readOnly={!!appliedCoupon}
                      onChange={(e) => {
                        setCouponCode(e.target.value.toUpperCase());
                        setCouponError('');
                      }}
                      onKeyDown={(e) => e.key === 'Enter' && !appliedCoupon && handleApplyTyped()}
                      className={`min-w-0 flex-1 rounded-xl border px-3 py-2 text-xs font-bold tracking-widest placeholder:font-medium placeholder:tracking-normal placeholder:text-gray-400 focus:outline-none ${
                        appliedCoupon
                          ? 'border-[#cfe9dc] bg-[#edf7f2] text-[#07794c]'
                          : 'border-[#f1e4d8] bg-[#fffaf5] focus:border-[#FC8019]'
                      }`}
                      style={appliedCoupon ? undefined : { color: NAVY }}
                    />
                    {appliedCoupon ? (
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        disabled={couponApplying}
                        className="rounded-xl bg-[#fdecee] px-3.5 py-2 text-xs font-black text-[#b1273a] transition hover:bg-[#fbd9de] disabled:opacity-60"
                      >
                        Remove
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleApplyTyped}
                        disabled={couponApplying}
                        className={`${PRIMARY_BTN} rounded-xl px-4 py-2 text-xs font-black transition disabled:opacity-60`}
                      >
                        {couponApplying ? '...' : 'Apply'}
                      </button>
                    )}
                  </div>
                  {couponError && (
                    <p className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-[#b32306]">
                      <FiAlertCircle /> {couponError}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowOfferModal(true)}
                    className="mt-2 inline-flex items-center gap-0.5 text-xs font-black text-[#FC8019] hover:underline"
                  >
                    View all offers <FiChevronRight />
                  </button>
                </div>
              </div>
            </div>

            {/* bill */}
            <div className="overflow-hidden rounded-3xl border border-white bg-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.25)]">
              <div className="relative overflow-hidden bg-gradient-to-br from-[#1c1917] via-[#7c2d12] to-[#FC8019] px-5 py-5 text-white">
                <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
                <div
                  className="pointer-events-none absolute inset-0 opacity-[0.08]"
                  style={{
                    backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)',
                    backgroundSize: '18px 18px',
                  }}
                />
                <p className="relative text-[11px] font-black uppercase tracking-widest text-[#FFD2A8]">
                  Bill details
                </p>
                <div className="relative mt-1 flex items-end justify-between">
                  <span className="text-sm font-semibold text-white/80">To pay</span>
                  <span className="text-[30px] font-black leading-none">{money(finalTotal)}</span>
                </div>
              </div>

              <div className="space-y-5 p-5 text-sm">
                <SummaryRow icon={MdShoppingCart} label="Item Total" value={money(subtotal)} />

                {appliedCoupon && couponDiscount > 0 && (
                  <SummaryRow
                    icon={MdDiscount}
                    label="Discount"
                    sub={`Coupon ${appliedCoupon.code}`}
                    value={
                      <span className="inline-flex items-center gap-3">
                        {apiTotals?.discountPercent && apiTotals.discountPercent !== '0' && (
                          <span>{apiTotals.discountPercent}</span>
                        )}
                        <span>-{money(couponDiscount)}</span>
                      </span>
                    }
                    valueClass="text-[#E5262E]"
                  />
                )}
                {savings > 0 && (
                  <SummaryRow
                    icon={MdDiscount}
                    label="Discount savings"
                    value={`-${money(savings)}`}
                    valueClass="text-[#E5262E]"
                  />
                )}

                {platformFee > 0 && (
                  <SummaryRow icon={MdReceiptLong} label="Platform fee" value={money(platformFee)} />
                )}
                {isDelivery && deliveryFee > 0 && (
                  <SummaryRow icon={MdLocalShipping} label="Delivery fee" value={money(deliveryFee)} />
                )}

                {apiTotals?.gst != null && (
                  <SummaryRow
                    icon={MdLocalOffer}
                    label={apiTotals.taxLabel || 'Tax'}
                    value={money(gst)}
                    onClick={() => setShowBreakup(true)}
                  />
                )}

                {apiTotals?.reward > 0 && (
                  <SummaryRow
                    icon={MdCardGiftcard}
                    label="Reward"
                    sub="(add in your wallet)"
                    value={money(apiTotals.reward)}
                    valueClass="text-[#16A34A]"
                  />
                )}

                {/* Total = API price_final */}
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#EDF7F2] px-4 py-3.5 shadow-[0_2px_8px_rgba(0,0,0,0.08)]">
                  <span className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/80 text-[#0a0a0a]">
                      <MdAccountBalanceWallet className="text-[20px]" />
                    </span>
                    <span className="text-lg font-extrabold" style={{ color: NAVY }}>
                      Total
                    </span>
                  </span>
                  <span className="text-xl font-extrabold" style={{ color: NAVY }}>
                    {money(finalTotal)}
                  </span>
                </div>

                {totalSavings > 0 && (
                  <Banner tone="green" icon={<FiCheckCircle className="flex-shrink-0" />}>
                    You save {money(totalSavings)} on this order
                  </Banner>
                )}

                <button
                  onClick={handleProceed}
                  disabled={!canOrder}
                  className={`${ctaClass} hidden lg:flex`}
                >
                  {ctaLabel}
                </button>
                {!detailsDone && (
                  <p className="text-center text-[12px] font-semibold text-[#FC8019]">
                    Select {bookingType === 'pickup' ? 'pickup time' : 'time & guests'} to continue
                  </p>
                )}
                <p className="flex items-center justify-center gap-1.5 text-[11px] text-gray-400">
                  <FiLock /> 100% secure payment · wallet & card via Stripe
                </p>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* mobile sticky CTA */}
      <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 px-3 pt-3 lg:hidden">
        <button onClick={handleProceed} disabled={!canOrder} className={ctaClass}>
          {ctaLabel}
        </button>
      </div>

      {/* ── order loader ── */}
      {placingOrder && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0a0a0a]/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl px-8 py-7 text-center shadow-2xl max-w-xs w-[90%]">
            <Spinner className="h-10 w-10 mx-auto" />
            <p className="mt-4 text-base font-extrabold" style={{ color: NAVY }}>
              Placing your order...
            </p>
            <p className="mt-1 text-xs text-gray-500">Please don't close or refresh this page.</p>
          </div>
        </div>
      )}

      {/* ── popup ── */}
      {popup.show && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div
            onClick={() => setPopup({ ...popup, show: false })}
            className="absolute inset-0 bg-[#0a0a0a]/60 backdrop-blur-sm animate-fade-in"
          />
          <div className="relative w-full max-w-sm bg-white rounded-3xl animate-scale-in p-7 text-center shadow-2xl">
            <div
              className={`w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center text-white text-2xl ${
                popup.type === 'error'
                  ? 'bg-[#dc2626]'
                  : popup.type === 'success'
                    ? 'bg-[#07794c]'
                    : 'bg-[#FC8019]'
              }`}
            >
              {popup.type === 'success' ? (
                <FiCheck />
              ) : popup.type === 'error' ? (
                <FiX />
              ) : (
                <FiInfo />
              )}
            </div>
            <h3 className="text-xl font-extrabold mb-2" style={{ color: NAVY }}>
              {popup.title}
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed mb-6">{popup.message}</p>
            <button
              onClick={() => setPopup({ ...popup, show: false })}
              className={`${PRIMARY_BTN} w-full py-3.5 rounded-2xl text-sm font-bold`}
            >
              Okay
            </button>
          </div>
        </div>
      )}

      {/* ── coupons ── */}
      {showOfferModal && (
        <Sheet onClose={() => setShowOfferModal(false)} maxW="sm:max-w-lg">
          <SheetHeader
            title="Coupons & offers"
            sub={`${availableCoupons.length} coupon${availableCoupons.length !== 1 ? 's' : ''} available`}
            onClose={() => setShowOfferModal(false)}
          />

          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 bg-[#fafafa] uc-scroll">
            <div className="space-y-2">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type="text"
                    placeholder="Enter coupon code"
                    value={appliedCoupon ? appliedCoupon.code : couponCode}
                    onChange={(e) => {
                      if (appliedCoupon) return;
                      setCouponCode(e.target.value.toUpperCase());
                      setCouponError('');
                    }}
                    readOnly={!!appliedCoupon}
                    className={`w-full border-2 rounded-2xl px-4 py-3 text-sm font-bold tracking-wide transition pr-12 ${
                      appliedCoupon
                        ? 'bg-[#edf7f2] border-[#cfe9dc] text-[#07794c]'
                        : 'bg-white border-gray-100 focus:border-[#FC8019] focus:ring-0'
                    }`}
                  />
                  {appliedCoupon && (
                    <button
                      onClick={handleRemoveCoupon}
                      title="Remove coupon"
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-xl bg-white border border-red-200 hover:bg-red-50 flex items-center justify-center text-red-500"
                    >
                      <FiX />
                    </button>
                  )}
                </div>
                {!appliedCoupon && (
                  <button
                    onClick={handleApplyTyped}
                    disabled={couponApplying}
                    className={`${PRIMARY_BTN} px-6 rounded-2xl text-sm font-bold disabled:opacity-60`}
                  >
                    {couponApplying ? '...' : 'Apply'}
                  </button>
                )}
              </div>

              {appliedCoupon && couponDiscount > 0 && (
                <Banner tone="green" icon={<FiCheckCircle className="flex-shrink-0" />}>
                  You saved {money(couponDiscount)} on this order
                </Banner>
              )}
              {couponError && (
                <p className="text-[#b32306] text-xs font-semibold flex items-center gap-1">
                  <FiAlertCircle /> {couponError}
                </p>
              )}
            </div>

            <div className="space-y-4">
              {availableCoupons.length === 0 ? (
                <div className="text-center py-10 bg-white rounded-2xl border border-dashed border-gray-300">
                  <FiTag className="text-2xl text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-600 font-semibold">No coupons available</p>
                  <p className="text-xs text-gray-400 mt-1">Check back later for new offers</p>
                </div>
              ) : (
                availableCoupons.map((promo) => {
                  const applied =
                    appliedCoupon?.id === promo.id || appliedCoupon?.code === promo.code;
                  const locked = !applied && subtotal < promo.minAmount;
                  const expiry = parseCouponDate(promo.expiredAt);

                  return (
                    <div
                      key={promo.id}
                      className={`relative rounded-2xl border-2 overflow-hidden bg-white transition ${
                        applied
                          ? 'border-[#07794c] shadow-[0_6px_20px_rgba(7,121,76,0.15)]'
                          : locked
                            ? 'border-gray-100 opacity-70'
                            : 'border-gray-100 hover:border-[#FC8019]/40 hover:shadow-md'
                      }`}
                    >
                      <div className="flex items-stretch">
                        <div
                          className={`w-24 sm:w-28 flex-shrink-0 flex flex-col items-center justify-center px-2 py-4 text-center ${
                            applied
                              ? 'bg-[#07794c] text-white'
                              : 'bg-gradient-to-b from-[#1c1917] to-[#c2410c] text-[#FFD85A]'
                          }`}
                        >
                          <FiTag className="text-lg mb-1" />
                          <span className="text-lg font-extrabold leading-tight">
                            {promo.priceLabel || '—'}
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wider opacity-90">
                            OFF
                          </span>
                        </div>

                        <div className="flex-1 min-w-0 p-4 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              {promo.title && (
                                <h4
                                  className="font-extrabold text-[15px] leading-snug"
                                  style={{ color: NAVY }}
                                >
                                  {promo.title}
                                </h4>
                              )}
                              <span className="mt-1 inline-block rounded-md border border-dashed border-[#FC8019]/50 bg-[#fff7f0] px-2 py-0.5 text-[11px] font-extrabold tracking-widest text-[#FC8019]">
                                {promo.code}
                              </span>
                            </div>

                            {applied ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-[#07794c] text-white px-2.5 py-1 rounded-full flex-shrink-0">
                                <FiCheck /> Applied
                              </span>
                            ) : (
                              <button
                                onClick={() => applyCoupon(promo)}
                                disabled={locked || couponApplying}
                                className={`text-xs font-bold px-4 py-1.5 rounded-full flex-shrink-0 ${
                                  locked
                                    ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                    : `${PRIMARY_BTN} disabled:opacity-60`
                                }`}
                              >
                                {locked ? 'Locked' : 'Apply'}
                              </button>
                            )}
                          </div>

                          {promo.description && (
                            <p className="text-xs text-gray-600 leading-relaxed">
                              {promo.description}
                            </p>
                          )}

                          <div className="flex items-center gap-2 rounded-xl bg-[#edf7f2] border border-[#cfe9dc] px-3 py-2">
                            <FiCheckCircle className="text-[#07794c] flex-shrink-0" />
                            <span className="text-xs font-semibold text-[#07794c]">
                              Discount: <span className="font-extrabold">{promo.priceLabel}</span>
                              {promo.minAmount > 0 && (
                                <span className="font-medium">
                                  {' '}
                                  · Min order {money(promo.minAmount)}
                                </span>
                              )}
                            </span>
                          </div>
                        </div>
                      </div>

                      {expiry && (
                        <div className="flex items-center gap-2 border-t border-dashed border-gray-200 bg-[#FFFBEB] px-4 py-2.5 text-xs text-[#8a6500]">
                          <FiClock className="flex-shrink-0" />
                          <span>
                            Coupon will expire on{' '}
                            <span className="font-bold">{formatDate(expiry)}</span>
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </Sheet>
      )}

      {/* ── price breakup ── */}
      {showBreakup && (
        <Sheet onClose={() => setShowBreakup(false)} maxW="sm:max-w-sm">
          <SheetHeader title="Price breakup" onClose={() => setShowBreakup(false)} />
          <div className="p-6 space-y-3.5 text-sm">
            <Row label="Items price" value={money(subtotal)} />
            {apiTotals?.gst != null && (
              <Row label={apiTotals.taxLabel || 'Taxes & fees'} value={money(gst)} />
            )}
            {platformFee > 0 && <Row label="Platform fee" value={money(platformFee)} />}
            {isDelivery && deliveryFee > 0 && (
              <Row label="Delivery fee" value={money(deliveryFee)} tone="purple" />
            )}
            {savings > 0 && (
              <Row label="Discount savings" value={`-${money(savings)}`} tone="green" />
            )}
            {appliedCoupon && couponDiscount > 0 && (
              <Row
                label={`Coupon (${appliedCoupon.code})`}
                value={`-${money(couponDiscount)}`}
                tone="green"
              />
            )}
            <div
              className="border-t border-dashed border-gray-200 pt-3 flex justify-between font-extrabold"
              style={{ color: NAVY }}
            >
              <span>To pay</span>
              <span>{money(finalTotal)}</span>
            </div>
            <button
              onClick={() => setShowBreakup(false)}
              className={`${PRIMARY_BTN} w-full py-3.5 rounded-2xl text-sm font-bold mt-2`}
            >
              Close
            </button>
          </div>
        </Sheet>
      )}

      {showWalletModal && (
        <Sheet onClose={() => setShowWalletModal(false)}>
          <SheetHeader title="Complete payment" onClose={() => setShowWalletModal(false)} />

          <div className="flex-1 overflow-y-auto">
            <div className="px-6 py-5 border-b border-gray-100">
              <label
                className={`flex items-center justify-between select-none ${
                  walletBalance > 0 ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'
                }`}
              >
                <span className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={useWallet}
                    disabled={walletBalance <= 0}
                    onChange={() => setUseWallet(!useWallet)}
                    className="w-5 h-5 rounded border-gray-300 text-[#FC8019] focus:ring-[#FC8019]"
                  />
                  <span className="text-sm font-bold" style={{ color: NAVY }}>
                    Use Petmall wallet
                  </span>
                </span>
                <span className="text-sm font-extrabold" style={{ color: NAVY }}>
                  {loadingWalletHistory ? '...' : money(walletBalance)}
                </span>
              </label>
            </div>

            <div className="px-6 py-5 space-y-2 text-sm border-b border-gray-100">
              <Row label="Total amount" value={money(finalTotal)} />
              {walletUsed > 0 && (
                <Row label="Wallet" value={`-${money(walletUsed)}`} tone="green" />
              )}
              <div className="flex justify-between pt-1">
                <span className="font-bold" style={{ color: NAVY }}>
                  To pay now
                </span>
                <span className="font-extrabold" style={{ color: ACCENT }}>
                  {money(payable)}
                </span>
              </div>
            </div>

            {/* <div className="px-6 py-5">
              <h4 className="text-sm font-bold mb-3" style={{ color: NAVY }}>
                Wallet history
              </h4>
              {loadingWalletHistory ? (
                <div className="flex items-center gap-2 py-4">
                  <Spinner className="h-4 w-4" />
                  <span className="text-sm text-gray-500">Loading history...</span>
                </div>
              ) : walletHistory.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-4">No wallet transactions yet</p>
              ) : (
                <div className="max-h-44 overflow-y-auto space-y-2 pr-1 uc-scroll">
                  {walletHistory.map((txn, idx) => {
                    const credit = String(txn.debit_credit || '').toLowerCase() === 'credit';
                    const label = txn.type
                      ? String(txn.type)
                          .replace(/reffered/i, 'referred')
                          .split('_')
                          .join(' ')
                          .replace(/^\w/, (c) => c.toUpperCase())
                      : credit
                        ? 'Wallet credit'
                        : 'Wallet debit';
                    return (
                      <div
                        key={txn.id || idx}
                        className="flex items-center justify-between p-3 bg-[#f7f7f8] rounded-2xl"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold truncate" style={{ color: NAVY }}>
                            {label}
                          </p>
                          <p className="text-xs text-gray-400 mt-0.5">{txn.dated || ''}</p>
                        </div>
                        <span
                          className={`text-sm font-bold flex-shrink-0 ml-2 ${credit ? 'text-[#07794c]' : 'text-red-500'}`}
                        >
                          {credit ? '+' : '-'}
                          {money(Math.abs(Number(txn.amount || 0)))}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div> */}
          </div>

          <div className="px-6 py-4 border-t border-gray-100">
            <button
              onClick={handleStripePayment}
              disabled={paymentLoading}
              className={`${PRIMARY_BTN} w-full py-4 rounded-2xl font-bold text-sm transition disabled:opacity-60 flex items-center justify-center gap-2`}
            >
              {paymentLoading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/30 border-t-white" />
                  Processing...
                </>
              ) : (
                <>
                  <FiLock /> Pay {money(payable)}
                </>
              )}
            </button>
          </div>
        </Sheet>
      )}

      <StripePaymentModal
        isOpen={showStripeModal}
        clientSecret={stripeClientSecret}
        amount={payable}
        onSuccess={async (paymentIntent) => {
          closeStripe();
          await placeOrder({ transactionId: paymentIntent?.id || '' });
        }}
        onError={(err) => logErr('Stripe payment error:', err)}
        onClose={closeStripe}
      />
      <PageStyles />
    </div>
  );
}

const PageStyles = () => (
  <style>{`
      @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
      .animate-fade-in { animation: fade-in 0.2s ease-out; }
      @keyframes scale-in { from { transform: scale(0.95); opacity: 0; } to { transform: scale(1); opacity: 1; } }
      .animate-scale-in { animation: scale-in 0.25s cubic-bezier(0.16, 1, 0.3, 1); }
      @keyframes slide-up { from { transform: translateY(100%); } to { transform: translateY(0); } }
      .animate-slide-up { animation: slide-up 0.3s ease-out; }
      .uc-scroll { scrollbar-width: thin; scrollbar-color: #d4d4d4 transparent; }
      .uc-scroll::-webkit-scrollbar { width: 6px; height: 6px; }
      .uc-scroll::-webkit-scrollbar-thumb { background: #d4d4d4; border-radius: 6px; }
      @keyframes bk-pop { 0% { transform: scale(0); } 60% { transform: scale(1.15); } 100% { transform: scale(1); } }
      .bk-pop { animation: bk-pop 0.55s cubic-bezier(0.34, 1.56, 0.64, 1) both; }
      @keyframes bk-draw { from { stroke-dashoffset: 40; } to { stroke-dashoffset: 0; } }
      .bk-check { stroke-dasharray: 40; stroke-dashoffset: 40; animation: bk-draw 0.4s ease-out 0.45s forwards; }
      @keyframes bk-ring { 0% { transform: scale(1); opacity: 0.7; } 100% { transform: scale(1.9); opacity: 0; } }
      .bk-ring { animation: bk-ring 1.2s ease-out 0.4s 2 both; }
      @keyframes bk-fade { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
      .bk-fade { opacity: 0; animation: bk-fade 0.5s ease-out forwards; }
      @keyframes bk-confetti {
        0% { transform: translate(0, 0) rotate(0deg); opacity: 1; }
        100% { transform: translate(var(--drift), 150px) rotate(540deg); opacity: 0; }
      }
      .bk-confetti { opacity: 0; animation: bk-confetti 1.6s ease-out forwards; }
    `}</style>
);

export default RestaurantCheckout;

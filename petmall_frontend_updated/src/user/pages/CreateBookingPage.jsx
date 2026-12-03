import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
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
  FiMinus,
  FiPlus,
  FiTag,
  FiTrash2,
  FiX,
  FiAlertCircle,
} from 'react-icons/fi';
import { FaConciergeBell, FaInfoCircle } from 'react-icons/fa';
import {
  MdShoppingCart,
  MdDiscount,
  MdLocalOffer,
  MdCardGiftcard,
  MdAccountBalanceWallet,
  MdLocalShipping,
  MdVerifiedUser,
} from 'react-icons/md';

import LocationModal from '@/user/components/layout/LocationModal';
import WarrantyTermsModal from '@/user/components/services/WarrantyTermsModal';
import { getUserLocation, saveUserLocation } from '@/shared/utils/location';
import StripePaymentModal from '@/shared/components/StripePaymentModal';
import {
  IMAGE_BASE_URL,
  show_cart,
  add_to_cart,
  get_my_addresses,
  get_coupon_codes,
  time_slots,
  getProfile,
  get_wallet_history,
  new_payment_process,
  apply_coupon,
  remove_coupon,
  book_now,
  check_cart_vendor_in_range,
  getStored,
} from '@/user/api/userApi';

/* ───────────────────────── theme ───────────────────────── */
const NAVY = '#0B0B2B';
const PURPLE = '#6C4DF6';

const FONT = { fontFamily: 'Inter, "Segoe UI", Roboto, Arial, sans-serif' };
const API_URL = import.meta.env.VITE_API_BASE_URL;

const CARD = 'bg-white rounded-3xl border border-gray-100 shadow-[0_8px_30px_rgba(11,11,43,0.06)]';
const PRIMARY_BTN =
  'bg-gradient-to-r from-[#6C4DF6] to-[#4B2FD6] hover:brightness-110 text-white shadow-lg shadow-[#6C4DF6]/25';

/* ───────────────────────── logging ───────────────────────── */
const TAG = '[CreateBooking]';
const log = (...args) => console.log(TAG, ...args);
const warn = (...args) => console.warn(TAG, ...args);
const logErr = (...args) => console.error(TAG, ...args);

/* ───────────────────────── helpers ───────────────────────── */
const toNum = (val) => {
  if (val === null || val === undefined || val === '') return 0;
  const n = parseFloat(String(val).replace(/[^0-9.-]/g, ''));
  return isNaN(n) ? 0 : n;
};

// Always 2 decimals, same as the API ("450.00" -> $450.00, "58.5" -> $58.50)
const money = (n) => {
  const v = Number(n) || 0;
  return `$${v.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const uid = (prefix) => `${prefix}_${Date.now()}`;

const formatWarrantyDuration = (d) => {
  const v = String(d ?? '').trim();
  if (!v) return '';
  return /^\d+$/.test(v) ? `${v} Days` : v;
};

const isTrue = (v) => v === true || v === 'true';

const getUserId = () => {
  try {
    const user = getStored('user', null) || getStored('userData', null);
    return user?.id || user?.user_id || getStored('userId', '') || '';
  } catch {
    return '';
  }
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pad = (n) => String(n).padStart(2, '0');

// Local-time YYYY-MM-DD (toISOString shifts the day back for IST users)
const toApiDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const parseApiDate = (s) => {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, m - 1, d);
};

const formatDate = (d) => `${pad(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

// Coupon API dates are "DD-MM-YYYY" (new Date() would read them as MM-DD or fail)
const parseCouponDate = (s) => {
  if (!s) return null;
  const m = String(s).match(/^(\d{2})-(\d{2})-(\d{4})/);
  const d = m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 23, 59, 59) : new Date(s);
  return isNaN(d.getTime()) ? null : d;
};

// discount_type "percentage" -> "99%", "fixed" -> "$600.00"
const couponValueLabel = (promo) =>
  promo.type === 'percentage' ? `${promo.value}%` : money(promo.value);

const formatSlotDate = (apiDate) => {
  if (!apiDate) return '';
  const d = parseApiDate(apiDate);
  return isNaN(d.getTime()) ? apiDate : `${DAYS[d.getDay()]}, ${formatDate(d)}`;
};

const generateNext7Days = () =>
  Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return {
      apiDate: toApiDate(d),
      dayName: i === 0 ? 'Today' : DAYS[d.getDay()],
      dateNum: d.getDate(),
      monthName: MONTHS[d.getMonth()],
    };
  });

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

const parseSlots = (res) => {
  const slots = [res?.data, res?.slots, res?.time_slots].find(Array.isArray) || [];
  return slots
    .map((s) =>
      typeof s === 'string'
        ? { id: '', time: s }
        : {
            id: s.id || s.time_slot_id || '',
            time: s.booking_time || s.slot || s.time_slot || s.time || '',
          },
    )
    .filter((s) => s.time);
};

/* ───────────────────────── small components ───────────────────────── */
const SmartImg = ({ src, alt, className, iconClass = 'text-2xl' }) => {
  const candidates = buildImageCandidates(src);
  const key = candidates.join('|');
  const [failed, setFailed] = useState({ key: '', count: 0 });
  const i = failed.key === key ? failed.count : 0;

  if (!candidates.length || i >= candidates.length) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#F1EDFF] to-[#FFF4CC]">
        <FaConciergeBell className={iconClass} style={{ color: PURPLE }} />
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
    style={{ borderTopColor: PURPLE }}
  />
);

const LinkBtn = ({ onClick, children }) => (
  <button
    onClick={onClick}
    className="text-sm font-bold hover:underline flex-shrink-0"
    style={{ color: PURPLE }}
  >
    {children}
  </button>
);

const Step = ({ n, title, status, action, summary, children }) => (
  <div className={`p-5 sm:p-6 transition-opacity ${status === 'locked' ? 'opacity-45' : ''}`}>
    <div className="flex items-start gap-4">
      <div
        className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-extrabold ${
          status === 'done'
            ? 'bg-[#EEE9FF] text-[#6C4DF6]'
            : status === 'active'
              ? 'text-white shadow-md shadow-[#6C4DF6]/30'
              : 'bg-gray-100 text-gray-400'
        }`}
        style={status === 'active' ? { background: PURPLE } : undefined}
      >
        {status === 'done' ? <FiCheck /> : status === 'locked' ? <FiLock className="text-xs" /> : n}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-3 min-h-[36px]">
          <h3 className="text-base font-extrabold" style={{ color: NAVY }}>
            {title}
          </h3>
          {action}
        </div>
        {summary}
        {children}
      </div>
    </div>
  </div>
);

const QtyStepper = ({ qty, onMinus, onPlus, disabled = false }) => (
  <div
    className={`inline-flex items-center rounded-full bg-[#F1EDFF] p-1 transition ${
      disabled ? 'opacity-60' : ''
    }`}
  >
    <button
      type="button"
      onClick={onMinus}
      disabled={disabled}
      aria-label="Decrease quantity"
      className="w-7 h-7 rounded-full bg-white text-[#6C4DF6] shadow-sm flex items-center justify-center hover:bg-[#6C4DF6] hover:text-white transition disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:text-[#6C4DF6]"
    >
      <FiMinus className="text-xs" />
    </button>
    <span className="w-8 text-center text-sm font-extrabold" style={{ color: NAVY }}>
      {qty}
    </span>
    <button
      type="button"
      onClick={onPlus}
      disabled={disabled}
      aria-label="Increase quantity"
      className="w-7 h-7 rounded-full bg-white text-[#6C4DF6] shadow-sm flex items-center justify-center hover:bg-[#6C4DF6] hover:text-white transition disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:text-[#6C4DF6]"
    >
      <FiPlus className="text-xs" />
    </button>
  </div>
);

const Sheet = ({ onClose, children, maxW = 'sm:max-w-md' }) => (
  <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
    <div
      onClick={onClose}
      className="absolute inset-0 bg-[#0B0B2B]/60 backdrop-blur-sm animate-fade-in"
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
      tone === 'green' ? 'text-[#07794c]' : tone === 'purple' ? 'text-[#6C4DF6]' : 'text-gray-600'
    }`}
  >
    <span
      onClick={onLabelClick}
      className={onLabelClick ? 'border-b border-dashed border-gray-400 cursor-pointer' : ''}
    >
      {label}
    </span>
    <span className={`font-semibold ${tone ? '' : 'text-[#0B0B2B]'}`}>{value}</span>
  </div>
);

/** Payment summary row: round icon bubble, label (+ optional sub text), value */
const SummaryRow = ({ icon: Icon, label, sub, value, valueClass = 'text-[#0B0B2B]', onClick }) => (
  <div className="flex items-start gap-3">
    <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[#EAF2FF] text-[#0B0B2B]">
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

/* ───────────────────── slot selection (home / onsite) ───────────────────── */
// One instance per service type. Each keeps its own date, slot, slot list and "editing" state.
const useSlotSelection = ({ label, userId, vendorId, productId, enabled }) => {
  const [date, setDate] = useState('');
  const [customDate, setCustomDate] = useState('');
  const [slot, setSlot] = useState('');
  const [slotId, setSlotId] = useState('');
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!enabled || !date || !userId) return;
    let cancelled = false;

    (async () => {
      setLoading(true);
      const params = { userid: userId, vendor_id: vendorId, product_id: productId, date };
      log(`time_slots request (${label})`, params);
      try {
        const res = await time_slots(params);
        if (cancelled) return;
        log(`time_slots response (${label})`, res);
        if (!isTrue(res?.result)) {
          setSlots([]);
          return;
        }
        const parsed = parseSlots(res);
        log(`time_slots parsed (${label}): ${parsed.length} slot(s)`, parsed);
        setSlots(parsed);
      } catch (err) {
        logErr(`time_slots error (${label})`, err);
        if (!cancelled) setSlots([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [enabled, date, userId, vendorId, productId, label]);

  const pickDate = (apiDate, fromCustom = false) => {
    if (apiDate === date) return;
    log(`date picked (${label})`, apiDate);
    setDate(apiDate);
    setCustomDate(fromCustom ? apiDate : '');
    setSlot('');
    setSlotId('');
    setSlots([]);
  };

  const pickSlot = (time, id) => {
    log(`slot picked (${label})`, { time, id, date });
    setSlot(time);
    setSlotId(String(id || ''));
    setEditing(false);
  };

  return {
    date,
    customDate,
    slot,
    slotId,
    slots,
    loading,
    editing,
    setEditing,
    pickDate,
    pickSlot,
  };
};

const SlotStep = ({ n, title, locked, sel, dateSlots }) => {
  const done = !!sel.date && !!sel.slot;
  const open = !locked && (!done || sel.editing);

  return (
    <Step
      n={n}
      title={title}
      status={locked ? 'locked' : done && !sel.editing ? 'done' : 'active'}
      action={
        !locked && done && !sel.editing ? (
          <LinkBtn onClick={() => sel.setEditing(true)}>Change</LinkBtn>
        ) : null
      }
    >
      {!locked && done && !sel.editing && (
        <div className="flex items-center gap-4 text-sm text-gray-700">
          <span className="inline-flex items-center gap-1.5">
            <FiCalendar className="text-[#6C4DF6]" /> {formatSlotDate(sel.date)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <FiClock className="text-[#6C4DF6]" /> {sel.slot}
          </span>
        </div>
      )}

      {open && (
        <div className="mt-3 space-y-6">
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-sm font-bold" style={{ color: NAVY }}>
                Select date
              </span>
              <label className="flex items-center gap-2 border border-gray-200 rounded-full px-3.5 py-1.5 text-xs text-gray-500 focus-within:border-[#6C4DF6]">
                Other date
                <input
                  type="date"
                  min={toApiDate(new Date())}
                  value={sel.customDate}
                  onChange={(e) => e.target.value && sel.pickDate(e.target.value, true)}
                  className="border-0 p-0 focus:ring-0 bg-transparent text-xs font-semibold cursor-pointer w-28"
                  style={{ color: NAVY }}
                />
              </label>
            </div>

            <div className="flex gap-2.5 overflow-x-auto pb-2 uc-scroll">
              {dateSlots.map((d) => {
                const active = sel.date === d.apiDate;
                return (
                  <button
                    key={d.apiDate}
                    type="button"
                    onClick={() => sel.pickDate(d.apiDate)}
                    className={`flex flex-col items-center justify-center py-3 rounded-2xl min-w-[76px] border-2 transition ${
                      active
                        ? 'bg-gradient-to-b from-[#6C4DF6] to-[#4B2FD6] border-transparent text-white shadow-lg shadow-[#6C4DF6]/30'
                        : 'bg-white border-gray-100 text-gray-700 hover:border-[#6C4DF6]/40'
                    }`}
                  >
                    <span
                      className={`text-[11px] font-semibold ${active ? 'text-white/80' : 'text-gray-500'}`}
                    >
                      {d.dayName}
                    </span>
                    <span className="text-xl font-extrabold leading-none my-1">{d.dateNum}</span>
                    <span
                      className={`text-[11px] font-semibold ${active ? 'text-white/80' : 'text-gray-500'}`}
                    >
                      {d.monthName}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <span className="text-sm font-bold block" style={{ color: NAVY }}>
              Select time slot
            </span>

            {!sel.date ? (
              <p className="text-sm text-gray-400">Pick a date to see available slots.</p>
            ) : sel.loading ? (
              <div className="flex items-center gap-2 py-3">
                <Spinner className="h-4 w-4" />
                <span className="text-sm text-gray-500">Loading slots...</span>
              </div>
            ) : sel.slots.length === 0 ? (
              <div className="text-center py-7 bg-[#fdf3f2] rounded-2xl border border-[#f9d9d7]">
                <FiClock className="text-xl text-[#b32306] mx-auto mb-2" />
                <p className="text-sm font-bold text-[#b32306]">No slots available for this date</p>
                <p className="text-xs text-[#b32306]/80 mt-1">Please select a different date.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {sel.slots.map((s) => (
                  <button
                    key={s.id || s.time}
                    type="button"
                    onClick={() => sel.pickSlot(s.time, s.id)}
                    className={`py-3 px-3 rounded-2xl border-2 text-sm font-bold transition ${
                      sel.slot === s.time
                        ? 'bg-[#F5F2FF] border-[#6C4DF6] text-[#6C4DF6]'
                        : 'bg-white border-gray-100 text-gray-800 hover:border-[#6C4DF6]/40'
                    }`}
                  >
                    {s.time}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Step>
  );
};

const CONFETTI_COLORS = ['#6C4DF6', '#FFC20E', '#22C55E', '#38BDF8', '#F472B6', '#FB923C'];

const BookingSuccess = ({ providerName, subCategory }) => {
  const audioRef = useRef(null);

  // confetti pieces (ek baar generate hon)
  const [confetti] = useState(
    () =>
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

  // tick animate hote hi audio bajao (tick ~0.5s baad draw hota hai)
  useEffect(() => {
    const audio = new Audio('/sounds/booking-success.aac');
    audio.volume = 1;
    audioRef.current = audio;

    const t = setTimeout(() => {
      audio.play().catch((err) => warn('Audio autoplay blocked', err));
    }, 450);

    return () => {
      clearTimeout(t);
      audio.pause();
      audioRef.current = null;
    };
  }, []);

  return (
    <div className="relative text-center px-6 pt-10 pb-6 overflow-hidden">
      {/* confetti */}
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

      {/* green tick */}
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
        Thanks, your booking has been confirmed
      </h2>
      <p className="bk-fade mt-1.5 text-sm text-gray-500" style={{ animationDelay: '0.85s' }}>
        Please check your email for receipt and booking details.
      </p>

      {providerName && (
        <p className="bk-fade mt-3 text-sm text-gray-600" style={{ animationDelay: '1s' }}>
          Your service is scheduled with{' '}
          <span className="font-bold" style={{ color: NAVY }}>
            {providerName}
          </span>
          {subCategory ? ` · ${subCategory}` : ''}
        </p>
      )}
    </div>
  );
};
/* ───────────────────────── page ───────────────────────── */
// Booking address -> localStorage (userLocation_v2), the single source of lat/lng for APIs
const storeAddress = (addr) => {
  const prev = getUserLocation();
  const same = prev && String(prev.address_id) === String(addr.id);
  saveUserLocation({
    address_id: addr.id,
    address: addr.addressLine,
    lat: addr.lat,
    lng: addr.lang,
    city: same ? prev.city : '',
    state: same ? prev.state : '',
    pincode: same ? prev.pincode : '',
  });
};

function CreateBookingPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const userId = getUserId();
  const provider = location.state?.provider || { name: '', subCategory: '', image: '' };
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [cartItems, setCartItems] = useState([]);
  const [loadingCart, setLoadingCart] = useState(!!userId);
  const [cartSummary, setCartSummary] = useState(null);
  const [busyItems, setBusyItems] = useState({});
  const cartLock = useRef(new Set());
  const [deliveryCharge, setDeliveryCharge] = useState(0);
  const [deliveryChargeMsg, setDeliveryChargeMsg] = useState('');

  const [addresses, setAddresses] = useState([]);
  const [loadingAddresses, setLoadingAddresses] = useState(!!userId);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [isAddressSelectOpen, setIsAddressSelectOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

  // get_my_addresses -> vendordata (onsite service ke liye vendor ke addresses)
  const [vendorAddresses, setVendorAddresses] = useState([]);
  const [selectedVendorAddressId, setSelectedVendorAddressId] = useState(null);
  const [isVendorAddressOpen, setIsVendorAddressOpen] = useState(false);

  const [vendorAvailable, setVendorAvailable] = useState(null);
  const [checkingVendor, setCheckingVendor] = useState(false);
  const [vendorCheckMsg, setVendorCheckMsg] = useState('');

  const [popup, setPopup] = useState({ show: false, type: 'error', title: '', message: '' });
  const notify = (type, title, message) => setPopup({ show: true, type, title, message });

  const [phoneNumber, setPhoneNumber] = useState('');

  const [promoCodes, setPromoCodes] = useState([]);
  const [promoCode, setPromoCode] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [promoError, setPromoError] = useState('');
  const [showOfferModal, setShowOfferModal] = useState(false);

  const dateSlots = useMemo(() => generateNext7Days(), []);

  const [showBreakup, setShowBreakup] = useState(false);
  const [showWarrantyTerms, setShowWarrantyTerms] = useState(false);
  const closeWarrantyTerms = useCallback(() => setShowWarrantyTerms(false), []);
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [useWallet, setUseWallet] = useState(false);
  const [walletBalance, setWalletBalance] = useState(0);
  const [walletHistory, setWalletHistory] = useState([]);
  const [loadingWalletHistory, setLoadingWalletHistory] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);

  const [stripeClientSecret, setStripeClientSecret] = useState('');
  const [showStripeModal, setShowStripeModal] = useState(false);
  const [placedBooking, setPlacedBooking] = useState(null);
  const [bookingLoading, setBookingLoading] = useState(false);
  const vendorId = cartItems[0]?.vendorId || '';
  const productId = cartItems[0]?.productId || '';
  const hasCart = cartItems.length > 0;

  // Service type: 'onsite' => user vendor ke location par jayega (vendordata address)
  // baaki (home / delivery / khali) => user ka apna address (userdata)
  const isOnsiteItem = (i) =>
    String(i.selectedType || '')
      .trim()
      .toLowerCase() === 'onsite';
  const hasOnsite = cartItems.some(isOnsiteItem);
  const hasHomeSide = cartItems.some((i) => !isOnsiteItem(i));

  // Range check sirf user ke address (home/delivery) par; sirf onsite cart me zarurat nahi
  const vendorState = !hasCart
    ? null
    : hasHomeSide
      ? selectedAddressId
        ? vendorAvailable
        : null
      : true;

  // Alag-alag slot selection: home side aur onsite ke liye
  const homeProductId = cartItems.find((i) => !isOnsiteItem(i))?.productId || productId;
  const onsiteProductId = cartItems.find(isOnsiteItem)?.productId || productId;

  const home = useSlotSelection({
    label: 'home',
    userId,
    vendorId,
    productId: homeProductId,
    enabled: hasHomeSide,
  });
  const onsite = useSlotSelection({
    label: 'onsite',
    userId,
    vendorId,
    productId: onsiteProductId,
    enabled: hasOnsite,
  });

  /* ── cart ── */
  const mapCartItem = (item, res) => {
    const rate = toNum(item.rate || item.price);
    const warrantyPrice = toNum(item.warranty_price);
    const warrantyAmount = toNum(item.warranty_amount);
    const rawWarranty = item.warrenty_status ?? item.warranty_status;
    const warrantyStatus = rawWarranty === 1 || rawWarranty === '1' || isTrue(rawWarranty);

    return {
      id: String(item.id || item.product_id),
      productId: String(item.id || item.product_id),
      name: item.product_name || item.name || 'Service',
      price: rate,
      qty: Number(item.quantity || item.qty || 1),
      description: item.about || item.description || '',
      selectedType: item.selected_service_type || '',
      vendorId: item.vendor_id || res?.vendor_id,
      categoryId: item.category_id || res?.cat_id,
      image: item.image || '',
      warrantyStatus,
      warrantyPrice,
      warrantyAmount: warrantyStatus && warrantyAmount > 0 ? warrantyAmount : warrantyPrice,
      warrantyDuration: formatWarrantyDuration(item.warranty_duration),
      warrantyNote: item.warranty_note || '',
    };
  };

  const applyCartResponse = (res, { syncCoupon = false } = {}) => {
    // Delivery charge: only what the current show_cart response says (it is part of price_final)
    setDeliveryCharge(toNum(res?.delivery_charge));
    setDeliveryChargeMsg(res?.delivery_charge_msg || '');

 setCartSummary({
  item_total: toNum(res.item_total),
  hst_amount: toNum(res.hst_amount),
  hst: res.hst || '',
  price_final: toNum(res.price_final),
  discount: toNum(res.discount),
  discount_percent: res.discount_percent ?? '', // shown exactly as the API sends it
  warranty_total: toNum(res.warranty_total),
  reward: toNum(res.wallet), // "wallet" in show_cart = reward credited to wallet after booking
  warranty_note: res.warranty_note || '',
  first_booking_discount_amount: toNum(res.first_booking_discount_amount),
  first_booking_discount_note: res.first_booking_discount_note || '',
  referral_discount_amount: toNum(res.referral_discount_amount),
  referral_discount_note: res.referral_discount_note || '',
});
    // wallet balance comes from get_wallet_history (wallet modal), not from show_cart
    setCartItems((res?.cart_products || []).map((it) => mapCartItem(it, res)));

    if (syncCoupon) {
      setAppliedPromo(
        res?.coupon_id && res?.coupon_code_name
          ? { id: String(res.coupon_id), code: res.coupon_code_name }
          : null,
      );
    }
  };

  // show_cart -> single source of truth. An empty / failed result means the cart is empty.
  const loadCart = async ({ syncCoupon = false } = {}) => {
    try {
      const res = await show_cart({ userid: userId });
      log('show_cart response', res);
      if (isTrue(res?.result)) {
        applyCartResponse(res, { syncCoupon });
      } else {
        setCartItems([]);
        setCartSummary(null);
        if (syncCoupon) setAppliedPromo(null);
      }
      return true;
    } catch (err) {
      logErr('show_cart error:', err);
      return false;
    }
  };

  useEffect(() => {
    if (!userId) return;
    loadCart({ syncCoupon: true }).finally(() => setLoadingCart(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  /* ── profile ── */
  useEffect(() => {
    if (!userId) return;
    (async () => {
      try {
        const res = await getProfile(userId);
        if (isTrue(res?.result)) {
          const u = res?.data || res?.user || {};
          setPhoneNumber(u.phone || u.mobile || u.phone_number || '');
          setUserName(u.name || u.full_name || u.username || '');
          setUserEmail(u.email || u.email_id || '');
        }
      } catch (err) {
        logErr('Profile error:', err);
      }
    })();
  }, [userId]);

  /* ── addresses ── */
  useEffect(() => {
    if (!userId) return;
    (async () => {
      try {
        const res = await get_my_addresses({ userid: userId });
        log('get_my_addresses response', res);
        if (!isTrue(res?.result)) return;

        const list = [res?.userdata, res?.data, res?.addresses, res?.address].find(
          (l) => Array.isArray(l) && l.length > 0,
        );

        // API can return the same address many times — keep one of each
        const seen = new Set();
        const formatted = (list || [])
          .map((a) => ({
            id: a.id || a.address_id,
            tag: a.address_type || a.type || a.tag || '',
            addressLine: a.address || a.address_line || a.full_address || a.location || '',
            isDefault: !!a.is_default,
            lat: a.lat ?? a.latitude ?? '',
            lang: a.lang ?? a.longitude ?? a.lng ?? '',
            vendor_address_id: a.vendor_address_id || a.vendor_addr_id || '',
          }))
          .filter((a) => {
            if (!a.id || !a.addressLine) return false;
            const key = `${a.addressLine}|${a.lat}|${a.lang}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });

        // vendordata = onsite service ke vendor addresses (nearest pehle, duplicates hata ke)
        const vSeen = new Set();
        const vendorList = (Array.isArray(res?.vendordata) ? res.vendordata : [])
          .map((a) => ({
            id: String(a.id || ''),
            addressLine: a.address || '',
            lat: a.lat ?? '',
            lang: a.long ?? a.lang ?? '',
            distanceKm: toNum(a.distance_km),
            vendorId: a.vendor_id || '',
          }))
          .filter((a) => {
            if (!a.id || !a.addressLine) return false;
            const key = `${a.addressLine}|${a.lat}|${a.lang}`;
            if (vSeen.has(key)) return false;
            vSeen.add(key);
            return true;
          })
          .sort((x, y) => x.distanceKm - y.distanceKm);

        log('addresses formatted', { user: formatted.length, vendor: vendorList.length });

        setVendorAddresses(vendorList);
        if (vendorList.length > 0) setSelectedVendorAddressId(vendorList[0].id);

        setAddresses(formatted);
        if (formatted.length > 0) {
          // Prefer the address saved in localStorage (userLocation_v2); keep storage in sync
          const storedId = String(getUserLocation()?.address_id ?? '');
          const pick =
            formatted.find((a) => String(a.id) === storedId) ||
            formatted.find((a) => a.isDefault) ||
            formatted[0];
          setSelectedAddressId(pick.id);
          if (String(pick.id) !== storedId) storeAddress(pick);
        } else {
          setIsAddressSelectOpen(true);
        }
      } catch (err) {
        logErr('Addresses error:', err);
      } finally {
        setLoadingAddresses(false);
      }
    })();
  }, [userId]);

  /* ── vendor range ── */
  useEffect(() => {
    if (!selectedAddressId || !userId || !hasCart || !hasHomeSide) return;
    (async () => {
      setCheckingVendor(true);
      try {
        const res = await check_cart_vendor_in_range(userId, selectedAddressId);
        log('check_cart_vendor_in_range response', { addressId: selectedAddressId, res });
        const ok = isTrue(res?.vendor_available);
        setVendorAvailable(ok);
        setVendorCheckMsg(res?.msg || (ok ? 'Vendor available in range' : 'Vendor not available'));
        if (!ok) {
          notify(
            'error',
            'Vendor Not Available',
            'Selected address is out of vendor range. Please choose a different address or change services.',
          );
        }
      } catch (err) {
        logErr('check_cart_vendor_in_range error:', err);
        setVendorAvailable(false);
        setVendorCheckMsg('Failed to check vendor availability');
        notify(
          'error',
          'Something Went Wrong',
          'Could not verify vendor availability. Please try again.',
        );
      } finally {
        setCheckingVendor(false);
      }
    })();
  }, [selectedAddressId, userId, hasCart, hasHomeSide]);

  /* ── coupons ── */
  useEffect(() => {
    if (!userId) return;
    (async () => {
      try {
        const res = await get_coupon_codes({ userid: userId });
        if (!isTrue(res?.result)) return;
        const list = res?.data || res?.coupons || [];
        const now = Date.now();
        setPromoCodes(
          (Array.isArray(list) ? list : [])
            .filter((c) => String(c.status) === '1')
            .map((c) => ({
              id: String(c.id || c.coupon_id || ''),
              code: c.code || c.coupon_code || '',
              title: c.title || '',
              description: c.description || '',
              type: String(c.discount_type || '').toLowerCase() === 'percentage' ? 'percentage' : 'fixed',
              value: toNum(c.cupon_price),
              expiry: parseCouponDate(c.expired_at),
            }))
            // unparseable / missing expiry = keep; only drop coupons that really expired
            .filter((c) => c.id && c.code && (!c.expiry || c.expiry.getTime() > now)),
        );
      } catch (err) {
        logErr('Coupons error:', err);
      }
    })();
  }, [userId]);

  /* ── wallet history ── */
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

  /* ── cart actions (same flow as ProviderServicesPage) ── */
  // add_to_cart -> show_cart. qty 0 removes the product from the cart.
  const pushCartItem = async (item, { qty, warranty }) => {
    const body = {
      userid: userId,
      vendor_id: item.vendorId,
      cat_id: item.categoryId,
      product_id: item.productId,
      qty,
      warrenty_status: warranty ? '1' : '0',
      service_type: item.selectedType || 'home',
      addons: '',
    };
    log('add_to_cart request', body);
    const res = await add_to_cart(body);
    log('add_to_cart response', res);
    if (!isTrue(res?.result)) throw new Error(res?.msg || 'Could not update your cart.');
    await loadCart();
  };

  // One request per item at a time: optimistic update, revert if the API fails.
  const updateCartItem = async (id, { qty, warranty }) => {
    const item = cartItems.find((i) => i.id === id);
    if (!item || cartLock.current.has(id)) return;

    cartLock.current.add(id);
    setBusyItems((prev) => ({ ...prev, [id]: true }));

    const removing = qty <= 0;
    if (removing) {
      setCartItems((prev) => prev.filter((i) => i.id !== id));
    } else {
      setCartItems((prev) =>
        prev.map((i) => (i.id === id ? { ...i, qty, warrantyStatus: warranty } : i)),
      );
    }

    try {
      await pushCartItem(item, { qty: removing ? 0 : qty, warranty: removing ? false : warranty });
    } catch (err) {
      logErr('add_to_cart error:', err);
      if (removing) {
        await loadCart();
      } else {
        setCartItems((prev) => prev.map((i) => (i.id === id ? item : i)));
      }
      notify(
        'error',
        'Cart Not Updated',
        err.message || 'Could not update your cart. Please try again.',
      );
    } finally {
      cartLock.current.delete(id);
      setBusyItems((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const handleRemoveItem = (id) => updateCartItem(id, { qty: 0, warranty: false });

  const handleChangeQty = (id, delta) => {
    const item = cartItems.find((i) => i.id === id);
    if (!item) return;
    updateCartItem(id, { qty: item.qty + delta, warranty: item.warrantyStatus });
  };

  /* ── coupon actions ── */
  const applyCoupon = async (promo) => {
    setPromoError('');
    try {
      log('apply_coupon request', { coupon_code_id: promo.id, code: promo.code });
      const res = await apply_coupon({ userid: userId, coupon_code_id: promo.id });
      log('apply_coupon response', res);
      if (isTrue(res?.result)) {
        setAppliedPromo(promo);
        setPromoCode('');
        await loadCart();
        notify(
          'success',
          'Coupon Applied',
          `You saved ${money(toNum(res?.data?.discount))} on this order`,
        );
      } else {
        setPromoError(res?.msg || 'Failed to apply coupon');
        setAppliedPromo(null);
      }
    } catch (err) {
      logErr('apply_coupon error:', err);
      setPromoError('Something went wrong. Try again.');
    }
  };

  const handleApplyTyped = () => {
    const typed = promoCode.trim().toUpperCase();
    if (!typed) return setPromoError('Please enter a coupon code');
    const matched = promoCodes.find((p) => p.code.toUpperCase() === typed);
    if (!matched) {
      setAppliedPromo(null);
      return setPromoError('Invalid promo code');
    }
    applyCoupon(matched);
  };

  const handleRemovePromo = async () => {
    try {
      await remove_coupon({ userid: userId });
    } catch (err) {
      logErr('remove_coupon error:', err);
    }
    setAppliedPromo(null);
    setPromoCode('');
    setPromoError('');
    setCartSummary((prev) => ({ ...(prev || {}), discount: 0 }));
    await loadCart();
    notify('success', 'Coupon Removed', 'Coupon has been removed from your order.');
  };

  /* ── totals ── */
 const itemTotal = toNum(cartSummary?.item_total);
const warrantyTotal = toNum(cartSummary?.warranty_total);
const discount = toNum(cartSummary?.discount);
const taxesAndFee = toNum(cartSummary?.hst_amount);
const deliveryApplied = deliveryCharge; // API delivery_charge (already inside price_final)
const firstBookingDiscount = toNum(cartSummary?.first_booking_discount_amount);
const referralDiscount = toNum(cartSummary?.referral_discount_amount);

const grandTotal = toNum(cartSummary?.price_final); // API ka final amount

const savings = discount; // API coupon discount
const walletUsed = useWallet ? Math.min(walletBalance, grandTotal) : 0;
const payable = Math.max(0, grandTotal - walletUsed);

  const selectedAddress = addresses.find((a) => a.id === selectedAddressId);
  const selectedVendorAddress = vendorAddresses.find((a) => a.id === selectedVendorAddressId);
  // home/delivery items => user address chahiye, onsite items => vendor address chahiye (dono ho to dono)
  const step2Done = (!hasHomeSide || !!selectedAddress) && (!hasOnsite || !!selectedVendorAddress);
  const homeSlotDone = !hasHomeSide || (!!home.date && !!home.slot);
  const onsiteSlotDone = !hasOnsite || (!!onsite.date && !!onsite.slot);
  const step3Done = step2Done && homeSlotDone && onsiteSlotDone;
  const slotsEditing = home.editing || onsite.editing;
  const canBook = step3Done && hasCart && !checkingVendor && vendorState === true;

  /* ── booking / payment ── */
  // paymentDetails.transactionId => Stripe se mila transaction id (sirf jab card se paisa gaya ho)
  const handleConfirmBooking = async (paymentDetails = {}) => {
    log('handleConfirmBooking called', {
      paymentDetails,
      grandTotal,
      walletUsed,
      payable,
      useWallet,
      hasHomeSide,
      hasOnsite,
    });

    if (!hasCart) return notify('warning', 'Cart Empty', 'Your cart is empty.');
    if (hasHomeSide && !selectedAddress)
      return notify('warning', 'Address Required', 'Please select an address.');
    if (hasOnsite && !selectedVendorAddress)
      return notify(
        'warning',
        'Onsite Location Required',
        'Please select an onsite service location.',
      );
    if (hasHomeSide && (!home.date || !home.slot || !home.slotId)) {
      warn('Home slot missing', { date: home.date, slot: home.slot, slotId: home.slotId });
      return notify(
        'warning',
        'Home Slot Required',
        'Please select a date and time slot for your home service.',
      );
    }
    if (hasOnsite && (!onsite.date || !onsite.slot || !onsite.slotId)) {
      warn('Onsite slot missing', { date: onsite.date, slot: onsite.slot, slotId: onsite.slotId });
      return notify(
        'warning',
        'Onsite Slot Required',
        'Please select a date and time slot for your onsite service.',
      );
    }

    // Poora payment wallet se => "Wallet". Warna Stripe ka transaction id.
    const paidFullyByWallet = payable <= 0;
    const transactionId = paidFullyByWallet ? 'Wallet' : String(paymentDetails.transactionId || '');
    log('transaction_id decided', { paidFullyByWallet, transactionId });

    if (!transactionId) {
      logErr('Stripe transaction id missing — booking not created');
      return notify(
        'error',
        'Payment Error',
        'Payment reference is missing. Please contact support.',
      );
    }

    const userAddress = selectedAddress || addresses[0] || null;

    const payload = {
      vendor_id: String(vendorId),
      address_id: String(userAddress?.id || ''),
      vendor_address_id: String(
        selectedVendorAddress?.id || userAddress?.vendor_address_id || userAddress?.id || '',
      ),
      // Sirf ek type ho to dono pair me wahi slot jata hai
      date: String(home.date || onsite.date || ''),
      time_slote_id: String(home.slotId || onsite.slotId || ''),
      onsite_date: String(onsite.date || home.date || ''),
      onsite_time_slote_id: String(onsite.slotId || home.slotId || ''),
      userid: String(userId),
      transaction_id: transactionId,
      totalAmount: String(grandTotal),
      walletAmount: String(walletUsed),
      wallet_type:
        walletUsed > 0
          ? payable > 0
            ? 'wallet+stripe'
            : 'wallet'
          : payable > 0
            ? 'stripe'
            : 'wallet',
      amount: String(payable),
      cat_id: String(cartItems[0]?.categoryId || ''),
      product_id: String(productId),
      pickup_type: '', // abhi ke liye khali
      DeliveryCharge: '', // abhi ke liye khali
    };

    console.log(`${TAG} book_now payload:`, payload);
    console.log(`${TAG} book_now payload (JSON):\n${JSON.stringify(payload, null, 2)}`);
    setBookingLoading(true);

    try {
      const bookingRes = await book_now(payload);
      console.log(`${TAG} book_now response:`, bookingRes);

      if (!isTrue(bookingRes?.result)) {
        logErr('book_now failed', bookingRes);
        return notify(
          'error',
          'Booking Failed',
          bookingRes?.msg || 'Booking failed. Please try again.',
        );
      }

      log('Booking placed successfully');
      setPlacedBooking({
        items: [...cartItems],
        address: hasHomeSide ? selectedAddress?.addressLine || '' : '',
        onsiteAddress: hasOnsite ? selectedVendorAddress?.addressLine || '' : '',
        homeDate: hasHomeSide ? home.date : '',
        homeSlot: hasHomeSide ? home.slot : '',
        onsiteDate: hasOnsite ? onsite.date : '',
        onsiteSlot: hasOnsite ? onsite.slot : '',
        itemTotal,
        warrantyTotal,
        taxesAndFee,
        deliveryCharge: deliveryApplied,
        discount,
        totalPaid: grandTotal,
        walletUsed,
        stripePaid: payable,
        savings,
      });
    } catch (err) {
      logErr('book_now error:', err);
      notify('error', 'Booking Failed', 'Booking failed. Please try again.');
    } finally {
      setBookingLoading(false);
    }
  };

  const handleStripePayment = async () => {
    if (!userId) return notify('error', 'Login Required', 'User ID missing.');

    setPaymentLoading(true);
    try {
      // Poora wallet se: card ki zarurat nahi
      if (payable <= 0) {
        log('Paying fully via wallet', { grandTotal, walletUsed });
        setShowWalletModal(false);
        await handleConfirmBooking();
        return;
      }

      const amountInCents = Math.round(payable * 100);
      if (amountInCents < 50) {
        return notify('warning', 'Amount Too Low', 'Minimum $0.50 required for card payment.');
      }

      // backend sirf userid, amount, currency leta hai
      const paymentBody = {
        userid: userId,
        amount: amountInCents,
        currency: 'usd',
      };

      log('new_payment_process request', paymentBody);
      const res = await new_payment_process(paymentBody);
      log('new_payment_process response', res);

      const ok = res?.status === 'success';
      if (!ok)
        return notify('error', 'Payment Failed', res?.message || res?.msg || 'Payment failed.');

      // backend: paymentIntent = client_secret, publishKey = Stripe publishable key
      const intent = res?.paymentIntent;
      if (!intent) {
        logErr('No paymentIntent in response', res);
        return notify(
          'error',
          'Payment Error',
          'Payment could not be initialized. Please try again.',
        );
      }

      log('Opening Stripe payment modal');
      setStripeClientSecret(intent);
      setShowWalletModal(false);
      setShowStripeModal(true);
    } catch (err) {
      logErr('Payment error:', err);
      notify('error', 'Something Went Wrong', 'Payment could not be completed. Try again.');
    } finally {
      setPaymentLoading(false);
    }
  };

  const handleProceed = () => {
    if (hasHomeSide && !selectedAddress)
      return notify('warning', 'Address Required', 'Please select an address to continue.');
    if (hasOnsite && !selectedVendorAddress)
      return notify(
        'warning',
        'Onsite Location Required',
        'Please select an onsite service location to continue.',
      );
    if (!homeSlotDone)
      return notify(
        'warning',
        'Home Slot Required',
        'Please select a date and time slot for your home service.',
      );
    if (!onsiteSlotDone)
      return notify(
        'warning',
        'Onsite Slot Required',
        'Please select a date and time slot for your onsite service.',
      );
    if (checkingVendor) return notify('warning', 'Please Wait', 'Checking vendor availability...');
    if (vendorState !== true)
      return notify(
        'error',
        'Vendor Not Available',
        'Vendor is not available for this address. Please change the address or services.',
      );
    log('Proceed to payment', { grandTotal, walletBalance });
    setShowWalletModal(true);
  };

  const closeStripe = () => {
    setShowStripeModal(false);
    setStripeClientSecret('');
  };

  /* ───────────── screens ───────────── */
  if (placedBooking) {
    const b = placedBooking;
    return (
      <div className="min-h-screen bg-[#F5F5FC]" style={FONT}>
        <div className="max-w-xl mx-auto px-4 py-10">
          <div className={`${CARD} overflow-hidden`}>
            <BookingSuccess providerName={provider.name} subCategory={provider.subCategory} />

            <div className="p-6 space-y-5">
              <div className="space-y-3">
                {b.items.map((item) => (
                  <div key={item.id} className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-2xl overflow-hidden bg-gray-100 flex-shrink-0">
                      <SmartImg
                        src={item.image}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold truncate" style={{ color: NAVY }}>
                        {item.name}
                      </p>
                      <p className="text-xs text-gray-500">
                        Qty {item.qty}
                        {item.warrantyStatus && item.warrantyAmount > 0
                          ? ` · Warranty ${money(item.warrantyAmount)}`
                          : ''}
                      </p>
                    </div>
                    <span className="text-sm font-extrabold" style={{ color: NAVY }}>
                      {money(item.price)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#F5F5FC] p-4 space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                    <FiCalendar /> Schedule
                  </p>
                  {b.homeDate && (
                    <div>
                      <p className="text-xs text-gray-500">Home service</p>
                      <p className="text-sm font-bold" style={{ color: NAVY }}>
                        {formatSlotDate(b.homeDate)}
                      </p>
                      <p className="text-sm text-gray-600">{b.homeSlot}</p>
                    </div>
                  )}
                  {b.onsiteDate && (
                    <div>
                      <p className="text-xs text-gray-500">Onsite service</p>
                      <p className="text-sm font-bold" style={{ color: NAVY }}>
                        {formatSlotDate(b.onsiteDate)}
                      </p>
                      <p className="text-sm text-gray-600">{b.onsiteSlot}</p>
                    </div>
                  )}
                </div>
                <div className="rounded-2xl bg-[#F5F5FC] p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                    <FiMapPin /> Address
                  </p>
                  {b.address && (
                    <p className="mt-1.5 text-sm text-gray-700 leading-relaxed line-clamp-3">
                      {b.onsiteAddress ? 'Home: ' : ''}
                      {b.address}
                    </p>
                  )}
                  {b.onsiteAddress && (
                    <p className="mt-1.5 text-sm text-gray-700 leading-relaxed line-clamp-3">
                      Onsite: {b.onsiteAddress}
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-gray-100 p-4 space-y-2.5 text-sm">
                <Row label="Item total" value={money(b.itemTotal)} />
                {b.warrantyTotal > 0 && <Row label="Warranty" value={money(b.warrantyTotal)} />}
                {b.taxesAndFee > 0 && <Row label="Taxes & fees" value={money(b.taxesAndFee)} />}
                {b.deliveryCharge > 0 && (
                  <Row label="Delivery charge" value={money(b.deliveryCharge)} />
                )}
                {b.discount > 0 && (
                  <Row label="Coupon discount" value={`-${money(b.discount)}`} tone="green" />
                )}
                <div className="border-t border-dashed border-gray-200 pt-3 flex justify-between items-baseline">
                  <span className="font-bold" style={{ color: NAVY }}>
                    Total paid
                  </span>
                  <span className="text-xl font-extrabold" style={{ color: NAVY }}>
                    {money(b.totalPaid)}
                  </span>
                </div>
                {b.walletUsed > 0 && <Row label="Paid via wallet" value={money(b.walletUsed)} />}
                {b.stripePaid > 0 && <Row label="Paid via card" value={money(b.stripePaid)} />}
              </div>

              {b.savings > 0 && (
                <Banner tone="green" icon={<FiCheckCircle className="flex-shrink-0" />}>
                  You saved {money(b.savings)} on this booking
                </Banner>
              )}

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => navigate('/dashboard/bookings')}
                  className={`${PRIMARY_BTN} py-3.5 rounded-2xl font-bold text-sm transition`}
                >
                  My bookings
                </button>
                <button
                  onClick={() => navigate('/')}
                  className="py-3.5 rounded-2xl font-bold text-sm border border-gray-200 bg-white hover:bg-gray-50 transition"
                  style={{ color: NAVY }}
                >
                  Go to home
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (loadingCart) {
    return (
      <div className="min-h-[60vh] bg-[#F5F5FC] flex items-center justify-center" style={FONT}>
        <div className="text-center">
          <Spinner className="h-10 w-10 mx-auto" />
          <p className="mt-4 text-sm text-gray-500">Loading your cart...</p>
        </div>
      </div>
    );
  }

  if (!hasCart) {
    return (
      <div className="min-h-[70vh] bg-[#F5F5FC] flex items-center justify-center p-4" style={FONT}>
        <div className={`${CARD} p-10 text-center max-w-md w-full`}>
          <div className="w-16 h-16 bg-[#F1EDFF] text-[#6C4DF6] rounded-full flex items-center justify-center mx-auto mb-4">
            <FaConciergeBell className="text-2xl" />
          </div>
          <h3 className="text-xl font-extrabold" style={{ color: NAVY }}>
            Your cart is empty
          </h3>
          <p className="text-sm text-gray-500 mt-2 max-w-xs mx-auto leading-relaxed">
            Select services from the professional's profile before placing a booking.
          </p>
          <button
            onClick={() => navigate(-1)}
            className={`${PRIMARY_BTN} mt-6 px-7 py-3 rounded-2xl text-sm font-bold transition`}
          >
            Select services
          </button>
        </div>
      </div>
    );
  }

  const ctaLabel = (
    <>
      <span className="font-extrabold">{money(grandTotal)}</span>
      <span className="inline-flex items-center gap-2 font-bold">
        Confirm & book <FiChevronRight />
      </span>
    </>
  );
  const ctaClass = `w-full py-4 rounded-2xl text-sm transition flex items-center justify-between px-5 ${
    canBook ? PRIMARY_BTN : 'bg-gray-200 text-gray-400 cursor-not-allowed shadow-none'
  }`;

  const progress = [
    { label: 'Contact', done: !!phoneNumber },
    { label: 'Address', done: step2Done },
    { label: 'Slot', done: step3Done },
    { label: 'Payment', done: false },
  ];

  const slotPendingMsg = !homeSlotDone
    ? 'Pick a date and time slot for your home service.'
    : 'Pick a date and time slot for your onsite service.';

  return (
    <div className="min-h-screen bg-[#F5F5FC] pb-28 lg:pb-10" style={FONT}>
      <main className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-10 py-6">
        {/* ── hero ── */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0B0B2B] via-[#1B1659] to-[#3B2A9E] px-5 py-5 sm:px-8 sm:py-6 mb-6 shadow-lg shadow-[#6C4DF6]/10">
          <div className="pointer-events-none absolute -top-20 -right-10 h-56 w-56 rounded-full bg-[#FFC20E]/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/4 h-52 w-52 rounded-full bg-[#6C4DF6]/40 blur-3xl" />
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)',
              backgroundSize: '18px 18px',
            }}
          />
          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <button
                onClick={() => navigate(-1)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/70 hover:text-white transition"
              >
                <FiArrowLeft /> Back to services
              </button>
              <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                Confirm your booking
              </h1>
              <div className="mt-3 flex flex-wrap gap-2">
                {progress.map((p) => (
                  <span
                    key={p.label}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold border ${
                      p.done
                        ? 'bg-[#FFC20E] text-[#0B0B2B] border-[#FFC20E]'
                        : 'bg-white/10 text-white/80 border-white/20'
                    }`}
                  >
                    {p.done && <FiCheck />} {p.label}
                  </span>
                ))}
              </div>
            </div>

            {provider.name && (
              <div className="hidden sm:flex items-center gap-3 flex-shrink-0">
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#FFD85A]">
                    Your professional
                  </p>
                  <p className="text-lg font-extrabold text-white capitalize max-w-[220px] truncate">
                    {provider.name}
                  </p>
                  {provider.subCategory && (
                    <p className="text-xs text-white/70">{provider.subCategory}</p>
                  )}
                </div>
                <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl overflow-hidden border border-white/25 bg-white/10 ring-4 ring-[#FFC20E]/20">
                  <SmartImg
                    src={provider.image}
                    alt={provider.name}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            )}
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_460px] gap-6 items-start">
          {/* ── left: steps ── */}
          <div className="space-y-4">
            <div className={`${CARD} divide-y divide-gray-100`}>
              {/* 2 · address (home / delivery) */}
              {hasHomeSide && (
                <Step
                  n={2}
                  title={hasOnsite ? 'Home service address' : 'Service address'}
                  status={selectedAddress && !isAddressSelectOpen ? 'done' : 'active'}
                  action={
                    selectedAddress && !isAddressSelectOpen ? (
                      <LinkBtn onClick={() => setIsAddressSelectOpen(true)}>Change</LinkBtn>
                    ) : null
                  }
                >
                  {loadingAddresses ? (
                    <p className="text-sm text-gray-400 py-2">Loading addresses...</p>
                  ) : isAddressSelectOpen ? (
                    <div className="mt-2 space-y-3">
                      {addresses.length === 0 ? (
                        <div className="text-center py-8 bg-[#F5F5FC] rounded-2xl border border-dashed border-gray-300">
                          <FiMapPin className="text-2xl text-gray-300 mx-auto mb-2" />
                          <p className="text-sm text-gray-500">No saved addresses yet</p>
                        </div>
                      ) : (
                        <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1 uc-scroll">
                          {addresses.map((addr) => {
                            const sel = selectedAddressId === addr.id;
                            return (
                              <div
                                key={addr.id}
                                onClick={() => {
                                  log('user address selected', addr);
                                  setSelectedAddressId(addr.id);
                                  storeAddress(addr);
                                  setIsAddressSelectOpen(false);
                                }}
                                className={`p-4 rounded-2xl border-2 transition cursor-pointer flex gap-3 items-start ${
                                  sel
                                    ? 'border-[#6C4DF6] bg-[#F5F2FF]'
                                    : 'border-gray-100 hover:border-[#6C4DF6]/40 bg-white'
                                }`}
                              >
                                <div
                                  className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                                    sel ? 'border-[#6C4DF6]' : 'border-gray-300'
                                  }`}
                                >
                                  {sel && <div className="w-2.5 h-2.5 rounded-full bg-[#6C4DF6]" />}
                                </div>
                                <div className="min-w-0 flex-1 space-y-1">
                                  {addr.tag && (
                                    <span className="inline-block text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#EEE9FF] text-[#6C4DF6]">
                                      {addr.tag}
                                    </span>
                                  )}
                                  <p className="text-sm text-gray-700 leading-relaxed">
                                    {addr.addressLine}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                      <button
                        onClick={() => setIsLocationModalOpen(true)}
                        className="w-full py-3.5 rounded-2xl text-sm font-bold border-2 border-dashed border-[#6C4DF6]/50 text-[#6C4DF6] hover:bg-[#F5F2FF] transition inline-flex items-center justify-center gap-2"
                      >
                        <FiPlus /> Add a new address
                      </button>
                    </div>
                  ) : selectedAddress ? (
                    <div className="flex items-start gap-2 text-sm text-gray-600 leading-relaxed">
                      <FiMapPin className="mt-1 text-[#6C4DF6] flex-shrink-0" />
                      <span>{selectedAddress.addressLine}</span>
                    </div>
                  ) : (
                    <button
                      onClick={() => setIsAddressSelectOpen(true)}
                      className={`${PRIMARY_BTN} w-full py-3 rounded-2xl font-bold text-sm mt-1`}
                    >
                      Select address
                    </button>
                  )}
                </Step>
              )}

              {/* 2b · onsite service location (vendor addresses) */}
              {hasOnsite && (
                <Step
                  n={hasHomeSide ? '2b' : 2}
                  title="Onsite service location"
                  status={selectedVendorAddress && !isVendorAddressOpen ? 'done' : 'active'}
                  action={
                    selectedVendorAddress && !isVendorAddressOpen && vendorAddresses.length > 1 ? (
                      <LinkBtn onClick={() => setIsVendorAddressOpen(true)}>Change</LinkBtn>
                    ) : null
                  }
                >
                  <p className="text-xs text-gray-500 mb-2">
                    You will visit the professional's location for the onsite service.
                  </p>

                  {loadingAddresses ? (
                    <p className="text-sm text-gray-400 py-2">Loading locations...</p>
                  ) : vendorAddresses.length === 0 ? (
                    <div className="text-center py-8 bg-[#F5F5FC] rounded-2xl border border-dashed border-gray-300">
                      <FiMapPin className="text-2xl text-gray-300 mx-auto mb-2" />
                      <p className="text-sm text-gray-500">No onsite locations available</p>
                    </div>
                  ) : isVendorAddressOpen || !selectedVendorAddress ? (
                    <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1 uc-scroll">
                      {vendorAddresses.map((addr) => {
                        const sel = selectedVendorAddressId === addr.id;
                        return (
                          <div
                            key={addr.id}
                            onClick={() => {
                              log('vendor address selected', addr);
                              setSelectedVendorAddressId(addr.id);
                              setIsVendorAddressOpen(false);
                            }}
                            className={`p-4 rounded-2xl border-2 transition cursor-pointer flex gap-3 items-start ${
                              sel
                                ? 'border-[#6C4DF6] bg-[#F5F2FF]'
                                : 'border-gray-100 hover:border-[#6C4DF6]/40 bg-white'
                            }`}
                          >
                            <div
                              className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                                sel ? 'border-[#6C4DF6]' : 'border-gray-300'
                              }`}
                            >
                              {sel && <div className="w-2.5 h-2.5 rounded-full bg-[#6C4DF6]" />}
                            </div>
                            <div className="min-w-0 flex-1 space-y-1">
                              {addr.distanceKm > 0 && (
                                <span className="inline-block text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#EEE9FF] text-[#6C4DF6]">
                                  {addr.distanceKm.toFixed(1)} km away
                                </span>
                              )}
                              <p className="text-sm text-gray-700 leading-relaxed">
                                {addr.addressLine}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex items-start gap-2 text-sm text-gray-600 leading-relaxed">
                      <FiMapPin className="mt-1 text-[#6C4DF6] flex-shrink-0" />
                      <span>
                        {selectedVendorAddress.addressLine}
                        {selectedVendorAddress.distanceKm > 0 && (
                          <span className="ml-2 text-xs text-gray-400">
                            ({selectedVendorAddress.distanceKm.toFixed(1)} km away)
                          </span>
                        )}
                      </span>
                    </div>
                  )}
                </Step>
              )}

              {/* 3 · home service slot */}
              {hasHomeSide && (
                <SlotStep
                  n={3}
                  title="When would you like your Home Service?"
                  locked={!step2Done}
                  sel={home}
                  dateSlots={dateSlots}
                />
              )}

              {/* 3b · onsite service slot */}
              {hasOnsite && (
                <SlotStep
                  n={hasHomeSide ? '3b' : 3}
                  title="When would you like your Onsite Service?"
                  locked={!step2Done}
                  sel={onsite}
                  dateSlots={dateSlots}
                />
              )}

              {/* 4 · payment */}
              <Step n={4} title="Payment" status={step3Done && !slotsEditing ? 'active' : 'locked'}>
                {step3Done && !slotsEditing && (
                  <div
                    onClick={handleProceed}
                    className="mt-1 p-4 rounded-2xl border-2 border-[#6C4DF6] bg-[#F5F2FF] flex items-center gap-3 cursor-pointer hover:shadow-md transition"
                  >
                    <div className="w-10 h-10 rounded-xl bg-white text-[#6C4DF6] flex items-center justify-center shadow-sm">
                      <FiCreditCard className="text-lg" />
                    </div>
                    <div className="flex-1">
                      <h4 className="text-sm font-bold" style={{ color: NAVY }}>
                        Pay securely online
                      </h4>
                      <p className="text-xs text-gray-600 mt-0.5">
                        Use your wallet balance and/or card via Stripe
                      </p>
                    </div>
                    <FiChevronRight className="text-[#6C4DF6]" />
                  </div>
                )}
              </Step>
            </div>
          </div>

          {/* ── right: summary ── */}
          <div className="space-y-4 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-1 uc-scroll">
            <div className={`${CARD} p-5`}>
              <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                <h3 className="text-lg font-extrabold" style={{ color: NAVY }}>
                  {provider.subCategory || 'Your services'}
                </h3>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#EEE9FF] text-[#6C4DF6]">
                  {cartItems.length} {cartItems.length === 1 ? 'item' : 'items'}
                </span>
              </div>

              <div className="divide-y divide-gray-100">
                {cartItems.map((item) => {
                  const busy = !!busyItems[item.id];
                  return (
                    <div key={item.id} className="py-2.5">
                      <div className="flex gap-3">
                        {/* image */}
                        <div className="w-20 h-20 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0 shadow-sm">
                          <SmartImg
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover"
                            iconClass="text-3xl"
                          />
                        </div>

                        {/* right side */}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <h4
                              className="text-base font-medium leading-snug"
                              style={{ color: NAVY }}
                            >
                              {item.name}
                            </h4>
                            <span
                              className="text-base font-medium whitespace-nowrap flex-shrink-0"
                              style={{ color: NAVY }}
                            >
                              {money(item.price)}
                              {item.qty > 1 && (
                                <span className="ml-1 text-xs font-normal text-gray-500">× {item.qty}</span>
                              )}
                            </span>
                          </div>

                          {item.warrantyStatus && item.warrantyAmount > 0 && (
                            <p className="mt-0.5 text-xs font-medium text-[#07794c]">
                              + Warranty {money(item.warrantyAmount)}
                              {item.warrantyDuration ? ` (${item.warrantyDuration})` : ''}
                            </p>
                          )}

                          <div className="mt-1 flex items-center justify-between gap-2 flex-wrap">
                            {item.selectedType && (
                              <span className="text-xs font-medium" style={{ color: NAVY }}>
                                Service Type - {item.selectedType}
                              </span>
                            )}

                            <div className="flex items-center gap-1.5 ml-auto">
                              <QtyStepper
                                qty={item.qty}
                                disabled={busy}
                                onMinus={() => handleChangeQty(item.id, -1)}
                                onPlus={() => handleChangeQty(item.id, 1)}
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveItem(item.id)}
                                disabled={busy}
                                title="Remove"
                                aria-label="Remove item"
                                className="w-8 h-8 rounded-full border border-gray-200 bg-white text-gray-700 hover:text-red-500 hover:border-red-200 flex items-center justify-center transition flex-shrink-0 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <FiTrash2 className="text-sm" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* coupon */}
            <div className="rounded-xl bg-[#EDF7F2] border border-[#DCEFE4] shadow-[0_2px_8px_rgba(0,0,0,0.1)] p-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                {/* icon + text */}
                <div className="flex items-center gap-2.5 flex-1 min-w-[180px]">
                  <div className="w-9 h-9 rounded-full bg-[#1B9A5B] text-white flex items-center justify-center flex-shrink-0">
                    <FiTag className="text-base" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold leading-tight" style={{ color: NAVY }}>
                      Have a Promo Code?
                    </p>
                    <p className="text-[11px] text-gray-600 leading-tight mt-0.5">
                      Apply and get exciting discounts
                    </p>
                  </div>
                </div>

                {/* input + apply/remove */}
                <div className="flex items-center gap-2 flex-1 min-w-[240px]">
                  <input
                    type="text"
                    placeholder="Enter Promo Code"
                    value={appliedPromo ? appliedPromo.code : promoCode}
                    readOnly={!!appliedPromo}
                    onChange={(e) => {
                      setPromoCode(e.target.value.toUpperCase());
                      setPromoError('');
                    }}
                    className="flex-1 min-w-0 rounded-full border border-gray-200 bg-white px-3.5 py-2 text-xs font-semibold tracking-wide placeholder:font-normal placeholder:text-gray-400 focus:border-[#1B9A5B] focus:ring-0"
                    style={{ color: NAVY }}
                  />
                  {appliedPromo ? (
                    <button
                      type="button"
                      onClick={handleRemovePromo}
                      className="rounded-full bg-[#F20000] hover:bg-[#d40000] text-white px-4 py-2 text-xs font-semibold transition"
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleApplyTyped}
                      className="rounded-full bg-[#1B9A5B] hover:bg-[#158049] text-white px-4 py-2 text-xs font-semibold transition"
                    >
                      Apply
                    </button>
                  )}
                </div>
              </div>

              {promoError && (
                <p className="mt-1.5 text-[#b32306] text-[11px] font-semibold flex items-center gap-1">
                  <FiAlertCircle /> {promoError}
                </p>
              )}

              {/* view all offers */}
              <div className="mt-1.5 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowOfferModal(true)}
                  className="inline-flex items-center gap-0.5 text-xs font-bold text-[#0F8A52] hover:underline"
                >
                  View All Offers <FiChevronRight />
                </button>
              </div>
            </div>

            <div className={`${CARD} p-5 space-y-5`}>
              <h3 className="text-lg font-extrabold" style={{ color: NAVY }}>
                Payment summary
              </h3>

              <div className="space-y-5">
                <SummaryRow icon={MdShoppingCart} label="Item Total" value={money(itemTotal)} />

                {discount > 0 && (
                  <SummaryRow
                    icon={MdDiscount}
                    label="Discount"
                    sub={appliedPromo?.code ? `Coupon ${appliedPromo.code}` : ''}
                    value={
                      <span className="inline-flex items-center gap-3">
                        {String(cartSummary?.discount_percent ?? '').trim() !== '' &&
                          String(cartSummary.discount_percent).trim() !== '0' && (
                            <span>{cartSummary.discount_percent}</span>
                          )}
                        <span>-{money(discount)}</span>
                      </span>
                    }
                    valueClass="text-[#E5262E]"
                  />
                )}
                {firstBookingDiscount > 0 && (
                  <SummaryRow
                    icon={MdDiscount}
                    label="First booking discount"
                    sub={cartSummary?.first_booking_discount_note || ''}
                    value={`-${money(firstBookingDiscount)}`}
                    valueClass="text-[#E5262E]"
                  />
                )}
                {referralDiscount > 0 && (
                  <SummaryRow
                    icon={MdDiscount}
                    label="Referral discount"
                    sub={cartSummary?.referral_discount_note || ''}
                    value={`-${money(referralDiscount)}`}
                    valueClass="text-[#E5262E]"
                  />
                )}

                {warrantyTotal > 0 && (
                  <SummaryRow
                    icon={MdVerifiedUser}
                    label={
                      <span className="inline-flex items-center gap-1.5">
                        Warranty
                        <button
                          type="button"
                          onClick={() => setShowWarrantyTerms(true)}
                          aria-label="View warranty terms & conditions"
                          title="Warranty Terms & Conditions"
                          className="inline-flex items-center justify-center rounded-full text-[#6C4DF6] transition hover:text-[#4B2FD6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6C4DF6]/40"
                        >
                          <FaInfoCircle className="text-[13px]" />
                        </button>
                      </span>
                    }
                    value={money(warrantyTotal)}
                  />
                )}

                {deliveryApplied > 0 && (
                  <SummaryRow
                    icon={MdLocalShipping}
                    label="Delivery charge"
                    sub={deliveryChargeMsg || ''}
                    value={money(deliveryApplied)}
                  />
                )}

                <SummaryRow
                  icon={MdLocalOffer}
                  label={`HST${cartSummary?.hst ? ` @ ${cartSummary.hst}` : ''}`}
                  value={money(taxesAndFee)}
                  onClick={() => setShowBreakup(true)}
                />

                {cartSummary?.reward > 0 && (
                  <SummaryRow
                    icon={MdCardGiftcard}
                    label="Reward"
                    sub="(add in your wallet)"
                    value={money(cartSummary.reward)}
                    valueClass="text-[#16A34A]"
                  />
                )}

                {/* Total = API price_final */}
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#EDF7F2] px-4 py-3.5 shadow-[0_2px_8px_rgba(0,0,0,0.08)]">
                  <span className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/80 text-[#0B0B2B]">
                      <MdAccountBalanceWallet className="text-[20px]" />
                    </span>
                    <span className="text-lg font-extrabold" style={{ color: NAVY }}>
                      Total
                    </span>
                  </span>
                  <span className="text-xl font-extrabold" style={{ color: NAVY }}>
                    {money(grandTotal)}
                  </span>
                </div>
              </div>

              <div className="border-t border-gray-100 pt-4 space-y-3">
                {checkingVendor && selectedAddress && (
                  <Banner tone="gray" icon={<Spinner className="h-4 w-4" />}>
                    Checking vendor availability...
                  </Banner>
                )}
                {!checkingVendor && hasHomeSide && vendorState === true && vendorCheckMsg && (
                  <Banner tone="green" icon={<FiCheckCircle className="flex-shrink-0" />}>
                    {vendorCheckMsg}
                  </Banner>
                )}
                {!checkingVendor && hasHomeSide && vendorState === false && (
                  <Banner tone="red" icon={<FiAlertCircle className="flex-shrink-0" />}>
                    {vendorCheckMsg}
                  </Banner>
                )}

                <button onClick={handleProceed} disabled={!canBook} className={ctaClass}>
                  {ctaLabel}
                </button>

                {!step2Done && (
                  <p className="text-[#b32306] text-xs text-center">
                    {hasHomeSide && !selectedAddress
                      ? 'Select an address to continue.'
                      : 'Select an onsite service location to continue.'}
                  </p>
                )}
                {step2Done && !step3Done && (
                  <p className="text-[#b32306] text-xs text-center">{slotPendingMsg}</p>
                )}

                <p className="flex items-center justify-center gap-1.5 text-[11px] text-gray-400">
                  <FiLock /> Payments are encrypted and processed securely by Stripe
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* mobile sticky CTA */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-gray-100 p-3 shadow-[0_-8px_30px_rgba(11,11,43,0.08)]">
        <button onClick={handleProceed} disabled={!canBook} className={ctaClass}>
          {ctaLabel}
        </button>
      </div>
      {/* ── booking loader ── */}
      {bookingLoading && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0B0B2B]/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl px-8 py-7 text-center shadow-2xl max-w-xs w-[90%]">
            <Spinner className="h-10 w-10 mx-auto" />
            <p className="mt-4 text-base font-extrabold" style={{ color: NAVY }}>
              Confirming your booking...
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
            className="absolute inset-0 bg-[#0B0B2B]/60 backdrop-blur-sm animate-fade-in"
          />
          <div className="relative w-full max-w-sm bg-white rounded-3xl animate-scale-in p-7 text-center shadow-2xl">
            <div
              className={`w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center text-white text-2xl ${
                popup.type === 'error'
                  ? 'bg-[#dc2626]'
                  : popup.type === 'success'
                    ? 'bg-[#07794c]'
                    : 'bg-[#6C4DF6]'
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
      {/* ── coupons ── */}
      {showOfferModal && (
        <Sheet onClose={() => setShowOfferModal(false)} maxW="sm:max-w-lg">
          <SheetHeader
            title="Coupons & offers"
            sub={`${promoCodes.length} coupon${promoCodes.length !== 1 ? 's' : ''} available`}
            onClose={() => setShowOfferModal(false)}
          />

          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 bg-[#F8F8FD] uc-scroll">
            {/* enter code */}
            <div className="space-y-2">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type="text"
                    placeholder="Enter coupon code"
                    value={appliedPromo ? appliedPromo.code : promoCode}
                    onChange={(e) => {
                      if (appliedPromo) return;
                      setPromoCode(e.target.value.toUpperCase());
                      setPromoError('');
                    }}
                    readOnly={!!appliedPromo}
                    className={`w-full border-2 rounded-2xl px-4 py-3 text-sm font-bold tracking-wide transition pr-12 ${
                      appliedPromo
                        ? 'bg-[#edf7f2] border-[#cfe9dc] text-[#07794c]'
                        : 'bg-white border-gray-100 focus:border-[#6C4DF6] focus:ring-0'
                    }`}
                  />
                  {appliedPromo && (
                    <button
                      onClick={handleRemovePromo}
                      title="Remove coupon"
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-xl bg-white border border-red-200 hover:bg-red-50 flex items-center justify-center text-red-500"
                    >
                      <FiX />
                    </button>
                  )}
                </div>
                {!appliedPromo && (
                  <button
                    onClick={handleApplyTyped}
                    className={`${PRIMARY_BTN} px-6 rounded-2xl text-sm font-bold`}
                  >
                    Apply
                  </button>
                )}
              </div>

              {appliedPromo && discount > 0 && (
                <Banner tone="green" icon={<FiCheckCircle className="flex-shrink-0" />}>
                  You saved {money(discount)} on this order
                </Banner>
              )}
              {promoError && (
                <p className="text-[#b32306] text-xs font-semibold flex items-center gap-1">
                  <FiAlertCircle /> {promoError}
                </p>
              )}
            </div>

            {/* coupon list */}
            <div className="space-y-4">
              {promoCodes.length === 0 ? (
                <div className="text-center py-10 bg-white rounded-2xl border border-dashed border-gray-300">
                  <FiTag className="text-2xl text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-600 font-semibold">No coupons available</p>
                  <p className="text-xs text-gray-400 mt-1">Check back later for new offers</p>
                </div>
              ) : (
                promoCodes.map((promo) => {
                  const applied =
                    appliedPromo?.id === promo.id || appliedPromo?.code === promo.code;
                  const expiry = promo.expiry;
                  const expiryValid = !!expiry;
                  const valueLabel = couponValueLabel(promo);

                  return (
                    <div
                      key={promo.id}
                      className={`relative rounded-2xl border-2 overflow-hidden bg-white transition ${
                        applied
                          ? 'border-[#07794c] shadow-[0_6px_20px_rgba(7,121,76,0.15)]'
                          : 'border-gray-100 hover:border-[#6C4DF6]/40 hover:shadow-md'
                      }`}
                    >
                      {/* top: discount badge (% or flat $) + code */}
                      <div className="flex items-stretch">
                        <div
                          className={`w-24 sm:w-28 flex-shrink-0 flex flex-col items-center justify-center px-2 py-4 text-center ${
                            applied
                              ? 'bg-[#07794c] text-white'
                              : 'bg-gradient-to-b from-[#0B0B2B] to-[#3B2A9E] text-[#FFD85A]'
                          }`}
                        >
                          <FiTag className="text-lg mb-1" />
                          {promo.type === 'fixed' && (
                            <span className="text-[10px] font-bold uppercase tracking-wider opacity-90">
                              Flat
                            </span>
                          )}
                          <span
                            className={`font-extrabold leading-tight break-all ${
                              valueLabel.length > 6 ? 'text-base' : 'text-lg'
                            }`}
                          >
                            {valueLabel}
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
                              <span className="mt-1 inline-block rounded-md border border-dashed border-[#6C4DF6]/50 bg-[#F5F2FF] px-2 py-0.5 text-[11px] font-extrabold tracking-widest text-[#6C4DF6]">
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
                                className={`${PRIMARY_BTN} text-xs font-bold px-4 py-1.5 rounded-full flex-shrink-0`}
                              >
                                Apply
                              </button>
                            )}
                          </div>

                          {promo.description && (
                            <p className="text-xs text-gray-600 leading-relaxed">
                              {promo.description}
                            </p>
                          )}

                          {/* discount */}
                          <div className="flex items-center gap-2 rounded-xl bg-[#edf7f2] border border-[#cfe9dc] px-3 py-2">
                            <FiCheckCircle className="text-[#07794c] flex-shrink-0" />
                            <span className="text-xs font-semibold text-[#07794c]">
                              {promo.type === 'percentage' ? (
                                <>
                                  Discount: <span className="font-extrabold">{valueLabel} off</span> on your
                                  order
                                </>
                              ) : (
                                <>
                                  Flat <span className="font-extrabold">{valueLabel} off</span> on your order
                                </>
                              )}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* expiry footer */}
                      {expiryValid && (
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

      {/* ── warranty terms (warranty_note of the services with warranty) ── */}
      {showWarrantyTerms && (
        <WarrantyTermsModal
          notes={(() => {
            const withWarranty = cartItems.filter((i) => i.warrantyStatus);
            const notes = withWarranty
              .filter((i) => i.warrantyNote)
              .map((i) => ({ title: i.name, note: i.warrantyNote }));
            if (notes.length) return notes;
            return [{ note: cartSummary?.warranty_note || '' }];
          })()}
          onClose={closeWarrantyTerms}
        />
      )}

      {/* ── price breakup ── */}
      {showBreakup && (
        <Sheet onClose={() => setShowBreakup(false)} maxW="sm:max-w-sm">
          <SheetHeader title="Price breakup" onClose={() => setShowBreakup(false)} />
          <div className="p-6 space-y-3.5 text-sm">
            <Row label="Items price" value={money(itemTotal)} />
            {warrantyTotal > 0 && <Row label="Warranty" value={money(warrantyTotal)} />}
            <Row
              label={`Taxes & fees${cartSummary?.hst ? ` (${cartSummary.hst})` : ''}`}
              value={money(taxesAndFee)}
            />
            {deliveryApplied > 0 && (
              <>
                <Row label="Delivery charge" value={money(deliveryApplied)} tone="purple" />
                {deliveryChargeMsg && (
                  <p className="text-xs text-gray-400 -mt-2">{deliveryChargeMsg}</p>
                )}
              </>
            )}
            {discount > 0 && (
              <Row
                label={`Coupon (${appliedPromo.code})`}
                value={`-${money(discount)}`}
                tone="green"
              />
            )}
            <div
              className="border-t border-dashed border-gray-200 pt-3 flex justify-between font-extrabold"
              style={{ color: NAVY }}
            >
              <span>Amount to pay</span>
              <span>{money(grandTotal)}</span>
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

      {/* ── wallet / pay ── */}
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
                    className="w-5 h-5 rounded border-gray-300 text-[#6C4DF6] focus:ring-[#6C4DF6]"
                  />
                  <span className="text-sm font-bold" style={{ color: NAVY }}>
                    Use bHyyve wallet
                  </span>
                </span>
                <span className="text-sm font-extrabold" style={{ color: NAVY }}>
                  {money(walletBalance)}
                </span>
              </label>
            </div>

            <div className="px-6 py-5 space-y-2 text-sm border-b border-gray-100">
              <Row label="Total amount" value={money(grandTotal)} />
              {walletUsed > 0 && (
                <Row label="Wallet" value={`-${money(walletUsed)}`} tone="green" />
              )}
              <div className="flex justify-between pt-1">
                <span className="font-bold" style={{ color: NAVY }}>
                  To pay now
                </span>
                <span className="font-extrabold" style={{ color: PURPLE }}>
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
                    const credit =
                      (txn.type || txn.transaction_type || '').toLowerCase() === 'credit' ||
                      Number(txn.amount) > 0;
                    return (
                      <div
                        key={txn.id || idx}
                        className="flex items-center justify-between p-3 bg-[#F5F5FC] rounded-2xl"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold truncate" style={{ color: NAVY }}>
                            {txn.description || txn.note || txn.title || 'Wallet transaction'}
                          </p>
                          <p className="text-xs text-gray-400 mt-0.5">
                            {txn.created_at || txn.date || ''}
                          </p>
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
        billingName={userName}
        billingEmail={userEmail}
        billingPhone={phoneNumber}
        onSuccess={async (paymentIntent) => {
          log('Stripe payment success', paymentIntent);
          closeStripe();
          // Stripe ka transaction id (paymentIntent.id) booking me jayega
          await handleConfirmBooking({ transactionId: paymentIntent?.id || '' });
        }}
        onError={(err) => logErr('Stripe payment error:', err)}
        onClose={closeStripe}
      />

      <LocationModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        onSelectLocation={(addressText) => {
          // LocationModal already saved this address (add_address API + localStorage)
          const stored = getUserLocation();
          const newAddress = {
            id: stored?.address_id || uid('new'),
            tag: '',
            addressLine: stored?.address || addressText,
            isDefault: false,
            lat: stored?.lat || '',
            lang: stored?.lng || '',
            vendor_address_id: stored?.address_id || '',
          };
          log('new address selected', newAddress);
          setAddresses((prev) => [newAddress, ...prev.filter((a) => a.id !== newAddress.id)]);
          setSelectedAddressId(newAddress.id);
          setIsAddressSelectOpen(false);
          setIsLocationModalOpen(false);
        }}
      />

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
    </div>
  );
}

export default CreateBookingPage;

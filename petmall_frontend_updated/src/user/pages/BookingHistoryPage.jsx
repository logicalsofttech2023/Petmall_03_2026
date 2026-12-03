import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiCalendar,
  FiClock,
  FiCheckCircle,
  FiXCircle,
  FiAlertCircle,
  FiChevronLeft,
  FiChevronRight,
  FiClipboard,
  FiShield,
  FiRefreshCw,
  FiEye,
  FiPackage,
  FiFileText,
  FiCamera,
  FiMoreHorizontal,
  FiInfo,
  FiStar,
  FiDownload,
  FiX,
} from 'react-icons/fi';
import { MdVerified, MdOutlineVerifiedUser, MdOutlineAddModerator } from 'react-icons/md';
import { FaFileInvoice, FaRegFileAlt, FaConciergeBell } from 'react-icons/fa';

import { toast } from 'react-toastify';
import {
  IMAGE_BASE_URL,
  get_upcoming_booking,
  get_completed_booking,
  get_cancelled_bookings,
  get_my_warranties_booking,
  cancel_booking,
  getStored,
  get_pdf,
} from '@/user/api/userApi';

/* ───────────────────────── theme ───────────────────────── */
const NAVY = '#0B0B2B';
const PURPLE = '#6C4DF6';
const FONT = { fontFamily: 'Inter, "Segoe UI", Roboto, Arial, sans-serif' };
const API_URL = import.meta.env.VITE_API_BASE_URL;

const CARD = 'bg-white rounded-3xl border border-gray-100 shadow-[0_8px_30px_rgba(11,11,43,0.06)]';
const PRIMARY_BTN =
  'bg-yellow-500 hover:bg-yellow-600 hover:brightness-110 text-white shadow-lg shadow-[#6C4DF6]/25';

const UPCOMING_PAGE_SIZE = 9; // 3 columns x 3 rows

/* ───────────────────────── tabs -> api ───────────────────────── */
const TABS = [
  { key: 'upcoming', label: 'Upcoming', fetcher: get_upcoming_booking },
  { key: 'completed', label: 'Completed', fetcher: get_completed_booking },
  { key: 'cancelled', label: 'Cancelled', fetcher: get_cancelled_bookings },
  { key: 'warranty', label: 'Warranty', fetcher: get_my_warranties_booking },
];

const EMPTY_TEXT = {
  upcoming: ['No upcoming bookings', "You don't have any upcoming bookings right now."],
  completed: ['No completed bookings', 'Your completed services will show up here.'],
  cancelled: ['No cancelled bookings', 'Nothing cancelled. Good going!'],
  warranty: ['No warranty bookings', 'Bookings with an active warranty will appear here.'],
};

/* ───────────────────────── helpers ───────────────────────── */
const getUserId = () => {
  try {
    const user = getStored('user', null) || getStored('userData', null);
    return user?.id || user?.user_id || getStored('userId', '') || '';
  } catch {
    return '';
  }
};

const toNum = (val) => {
  if (val === null || val === undefined || val === '') return 0;
  const n = parseFloat(String(val).replace(/[^0-9.-]/g, ''));
  return isNaN(n) ? 0 : n;
};

const money = (n) =>
  `$${(Number(n) || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const buildImageCandidates = (src) => {
  const out = [];
  const first = String(src || '')
    .split(',')[0]
    .trim(); // API comma separated images bhejti hai
  if (!first) return out;
  if (/^(https?:|data:)/i.test(first)) return [first];
  const clean = first.replace(/^\/+/, '');
  [API_URL, IMAGE_BASE_URL].filter(Boolean).forEach((b) => {
    const base = String(b).replace(/\/+$/, '');
    if (clean.startsWith('assets/')) out.push(`${base}/${clean}`);
    else {
      out.push(`${base}/assets/images/${clean}`);
      out.push(`${base}/${clean}`);
    }
  });
  return [...new Set(out)];
};

const formatLongDate = (str, fallback = '') => {
  const d = new Date(str);
  if (!str || isNaN(d.getTime())) return fallback;
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const STATUS = {
  pending: {
    label: 'Pending',
    chip: 'bg-amber-50 text-amber-700 border-amber-200',
    bar: 'bg-amber-400',
    icon: <FiClock />,
  },
  confirmed: {
    label: 'Confirmed',
    chip: 'bg-blue-50 text-blue-700 border-blue-200',
    bar: 'bg-blue-500',
    icon: <FiCheckCircle />,
  },
  completed: {
    label: 'Completed',
    chip: 'bg-green-50 text-green-700 border-green-200',
    bar: 'bg-green-500',
    icon: <FiCheckCircle />,
  },
  cancelled: {
    label: 'Cancelled',
    chip: 'bg-red-50 text-red-700 border-red-200',
    bar: 'bg-red-500',
    icon: <FiXCircle />,
  },
  unknown: {
    label: 'Unknown',
    chip: 'bg-gray-50 text-gray-700 border-gray-200',
    bar: 'bg-gray-300',
    icon: null,
  },
};

const getStatus = (status, statusString) => {
  const s = String(statusString || status || '').toLowerCase();
  if (s.includes('complet') || s === '2') return STATUS.completed;
  if (s.includes('cancel') || s === '3') return STATUS.cancelled;
  if (s.includes('pend') || s === '0') return STATUS.pending;
  if (s.includes('confirm') || s.includes('accept') || s === '1') return STATUS.confirmed;
  return { ...STATUS.unknown, label: statusString || 'Unknown' };
};

const extractArray = (res) => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.data)) return res.data;
  if (Array.isArray(res.bookings)) return res.bookings;
  if (Array.isArray(res.data?.bookings)) return res.data.bookings;
  if (Array.isArray(res.warranties)) return res.warranties;
  return [];
};

const extractPdfUrl = (res) => {
  const d = res?.data ?? res;
  if (typeof d === 'string') return d;
  return d?.pdf || d?.pdf_url || d?.url || d?.file || res?.pdf || res?.pdf_url || res?.url || '';
};

const resolvePdfUrl = (u) => {
  const s = String(u || '').trim();
  if (!s) return '';
  if (/^(https?:|data:)/i.test(s)) return s;
  return `${String(API_URL || '').replace(/\/+$/, '')}/${s.replace(/^\/+/, '')}`;
};

const fetchBookingPdfUrl = async ({ vendorId, bookingId }) => {
  const res = await get_pdf({ vendor_id: vendorId, booking_id: bookingId });
  const url = resolvePdfUrl(extractPdfUrl(res));
  const ok = String(res?.result).toLowerCase() === 'true';
  if (!url || (res?.result !== undefined && !ok)) {
    throw new Error(res?.msg || 'PDF not available');
  }
  return url;
};

const normalizeBooking = (b) => {
  if (!b || typeof b !== 'object') return null;

  let items = [];
  try {
    const meta =
      typeof b.cart_meta_data === 'string' ? JSON.parse(b.cart_meta_data) : b.cart_meta_data;
    if (Array.isArray(meta)) {
      items = meta.map((it) => ({
        name: it.name || 'Service',
        image: it.image || '',
        qty: Number(it.quantity || 1),
        type: String(it.service_type || '').trim(),
        warranty: String(it.warrenty_status) === '1',
      }));
    }
  } catch {
    /* bad meta data */
  }

  const isOnsite = (i) => i.type.toLowerCase() === 'onsite';
  const id = b.Booking_id ?? b.booking_id ?? b.id;

  return {
    id,
    bookingType: String(b.booking_type || '').toLowerCase(),
    orderId: b.Booking_id_string || (id ? `${id}` : ''),
    productId: b.product_id ?? '',
    vendorId: b.vendor_id ?? '',
    title: b.product_names || b.product_name || b.service_name || 'Service',
    category: b.rcat_name || b.category_name || '',
    vendorImage: b.vendor_image || '',
    vendorName: b.vendor_name || b.vendor?.name || '',
    dateLabel: formatLongDate(b.date, b.booked_date || ''),
    timeLabel: b.booked_time || '',
    placedAt: b.booked_date_time || '',
    // Home service = booked_date_time, Onsite service = vendor_date_time_booking
    bookedDateTime: b.booked_date_time || '',
    vendorDateTime: b.vendor_date_time_booking || '',
    // cart_meta_data na ho to dono allow (sirf date-time ki availability pe chalega)
    hasHomeService: items.length ? items.some((i) => !isOnsite(i)) : true,
    hasOnsiteService: items.length ? items.some(isOnsite) : true,
    itemCount: Number(b.item_count || items.length || 1),
    itemTotal: toNum(b.item_total),
    hst: b.hst || '',
    hstAmount: toNum(b.hst_amount),
    total: toNum(b.total_amount ?? b.amount),
    status: b.current_status ?? b.status ?? 0,
    statusString: b.status_in_string || '',
    cancelReason: String(b.canceled_reason || '').trim(),
    items,
    hasWarranty: items.some((i) => i.warranty),
    raw: b,
  };
};

/* ───────────────────────── small components ───────────────────────── */
const SmartImg = ({ src, alt, className, iconClass = 'text-xl' }) => {
  const candidates = useMemo(() => buildImageCandidates(src), [src]);
  const [idx, setIdx] = useState(0);
  useEffect(() => setIdx(0), [src]);

  if (!candidates.length || idx >= candidates.length) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#F1EDFF] to-[#FFF4CC]">
        <FaConciergeBell className={iconClass} style={{ color: PURPLE }} />
      </div>
    );
  }
  return (
    <img src={candidates[idx]} alt={alt} className={className} onError={() => setIdx(idx + 1)} />
  );
};

const Skeleton = () => (
  <div className={`${CARD} p-5 animate-pulse`}>
    <div className="flex items-center justify-between">
      <div className="h-4 w-40 rounded-full bg-[#F1EDFF]" />
      <div className="h-6 w-24 rounded-full bg-[#F1EDFF]" />
    </div>
    <div className="mt-5 flex gap-4">
      <div className="w-20 h-20 rounded-2xl bg-[#F1EDFF]" />
      <div className="flex-1 space-y-3">
        <div className="h-4 w-2/3 rounded-full bg-[#F1EDFF]" />
        <div className="h-3 w-1/3 rounded-full bg-[#F1EDFF]" />
        <div className="h-3 w-1/2 rounded-full bg-[#F1EDFF]" />
      </div>
    </div>
  </div>
);

const Pagination = ({ page, totalPages, total, pageSize, onChange }) => {
  if (totalPages <= 1) return null;
  const btn =
    'inline-flex items-center gap-1 px-4 h-10 rounded-full text-sm font-bold bg-white border border-gray-200 hover:border-[#6C4DF6] hover:text-[#6C4DF6] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-gray-200 transition';
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  return (
    <div className="mt-8 flex flex-col items-center gap-3">
      <div className="flex items-center gap-2 flex-wrap justify-center">
        <button
          className={btn}
          disabled={page === 1}
          onClick={() => onChange(page - 1)}
          style={{ color: NAVY }}
        >
          <FiChevronLeft /> Prev
        </button>

        {Array.from({ length: totalPages }).map((_, i) => {
          const p = i + 1;
          if (p === 1 || p === totalPages || (p >= page - 1 && p <= page + 1)) {
            return (
              <button
                key={p}
                onClick={() => onChange(p)}
                className={`w-10 h-10 rounded-full text-sm font-bold transition ${p === page
                    ? 'bg-gradient-to-r from-[#6C4DF6] to-[#4B2FD6] text-white shadow-lg shadow-[#6C4DF6]/25'
                    : 'bg-white border border-gray-200 hover:border-[#6C4DF6] hover:text-[#6C4DF6]'
                  }`}
                style={p === page ? undefined : { color: NAVY }}
              >
                {p}
              </button>
            );
          }
          if (p === page - 2 || p === page + 2) {
            return (
              <span key={p} className="text-gray-400 px-1">
                ...
              </span>
            );
          }
          return null;
        })}

        <button
          className={btn}
          disabled={page === totalPages}
          onClick={() => onChange(page + 1)}
          style={{ color: NAVY }}
        >
          Next <FiChevronRight />
        </button>
      </div>
      <p className="text-xs text-gray-500">
        Showing {start}–{end} of {total}
      </p>
    </div>
  );
};

/* ───────────────────────── cancel order modal ───────────────────────── */
const CancelOrderModal = ({ booking, reason, setReason, loading, onClose, onConfirm }) => {
  if (!booking) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        onClick={loading ? undefined : onClose}
        className="absolute inset-0 bg-[#0B0B2B]/60 backdrop-blur-sm bh-fade"
      />

      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 sm:p-7 bh-pop">
        <h3 className="text-xl sm:text-2xl font-extrabold text-center" style={{ color: NAVY }}>
          Cancel your Order
        </h3>
        <p className="mt-1 text-center text-xs text-gray-400 font-semibold">#{booking.orderId}</p>

        <div className="mt-5 border-l-4 border-[#16A34A] bg-[#edf7f2] px-4 py-3 text-sm text-[#166534] leading-relaxed">
          The following information is only for our records and will not prevent you from cancelling
          your order.
        </div>

        <label className="block mt-5 text-sm font-extrabold" style={{ color: NAVY }}>
          Reason for cancellation
        </label>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={6}
          disabled={loading}
          placeholder="Let us know what happened"
          className="mt-2 w-full resize-none rounded-2xl border border-gray-300 px-4 py-3 text-sm text-gray-800 placeholder:text-gray-400 focus:border-[#6C4DF6] focus:ring-0 disabled:opacity-60"
        />

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="py-3.5 rounded-2xl text-sm font-bold hover:bg-gray-50 transition disabled:opacity-50"
            style={{ color: NAVY }}
          >
            Never Mind
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="py-3.5 rounded-2xl text-sm font-bold bg-[#FFC20E] hover:bg-[#f0b400] text-[#0B0B2B] shadow-lg shadow-[#FFC20E]/30 transition disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <span className="h-4 w-4 rounded-full border-2 border-[#0B0B2B]/30 border-t-[#0B0B2B] animate-spin" />
                Cancelling...
              </>
            ) : (
              'Cancel Order'
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ───────────────────────── booking card (all tabs, same ui) ───────────────────────── */
const BookingCard = ({
  booking,
  tab,
  index,
  onView,
  onCancel,
  onClaim,
  onViewPdf,
  onDownloadPdf,
  pdfBusy,
}) => {
  const st = getStatus(booking.status, booking.statusString);
  const showHome = booking.hasHomeService && !!booking.bookedDateTime;
  const showOnsite = booking.hasOnsiteService && !!booking.vendorDateTime;

  return (
    <div
      className={`bh-reveal ${CARD} p-3.5 flex flex-col self-start hover:shadow-[0_14px_40px_rgba(108,77,246,0.14)] transition-shadow`}
      style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
    >
      {/* image + items/price + order id */}
      <div className="flex items-center gap-3">
        <div className="w-14 h-14 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0 ring-2 ring-[#F5F2FF]">
          <SmartImg
            src={booking.vendorImage}
            alt="Vendor"
            className="w-full h-full object-cover"
            iconClass="text-xl"
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-extrabold" style={{ color: NAVY }}>
              {booking.itemCount} {booking.itemCount === 1 ? 'Item' : 'Items'}
            </p>
            <p className="text-xs font-extrabold" style={{ color: NAVY }}>
              #{booking.orderId}
            </p>
          </div>
          <p className="text-lg font-extrabold leading-tight" style={{ color: NAVY }}>
            {money(booking.total)}
          </p>
        </div>
      </div>

      {/* date time + status (single card) */}
      <div className="mt-3 rounded-xl bg-[#F5F5FC] p-2.5 min-h-[104px]">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-2">
            {showHome && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                  For Home Service Booking Date and Time
                </p>
                <p
                  className="text-xs font-extrabold inline-flex items-center gap-1"
                  style={{ color: NAVY }}
                >
                  <FiCalendar className="text-[#6C4DF6] flex-shrink-0" />
                  {booking.bookedDateTime}
                </p>
              </div>
            )}

            {showOnsite && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                  For Onsite Service Booking Date and Time
                </p>
                <p
                  className="text-xs font-extrabold inline-flex items-center gap-1"
                  style={{ color: NAVY }}
                >
                  <FiCalendar className="text-[#6C4DF6] flex-shrink-0" />
                  {booking.vendorDateTime}
                </p>
              </div>
            )}

            {!showHome && !showOnsite && <p className="text-xs font-bold text-gray-400">—</p>}
          </div>

          {/* right column: status + (completed) View Pdf */}
          <div className="flex-shrink-0 flex flex-col items-end gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${st.chip}`}
            >
              {st.icon}
              {st.label}
            </span>

            {tab === 'completed' && (
              <button
                onClick={() => onViewPdf(booking)}
                disabled={pdfBusy === 'view'}
                className={`${PRIMARY_BTN} inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-[11px] font-bold transition disabled:opacity-60`}
              >
                {pdfBusy === 'view' ? (
                  <span className="h-3 w-3 rounded-full border-2 border-white/40 border-t-white animate-spin " />
                ) : (
                  <FiFileText />
                )}
                View Pdf
              </button>
            )}
          </div>
        </div>

        {tab === 'cancelled' && (
          <p
            title={booking.cancelReason}
            className="mt-1.5 text-[11px] text-red-700 leading-snug break-words line-clamp-1"
          >
            <span className="font-extrabold">Reason : </span>
            {booking.cancelReason || 'Not specified'}
          </p>
        )}
      </div>

      {/* actions */}
      <div className="mt-3 grid grid-cols-2 gap-2 pt-3 border-t border-dashed border-gray-200">
        <button
          onClick={() => onView(booking)}
          className={`${PRIMARY_BTN} py-2 rounded-xl text-xs font-bold transition inline-flex items-center justify-center gap-1.5`}
        >
          <FiEye /> View details
        </button>

        {tab === 'upcoming' && (
          <button
            onClick={() => onCancel(booking)}
            className="py-2 rounded-xl text-xs font-bold border border-red-200 text-red-600 bg-white hover:bg-red-50 transition inline-flex items-center justify-center gap-1.5"
          >
            <FiXCircle /> Cancel
          </button>
        )}

        {tab === 'completed' && (
          <button
            onClick={() => onDownloadPdf(booking)}
            disabled={pdfBusy === 'download'}
            className={`${PRIMARY_BTN} py-2 rounded-xl text-xs font-bold transition inline-flex items-center justify-center gap-1.5 disabled:opacity-60`}
          >
            {pdfBusy === 'download' ? (
              <span className="h-3.5 w-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin" />
            ) : (
              <FiDownload />
            )}
            Download Pdf
          </button>
        )}

        {tab === 'warranty' && (
          <button
            onClick={() => onClaim(booking)}
            className="py-2 rounded-xl text-xs font-bold border border-indigo-200 text-indigo-600 bg-white hover:bg-indigo-50 transition inline-flex items-center justify-center gap-1.5"
          >
            <FiShield /> Claim warranty
          </button>
        )}
      </div>
    </div>
  );
};

/* ───────────────────────── warranty tab (separate ui) ───────────────────────── */
const WARRANTY_SUBTABS = [
  { key: 'active', label: 'Active' },
  { key: 'claims', label: 'Claims' },
  { key: 'expired', label: 'Expired' },
];

const WARRANTY_EMPTY = {
  active: ['No active warranties', 'Bookings with an active warranty will appear here.'],
  claims: ['No warranty claims', 'Your warranty claims will appear here.'],
  expired: ['No expired warranties', 'Expired warranties will appear here.'],
};

const daysLeft = (dateStr) => {
  const d = new Date(dateStr);
  if (!dateStr || isNaN(d.getTime())) return null;
  return Math.ceil((d.getTime() - Date.now()) / 86400000);
};
const fixUrl = (u) =>
  String(u || '')
    .split(',')[0]
    .trim()
    .replace(/^(https?:\/\/[^/]+)(assets\/)/i, '$1/$2');
const normalizeWarranty = (b) => {
  if (!b || typeof b !== 'object') return null;

  const id = b.booking_id ?? b.Booking_id ?? b.id;
  const expiry = b.expiry_date || b.warranty_expiry_date || '';
  const apiDays = b.days_remaining ?? b.remaining_days;
  const days =
    apiDays !== undefined && apiDays !== null && apiDays !== ''
      ? Number(apiDays)
      : daysLeft(expiry);

  return {
    id,
    productId: b.product_id ?? '',
    vendorId: b.vendor_id ?? '',
    orderId: b.booking_id_string || b.Booking_id_string || (id ? `${id}` : ''),

    serviceName: String(b.item_name || b.product_name || 'Service').trim(),
    image: fixUrl(b.image) || fixUrl(b.vendor_image),
    vendorName: b.installed_by || b.vendor_name || '',
    rating: toNum(b.vendor_rating),
    verified: String(b.vendor_verified) === '1' || b.vendor_verified === true,
    coverage: b.coverage || 'Parts + Labor',
    expiryLabel: b.expiry_date_display || formatLongDate(expiry, '').replace(/^\w+,\s*/, ''),
    daysRemaining: Number.isFinite(days) ? days : null,
    canClaim: String(b.can_claim_warranty) === '1',
    claimStatus: b.claim_status || '',
    hasCard: String(b.has_warranty_card) === '1',
    hasPhotos: String(b.has_photos) === '1',
    hasInvoice: String(b.has_invoice) === '1',
    raw: b,
  };
};
const ActionBtn = ({ icon, label, onClick, disabled }) => (
  <button
    onClick={onClick}
    className={`flex flex-col items-center justify-start gap-1.5 px-1 py-3 transition ${disabled ? 'opacity-40' : 'hover:bg-gray-50 active:bg-gray-100'
      }`}
  >
    <span className="h-10 flex items-center justify-center">{icon}</span>
    <span className="text-[11px] font-bold text-center leading-tight" style={{ color: NAVY }}>
      {label}
    </span>
  </button>
);
/* ───────────────────────── warranty card modal ─────────────────────────
   BookingHistoryPage.jsx me WarrantyCard ke upar paste karo.
   Zaroori import: FiX (react-icons/fi). SmartImg & MdOutlineVerifiedUser
   pehle se file me hain.
──────────────────────────────────────────────────────────────────────── */
const fmtCardDate = (str) => {
  const d = new Date(str);
  if (!str || isNaN(d.getTime())) return '—';
  const day = String(d.getDate()).padStart(2, '0');
  const mon = d.toLocaleDateString('en-US', { month: 'short' });
  return `${day} ${mon}, ${d.getFullYear()}`;
};

const CARD_STATUS = {
  active: 'bg-[#2DB84D]',
  expired: 'bg-red-500',
  claimed: 'bg-amber-500',
};

const WarrantyCardModal = ({ w, onClose }) => {
  useEffect(() => {
    if (!w) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [w, onClose]);

  if (!w) return null;

  const raw = w.raw || {};
  const statusText = String(raw.status || 'Active').trim();
  const statusKey = statusText.toLowerCase();
  const statusBg = CARD_STATUS[statusKey] || CARD_STATUS.active;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-sm bh-fade" />

      <div className="relative w-full max-w-[380px] bh-pop">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute -top-3 -right-3 z-10 w-8 h-8 rounded-full bg-white text-[#0B0B2B] shadow-lg flex items-center justify-center hover:bg-gray-100 transition"
        >
          <FiX />
        </button>

        {/* ── card ── */}
        <div
          className="rounded-[28px] bg-[#111214] text-white px-5 pt-5 pb-5 shadow-[0_18px_40px_rgba(0,0,0,0.35)]"
          style={FONT}
        >
          {/* brand */}
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-sm bg-black flex items-center justify-center">
              <svg
                viewBox="0 0 24 24"
                className="w-6 h-6"
                fill="none"
                stroke="#FDB515"
                strokeWidth="1.2"
              >
                <path d="M8 4l3 1.7v3.6L8 11 5 9.3V5.7z" />
                <path d="M16 4l3 1.7v3.6L16 11l-3-1.7V5.7z" />
                <path d="M12 10.5l3 1.7v3.6L12 17.5 9 15.8v-3.6z" />
                <path d="M8 13l3 1.7v3.6L8 20l-3-1.7v-3.6z" />
                <path d="M16 13l3 1.7v3.6L16 20l-3-1.7v-3.6z" />
              </svg>
            </span>
            <span className="text-lg font-extrabold text-[#FFC20E]">bHyyve</span>
            <span className="text-lg font-extrabold">Warranty</span>
          </div>

          {/* title + image */}
          <div className="mt-3 flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 pt-6">
              <h3 className="text-[28px] leading-[1.1] font-extrabold break-words">
                {w.serviceName}
              </h3>

              <p className="mt-6 text-sm text-gray-300">Status</p>
              <span
                className={`mt-2 inline-flex items-center justify-center min-w-[110px] rounded-full px-5 py-2 text-sm font-extrabold uppercase text-white ${statusBg}`}
              >
                {statusText}
              </span>
            </div>

            <div className="w-[130px] h-[150px] rounded-[20px] overflow-hidden bg-[#1c1d20] flex-shrink-0">
              <SmartImg
                src={w.image}
                alt={w.serviceName}
                className="w-full h-full object-cover"
                iconClass="text-3xl"
              />
            </div>
          </div>

          {/* coverage | period */}
          <div className="mt-5 grid grid-cols-2 border-y border-gray-600/70">
            <div className="py-3 pr-3 border-r border-gray-600/70">
              <p className="text-sm text-gray-400">Coverage</p>
              <p className="mt-0.5 text-base font-extrabold break-words">{w.coverage}</p>
            </div>
            <div className="py-3 pl-4 text-center">
              <p className="text-sm text-gray-400">Warranty Period</p>
              <p className="mt-0.5 text-base font-extrabold">{fmtCardDate(raw.completed_date)}</p>
              <p className="text-[#FFC20E] leading-5 text-lg">↓</p>
              <p className="text-base font-extrabold">
                {fmtCardDate(raw.expiry_date || raw.warranty_expiry_date)}
              </p>
            </div>
          </div>

          {/* issued by */}
          <div className="mt-4">
            <p className="text-sm text-gray-400">Issued By</p>
            <p className="mt-2 text-lg font-extrabold break-words">{w.vendorName || '—'}</p>
            {w.verified && (
              <p className="mt-2 inline-flex items-center gap-2 text-sm font-bold">
                <MdOutlineVerifiedUser className="text-[#22C55E] text-2xl" />
                TruAnon Verified
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
const WarrantyCard = ({
  w,
  sub,
  index,
  onClaim,
  onDetails,
  onShowCard,
  onInvoice,
  invoiceBusy,
}) => {
  const expired = sub === 'expired';

  const guarded = (flag, name) => () => (flag ? onDetails(w) : toast.info(`${name} not available`));

  const handleClaim = () => {
    if (sub === 'claims') return toast.info('Claim already raised');
    if (expired || !w.canClaim) return toast.info('Warranty claim not available');
    onClaim(w);
  };

  return (
    <div
      className={`bh-reveal ${CARD} flex flex-col overflow-hidden self-start`}
      style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
    >
      {/* ── top: image + details ── */}
      <div className="p-4">
        <div className="flex items-start gap-4">
          <div className="w-[68px] h-20 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0 shadow-sm">
            <SmartImg
              src={w.image}
              alt={w.serviceName}
              className="w-full h-full object-cover"
              iconClass="text-2xl"
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <p className="text-base font-extrabold leading-snug" style={{ color: NAVY }}>
                {w.serviceName}
              </p>
              <p
                className="text-sm font-extrabold text-right leading-tight flex-shrink-0"
                style={{ color: NAVY }}
              >
                Order Id: #
                <br />
                {w.orderId}
              </p>
            </div>

            <p className="mt-1.5 text-xs font-semibold text-gray-500">Installed by</p>

            <div className="flex items-center justify-between gap-2">
              <p
                className="text-sm font-extrabold inline-flex items-center gap-1.5 min-w-0"
                style={{ color: NAVY }}
              >
                <span className="truncate">{w.vendorName || '—'}</span>
                {w.verified && <MdVerified className="text-[#4C8DF6] text-xl flex-shrink-0" />}
              </p>
              <span
                className="inline-flex items-center gap-1 text-sm font-extrabold flex-shrink-0"
                style={{ color: NAVY }}
              >
                {w.rating.toFixed(1)}
                <FiStar className="text-yellow-400 fill-yellow-400 text-lg" />
              </span>
            </div>

            {w.verified && (
              <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-gray-600">
                <MdOutlineVerifiedUser className="text-green-500 text-2xl" />
                TruAnon Verified
              </p>
            )}
          </div>
        </div>

        {/* ── coverage | expiry ── */}
        <div className="mt-4 grid grid-cols-2 items-center">
          <div className="pr-3 border-r border-gray-200">
            <p className="text-xs text-gray-500 inline-flex items-center gap-2">
              Coverage
              <span className="w-5 h-5 rounded-full border-2 border-[#0B0B2B] flex items-center justify-center">
                <FiInfo className="text-[10px]" style={{ color: NAVY }} />
              </span>
            </p>
            <p className="mt-0.5 text-sm font-extrabold" style={{ color: NAVY }}>
              {w.coverage}
            </p>
          </div>

          <div className="pl-4">
            <p
              className={`text-sm font-extrabold ${expired ? 'text-red-600' : ''}`}
              style={expired ? undefined : { color: NAVY }}
            >
              {expired ? 'Expired' : 'Expires'} {w.expiryLabel || '—'}
            </p>
            {!expired && w.daysRemaining !== null && (
              <p className="mt-0.5 text-sm font-semibold text-gray-500">
                {Math.max(w.daysRemaining, 0)} days remaining
              </p>
            )}
          </div>
        </div>
      </div>

      {/* ── actions ── */}
      <div className="grid grid-cols-5 border-t border-gray-100">
        <ActionBtn
          icon={<MdOutlineAddModerator className="text-2xl" style={{ color: NAVY }} />}
          label="Claim Warranty"
          disabled={sub !== 'active' || !w.canClaim}
          onClick={handleClaim}
        />
        <ActionBtn
          icon={<FaRegFileAlt className="text-2xl text-gray-500" />}
          label="Warranty Card"
          disabled={!w.hasCard}
          onClick={() => (w.hasCard ? onShowCard(w) : toast.info('Warranty card not available'))}
        />
        <ActionBtn
          icon={
            <span className="w-10 h-10 rounded-full bg-[#FFF1B8] border-2 border-[#FFC20E] flex items-center justify-center">
              <FiCamera className="text-lg" style={{ color: NAVY }} />
            </span>
          }
          label="Photo"
          disabled={!w.hasPhotos}
          onClick={guarded(w.hasPhotos, 'Photos')}
        />
        <ActionBtn
          icon={
            invoiceBusy ? (
              <span className="h-6 w-6 rounded-full border-2 border-[#0B0B2B]/30 border-t-[#0B0B2B] animate-spin" />
            ) : (
              <FaFileInvoice className="text-[32px]" style={{ color: NAVY }} />
            )
          }
          label="Invoice"
          disabled={!w.hasInvoice || invoiceBusy}
          onClick={() => (w.hasInvoice ? onInvoice(w) : toast.info('Invoice not available'))}
        />
        <ActionBtn
          icon={<FiMoreHorizontal className="text-2xl" style={{ color: NAVY }} />}
          label="Details"
          onClick={() => onDetails(w)}
        />
      </div>
    </div>
  );
};
const WarrantyTab = ({ userId, refreshKey, onLoading }) => {
  const navigate = useNavigate();
  const [sub, setSub] = useState('active');
  const [data, setData] = useState({ active: null, claims: null, expired: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [cardTarget, setCardTarget] = useState(null);
  const [invoiceBusy, setInvoiceBusy] = useState({});
  useEffect(() => setPage(1), [sub]);
  useEffect(() => onLoading?.(loading), [loading]); // eslint-disable-line

  useEffect(() => {
    let alive = true;
    if (!userId) {
      setError('User ID missing. Please login again.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');

    Promise.all(
      WARRANTY_SUBTABS.map(async (t) => {
        const res = await get_my_warranties_booking(userId, t.key);
        return [t.key, extractArray(res).map(normalizeWarranty).filter(Boolean)];
      }),
    )
      .then((entries) => alive && setData(Object.fromEntries(entries)))
      .catch(() => alive && setError('Could not load warranties. Please try again.'))
      .finally(() => alive && setLoading(false));

    return () => {
      alive = false;
    };
  }, [userId, refreshKey]);

  const list = data[sub] || [];
  const totalPages = Math.max(1, Math.ceil(list.length / UPCOMING_PAGE_SIZE));
  const paged = list.slice((page - 1) * UPCOMING_PAGE_SIZE, page * UPCOMING_PAGE_SIZE);
  const [emptyTitle, emptyMsg] = WARRANTY_EMPTY[sub];
  const handleInvoice = async (w) => {
    if (invoiceBusy[w.id]) return;
    const win = window.open('', '_blank');
    setInvoiceBusy((p) => ({ ...p, [w.id]: true }));
    try {
      const url = await fetchBookingPdfUrl({ vendorId: w.vendorId, bookingId: w.id });
      if (win) win.location.href = url;
      else window.open(url, '_blank');
    } catch (err) {
      if (win) win.close();
      toast.error(err?.message || 'Could not open invoice. Please try again.');
    } finally {
      setInvoiceBusy((p) => ({ ...p, [w.id]: false }));
    }
  };
  const gridCls = 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch';

  return (
    <>
      {/* sub tabs */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        {WARRANTY_SUBTABS.map((t) => {
          const active = sub === t.key;
          const count = data[t.key]?.length ?? 0;
          return (
            <button
              key={t.key}
              onClick={() => setSub(t.key)}
              className={`py-2 text-sm font-extrabold border-b-2 transition ${active
                  ? 'border-[#FFC20E] text-[#d99a00]'
                  : 'border-gray-300 text-gray-700 hover:text-[#6C4DF6]'
                }`}
            >
              {t.label} ({count})
            </button>
          );
        })}
      </div>

      {loading && (
        <div className={gridCls}>
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className={`${CARD} p-10 text-center`}>
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#fdf3f2] text-[#b32306] flex items-center justify-center text-2xl">
            <FiAlertCircle />
          </div>
          <h3 className="text-lg font-extrabold" style={{ color: NAVY }}>
            Something went wrong
          </h3>
          <p className="text-sm text-gray-500 mt-1">{error}</p>
        </div>
      )}

      {!loading && !error && list.length === 0 && (
        <div className={`${CARD} p-10 sm:p-14 text-center`}>
          <div
            className="w-20 h-20 mx-auto mb-5 rounded-full bg-gradient-to-br from-[#F1EDFF] to-[#FFF4CC] flex items-center justify-center text-3xl"
            style={{ color: PURPLE }}
          >
            <FiShield />
          </div>
          <h3 className="text-xl font-extrabold" style={{ color: NAVY }}>
            {emptyTitle}
          </h3>
          <p className="text-sm text-gray-500 mt-2 max-w-xs mx-auto leading-relaxed">{emptyMsg}</p>
        </div>
      )}

      {!loading && !error && list.length > 0 && (
        <>
          <div className={gridCls}>
            {paged.map((w, i) => (
              <WarrantyCard
                key={w.id ?? i}
                w={w}
                sub={sub}
                index={i}
                onClaim={(x) =>
                  navigate('/dashboard/bookings/warranty/claim', {
                    state: { booking_id: x.id, product_id: x.productId },
                  })
                }
                onDetails={(x) => navigate(`/dashboard/bookings/${x.id}`)}
                onShowCard={setCardTarget}
                onInvoice={handleInvoice}
                invoiceBusy={!!invoiceBusy[w.id]}
              />
            ))}
          </div>
          <Pagination
            page={page}
            totalPages={totalPages}
            total={list.length}
            pageSize={UPCOMING_PAGE_SIZE}
            onChange={(p) => {
              setPage(p);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </>
      )}
      <WarrantyCardModal w={cardTarget} onClose={() => setCardTarget(null)} />
    </>
  );
};
/* ───────────────────────── page ───────────────────────── */
function BookingHistoryPage() {
  const navigate = useNavigate();
  const userId = getUserId();
  const [warrantyRefresh, setWarrantyRefresh] = useState(0);
  const [warrantyLoading, setWarrantyLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('upcoming');
  // null = abhi tak fetch nahi hua
  const [store, setStore] = useState({
    upcoming: null,
    completed: null,
    cancelled: null,
    warranty: null,
  });
  const [loadingTabs, setLoadingTabs] = useState({});
  const [errors, setErrors] = useState({});
  const inFlight = useRef(new Set());
  const [page, setPage] = useState(1);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [pdfLoading, setPdfLoading] = useState({});
  // tab badalne par pagination reset
  useEffect(() => setPage(1), [activeTab]);

  const loadTab = useCallback(
    async (key) => {
      if (!userId) {
        setErrors((p) => ({ ...p, [key]: 'User ID missing. Please login again.' }));
        setStore((p) => ({ ...p, [key]: [] }));
        return;
      }
      if (inFlight.current.has(key)) return;

      const tab = TABS.find((t) => t.key === key);
      inFlight.current.add(key);
      setLoadingTabs((p) => ({ ...p, [key]: true }));
      setErrors((p) => ({ ...p, [key]: '' }));

      try {
        const res = await tab.fetcher(userId);
        const list = extractArray(res).map(normalizeBooking).filter(Boolean);
        setStore((p) => ({ ...p, [key]: list }));
      } catch (err) {
        console.error(`[BookingHistory] ${key} error:`, err);
        setErrors((p) => ({ ...p, [key]: 'Could not load bookings. Please try again.' }));
        setStore((p) => ({ ...p, [key]: [] }));
      } finally {
        inFlight.current.delete(key);
        setLoadingTabs((p) => ({ ...p, [key]: false }));
      }
    },
    [userId],
  );

  // Tab click par sirf usi tab ki API (agar pehle load nahi hua)
  useEffect(() => {
    if (activeTab !== 'warranty' && store[activeTab] === null) loadTab(activeTab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, loadTab]);

  const bookings = store[activeTab] || [];
  const loading =
    activeTab === 'warranty'
      ? warrantyLoading
      : !!loadingTabs[activeTab] || store[activeTab] === null;
  const error = errors[activeTab];
  const [emptyTitle, emptyMsg] = EMPTY_TEXT[activeTab];

  const totalPages = Math.max(1, Math.ceil(bookings.length / UPCOMING_PAGE_SIZE));
  const pagedBookings = bookings.slice((page - 1) * UPCOMING_PAGE_SIZE, page * UPCOMING_PAGE_SIZE);

  const goToPage = (p) => {
    if (p < 1 || p > totalPages) return;
    setPage(p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const fetchPdfUrl = (booking) =>
    fetchBookingPdfUrl({ vendorId: booking.vendorId, bookingId: booking.id });

  const handleViewPdf = async (booking) => {
    if (pdfLoading[booking.id]) return;
    // popup blocker se bachne ke liye pehle hi tab khol do
    const win = window.open('', '_blank');
    setPdfLoading((p) => ({ ...p, [booking.id]: 'view' }));
    try {
      const url = await fetchPdfUrl(booking);
      if (win) win.location.href = url;
      else window.open(url, '_blank');
    } catch (err) {
      if (win) win.close();
      toast.error(err?.message || 'Could not open PDF. Please try again.');
    } finally {
      setPdfLoading((p) => ({ ...p, [booking.id]: undefined }));
    }
  };

  const handleDownloadPdf = async (booking) => {
    if (pdfLoading[booking.id]) return;
    setPdfLoading((p) => ({ ...p, [booking.id]: 'download' }));
    try {
      const url = await fetchPdfUrl(booking);
      const fileName = `booking-${booking.orderId || booking.id}.pdf`;
      try {
        const resp = await fetch(url);
        if (!resp.ok) throw new Error('fetch failed');
        const blob = await resp.blob();
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(blobUrl);
      } catch {
        // CORS ya koi issue ho to direct link se fallback
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.target = '_blank';
        a.rel = 'noopener';
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    } catch (err) {
      toast.error(err?.message || 'Could not download PDF. Please try again.');
    } finally {
      setPdfLoading((p) => ({ ...p, [booking.id]: undefined }));
    }
  };

  const handleCancel = (booking) => {
    setCancelReason('');
    setCancelTarget(booking);
  };

  const closeCancel = () => {
    if (cancelling) return;
    setCancelTarget(null);
    setCancelReason('');
  };

  const confirmCancel = async () => {
    if (!cancelTarget || cancelling) return;
    if (!cancelReason.trim()) return toast.warn('Please enter a reason');
    setCancelling(true);
    try {
      const res = await cancel_booking({
        userid: userId,
        booking_id: cancelTarget.id,
        reason: cancelReason.trim(),
        type: cancelTarget.bookingType === 'restaurant' ? 'restaurant' : 'other',
      });

      if (res?.result === true || res?.result === 'true') {
        toast.success(res?.msg || 'Order cancelled successfully');
        const cancelledId = cancelTarget.id;
        const cancelledType = cancelTarget.bookingType;
        // Upcoming list se hatao
        setStore((p) => ({
          ...p,

          upcoming: (p.upcoming || []).filter(
            (b) => !(b.id === cancelledId && b.bookingType === cancelledType),
          ),
          // Cancelled tab ko stale mark karo: next click par get_cancelled_bookings dobara chalegi
          cancelled: null,
        }));

        setCancelTarget(null);
        setCancelReason('');
      } else {
        toast.error(res?.msg || 'Could not cancel the order. Please try again.');
      }
    } catch (err) {
      console.error('[BookingHistory] cancel error:', err);
      toast.error('Could not cancel the order. Please try again.');
    } finally {
      setCancelling(false);
    }
  };

  const gridCls = 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-stretch';

  return (
    <div className="min-h-screen bg-[#F5F5FC] pb-12" style={FONT}>
      <main className="w-full px-4 sm:px-6 lg:px-10 py-6">
        {/* ── hero ── */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0B0B2B] via-[#1B1659] to-[#3B2A9E] px-5 py-6 sm:px-8 sm:py-8 mb-6 shadow-lg shadow-[#6C4DF6]/10">
          <div className="pointer-events-none absolute -top-20 -right-10 h-56 w-56 rounded-full bg-[#FFC20E]/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/4 h-52 w-52 rounded-full bg-[#6C4DF6]/40 blur-3xl" />
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)',
              backgroundSize: '18px 18px',
            }}
          />

          <div className="relative z-10 flex items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#FFD85A]">
                <FiPackage /> My activity
              </span>
              <h1 className="mt-3 text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
                My Bookings
              </h1>
              <p className="mt-1.5 text-sm text-white/70">
                Track all your past and upcoming service bookings.
              </p>
            </div>
            <button
              onClick={() =>
                activeTab === 'warranty' ? setWarrantyRefresh((n) => n + 1) : loadTab(activeTab)
              }
              disabled={loading}
              aria-label="Refresh"
              className="flex-shrink-0 w-11 h-11 rounded-full bg-white/10 border border-white/20 text-white hover:bg-white/20 transition flex items-center justify-center disabled:opacity-50"
            >
              <FiRefreshCw className={loading ? 'animate-spin' : ''} />
            </button>
          </div>

          {/* tabs */}
          <div className="relative z-10 mt-6 flex gap-2 overflow-x-auto pb-1 bh-scroll">
            {TABS.map((tab) => {
              const active = activeTab === tab.key;
              const count = store[tab.key]?.length;
              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex-shrink-0 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold border transition ${active
                      ? 'bg-[#FFC20E] text-[#0B0B2B] border-[#FFC20E] shadow-lg shadow-[#FFC20E]/20'
                      : 'bg-white/10 text-white/85 border-white/20 hover:bg-white/20'
                    }`}
                >
                  {tab.label}
                  {typeof count === 'number' && (
                    <span
                      className={`min-w-[20px] rounded-full px-1.5 py-0.5 text-[10px] font-extrabold text-center ${active ? 'bg-[#0B0B2B]/10' : 'bg-white/20'
                        }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {activeTab === 'warranty' ? (
          <WarrantyTab
            userId={userId}
            refreshKey={warrantyRefresh}
            onLoading={setWarrantyLoading}
          />
        ) : (
          <>
            {/* ── loading ── */}
            {loading && (
              <div className={gridCls}>
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} />
                ))}
              </div>
            )}

            {/* ── error ── */}
            {!loading && error && (
              <div className={`${CARD} p-10 text-center`}>
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#fdf3f2] text-[#b32306] flex items-center justify-center text-2xl">
                  <FiAlertCircle />
                </div>
                <h3 className="text-lg font-extrabold" style={{ color: NAVY }}>
                  Something went wrong
                </h3>
                <p className="text-sm text-gray-500 mt-1">{error}</p>
                <button
                  onClick={() => loadTab(activeTab)}
                  className={`${PRIMARY_BTN} mt-5 px-7 py-3 rounded-2xl text-sm font-bold`}
                >
                  Retry
                </button>
              </div>
            )}

            {/* ── empty ── */}
            {!loading && !error && bookings.length === 0 && (
              <div className={`${CARD} p-10 sm:p-14 text-center`}>
                <div
                  className="w-20 h-20 mx-auto mb-5 rounded-full bg-gradient-to-br from-[#F1EDFF] to-[#FFF4CC] flex items-center justify-center text-3xl"
                  style={{ color: PURPLE }}
                >
                  {activeTab === 'warranty' ? <FiShield /> : <FiClipboard />}
                </div>
                <h3 className="text-xl font-extrabold" style={{ color: NAVY }}>
                  {emptyTitle}
                </h3>
                <p className="text-sm text-gray-500 mt-2 max-w-xs mx-auto leading-relaxed">
                  {emptyMsg}
                </p>
                {/* <button
                  onClick={() => navigate('/')}
                  className={`${PRIMARY_BTN} mt-6 inline-flex items-center gap-2 px-7 py-3 rounded-2xl text-sm font-bold`}
                >
                  Explore services <FiChevronRight />
                </button> */}
              </div>
            )}

            {/* ── list (all tabs: 3 column grid + pagination) ── */}
            {!loading && !error && bookings.length > 0 && (
              <>
                <div className={gridCls}>
                  {pagedBookings.map((b, i) => (
                    <BookingCard
                      key={b.id ?? i}
                      booking={b}
                      tab={activeTab}
                      index={i}
                      onView={(x) =>
                        navigate(
                          x.bookingType === 'restaurant'
                            ? `/dashboard/bookings/${x.id}?type=restaurant`
                            : `/dashboard/bookings/${x.id}`,
                        )
                      }
                      onCancel={handleCancel}
                      onClaim={(x) =>
                        navigate('/dashboard/bookings/warranty/claim', {
                          state: { booking_id: x.id, product_id: x.productId },
                        })
                      }
                      onViewPdf={handleViewPdf}
                      onDownloadPdf={handleDownloadPdf}
                      pdfBusy={pdfLoading[b.id]}
                    />
                  ))}
                </div>
                <Pagination
                  page={page}
                  totalPages={totalPages}
                  total={bookings.length}
                  pageSize={UPCOMING_PAGE_SIZE}
                  onChange={goToPage}
                />
              </>
            )}
          </>
        )}
      </main>

      <CancelOrderModal
        booking={cancelTarget}
        reason={cancelReason}
        setReason={setCancelReason}
        loading={cancelling}
        onClose={closeCancel}
        onConfirm={confirmCancel}
      />
      <style>{`
      @keyframes bh-fade { from { opacity: 0; } to { opacity: 1; } }
.bh-fade { animation: bh-fade 0.2s ease-out; }
@keyframes bh-pop { from { opacity: 0; transform: scale(0.95) translateY(10px); } to { opacity: 1; transform: none; } }
.bh-pop { animation: bh-pop 0.25s cubic-bezier(0.16, 1, 0.3, 1); }
        @keyframes bh-reveal { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
        .bh-reveal { animation: bh-reveal 0.45s cubic-bezier(0.2, 0.7, 0.2, 1) both; }
        .bh-scroll { scrollbar-width: none; }
        .bh-scroll::-webkit-scrollbar { display: none; }
        @media (prefers-reduced-motion: reduce) { .bh-reveal { animation: none; } }
      `}</style>
    </div>
  );
}

export default BookingHistoryPage;

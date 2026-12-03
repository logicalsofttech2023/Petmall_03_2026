import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  FiArrowLeft,
  FiCalendar,
  FiAlertCircle,
  FiMapPin,
  FiStar,
  FiClock,
  FiCheckCircle,
  FiXCircle,
} from 'react-icons/fi';
import { FaConciergeBell } from 'react-icons/fa';
import { IMAGE_BASE_URL, getBookingById, getStored } from '@/user/api/userApi';
import { getRestaurantBookingById } from '@/restaurant/api/restaurantApi';
import { Info } from 'lucide-react';
import WarrantyTermsModal from '@/user/components/services/WarrantyTermsModal';

const NAVY = '#0B0B2B';
const CARD = 'bg-white rounded-3xl border border-gray-100 shadow-[0_8px_30px_rgba(11,11,43,0.06)]';

const CHIP = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  confirmed: 'bg-blue-50 text-blue-700 border-blue-200',
  completed: 'bg-green-50 text-green-700 border-green-200',
  cancelled: 'bg-red-50 text-red-700 border-red-200',
  // restaurant order statuses
  accepted: 'bg-blue-50 text-blue-700 border-blue-200',
  on_the_way: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  delivered: 'bg-green-50 text-green-700 border-green-200',
};

// Restaurant order: Pending -> Accepted -> On_the_way -> Delivered  [key, label, date fields]
const RESTAURANT_STEPS = [
  ['pending', 'Pending', ['pending_date']],
  ['accepted', 'Accepted', ['accept_date']],
  ['on_the_way', 'On The Way', ['on_the_way_date']],
  ['delivered', 'Delivered', ['delivered_date', 'completed_date']],
];

/** status_in_string ("Pending" | "Accepted" | "On_the_way" | "Delivered" | "Cancelled") -> step key */
const getRestaurantStatus = (b) => {
  const s = String(b.status_in_string || b.current_status || '')
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if (s.includes('cancel')) return 'cancelled';
  if (s.includes('deliver') || s.includes('complet')) return 'delivered';
  if (s.includes('on_the_way') || s.includes('way')) return 'on_the_way';
  if (s.includes('accept')) return 'accepted';
  return 'pending';
};
const KEYS = { complet: 'completed', cancel: 'cancelled', pend: 'pending', confirm: 'confirmed' };
const CODES = ['pending', 'confirmed', 'completed', 'cancelled'];

const getStatus = (b) => {
  const s = String(b.status_in_string || '').toLowerCase();
  const hit = Object.keys(KEYS).find((k) => s.includes(k));
  return hit ? KEYS[hit] : CODES[b.current_status] || 'pending';
};

// API "3,866.00" jaisi strings bhejti hai, isliye commas hata kar parse karte hain
const num = (n) => parseFloat(String(n ?? '').replace(/,/g, '')) || 0;
const money = (n) =>
  `$${num(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const getUserId = () => {
  const u = getStored('user', null) || getStored('userData', null);
  return u?.id || u?.user_id || getStored('userId', '') || '';
};
const Stars = ({ value = 0 }) => {
  const filled = Math.round(Number(value) || 0);
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <FiStar
          key={n}
          className={`text-lg ${n <= filled ? 'text-yellow-400 fill-yellow-400' : 'text-white/30 fill-white/30'
            }`}
        />
      ))}
    </span>
  );
};
const Img = ({ src, className }) => {
  const [failed, setFailed] = useState(false);
  const first = String(src || '')
    .split(',')[0]
    .trim();
  if (!first || failed)
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#F1EDFF] text-[#6C4DF6]">
        <FaConciergeBell />
      </div>
    );
  // IMAGE_BASE_URL me already /assets/images/ hai
  const base = String(IMAGE_BASE_URL || '').replace(/\/+$/, '');
  const url = /^https?:/i.test(first) ? first : `${base}/${first.replace(/^\/+/, '')}`;
  return <img src={url} alt="" className={className} onError={() => setFailed(true)} />;
};

const Section = ({ title, children }) => (
  <section className={`${CARD} p-5`}>
    <h2 className="text-base font-extrabold mb-3" style={{ color: NAVY }}>
      {title}
    </h2>
    {children}
  </section>
);

const Row = ({ label, value, bold }) => (
  <div
    className={`flex justify-between py-1.5 text-sm ${bold ? 'font-extrabold text-base' : 'font-bold'}`}
  >
    <span className="text-gray-500">{label}</span>
    <span style={{ color: NAVY }}>{value}</span>
  </div>
);

const When = ({ label, value }) => (
  <div className="rounded-2xl bg-[#F5F5FC] p-3.5">
    <p className="text-xs font-bold text-gray-500">{label}</p>
    <p
      className="mt-0.5 text-sm font-extrabold inline-flex items-center gap-1.5"
      style={{ color: NAVY }}
    >
      <FiCalendar className="text-[#6C4DF6]" /> {value}
    </p>
  </div>
);

const fmtDate = (d) => {
  const t = new Date(d);
  return d && !isNaN(t)
    ? t.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' })
    : '';
};

const Timeline = ({ b, status, isRestaurant = false }) => {
  const firstDate = (fields) => fields.map((f) => b[f]).find((v) => v) || '';
  const steps =
    status === 'cancelled'
      ? [
        ['pending', 'Pending', b.pending_date],
        ['cancelled', 'Cancelled', b.cancelled_date],
      ]
      : isRestaurant
        ? RESTAURANT_STEPS.map(([key, label, fields]) => [key, label, firstDate(fields)])
        : [
          ['pending', 'Pending', b.pending_date],
          ['confirmed', 'Confirmed', b.accept_date],
          ['completed', 'Completed', b.completed_date],
        ];
  const current = steps.findIndex(([key]) => key === status);

  return (
    <ul>
      {steps.map(([key, label, date], i) => {
        const done = i <= current;
        const bad = key === 'cancelled';
        const lineBad = steps[i + 1]?.[0] === 'cancelled';
        return (
          <li key={key} className="flex gap-4">
            <div className="flex flex-col items-center">
              <span
                className={`w-9 h-9 rounded-full flex items-center justify-center text-base ${done
                  ? `${bad ? 'bg-red-500' : 'bg-green-500'} text-white`
                  : 'bg-gray-100 text-gray-300'
                  }`}
              >
                {bad ? <FiXCircle /> : done ? <FiCheckCircle /> : <FiClock />}
              </span>
              {i < steps.length - 1 && (
                <span
                  className={`w-0.5 flex-1 min-h-8 ${i < current ? (lineBad ? 'bg-red-500' : 'bg-green-500') : 'bg-gray-200'}`}
                />
              )}
            </div>
            <div className="pt-1.5 pb-5 last:pb-0">
              <p
                className="flex items-center gap-2 text-sm font-extrabold"
                style={{ color: done ? NAVY : '#9ca3af' }}
              >
                {label}
                {i === current && (
                  <span className="rounded-full bg-[#6C4DF6] text-white px-2 py-0.5 text-[10px] font-bold">
                    Current
                  </span>
                )}
              </p>
              {fmtDate(date) && (
                <p className="text-xs font-semibold text-gray-400 mt-0.5">{fmtDate(date)}</p>
              )}
              {i === current && key === 'pending' && (
                <p className="text-xs font-semibold text-amber-600 mt-0.5">
                  Waiting for confirmation
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
};

export default function BookingDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isRestaurant = searchParams.get('type') === 'restaurant';
  const [b, setB] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // booked item whose "Warranty Terms & Conditions" modal is open (null = closed)
  const [warrantyItem, setWarrantyItem] = useState(null);
  const closeWarranty = useCallback(() => setWarrantyItem(null), []);

  useEffect(() => {
    const userId = getUserId();
    if (!userId) {
      setError('User ID missing. Please login again.');
      return setLoading(false);
    }
    setLoading(true);
    const fetchDetail = isRestaurant ? getRestaurantBookingById : getBookingById;
    fetchDetail(id, userId)
      .then((res) => {
        const d = Array.isArray(res?.data) ? res.data[0] : res?.data;
        res?.result && d ? setB(d) : setError(res?.msg || 'Booking not found.');
      })
      .catch(() => setError('Could not load booking. Please try again.'))
      .finally(() => setLoading(false));
  }, [id, isRestaurant]);

  const wrap = (children) => (
    <div
      className="min-h-screen bg-[#F5F5FC] px-4 sm:px-6 lg:px-10 py-6"
      style={{ fontFamily: 'Inter, "Segoe UI", Roboto, Arial, sans-serif' }}
    >
      <div className="w-full">{children}</div>
    </div>
  );

  const back = (
    <button
      onClick={() => navigate('/dashboard/bookings')}
      className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-white border border-gray-200 text-sm font-bold hover:border-[#6C4DF6]"
      style={{ color: NAVY }}
    >
      <FiArrowLeft /> Back
    </button>
  );

  if (loading)
    return wrap(
      <div className="space-y-4 animate-pulse">
        <div className="h-10 w-28 rounded-full bg-[#E7E2FF]" />
        <div className="h-40 rounded-3xl bg-[#E7E2FF]" />
        <div className="h-56 rounded-3xl bg-[#E7E2FF]" />
      </div>,
    );

  if (error || !b)
    return wrap(
      <div className={`${CARD} max-w-md mx-auto mt-10 p-10 text-center`}>
        <FiAlertCircle className="mx-auto mb-3 text-4xl text-red-600" />
        <p className="text-sm text-gray-500">{error || 'Booking not found.'}</p>
        <div className="mt-5">{back}</div>
      </div>,
    );

  const status = isRestaurant ? getRestaurantStatus(b) : getStatus(b);
  const items = b.product_list || [];
  const isOnsite = (i) => i.selected_service_type === 'onsite';
  const showHome = b.booked_date_time && (!items.length || items.some((i) => !isOnsite(i)));
  const showOnsite = b.vendor_date_time_booking && (!items.length || items.some(isOnsite));
  // still running (OTP is shown): service = pending/confirmed, restaurant = not delivered yet
  const active = isRestaurant
    ? ['pending', 'accepted', 'on_the_way'].includes(status)
    : status === 'pending' || status === 'confirmed';


  return wrap(
    <>
      {back}

      <div className="mt-4 rounded-3xl bg-gradient-to-r from-[#0B0B2B] via-[#1B1659] to-[#3B2A9E] px-6 py-6 text-white">
        {/* provider (header bottom) */}
        <div className="py-4  border-b border-white/15 flex items-center gap-4">
          <div className="w-14 h-14 rounded-full overflow-hidden bg-white/10 ring-2 ring-white/20 flex-shrink-0">
            <Img src={b.vendor_image} className="w-full h-full object-cover" />
          </div>
          <div className="min-w-0">
            <p className="text-lg font-bold truncate text-white">{b.vendor_business_name}</p>
            <div className="mt-0.5 flex items-center gap-2">
              <Stars value={b.rating} />
              <span className="text-sm font-semibold text-white/80">
                ({num(b.rating).toFixed(1)})
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-start justify-between gap-3 mt-4">
          <div>
            <p className="text-xs text-white/60">Order Id</p>
            <h1 className="text-2xl sm:text-3xl font-extrabold">#{b.Booking_id_string}</h1>
          </div>
          <span
            className={`rounded-full border px-3.5 py-1.5 text-xs font-bold capitalize ${CHIP[status]}`}
          >
            {status.replace(/_/g, ' ')}
          </span>
        </div>

        <p className="mt-4 text-3xl font-extrabold text-[#FFD85A]">{money(b.total_amount)}</p>
        <p className="text-sm text-white/70">
          {b.item_count} {b.item_count === 1 ? 'item' : 'items'}
          {active && b.otp ? ` • OTP ${b.otp}` : ''}
        </p>
      </div>

      <div className="mt-5 grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="lg:col-span-3 space-y-5">
          <Section title="Services booked">
            <ul className="divide-y divide-gray-100">
              {items.map((it) =>
                isRestaurant ? (
                  // Restaurant item: name · qty · price, then its add-ons (as sent by the API)
                  <li key={it.product_id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center gap-3">
                      <div className="w-14 h-14 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0">
                        <Img src={it.image} className="w-full h-full object-cover" />
                      </div>
                      <p className="min-w-0 flex-1 text-[15px] font-semibold leading-snug" style={{ color: NAVY }}>
                        {it.name}
                      </p>
                      <span className="flex-shrink-0 text-sm font-extrabold whitespace-nowrap" style={{ color: NAVY }}>
                        {it.quantity} <span className="ml-1">Qty</span>
                      </span>
                      <span
                        className="w-20 flex-shrink-0 text-right text-[15px] font-semibold"
                        style={{ color: NAVY }}
                      >
                        {money(it.final_amount)}
                      </span>
                    </div>

                    {Array.isArray(it.addons) && it.addons.length > 0 && (
                      <ul className="mt-2 space-y-0.5 pl-[68px]">
                        {it.addons.map((a) => (
                          <li
                            key={a.id}
                            className="flex items-baseline justify-between gap-3 text-[13px] text-gray-600"
                          >
                            <span className="min-w-0 truncate">{a.name}</span>
                            <span className="flex-shrink-0 tabular-nums">{money(a.price)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ) : (
                <li
                  key={it.product_id}
                  className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="w-14 h-14 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0">
                    <Img src={it.image} className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold" style={{ color: NAVY }}>
                      {it.name}
                    </p>
                    <p className="text-xs text-gray-500 font-semibold capitalize">
                      Qty {it.quantity} • {it.selected_service_type} service
                    </p>
                    {Number(it.warrenty_status) === 1 && (
                      <button
                        type="button"
                        onClick={() => setWarrantyItem(it)}
                        title="Warranty Terms & Conditions"
                        className="mt-1 inline-flex items-center gap-1 rounded-full bg-yellow-100 px-2 py-1 font-bold transition hover:bg-yellow-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
                      >
                        <span className="text-[10px]">Warranty</span>
                        <Info size={14} />
                      </button>
                    )}
                  </div>

                  <span className="text-sm font-extrabold" style={{ color: NAVY }}>
                    {money(it.final_amount)}
                  </span>
                </li>
                ),
              )}
            </ul>
          </Section>

          <Section title="Schedule">
            <div className="space-y-3">
              {showHome && <When label="Home service date and time" value={b.booked_date_time} />}
              {showOnsite && (
                <When label="Onsite service date and time" value={b.vendor_date_time_booking} />
              )}
              {!showHome && !showOnsite && (
                <p className="text-sm font-bold text-gray-400">No schedule available</p>
              )}
              {b.vendor_address && (
                <p className="flex items-start gap-2 text-sm font-bold" style={{ color: NAVY }}>
                  <FiMapPin className="mt-0.5 text-[#6C4DF6]" /> {b.vendor_address}
                </p>
              )}
            </div>
          </Section>

          <Section title="Status timeline">
            <Timeline b={b} status={status} isRestaurant={isRestaurant} />
          </Section>

          {status === 'cancelled' && (
            <Section title="Cancellation">
              <p className="text-sm text-red-700">
                <span className="font-extrabold">Reason: </span>
                {b.canceled_reason?.trim() || 'Not specified'}
              </p>
            </Section>
          )}
        </div>

        <div className="lg:col-span-2 space-y-5">
          <Section title="Payment summary">
            <Row label="Subtotal" value={money(b.item_total)} />
            {num(b.discount_amount) > 0 && (
              <Row
                label={`Discount (${b.discount_string})`}
                value={`-${money(b.discount_amount)}`}
              />
            )}
            {num(b.referral_discount_amount) > 0 && (
              <Row label="Referral discount" value={`-${money(b.referral_discount_amount)}`} />
            )}
            {num(b.delivery_charge) > 0 && (
              <Row label="Delivery charge" value={money(b.delivery_charge)} />
            )}
            <Row label={`HST (${b.hst})`} value={money(b.hst_amount)} />

            <Row label={`Warranty Price`} value={money(b.warranty_price)} />

            <div className="mt-1 border-t border-dashed border-gray-200 pt-1">
                <Row label="Total Amount" value={money(b.total_amount)} bold />
              </div>


                <div className="mt-1 border-t border-dashed border-gray-200 pt-1">
                <Row label="Payment Type" value="Online" bold />
              </div>




              
          </Section>


        </div>
      </div>

      {warrantyItem && (
        <WarrantyTermsModal
          notes={[
            {
              title: warrantyItem.name,
              note: warrantyItem.warranty_note || warrantyItem.warrenty_note || '',
            },
          ]}
          onClose={closeWarranty}
        />
      )}
    </>,
  );
}

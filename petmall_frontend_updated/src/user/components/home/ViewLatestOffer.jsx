import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { BadgePercent, Check, ChevronLeft, ChevronRight, Clock, Copy, Sparkles, Tag } from 'lucide-react';
import { getCoupanCodeforWeb } from '@/user/api/userApi';

// ============================================================================
// ViewLatestOffer.jsx — Home page "Latest Offers" coupon slider.
// API: getCoupanCodeforWeb (same response as get_coupon_codes).
// ============================================================================

const NAVY = '#0B0B2B';
const PURPLE = '#6C4DF6';
const AUTO_SLIDE_MS = 4000;

// Card colour themes, cycled per coupon
const THEMES = [
  { stub: 'from-[#6C4DF6] to-[#3B2A9E]', glow: 'rgba(108,77,246,0.35)', chip: 'bg-[#F1EDFF] text-[#6C4DF6]' },
  { stub: 'from-[#FF8A00] to-[#E52E71]', glow: 'rgba(229,46,113,0.30)', chip: 'bg-[#FFF0F5] text-[#E52E71]' },
  { stub: 'from-[#0EA5A4] to-[#0B6E99]', glow: 'rgba(14,165,164,0.30)', chip: 'bg-[#E6FAF8] text-[#0B6E99]' },
  { stub: 'from-[#FFC20E] to-[#F59E0B]', glow: 'rgba(245,158,11,0.35)', chip: 'bg-[#FFF8E1] text-[#B45309]' },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const toNum = (v) => {
  const n = parseFloat(String(v ?? '').replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

// API dates are "DD-MM-YYYY"
const parseDate = (s) => {
  const m = String(s || '').match(/^(\d{2})-(\d{2})-(\d{4})/);
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 23, 59, 59);
  return Number.isNaN(d.getTime()) ? null : d;
};
const formatDate = (d) => `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

const mapCoupon = (c) => {
  const type = String(c.discount_type || '').toLowerCase() === 'percentage' ? 'percentage' : 'fixed';
  const value = toNum(c.cupon_price);
  return {
    id: String(c.id || c.coupon_id || ''),
    code: c.code || c.coupon_code || '',
    title: c.title || '',
    description: c.description || '',
    type,
    valueLabel: type === 'percentage' ? `${value}%` : `$${value.toFixed(2)}`,
    expiry: parseDate(c.expired_at),
  };
};

const isOk = (res) => res?.result === true || res?.result === 'true';

/* ───────────── one coupon card ───────────── */
function OfferCard({ offer, theme, index }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(offer.code);
    } catch {
      // older browsers: fallback
      const t = document.createElement('textarea');
      t.value = offer.code;
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
    setCopied(true);
    toast.success(`Code ${offer.code} copied!`, { autoClose: 1500 });
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <article
      className="lo-card group relative flex w-[clamp(270px,82vw,360px)] flex-shrink-0 snap-start overflow-hidden rounded-3xl bg-white ring-1 ring-black/5 transition-all duration-300 hover:-translate-y-1.5"
      style={{ animationDelay: `${Math.min(index, 8) * 90}ms`, '--glow': theme.glow }}
    >
      {/* left stub */}
      <div className={`relative flex w-[104px] flex-shrink-0 flex-col items-center justify-center overflow-hidden bg-gradient-to-br ${theme.stub} px-2 py-5 text-center text-white`}>
        <Sparkles className="lo-float absolute right-2 top-2 h-3.5 w-3.5 opacity-80" />
        <span className="absolute -left-6 -top-6 h-16 w-16 rounded-full bg-white/15" />
        <span className="absolute -bottom-8 -right-6 h-20 w-20 rounded-full bg-white/10" />
        <BadgePercent className="relative mb-1 h-6 w-6" />
        {offer.type === 'fixed' && (
          <span className="relative text-[9px] font-bold uppercase tracking-widest opacity-90">Flat</span>
        )}
        <span
          className={`relative font-black leading-none ${offer.valueLabel.length > 6 ? 'text-[17px]' : 'text-[22px]'}`}
        >
          {offer.valueLabel}
        </span>
        <span className="relative mt-1 text-[10px] font-bold uppercase tracking-[0.2em] opacity-90">Off</span>
        {/* ticket notches */}
        <span className="absolute -right-2.5 -top-2.5 h-5 w-5 rounded-full bg-[#FAFAFF]" />
        <span className="absolute -bottom-2.5 -right-2.5 h-5 w-5 rounded-full bg-[#FAFAFF]" />
      </div>

      {/* body */}
      <div className="relative flex min-w-0 flex-1 flex-col border-l-2 border-dashed border-gray-200 p-4">
        {offer.title && (
          <h3 className="line-clamp-1 text-[15px] font-extrabold leading-snug" style={{ color: NAVY }}>
            {offer.title}
          </h3>
        )}
        {offer.description && (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-gray-500">{offer.description}</p>
        )}

        <div className="mt-auto pt-3">
          <button
            type="button"
            onClick={copy}
            title="Copy code"
            className={`flex w-full items-center justify-between gap-2 rounded-xl border-2 border-dashed px-3 py-2 transition-all duration-300 ${
              copied ? 'border-green-400 bg-green-50' : 'border-gray-200 bg-gray-50 hover:border-[#6C4DF6]/50 hover:bg-white'
            }`}
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <Tag className="h-3.5 w-3.5 flex-shrink-0 text-gray-400" />
              <span className="truncate text-[12.5px] font-black tracking-widest" style={{ color: NAVY }}>
                {offer.code}
              </span>
            </span>
            <span
              className={`flex flex-shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-bold transition ${
                copied ? 'bg-green-500 text-white' : theme.chip
              }`}
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : 'Copy'}
            </span>
          </button>

          {offer.expiry && (
            <p className="mt-2 flex items-center gap-1 text-[10.5px] font-medium text-gray-400">
              <Clock className="h-3 w-3" />
              Valid till {formatDate(offer.expiry)}
            </p>
          )}
        </div>
      </div>

      {/* hover shine */}
      <span className="lo-shine pointer-events-none absolute inset-0" />
    </article>
  );
}

/* ───────────── section ───────────── */
export default function ViewLatestOffer() {
  const scrollRef = useRef(null);
  const [state, setState] = useState({ loaded: false, offers: [] });
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getCoupanCodeforWeb()
      .then((res) => {
        if (cancelled) return;
        const now = Date.now();
        const list = (isOk(res) && Array.isArray(res?.data) ? res.data : [])
          .filter((c) => String(c.status ?? '1') === '1')
          .map(mapCoupon)
          .filter((c) => c.id && c.code && (!c.expiry || c.expiry.getTime() > now));
        setState({ loaded: true, offers: list });
      })
      .catch(() => !cancelled && setState({ loaded: true, offers: [] }));
    return () => {
      cancelled = true;
    };
  }, []);

  const { loaded, offers } = state;
  const count = offers.length;

  const scrollToIndex = useCallback((i) => {
    const el = scrollRef.current;
    const card = el?.children[i];
    if (!el || !card) return;
    el.scrollTo({ left: card.offsetLeft - el.offsetLeft, behavior: 'smooth' });
  }, []);

  // track which card is in view (dots)
  const onScroll = () => {
    const el = scrollRef.current;
    if (!el || !el.children.length) return;
    const step = el.children[0].offsetWidth + 16;
    setActive(Math.min(count - 1, Math.round(el.scrollLeft / step)));
  };

  // auto-slide (pauses on hover / touch, loops back to start)
  useEffect(() => {
    if (count < 2 || paused) return undefined;
    const t = setInterval(() => {
      const el = scrollRef.current;
      if (!el) return;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 8;
      scrollToIndex(atEnd ? 0 : active + 1);
    }, AUTO_SLIDE_MS);
    return () => clearInterval(t);
  }, [count, paused, active, scrollToIndex]);

  const go = (dir) => scrollToIndex(Math.max(0, Math.min(count - 1, active + dir)));

  return (
    <section
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
    >
      {/* heading */}
      <div className="mb-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <span className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#F1EDFF] px-3 py-1 text-[10.5px] font-bold uppercase tracking-wider text-[#6C4DF6]">
            <Sparkles className="lo-float h-3 w-3" />
            Exclusive deals
          </span>
          <h2 className="text-xl font-extrabold sm:text-2xl" style={{ color: NAVY }}>
            View Latest Offers
          </h2>
        </div>

        {count > 1 && (
          <div className="flex flex-shrink-0 items-center gap-2">
            <button
              onClick={() => go(-1)}
              disabled={active === 0}
              aria-label="Previous offer"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 shadow-sm transition hover:scale-105 hover:border-[#6C4DF6] hover:text-[#6C4DF6] disabled:opacity-40 disabled:hover:scale-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={() => go(1)}
              disabled={active >= count - 1}
              aria-label="Next offer"
              className="flex h-9 w-9 items-center justify-center rounded-full text-white shadow-md transition hover:scale-105 disabled:opacity-40 disabled:hover:scale-100"
              style={{ background: PURPLE }}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* slider */}
      {!loaded ? (
        <div className="flex gap-4 overflow-hidden">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="lo-shimmer h-[170px] w-[clamp(270px,82vw,360px)] flex-shrink-0 rounded-3xl" />
          ))}
        </div>
      ) : count === 0 ? (
        // No coupons (or API unavailable): keep the heading, show a friendly empty card
        <div className="lo-card relative flex items-center gap-4 overflow-hidden rounded-3xl border border-dashed border-[#6C4DF6]/30 bg-gradient-to-r from-[#F5F2FF] to-white px-5 py-6 sm:px-7">
          <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-white text-[#6C4DF6] shadow-sm ring-1 ring-[#6C4DF6]/15">
            <BadgePercent className="lo-float h-6 w-6" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-extrabold sm:text-base" style={{ color: NAVY }}>
              No offers right now
            </p>
            <p className="mt-0.5 text-xs text-gray-500 sm:text-sm">
              New coupons and deals will show up here soon. Stay tuned!
            </p>
          </div>
          <span className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-[#6C4DF6]/10" />
        </div>
      ) : (
        <>
          <div
            ref={scrollRef}
            onScroll={onScroll}
            className="lo-noscroll -mx-2 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-2 pb-4 pt-2"
          >
            {offers.map((offer, i) => (
              <OfferCard key={offer.id} offer={offer} index={i} theme={THEMES[i % THEMES.length]} />
            ))}
          </div>

          {count > 1 && (
            <div className="mt-1 flex items-center justify-center gap-1.5">
              {offers.map((o, i) => (
                <button
                  key={o.id}
                  onClick={() => scrollToIndex(i)}
                  aria-label={`Go to offer ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all duration-500 ${
                    i === active ? 'w-7 bg-[#6C4DF6]' : 'w-1.5 bg-gray-300 hover:bg-gray-400'
                  }`}
                />
              ))}
            </div>
          )}
        </>
      )}

      <style>{`
        .lo-noscroll::-webkit-scrollbar { display: none; }
        .lo-noscroll { scrollbar-width: none; }

        @keyframes lo-rise { from { opacity: 0; transform: translateY(18px) scale(.97); } to { opacity: 1; transform: none; } }
        .lo-card {
          animation: lo-rise .6s cubic-bezier(.16,1,.3,1) both;
          box-shadow: 0 10px 30px -18px rgba(11,11,43,.35);
        }
        .lo-card:hover { box-shadow: 0 22px 44px -16px var(--glow); }

        .lo-shine {
          background: linear-gradient(110deg, transparent 35%, rgba(255,255,255,.55) 50%, transparent 65%);
          transform: translateX(-120%);
          transition: transform .9s ease;
        }
        .lo-card:hover .lo-shine { transform: translateX(120%); }

        @keyframes lo-float { 0%,100% { transform: translateY(0) rotate(0); } 50% { transform: translateY(-3px) rotate(12deg); } }
        .lo-float { animation: lo-float 2.4s ease-in-out infinite; }

        @keyframes lo-shimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
        .lo-shimmer {
          background: linear-gradient(90deg, #ececf4 25%, #f6f6fb 50%, #ececf4 75%);
          background-size: 200% 100%;
          animation: lo-shimmer 1.4s infinite linear;
        }

        @media (prefers-reduced-motion: reduce) {
          .lo-card, .lo-float, .lo-shimmer { animation: none; }
          .lo-shine { display: none; }
        }
      `}</style>
    </section>
  );
}

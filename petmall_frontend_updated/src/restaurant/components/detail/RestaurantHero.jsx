import { useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  Clock,
  Maximize2,
  MapPin,
  Navigation,
  Phone,
  Star,
  Zap,
} from 'lucide-react';
import { getInitials } from '../../utils/mappers';

const StatusPill = ({ status }) =>
  status === 'open' ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f7f1] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-[#0f8a65]">
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0f8a65] opacity-75" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#0f8a65]" />
      </span>
      Open now
    </span>
  ) : status === 'closed' ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fdecee] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-[#b1273a]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#b1273a]" />
      Closed now
    </span>
  ) : null;

const Stat = ({ icon: Icon, label, value }) => (
  <div className="flex min-w-0 items-center gap-3 px-4 py-3">
    <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-[#fff3e8] text-[#FC8019]">
      <Icon className="h-[18px] w-[18px]" />
    </span>
    <div className="min-w-0">
      <p className="truncate text-[15px] font-black text-[#0a0a0a]">{value}</p>
      <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#8a8a8a]">{label}</p>
    </div>
  </div>
);

/** Cover image + overlapping info card for the restaurant detail page */
export default function RestaurantHero({
  restaurant: r,
  loading,
  onBack,
  onViewPhoto,
  onQuickOrder,
  quickCount,
  quickLoading,
}) {
  const [imgError, setImgError] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  const hasCover = r.image && !imgError;
  const cuisineLine = r.subcategories.slice(0, 4).join(' • ');
  const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.location || r.name)}`;

  const stats = [
    r.rating && { icon: Star, label: r.reviews ? `${r.reviews} ratings` : 'Rating', value: r.rating },
    r.deliveryTime && { icon: Clock, label: 'Delivery', value: r.deliveryTime },
    r.distance && { icon: Navigation, label: 'Distance', value: r.distance },
  ].filter(Boolean);

  return (
    <section className="relative">
      {/* Cover */}
      <div className="relative h-[260px] w-full overflow-hidden bg-gradient-to-br from-[#ffe9d6] via-[#ffd9b8] to-[#fdc79a] sm:h-[340px] lg:h-[420px]">
        {hasCover ? (
          <img
            src={r.image}
            alt={r.name}
            className="absolute inset-0 h-full w-full scale-105 object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-[110px] font-black text-[#FC8019]/30">
            {getInitials(r.name)}
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/45" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '18px 18px' }}
        />

        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-4 pt-4 sm:px-6 lg:px-10">
          <button
            onClick={onBack}
            className="glass flex items-center gap-1 rounded-full bg-white/85 py-2 pl-2.5 pr-4 text-[12.5px] font-bold text-[#0a0a0a] shadow-lg transition hover:bg-white active:scale-95"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={2.5} />
            Back
          </button>
          {hasCover && (
            <button
              onClick={onViewPhoto}
              className="glass inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3.5 py-2 text-[12px] font-bold text-[#0a0a0a] shadow-lg transition hover:bg-white active:scale-95"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">View photo</span>
            </button>
          )}
        </div>
      </div>

      {/* Info card */}
      <div className="relative -mt-24 px-4 sm:-mt-28 sm:px-6 lg:px-10">
        <div className="fade-in-up relative overflow-hidden rounded-[28px] border border-white bg-white shadow-[0_24px_60px_-16px_rgba(0,0,0,0.22)]">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#1c1917] via-[#7c2d12] to-[#FC8019]" />
          <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-[#FC8019]/10 blur-3xl" />
          <div className="relative p-5 sm:p-7 lg:p-8">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex min-w-0 flex-1 gap-4 sm:gap-5">
                {/* Logo */}
                <div className="flex h-[72px] w-[72px] flex-shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#FC8019] to-[#e8730f] shadow-lg ring-4 ring-white sm:h-24 sm:w-24">
                  {r.businessLogo && !logoError ? (
                    <img src={r.businessLogo} alt="" className="h-full w-full bg-white object-cover" onError={() => setLogoError(true)} />
                  ) : (
                    <span className="text-[26px] font-black text-white sm:text-[32px]">{getInitials(r.name)}</span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="mb-1.5 flex flex-wrap items-center gap-2">
                    <StatusPill status={r.status} />
                  </div>
                  {r.name ? (
                    <h1 className="text-balance text-[24px] font-black leading-[1.1] tracking-tight text-[#0a0a0a] sm:text-[34px]">
                      {r.name}
                    </h1>
                  ) : (
                    <div className="shimmer h-8 w-2/3 rounded-lg" />
                  )}
                  {cuisineLine && <p className="mt-1.5 text-[13.5px] font-bold text-[#FC8019]">{cuisineLine}</p>}
                  {r.location && (
                    <p className="mt-2 flex items-start gap-1.5 text-[13px] font-medium leading-relaxed text-[#6b6b6b]">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-[#9a9a9a]" />
                      <span>{r.location}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-shrink-0 flex-wrap gap-2 lg:w-[260px] lg:flex-col">
                <button
                  onClick={onQuickOrder}
                  disabled={quickLoading}
                  className="btn-shine flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#FC8019] to-[#ff9a3c] px-5 py-3.5 text-[13.5px] font-black uppercase tracking-wide text-white shadow-[0_10px_24px_-6px_rgba(252,128,25,0.55)] transition hover:shadow-[0_14px_32px_-6px_rgba(252,128,25,0.65)] active:scale-[0.98] disabled:opacity-60"
                >
                  <Zap className="h-4 w-4 fill-white" />
                  {quickLoading ? 'Loading...' : quickCount > 0 ? 'View Quick Order' : 'Quick Order'}
                  {quickCount > 0 && (
                    <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white/30 px-1.5 text-[11px]">
                      {quickCount}
                    </span>
                  )}
                </button>
                <div className="flex flex-1 gap-2">
                  {r.phone && (
                    <a
                      href={`tel:${r.phone}`}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-[#e6e6e6] bg-white px-4 py-3 text-[12.5px] font-bold text-[#0a0a0a] transition hover:border-[#FC8019] hover:text-[#FC8019] active:scale-95"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      Call
                    </a>
                  )}
                  {(r.location || r.name) && (
                    <a
                      href={mapsHref}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-[#e6e6e6] bg-white px-4 py-3 text-[12.5px] font-bold text-[#0a0a0a] transition hover:border-[#FC8019] hover:text-[#FC8019] active:scale-95"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      Directions
                    </a>
                  )}
                </div>
              </div>
            </div>

            {stats.length > 0 ? (
              <div className="mt-6 grid grid-cols-1 divide-y divide-[#f3e6da] rounded-2xl border border-[#f3e6da] bg-gradient-to-r from-[#fffaf5] to-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                {stats.map((s) => (
                  <Stat key={s.label} {...s} />
                ))}
              </div>
            ) : (
              loading && <div className="shimmer mt-6 h-[66px] rounded-2xl" />
            )}

            {r.description && (
              <div className="mt-5">
                <p className={`text-[13.5px] leading-relaxed text-[#5a5a5a] ${aboutOpen ? '' : 'line-clamp-2'}`}>
                  {r.description}
                </p>
                {r.description.length > 140 && (
                  <button
                    onClick={() => setAboutOpen((v) => !v)}
                    className="mt-1 inline-flex items-center gap-1 text-[12px] font-black uppercase tracking-wide text-[#FC8019]"
                  >
                    {aboutOpen ? 'Show less' : 'Read more'}
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform ${aboutOpen ? 'rotate-180' : ''}`} strokeWidth={3} />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

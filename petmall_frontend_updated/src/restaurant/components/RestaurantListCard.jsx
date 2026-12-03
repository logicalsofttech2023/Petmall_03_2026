import { useState } from 'react';
import { Bike, ChevronRight, MapPin, Navigation, Star } from 'lucide-react';
import { getInitials } from '../utils/mappers';

/** Compact restaurant card (same layout as the dish card on the detail page). */
export default function RestaurantListCard({ restaurant: r, index = 0, onOpen }) {
  const [imgError, setImgError] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const cuisineLine = r.subcategories.length ? r.subcategories.slice(0, 3).join(' • ') : r.description;
  const open = () => onOpen(r);

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      }}
      className="fade-in-up group relative flex h-full cursor-pointer gap-3 overflow-hidden rounded-3xl border border-[#ececec] bg-white p-4 pb-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] outline-none transition duration-300 hover:-translate-y-0.5 hover:border-[#FC8019]/30 hover:shadow-[0_14px_36px_-10px_rgba(0,0,0,0.16)] focus-visible:ring-2 focus-visible:ring-[#FC8019] focus-visible:ring-offset-2"
      style={{ animationDelay: `${Math.min(index, 12) * 0.04}s` }}
    >
      {/* soft accent glow */}
      <span className="pointer-events-none absolute -left-10 -top-10 h-24 w-24 rounded-full bg-[#FC8019]/0 blur-2xl transition duration-500 group-hover:bg-[#FC8019]/15" />

      {/* Details */}
      <div className="relative min-w-0 flex-1">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          {r.status && (
            <span
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-black uppercase ${r.status === 'open' ? 'bg-[#e8f7f1] text-[#0f8a65]' : 'bg-[#fdecee] text-[#b1273a]'}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${r.status === 'open' ? 'bg-[#0f8a65]' : 'bg-[#b1273a]'}`} />
              {r.status === 'open' ? 'Open' : 'Closed'}
            </span>
          )}
          {r.offer && (
            <span className="truncate rounded-md bg-[#fff3e8] px-1.5 py-0.5 text-[10px] font-black uppercase text-[#FC8019]">
              {r.offer}
            </span>
          )}
        </div>

        <h3 className="line-clamp-2 text-[16px] font-extrabold leading-snug text-[#0a0a0a] transition group-hover:text-[#FC8019]">
          {r.name || 'Restaurant'}
        </h3>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] font-bold text-[#4a4a4a]">
          {r.rating && (
            <span className="inline-flex items-center gap-1 rounded-md bg-green-600 px-1.5 py-0.5 text-[11px] font-black text-white">
              <Star className="h-3 w-3 fill-white" />
              {r.rating}
            </span>
          )}
          {r.deliveryTime && (
            <span className="inline-flex items-center gap-1">
              <Bike className="h-3.5 w-3.5 text-[#FC8019]" />
              {r.deliveryTime}
            </span>
          )}
          {r.distance && (
            <span className="inline-flex items-center gap-1">
              <Navigation className="h-3 w-3 text-[#FC8019]" />
              {r.distance}
            </span>
          )}
        </div>

        {cuisineLine && <p className="mt-1.5 line-clamp-1 text-[12.5px] font-semibold text-[#FC8019]/90">{cuisineLine}</p>}
        {r.location && (
          <p className="mt-1 flex items-start gap-1 text-[12px] leading-relaxed text-[#6b6b6b]">
            <MapPin className="mt-0.5 h-3 w-3 flex-shrink-0 text-[#9a9a9a]" />
            <span className="line-clamp-2">{r.location}</span>
          </p>
        )}
      </div>

      {/* Image + CTA */}
      <div className="relative flex-shrink-0">
        <div className="relative h-[112px] w-[112px] overflow-hidden rounded-2xl bg-gradient-to-br from-[#ffe9d6] to-[#fdc79a] shadow-sm">
          {r.image && !imgError ? (
            <img
              src={r.image}
              alt={r.name}
              loading="lazy"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[28px] font-black text-[#FC8019]/50">
              {getInitials(r.name)}
            </div>
          )}
          {r.businessLogo && !logoError && (
            <img
              src={r.businessLogo}
              alt=""
              className="absolute left-1.5 top-1.5 h-8 w-8 rounded-lg border-2 border-white bg-white object-cover shadow"
              onError={() => setLogoError(true)}
            />
          )}
        </div>
        <span className="absolute -bottom-4 left-1/2 flex h-9 w-[100px] -translate-x-1/2 items-center justify-center gap-0.5 rounded-xl border border-[#e0e0e0] bg-white text-[12px] font-black uppercase tracking-wide text-[#FC8019] shadow-[0_6px_16px_rgba(0,0,0,0.12)] transition group-hover:border-[#FC8019] group-hover:bg-[#FC8019] group-hover:text-white">
          View menu
          <ChevronRight className="h-3.5 w-3.5" strokeWidth={3} />
        </span>
      </div>
    </article>
  );
}

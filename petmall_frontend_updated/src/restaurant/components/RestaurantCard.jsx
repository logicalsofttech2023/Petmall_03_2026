import { useState } from 'react';
import { Bike, MapPin, Star } from 'lucide-react';
import { getInitials } from '../utils/mappers';

const WIDTHS = {
  grid: 'w-full',
  slider: 'w-[clamp(220px,72vw,320px)] flex-shrink-0 snap-start',
};

/** One restaurant card, used by the home slider and the listing grid. */
export default function RestaurantCard({ restaurant: r, onClick, variant = 'grid' }) {
  const [bannerError, setBannerError] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const showBanner = r.image && !bannerError;
  const showLogo = r.businessLogo && !logoError;
  const cuisineLine = r.subcategories.length ? r.subcategories.slice(0, 2).join(' • ') : r.description;

  const open = () => onClick?.(r);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      }}
      className={`${WIDTHS[variant] || WIDTHS.grid} cursor-pointer select-none rounded-2xl outline-none transition-transform duration-300 ease-out hover:scale-[0.97] focus-visible:ring-2 focus-visible:ring-[#FC8019] focus-visible:ring-offset-2`}
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-gradient-to-br from-[#ffe9d6] to-[#fdd4b0]">
        {showBanner && (
          <img
            src={r.image}
            alt={r.name}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
            onError={() => setBannerError(true)}
          />
        )}
        {r.offer && (
          <div className="absolute inset-x-0 bottom-0 z-[2] bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3 pb-2 pt-10 text-[18px] font-extrabold uppercase leading-tight tracking-tight text-white">
            <span className="line-clamp-1">{r.offer}</span>
          </div>
        )}
        {r.rating && (
          <div className="absolute bottom-2 right-2 z-[3] flex items-center gap-1 rounded-md bg-green-600 px-2 py-0.5 text-xs font-bold text-white shadow-md">
            <Star className="h-3 w-3 fill-white" />
            {r.rating}
          </div>
        )}
      </div>

      <div className="relative -mt-10 mb-1 ml-3 flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-gradient-to-br from-[#FC8019] to-[#e8730f] shadow-md">
        {showLogo ? (
          <img
            src={r.businessLogo}
            alt=""
            className="h-full w-full bg-white object-cover"
            onError={() => setLogoError(true)}
          />
        ) : (
          <span className="text-[20px] font-black tracking-tight text-white">{getInitials(r.name)}</span>
        )}
      </div>

      <div className="px-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="truncate text-[18px] font-bold leading-tight text-[#02060cdd]">
            {r.name || 'Restaurant'}
          </h3>
          {r.status && (
            <span
              className={`flex-shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold ${r.status === 'open' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}
            >
              {r.status === 'open' ? 'Open' : 'Closed'}
            </span>
          )}
        </div>

        {(r.deliveryTime || r.distance) && (
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[14px] font-bold text-[#02060c99]">
            {r.deliveryTime && (
              <span className="flex items-center gap-1.5">
                <Bike className="h-4 w-4" />
                {r.deliveryTime}
              </span>
            )}
            {r.distance && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {r.distance}
              </span>
            )}
          </div>
        )}
        {cuisineLine && <p className="mt-0.5 truncate text-[14px] text-[#02060c99]">{cuisineLine}</p>}
        {r.location && <p className="truncate text-[14px] text-[#02060c99]">{r.location}</p>}
      </div>
    </div>
  );
}

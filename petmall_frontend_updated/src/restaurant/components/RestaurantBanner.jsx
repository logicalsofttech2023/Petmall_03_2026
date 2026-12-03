import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, MapPin, Navigation, Star } from 'lucide-react';

const BANNER_HEIGHT = 'min-h-[50svh] sm:min-h-[60svh] lg:min-h-[70svh]';
const AUTO_SLIDE_MS = 5000;

/**
 * Hero banner carousel (presentational).
 * @param banners     mapped with mapApiBanner
 * @param restaurants optional, used to pass the full restaurant to the detail page
 */
export default function RestaurantBanner({ banners = [], restaurants = [], loading = false }) {
  const navigate = useNavigate();
  const [active, setActive] = useState(0);
  const count = banners.length;
  const index = count ? active % count : 0;

  useEffect(() => {
    if (count <= 1) return undefined;
    const t = setInterval(() => setActive((p) => (p + 1) % count), AUTO_SLIDE_MS);
    return () => clearInterval(t);
  }, [count]);

  if (loading) {
    return <div className={`${BANNER_HEIGHT} shimmer w-full rounded-3xl sm:rounded-[2rem]`} />;
  }
  if (count === 0) return null;

  const b = banners[index];
  const chips = [
    b.deliveryTime && { icon: Clock, text: b.deliveryTime },
    b.rating && { icon: Star, text: `${b.rating}${b.reviews ? ` (${b.reviews})` : ''}`, star: true },
    b.distance && { icon: Navigation, text: b.distance },
  ].filter(Boolean);

  const open = (banner) => {
    if (!banner.vendorId) return;
    const restaurant = restaurants.find((r) => r.id === banner.vendorId);
    navigate(`/restaurant/detail/${banner.vendorId}`, restaurant ? { state: { restaurant } } : undefined);
  };

  return (
    <div
      className={`fade-in-up relative flex ${BANNER_HEIGHT} w-full flex-col justify-end overflow-hidden rounded-3xl bg-slate-900 text-white shadow-2xl shadow-slate-900/20 sm:rounded-[2rem]`}
    >
      <div className="absolute inset-0 z-0">
        {banners.map((item, i) => (
          <div
            key={item.id}
            className={`absolute inset-0 transition-opacity duration-1000 ${i === index ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
          >
            <img
              src={item.image}
              alt={item.title || item.restaurantName || `Banner ${i + 1}`}
              className={`h-full w-full object-cover ${item.vendorId ? 'cursor-pointer' : ''}`}
              loading={i === 0 ? 'eager' : 'lazy'}
              onClick={() => open(item)}
            />
          </div>
        ))}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/75 via-black/40 to-transparent" />
      </div>

      <div className="pointer-events-none relative z-20 p-5 pb-10 sm:p-10 sm:pb-12 lg:p-14">
        <div key={index} className="fade-in-up w-full [text-shadow:0_2px_10px_rgba(0,0,0,0.9)] lg:w-3/5">
          {b.restaurantName && (
            <p className="mb-2 text-sm font-bold text-[#FFA043] sm:text-base">{b.restaurantName}</p>
          )}
          {b.title && (
            <h1
              className="font-black leading-[1.1] tracking-tight text-white"
              style={{ fontSize: 'clamp(1.75rem, 1.1rem + 3vw, 3rem)' }}
            >
              {b.title}
            </h1>
          )}
          {b.description && (
            <p className="mt-3 line-clamp-2 text-sm font-semibold leading-relaxed text-white sm:text-base">
              {b.description}
            </p>
          )}
          {b.address && (
            <p className="mt-3 flex items-start gap-1.5 text-xs font-medium text-gray-100 sm:text-sm">
              <MapPin className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#FC8019]" />
              <span className="line-clamp-2">{b.address}</span>
            </p>
          )}
          {chips.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 sm:mt-5">
              {chips.map(({ icon: Icon, text, star }) => (
                <span
                  key={text}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/60 px-3 py-1.5 text-xs font-semibold sm:text-sm"
                >
                  <Icon className={`h-3.5 w-3.5 ${star ? 'fill-yellow-400 text-yellow-400' : 'text-[#FC8019]'}`} />
                  {text}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {count > 1 && (
        <div className="absolute bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 sm:bottom-5">
          {banners.map((item, i) => (
            <button
              key={item.id}
              onClick={() => setActive(i)}
              aria-label={`Go to banner ${i + 1}`}
              className={`h-1.5 rounded-full transition-all duration-500 ${i === index ? 'w-8 bg-[#FC8019]' : 'w-1.5 bg-white/30 hover:bg-white/50'}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

import { useEffect, useRef } from 'react';
import { LayoutGrid } from 'lucide-react';
import VegMark from '../VegMark';
import { SliderArrows } from '../SectionUI';
import { scrollByAmount } from '../../utils/scroll';

/** Sticky menu category tabs + veg toggle (sits under the site header, see --app-header-h). */
export default function MenuToolbar({ vegOnly, onVegOnly, categories, active, onSelect, loading }) {
  const pillsRef = useRef(null);

  // Keep the active tab visible while the user scrolls the menu
  useEffect(() => {
    pillsRef.current
      ?.querySelector(`[data-cat="${CSS.escape(active || '')}"]`)
      ?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [active]);

  return (
    <div className="glass sticky top-[var(--app-header-h)] z-30 border-y border-[#ececec] bg-white/85 px-4 py-3 sm:px-6 lg:px-10">
      <div className="flex items-center gap-3">
        <div ref={pillsRef} className="rest-noscroll flex flex-1 items-center gap-2.5 overflow-x-auto scroll-smooth py-1">
          {loading
            ? Array.from({ length: 6 }, (_, i) => <div key={i} className="shimmer h-10 w-28 flex-shrink-0 rounded-full" />)
            : categories.map((cat) => {
                const isActive = active === cat.name;
                return (
                  <button
                    key={cat.name}
                    data-cat={cat.name}
                    onClick={() => onSelect(cat.name)}
                    aria-pressed={isActive}
                    className={`flex flex-shrink-0 items-center gap-2 whitespace-nowrap rounded-full py-2 pl-3.5 pr-2 text-[13px] font-bold transition active:scale-95 ${
                      isActive
                        ? 'bg-gradient-to-r from-[#FC8019] to-[#ff9a3c] text-white shadow-[0_8px_20px_-6px_rgba(252,128,25,0.6)]'
                        : 'bg-white text-[#3a3a3a] ring-1 ring-[#e8e8e8] hover:text-[#FC8019] hover:ring-[#FC8019]/40'
                    }`}
                  >
                    {cat.name}
                    <span
                      className={`flex h-6 min-w-[24px] items-center justify-center rounded-full px-1.5 text-[11px] font-black ${isActive ? 'bg-white/25 text-white' : 'bg-[#fff3e8] text-[#FC8019]'}`}
                    >
                      {cat.count}
                    </span>
                  </button>
                );
              })}
          {!loading && categories.length === 0 && (
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#8a8a8a]">
              <LayoutGrid className="h-4 w-4" />
              Menu
            </span>
          )}
        </div>

        <div className="hidden lg:block">
          <SliderArrows
            onLeft={() => scrollByAmount(pillsRef, 'left', 320)}
            onRight={() => scrollByAmount(pillsRef, 'right', 320)}
          />
        </div>

        <button
          onClick={() => onVegOnly(!vegOnly)}
          aria-pressed={vegOnly}
          className={`inline-flex flex-shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-bold transition active:scale-95 ${
            vegOnly
              ? 'bg-[#0f8a65] text-white shadow-[0_8px_20px_-6px_rgba(15,138,101,0.6)]'
              : 'bg-white text-[#3a3a3a] ring-1 ring-[#e8e8e8] hover:ring-[#0f8a65]/40'
          }`}
        >
          <span className={`rounded-[4px] ${vegOnly ? 'bg-white p-[1px]' : ''}`}>
            <VegMark isVeg size={14} />
          </span>
          <span className="hidden sm:inline">Veg only</span>
        </button>
      </div>
    </div>
  );
}

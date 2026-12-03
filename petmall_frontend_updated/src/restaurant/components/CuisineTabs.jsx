import { useEffect, useRef } from 'react';
import { SliderArrows } from './SectionUI';
import { scrollByAmount } from '../utils/scroll';

/** Sticky cuisine tabs (under the site header, see --app-header-h). Active tab scrolls into view. */
export default function CuisineTabs({ cuisines, activeId, loading, onSelect }) {
  const ref = useRef(null);

  useEffect(() => {
    ref.current
      ?.querySelector(`[data-id="${CSS.escape(String(activeId || ''))}"]`)
      ?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [activeId, cuisines.length]);

  if (!loading && cuisines.length === 0) return null;

  return (
    <div className="glass sticky top-[var(--app-header-h)] z-30 -mx-4 border-y border-[#ececec] bg-white/85 px-4 py-3 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
      <div className="flex items-center gap-3">
        <div ref={ref} className="rest-noscroll flex flex-1 items-center gap-2.5 overflow-x-auto scroll-smooth py-1">
          {loading
            ? Array.from({ length: 7 }, (_, i) => <div key={i} className="shimmer h-11 w-32 flex-shrink-0 rounded-full" />)
            : cuisines.map((c) => {
                const active = String(c.id) === String(activeId);
                return (
                  <button
                    key={c.id}
                    data-id={c.id}
                    onClick={() => !active && onSelect(c)}
                    aria-pressed={active}
                    className={`group flex flex-shrink-0 items-center gap-2 whitespace-nowrap rounded-full py-1.5 pl-1.5 pr-4 text-[13px] font-bold transition active:scale-95 ${
                      active
                        ? 'bg-gradient-to-r from-[#FC8019] to-[#ff9a3c] text-white shadow-[0_8px_20px_-6px_rgba(252,128,25,0.6)]'
                        : 'bg-white text-[#3a3a3a] ring-1 ring-[#e8e8e8] hover:ring-[#FC8019]/40 hover:text-[#FC8019]'
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 items-center justify-center overflow-hidden rounded-full ${active ? 'bg-white/25 ring-2 ring-white/60' : 'bg-[#fff3e8]'}`}
                    >
                      {c.image ? (
                        <img src={c.image} alt="" className="h-full w-full object-cover" loading="lazy" />
                      ) : (
                        <span className="text-[13px]">🍽️</span>
                      )}
                    </span>
                    {c.name}
                  </button>
                );
              })}
        </div>
        <div className="hidden sm:block">
          <SliderArrows onLeft={() => scrollByAmount(ref, 'left', 320)} onRight={() => scrollByAmount(ref, 'right', 320)} />
        </div>
      </div>
    </div>
  );
}

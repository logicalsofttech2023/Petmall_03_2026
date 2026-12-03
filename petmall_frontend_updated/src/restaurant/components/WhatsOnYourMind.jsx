import { useRef } from 'react';
import { Flame } from 'lucide-react';
import { SectionHeader, SliderArrows } from './SectionUI';
import { scrollByAmount } from '../utils/scroll';

const circleStyle = { width: 'clamp(84px, 10vw, 140px)' };

/** "What's on your mind?" round cuisine slider */
export default function WhatsOnYourMind({ cuisines, loading, onOpen }) {
  const scrollRef = useRef(null);
  if (!loading && cuisines.length === 0) return null;

  return (
    <section className="fade-in-up" style={{ animationDelay: '0.3s' }}>
      <SectionHeader
        icon={Flame}
        badge="Popular Choices"
        title="What's on your mind?"
        right={
          <SliderArrows
            onLeft={() => scrollByAmount(scrollRef, 'left', 240)}
            onRight={() => scrollByAmount(scrollRef, 'right', 240)}
          />
        }
      />

      <div ref={scrollRef} className="rest-noscroll -mx-4 flex gap-4 overflow-x-auto scroll-smooth px-4 pb-4 pt-2 sm:gap-6">
        {loading
          ? Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="flex flex-shrink-0 flex-col items-center gap-3" style={circleStyle}>
                <div className="shimmer aspect-square w-full rounded-full" />
                <div className="shimmer h-4 w-3/4 rounded-full" />
              </div>
            ))
          : cuisines.map((c) => (
              <button
                key={c.id}
                onClick={() => onOpen(c)}
                className="group flex flex-shrink-0 flex-col items-center gap-3"
                style={circleStyle}
              >
                <div className="relative aspect-square w-full overflow-hidden rounded-full bg-white shadow-lg shadow-gray-200/50 transition-all duration-500 group-hover:scale-105 group-hover:shadow-xl group-hover:shadow-orange-200/30">
                  {c.image && (
                    <img
                      src={c.image}
                      alt={c.name}
                      loading="lazy"
                      className="h-full w-full scale-[0.85] rounded-full object-cover transition-transform duration-500 group-hover:scale-95"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  )}
                </div>
                <span className="w-full text-center text-sm font-bold leading-tight text-gray-700 transition-colors duration-300 group-hover:text-[#FC8019] sm:text-[15px]">
                  {c.name}
                </span>
              </button>
            ))}
      </div>
    </section>
  );
}

import { useRef } from 'react';
import { BadgePercent, Percent } from 'lucide-react';
import { SectionHeader, SliderArrows } from '../SectionUI';
import { scrollByAmount } from '../../utils/scroll';

/** "Offers for you" coupon tickets */
export default function OffersStrip({ offers }) {
  const ref = useRef(null);
  if (!offers.length) return null;

  return (
    <section className="fade-in-up mt-10">
      <SectionHeader
        icon={BadgePercent}
        badge="Save more"
        title="Offers for you"
        subtitle="Apply the coupon at checkout"
        right={
          offers.length > 2 && (
            <SliderArrows onLeft={() => scrollByAmount(ref, 'left', 320)} onRight={() => scrollByAmount(ref, 'right', 320)} />
          )
        }
      />

      <div ref={ref} className="rest-noscroll -mx-4 flex snap-x gap-4 overflow-x-auto scroll-smooth px-4 pb-3 pt-1">
        {offers.map((deal) => (
          <div
            key={deal.code}
            className="group relative flex w-[290px] flex-shrink-0 snap-start overflow-hidden rounded-2xl bg-white shadow-[0_10px_30px_-14px_rgba(0,0,0,0.25)] ring-1 ring-[#f1e4d8] transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_-14px_rgba(252,128,25,0.45)] sm:w-[320px]"
          >
            {/* left stub */}
            <div className="relative flex w-[84px] flex-shrink-0 flex-col items-center justify-center bg-gradient-to-br from-[#FC8019] to-[#e8590c] text-white">
              <Percent className="h-7 w-7" strokeWidth={2.5} />
              <span className="mt-1 text-[10px] font-black uppercase tracking-widest text-white/85">Offer</span>
              {/* ticket notches */}
              <span className="absolute -right-2 -top-2 h-4 w-4 rounded-full bg-gray-50" />
              <span className="absolute -bottom-2 -right-2 h-4 w-4 rounded-full bg-gray-50" />
            </div>

            <div className="min-w-0 flex-1 border-l-2 border-dashed border-[#f1e4d8] p-4">
              <p className="line-clamp-2 text-[14px] font-extrabold leading-snug text-[#0a0a0a]">{deal.label}</p>
              <span className="mt-2 inline-block max-w-full truncate rounded-lg border border-dashed border-[#FC8019]/60 bg-[#fff7f0] px-2.5 py-1 text-[11px] font-black uppercase tracking-widest text-[#FC8019]">
                {deal.code}
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

import { ChevronRight, ShoppingBag } from 'lucide-react';
import { money } from '../../utils/mappers';

/** Floating "View cart" bar */
export default function CartBar({ count, total, onClick }) {
  return (
    <div className="safe-bottom fixed inset-x-0 bottom-0 z-40 px-3 sm:px-6">
      <button
        onClick={onClick}
        className="btn-shine anim-slide-up mx-auto flex w-full max-w-3xl items-center justify-between rounded-2xl bg-gradient-to-r from-[#0f8a65] to-[#1ba672] px-4 py-3.5 text-white shadow-[0_16px_40px_-8px_rgba(15,138,101,0.55)] transition active:scale-[0.99] sm:px-5 sm:py-4"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20">
            <ShoppingBag className="h-4 w-4" strokeWidth={2.5} />
          </span>
          <div className="text-left leading-tight">
            <p className="text-[11px] font-black uppercase tracking-wider text-white/80">
              {count} item{count > 1 ? 's' : ''} added
            </p>
            {total !== null && <p className="text-[18px] font-black">{money(total)}</p>}
          </div>
        </div>
        <span className="flex items-center gap-1 text-[13px] font-black uppercase tracking-wide">
          View Cart
          <ChevronRight className="h-4 w-4" strokeWidth={3} />
        </span>
      </button>
    </div>
  );
}

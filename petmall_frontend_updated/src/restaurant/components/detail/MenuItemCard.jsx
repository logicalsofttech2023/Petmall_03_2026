import { useEffect, useRef, useState } from 'react';
import { Check, Flame, Plus, TrendingUp } from 'lucide-react';
import VegMark from '../VegMark';
import QtyStepper from './QtyStepper';
import ItemPrice from './ItemPrice';



/** 2 line ke baad clamp; text lamba ho tabhi "Read more" dikhta hai */
function ExpandableText({ text }) {
  const ref = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [clamped, setClamped] = useState(false);

  useEffect(() => {
    const check = () => {
      const el = ref.current;
      if (el && !expanded) setClamped(el.scrollHeight > el.clientHeight + 1);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, [text, expanded]);

  return (
    <div className="mt-1.5">
      <p
        ref={ref}
        className={`text-[12.5px] leading-relaxed text-[#6b6b6b] ${expanded ? '' : 'line-clamp-2'}`}
      >
        {text}
      </p>
      {(clamped || expanded) && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-1 text-[11.5px] font-bold leading-none text-[#FC8019] hover:underline"
        >
          {expanded ? 'Show less' : 'Read more'}
        </button>
      )}
    </div>
  );
}
/** Compact dish card: details on the left, small image + Add button on the right. */
export default function MenuItemCard({ item, busy, isQuick, onAdd, onChangeQty, onToggleQuick }) {
  const [imgError, setImgError] = useState(false);
  const qty = item.cartQuantity;

  return (
    <article className={`group flex h-full gap-3 rounded-3xl border border-[#ececec] bg-white p-4 pb-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition duration-300 hover:-translate-y-0.5 hover:border-[#FC8019]/30 hover:shadow-[0_14px_36px_-10px_rgba(0,0,0,0.14)]`}>
      {/* Details */}
      <div className="min-w-0 flex-1">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <VegMark isVeg={item.isVeg} size={14} />
          {item.isBestseller && (
            <span className="inline-flex items-center gap-1 rounded-md bg-[#fff7e5] px-1.5 py-0.5 text-[10px] font-black uppercase text-[#c8990a]">
              <Flame className="h-2.5 w-2.5" />
              Bestseller
            </span>
          )}
          {item.discountPercent > 0 && (
            <span className="inline-flex items-center gap-0.5 rounded-md bg-[#e8f7f1] px-1.5 py-0.5 text-[10px] font-black uppercase text-[#0f8a65]">
              <TrendingUp className="h-2.5 w-2.5" />
              {item.discountPercent}% off
            </span>
          )}
        </div>

        <h3 className="line-clamp-2 text-[15.5px] font-bold leading-snug text-[#0a0a0a]">{item.name}</h3>

        <div className="mt-1.5">
          <ItemPrice item={item} />
        </div>

        {item.description && <ExpandableText text={item.description} />}

        <label className="mt-3 inline-flex cursor-pointer select-none items-center gap-1.5">
          <input type="checkbox" className="peer sr-only" checked={isQuick} onChange={() => onToggleQuick(item)} />
          <span
            className={`flex h-4 w-4 items-center justify-center rounded-[4px] border-[1.5px] transition peer-focus-visible:ring-2 peer-focus-visible:ring-[#FC8019] ${isQuick ? 'border-[#0f8a65] bg-[#0f8a65]' : 'border-[#c0c0c0] bg-white'}`}
          >
            {isQuick && <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} />}
          </span>
          <span className="text-[11.5px] font-bold text-[#6b6b6b]">Add to Quick Order</span>
        </label>
      </div>

      {/* Image + add */}
      <div className="relative flex-shrink-0">
        <div className="h-[112px] w-[112px] overflow-hidden rounded-2xl bg-[#f5f5f5] shadow-sm">
          {item.image && !imgError ? (
            <img
              src={item.image}
              alt={item.name}
              loading="lazy"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[32px]">🍽️</div>
          )}
        </div>

        <div className="absolute -bottom-4 left-1/2 w-[100px] -translate-x-1/2">
          {qty > 0 ? (
            <QtyStepper
              qty={qty}
              busy={busy}
              onDec={() => onChangeQty(item)} // opens the modal, user changes qty there
              onInc={() => onChangeQty(item)}
            />
          ) : (
            <button
              onClick={() => onAdd(item)}
              disabled={busy}
              className="btn-shine flex h-9 w-full items-center justify-center gap-1 rounded-xl border border-[#e0e0e0] bg-white text-[13px] font-black uppercase tracking-wide text-[#0f8a65] shadow-[0_6px_16px_rgba(0,0,0,0.12)] transition hover:border-[#0f8a65] hover:bg-[#0f8a65] hover:text-white active:scale-95 disabled:opacity-60"
            >
              {busy ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" strokeWidth={3} />
                  Add
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

import { ChevronRight, Trash2, Zap } from 'lucide-react';
import Sheet, { CloseButton } from './Sheet';
import QtyStepper from './QtyStepper';
import VegMark from '../VegMark';
import { money } from '../../utils/mappers';

/** Saved "Quick Order" items -> add all to cart in one tap */
export default function QuickOrderModal({ items, onClose, onRemove, onQuantityChange, onCheckout, submitting }) {
  return (
    <Sheet onClose={onClose} maxW="max-w-[540px]" z="z-[60]">
      <div className="flex items-center justify-between border-b border-[#f0f0f0] px-5 py-4 sm:px-6 sm:py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FC8019] to-[#ff9a3c] shadow-md">
            <Zap className="h-5 w-5 fill-white text-white" strokeWidth={2.5} />
          </div>
          <div>
            <h3 className="text-[17px] font-black tracking-tight text-[#0a0a0a]">Quick Order</h3>
            <p className="text-[11.5px] font-semibold text-[#6b6b6b]">
              {items.length === 0 ? 'Empty' : `${items.length} item${items.length > 1 ? 's' : ''}`}
            </p>
          </div>
        </div>
        <CloseButton onClick={onClose} />
      </div>

      <div className="rest-noscroll flex-1 overflow-y-auto bg-[#fafafa] px-4 py-4 sm:px-5">
        {items.length === 0 ? (
          <div className="py-12 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white shadow-sm">
              <Zap className="h-7 w-7 text-[#9a9a9a]" />
            </div>
            <p className="text-[15px] font-black text-[#0a0a0a]">No items in Quick Order</p>
            <p className="mt-1 px-6 text-[12px] text-[#6b6b6b]">
              Tick “Add to Quick Order” on any dish to save it here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((it) => (
              <div key={it.id} className="flex gap-3 rounded-2xl border border-[#eaeaea] bg-white p-3.5">
                <div className="h-[84px] w-[84px] flex-shrink-0 overflow-hidden rounded-xl bg-[#f5f5f5]">
                  {it.image ? (
                    <img src={it.image} alt={it.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[26px]">🍽️</div>
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start gap-2">
                    <span className="mt-1">
                      <VegMark isVeg={it.isVeg} size={13} />
                    </span>
                    <h4 className="line-clamp-2 text-[14.5px] font-black leading-tight text-[#0a0a0a]">{it.name}</h4>
                  </div>
                  <p className="mt-1 text-[15px] font-black text-[#0a0a0a]">{money(it.price)}</p>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                    <button
                      onClick={() => onRemove(it)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#fdecee] px-2.5 py-1.5 text-[11px] font-black uppercase tracking-wide text-[#b1273a] transition hover:bg-[#fbd9de] active:scale-95"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={2.5} />
                      Remove
                    </button>
                    <div className="w-[100px]">
                      <QtyStepper
                        qty={it.quantity}
                        min={1}
                        onDec={() => onQuantityChange(it.id, it.quantity - 1)}
                        onInc={() => onQuantityChange(it.id, it.quantity + 1)}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {items.length > 0 && (
        <div className="safe-bottom border-t border-[#f0f0f0] bg-white px-5 pt-4 sm:px-6 sm:pb-5">
          <button
            onClick={onCheckout}
            disabled={submitting}
            className="btn-shine flex w-full items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#0f8a65] to-[#1ba672] px-5 py-4 text-white shadow-[0_10px_24px_-6px_rgba(15,138,101,0.5)] transition active:scale-[0.98] disabled:opacity-70"
          >
            <span className="text-[13px] font-black uppercase tracking-wide">
              {submitting ? 'Adding to cart...' : 'Add all & view cart'}
            </span>
            <ChevronRight className="h-4 w-4" strokeWidth={3} />
          </button>
        </div>
      )}
    </Sheet>
  );
}

import { Check, ChevronRight, ShoppingBag, SlidersHorizontal } from 'lucide-react';
import Sheet, { CloseButton } from './Sheet';
import QtyStepper from './QtyStepper';
import ItemPrice from './ItemPrice';
import VegMark from '../VegMark';
import { money } from '../../utils/mappers';

const optionKey = (groupId, optionId) => `${groupId}:${optionId}`;

/**
 * Customize an item: addon/topping groups + quantity.
 * popup = { item, loaded, loading, quantity, previewTotal, dirty, groups, selected }
 *   loaded=false -> add-ons not fetched yet; user taps "Add add-ons & toppings" (onLoadAddons)
 *   groups[] = { id, title, required, options: [{ id, name, price, image }] }
 */
export default function AddonsModal({ popup, submitting, onClose, onToggle, onQuantity, onLoadAddons, onConfirm }) {
  const { item, loaded, loading, quantity, groups, selected } = popup;
  const inCart = item.cartQuantity > 0;
  const minQty = inCart ? 0 : 1;
  const isRemoving = inCart && quantity === 0;
  // Total comes from the API for the saved cart line; hide it once the user changes something
  const showTotal = !popup.dirty && popup.previewTotal !== null && !isRemoving;

  return (
    <Sheet onClose={onClose}>
      {/* Header */}
      <div className="flex items-start gap-4 border-b border-[#f0f0f0] px-5 pb-4 pt-4 sm:px-6 sm:pt-6">
        <div className="h-[84px] w-[84px] flex-shrink-0 overflow-hidden rounded-2xl bg-[#f0f0f0]">
          {item.image ? (
            <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[26px]">🍽️</div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <span className="mt-1.5">
              <VegMark isVeg={item.isVeg} size={14} />
            </span>
            <h3 className="text-balance text-[19px] font-black leading-tight tracking-tight text-[#0a0a0a] sm:text-[22px]">
              {item.name}
            </h3>
          </div>
          <div className="mt-1">
            <ItemPrice item={item} size="lg" />
          </div>
          {item.description && (
            <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-[#6b6b6b]">{item.description}</p>
          )}
        </div>
        <CloseButton onClick={onClose} />
      </div>

      {/* Body */}
      <div className="rest-noscroll flex-1 overflow-y-auto px-5 py-5 sm:px-6">
        {!loaded && !loading ? (
          // Add-ons are fetched only when the user asks for them
          <button
            type="button"
            onClick={onLoadAddons}
            className="group flex w-full items-center gap-3 rounded-2xl border-2 border-dashed border-[#FC8019]/40 bg-[#fff8f2] px-4 py-4 text-left transition hover:border-[#FC8019] hover:bg-[#fff1e3] active:scale-[0.99]"
          >
            <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-white text-[#FC8019] shadow-sm ring-1 ring-[#FC8019]/20">
              <SlidersHorizontal className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-black text-[#0a0a0a]">Add add-ons &amp; toppings</span>
              <span className="mt-0.5 block text-[12.5px] text-[#6b6b6b]">
                {inCart && item.selectedAddonIds.length
                  ? 'Your current add-ons are kept unless you change them'
                  : 'Optional — customise this item before adding'}
              </span>
            </span>
            <ChevronRight className="h-5 w-5 flex-shrink-0 text-[#FC8019] transition group-hover:translate-x-0.5" />
          </button>
        ) : loading ? (
          <div className="space-y-5 py-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="space-y-2">
                <div className="shimmer h-4 w-1/3 rounded" />
                <div className="shimmer h-12 w-full rounded-2xl" />
              </div>
            ))}
          </div>
        ) : groups.length === 0 ? (
          <div className="anim-fade py-8 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#e8f7f1]">
              <Check className="h-8 w-8 text-[#0f8a65]" strokeWidth={2.5} />
            </div>
            <p className="text-[15px] font-black text-[#0a0a0a]">No customization needed</p>
            <p className="mt-1 text-[12.5px] text-[#6b6b6b]">Choose the quantity and add to cart.</p>
          </div>
        ) : (
          <div className="space-y-7">
            {groups.map((grp) => {
              const isSizeGroup = /size/i.test(grp.title) && grp.options.every((o) => !o.image);
              return (
                <div key={grp.id}>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h4 className="text-[17px] font-black tracking-tight text-[#0a0a0a]">{grp.title}</h4>
                    <span
                      className={`rounded-md px-2.5 py-1 text-[10.5px] font-black uppercase tracking-wide ${grp.required ? 'bg-[#fff7e5] text-[#c8990a]' : 'bg-[#f3f3f3] text-[#6b6b6b]'}`}
                    >
                      {grp.required ? 'Required · pick 1' : 'Optional'}
                    </span>
                  </div>

                  <div
                    className={
                      isSizeGroup
                        ? 'grid grid-cols-2 gap-2.5 sm:grid-cols-3'
                        : 'divide-y divide-[#f3f3f3] overflow-hidden rounded-2xl border border-[#eeeeee]'
                    }
                  >
                    {grp.options.map((o) => {
                      const isSelected = !!selected[optionKey(grp.id, o.id)];
                      const toggle = () => onToggle(grp, o.id);
                      if (isSizeGroup) {
                        return (
                          <button
                            key={o.id}
                            type="button"
                            onClick={toggle}
                            aria-pressed={isSelected}
                            className={`flex flex-col items-center justify-center rounded-2xl border-2 px-2 py-3 text-center transition ${isSelected ? 'border-[#0f8a65] bg-[#f3fbf8]' : 'border-[#e8e8e8] bg-white hover:border-[#d0d0d0]'}`}
                          >
                            <span className="text-[14px] font-black text-[#0a0a0a]">{o.name}</span>
                            <span className="mt-1 text-[12.5px] font-bold text-[#6b6b6b]">{money(o.price)}</span>
                          </button>
                        );
                      }
                      return (
                        <button
                          key={o.id}
                          type="button"
                          onClick={toggle}
                          aria-pressed={isSelected}
                          className={`flex w-full items-center gap-3 px-3 py-3 text-left transition ${isSelected ? 'bg-[#f3fbf8]' : 'hover:bg-[#fafafa]'}`}
                        >
                          {o.image && (
                            <img src={o.image} alt="" className="h-12 w-12 flex-shrink-0 rounded-lg bg-[#f5f5f5] object-cover" />
                          )}
                          <span className="min-w-0 flex-1 text-[14.5px] font-semibold text-[#0a0a0a]">{o.name}</span>
                          <span className="flex-shrink-0 text-[13.5px] font-bold text-[#4a4a4a]">
                            {o.price > 0 ? `+${money(o.price)}` : 'Free'}
                          </span>
                          <span
                            className={`flex h-[22px] w-[22px] flex-shrink-0 items-center justify-center border-[1.5px] transition ${grp.required ? 'rounded-full' : 'rounded-md'} ${isSelected ? 'border-[#0f8a65] bg-[#0f8a65]' : 'border-[#c0c0c0] bg-white'}`}
                          >
                            {isSelected && <Check className="h-3 w-3 text-white" strokeWidth={3.5} />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="safe-bottom border-t border-[#f0f0f0] bg-white px-5 pt-4 sm:px-6 sm:pb-5">
        <div className="flex items-stretch gap-3">
          <div className="w-[130px] flex-shrink-0">
            <QtyStepper
              size="lg"
              qty={quantity}
              min={minQty}
              onDec={() => onQuantity(quantity - 1)}
              onInc={() => onQuantity(quantity + 1)}
            />
          </div>
          <button
            onClick={onConfirm}
            disabled={loading || submitting}
            className={`btn-shine flex h-[54px] min-w-0 flex-1 items-center justify-between gap-3 rounded-2xl px-5 text-white transition active:scale-[0.98] disabled:opacity-70 ${isRemoving ? 'bg-[#b1273a]' : 'bg-gradient-to-r from-[#FC8019] to-[#ff9a3c] shadow-[0_10px_24px_-6px_rgba(252,128,25,0.55)]'}`}
          >
            <span className="flex items-center gap-2 truncate text-[13px] font-black uppercase tracking-wide">
              <ShoppingBag className="h-4 w-4 flex-shrink-0" strokeWidth={2.5} />
              {submitting ? 'Saving...' : isRemoving ? 'Remove from cart' : inCart ? 'Update cart' : 'Add to cart'}
            </span>
            {showTotal && <span className="flex-shrink-0 text-[16px] font-black">{money(popup.previewTotal)}</span>}
          </button>
        </div>
      </div>
    </Sheet>
  );
}

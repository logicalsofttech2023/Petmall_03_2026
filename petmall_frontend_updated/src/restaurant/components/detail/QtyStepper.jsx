import { Minus, Plus } from 'lucide-react';

/** − qty + control. `busy` shows a spinner and blocks double taps. */
export default function QtyStepper({ qty, onDec, onInc, busy = false, size = 'md', min = 0 }) {
  const h = size === 'lg' ? 'h-[54px] rounded-2xl px-1.5' : 'h-9 rounded-xl px-1';
  const btn = size === 'lg' ? 'h-9 w-9' : 'h-7 w-7';
  return (
    <div
      className={`flex ${h} items-center justify-between gap-1 border border-[#0f8a65] bg-white shadow-[0_6px_16px_rgba(15,138,101,0.22)]`}
    >
      <button
        onClick={onDec}
        disabled={busy || qty <= min}
        aria-label="Decrease quantity"
        className={`flex ${btn} items-center justify-center rounded-lg text-[#0f8a65] transition hover:bg-[#e8f7f1] active:scale-90 disabled:opacity-30`}
      >
        <Minus className="h-3.5 w-3.5" strokeWidth={3} />
      </button>
      <span className="min-w-[22px] text-center text-[14px] font-black text-[#0f8a65]">
        {busy ? (
          <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#0f8a65]/30 border-t-[#0f8a65] align-middle" />
        ) : (
          qty
        )}
      </span>
      <button
        onClick={onInc}
        disabled={busy}
        aria-label="Increase quantity"
        className={`flex ${btn} items-center justify-center rounded-lg text-[#0f8a65] transition hover:bg-[#e8f7f1] active:scale-90 disabled:opacity-30`}
      >
        <Plus className="h-3.5 w-3.5" strokeWidth={3} />
      </button>
    </div>
  );
}

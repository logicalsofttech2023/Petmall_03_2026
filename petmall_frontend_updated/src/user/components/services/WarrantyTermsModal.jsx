import { useEffect } from 'react';
import { FileText, X } from 'lucide-react';

const NAVY = '#0B0B2B';
const YELLOW = '#FFC20E';

export const DEFAULT_WARRANTY_NOTE = 'Warranty applicable for the same service issue only.';

/**
 * "Warranty Terms & Conditions" modal — shows the API `warranty_note` only.
 * Used on ProviderServicesPage and CreateBookingPage (payment summary ⓘ).
 *
 * Props:
 *   notes   : [{ title?, note }]  one entry = plain note; several = each with its service title
 *   onClose : () => void           (✕, "Got it", backdrop click or Esc)
 */
export default function WarrantyTermsModal({ notes = [], onClose }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const list = notes.length ? notes : [{ note: '' }];
  const many = list.length > 1;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="warranty-terms-title"
    >
      <div
        className="wt-modal relative flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* header */}
        <div className="flex items-center justify-between gap-3 border-b border-gray-100 bg-gradient-to-r from-yellow-50 to-white px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-white text-yellow-700 shadow-sm ring-1 ring-yellow-200">
              <FileText size={18} />
            </span>
            <h3 id="warranty-terms-title" className="text-base font-extrabold" style={{ color: NAVY }}>
              Warranty Terms &amp; Conditions
            </h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-700 transition hover:bg-gray-200"
          >
            <X size={16} />
          </button>
        </div>

        {/* warranty_note */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
          {list.map((n, i) => (
            <div key={i} className={many ? 'rounded-2xl border border-yellow-100 bg-yellow-50/50 p-4' : ''}>
              {many && n.title && <p className="mb-1.5 text-sm font-bold text-gray-900">{n.title}</p>}
              <p className="whitespace-pre-line break-words text-sm leading-relaxed text-gray-700">
                {n.note || DEFAULT_WARRANTY_NOTE}
              </p>
            </div>
          ))}
        </div>

        <div className="border-t border-gray-100 px-5 py-3 sm:px-6">
          <button
            onClick={onClose}
            className="w-full rounded-xl py-3 text-sm font-bold shadow-sm transition hover:brightness-95"
            style={{ background: YELLOW, color: NAVY }}
          >
            Got it
          </button>
        </div>
      </div>

      <style>{`
        @keyframes wt-in { from { opacity: 0; transform: translateY(24px) scale(.98); } to { opacity: 1; transform: none; } }
        .wt-modal { animation: wt-in .25s cubic-bezier(.16,1,.3,1) both; }
        @media (prefers-reduced-motion: reduce) { .wt-modal { animation: none; } }
      `}</style>
    </div>
  );
}

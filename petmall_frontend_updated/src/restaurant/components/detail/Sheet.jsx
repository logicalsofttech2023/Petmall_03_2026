import { useEffect } from 'react';
import { X } from 'lucide-react';

/** Bottom sheet on mobile, centered dialog on desktop. Locks body scroll, closes on Esc. */
export default function Sheet({ onClose, children, maxW = 'max-w-[560px]', z = 'z-[70]' }) {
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

  return (
    <div
      className={`anim-fade fixed inset-0 ${z} flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`anim-slide-up relative flex max-h-[92vh] w-full ${maxW} flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl sm:rounded-[28px]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center pt-3 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-[#e0e0e0]" />
        </div>
        {children}
      </div>
    </div>
  );
}

export const CloseButton = ({ onClick }) => (
  <button
    onClick={onClick}
    aria-label="Close"
    className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-[#f5f5f5] text-[#0a0a0a] transition hover:bg-[#e8e8e8] active:scale-95"
  >
    <X className="h-4 w-4" strokeWidth={2.5} />
  </button>
);

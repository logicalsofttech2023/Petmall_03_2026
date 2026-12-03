import { ChevronLeft, ChevronRight } from 'lucide-react';
import { sectionTitleStyle } from '../utils/scroll';

const arrowCls =
  'flex h-9 w-9 items-center justify-center rounded-full border border-gray-100 bg-white/90 text-gray-600 shadow-lg shadow-gray-200/50 backdrop-blur-sm transition-all duration-300 hover:scale-105 hover:bg-white hover:text-[#FC8019] active:scale-95';

/** Left/right arrows for horizontal sliders */
export const SliderArrows = ({ onLeft, onRight }) => (
  <div className="flex flex-shrink-0 items-center gap-2">
    <button onClick={onLeft} aria-label="Scroll left" className={arrowCls}>
      <ChevronLeft className="h-4 w-4" strokeWidth={2.5} />
    </button>
    <button onClick={onRight} aria-label="Scroll right" className={arrowCls}>
      <ChevronRight className="h-4 w-4" strokeWidth={2.5} />
    </button>
  </div>
);

/** Badge + title (+ optional right side) used on top of every section */
export const SectionHeader = ({ icon: Icon, badge, title, subtitle, right }) => (
  <div className="mb-5 flex items-end justify-between gap-3 sm:mb-6">
    <div className="min-w-0">
      {badge && (
        <div className="mb-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-[#FC8019]/10 px-3 py-1.5">
          {Icon && <Icon className="h-3.5 w-3.5 text-[#FC8019]" strokeWidth={2.5} />}
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#FC8019]">
            {badge}
          </span>
        </div>
      )}
      <h2 className="font-black tracking-tight text-gray-900" style={sectionTitleStyle}>
        {title}
      </h2>
      {subtitle && <p className="mt-1 text-sm font-medium text-gray-500">{subtitle}</p>}
    </div>
    {right}
  </div>
);

/** Line - label - line divider between sections */
export const SectionDivider = ({ icon: Icon, text }) => (
  <div className="my-8 flex items-center gap-4 sm:my-10">
    <div className="h-px flex-1 bg-gradient-to-r from-transparent via-gray-200 to-transparent" />
    <div className="flex items-center gap-2 rounded-full bg-gray-100 px-4 py-2">
      <Icon className="h-3.5 w-3.5 text-[#FC8019]" />
      <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">{text}</span>
    </div>
    <div className="h-px flex-1 bg-gradient-to-r from-transparent via-gray-200 to-transparent" />
  </div>
);

/** Centered empty state */
export const EmptyBlock = ({ icon: Icon, title, text, action }) => (
  <div className="rounded-3xl border border-dashed border-gray-200 bg-white px-5 py-12 text-center sm:py-16">
    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FC8019]/10 text-[#FC8019]">
      <Icon className="h-7 w-7" />
    </div>
    <h3 className="text-lg font-black text-gray-900">{title}</h3>
    {text && <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">{text}</p>}
    {action}
  </div>
);

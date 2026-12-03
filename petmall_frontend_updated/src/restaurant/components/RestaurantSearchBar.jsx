import { Search, X } from 'lucide-react';

/** Search box that filters restaurants + cuisines on the home page */
export default function RestaurantSearchBar({ value, onChange }) {
  return (
    <div className="fade-in-up relative z-30 mx-auto mt-6 w-full sm:mt-8 sm:w-4/5 lg:w-1/2" style={{ animationDelay: '0.2s' }}>
      <div className="group flex items-center gap-3 rounded-2xl border border-gray-100 bg-white px-4 py-3 shadow-xl shadow-gray-200/60 transition-all duration-300 focus-within:border-[#FC8019]/20 focus-within:shadow-2xl focus-within:shadow-orange-100/50 focus-within:ring-4 focus-within:ring-[#FC8019]/10 sm:px-5 sm:py-4">
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-[#FC8019]/10 transition-colors group-focus-within:bg-[#FC8019]/20">
          <Search className="h-5 w-5 text-[#FC8019]" strokeWidth={2.5} />
        </div>
        <input
          type="text"
          placeholder="Search restaurants or cuisines..."
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full min-w-0 bg-transparent text-[15px] font-semibold text-gray-800 placeholder-gray-400 focus:outline-none"
        />
        {value && (
          <button
            onClick={() => onChange('')}
            aria-label="Clear search"
            className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-400 transition-all duration-200 hover:bg-gray-200 hover:text-gray-600"
          >
            <X className="h-4 w-4" strokeWidth={2.5} />
          </button>
        )}
      </div>
    </div>
  );
}

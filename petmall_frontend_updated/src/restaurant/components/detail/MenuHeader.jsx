import { BookOpen, Search, Sparkles, X } from 'lucide-react';

/** Gradient "Menu" heading with dish count + dish search (same style as the listing page). */
export default function MenuHeader({ restaurantName, dishCount, loading, search, onSearch }) {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1c1917] via-[#7c2d12] to-[#FC8019] p-5 text-white shadow-[0_20px_50px_-20px_rgba(252,128,25,0.6)] sm:p-7">
      <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.08]"
        style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '18px 18px' }}
      />

      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-4 ring-white/20 sm:h-16 sm:w-16">
            <BookOpen className="h-7 w-7" />
          </div>
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-[#FFD2A8]">
              <Sparkles className="h-3.5 w-3.5" />
              {restaurantName ? `${restaurantName} · Menu` : 'Menu'}
            </p>
            <h2 className="font-black leading-tight tracking-tight" style={{ fontSize: 'clamp(1.4rem, 1rem + 1.6vw, 2rem)' }}>
              What would you like to eat?
            </h2>
            <p className="mt-0.5 text-sm font-medium text-white/75">
              {loading ? 'Loading menu...' : `${dishCount} ${dishCount === 1 ? 'dish' : 'dishes'} available`}
            </p>
          </div>
        </div>

        <div className="flex w-full items-center gap-3 rounded-2xl bg-white px-4 py-3 text-gray-800 shadow-xl transition focus-within:ring-4 focus-within:ring-white/30 lg:max-w-md">
          <Search className="h-5 w-5 flex-shrink-0 text-[#FC8019]" strokeWidth={2.5} />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Search for dishes..."
            className="w-full min-w-0 bg-transparent text-[15px] font-semibold placeholder-gray-400 focus:outline-none"
          />
          {search && (
            <button
              onClick={() => onSearch('')}
              aria-label="Clear search"
              className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

import { ChevronRight, Search, Utensils, X } from 'lucide-react';
import { EmptyBlock, SectionHeader } from './SectionUI';

const GRID = 'grid grid-cols-1 gap-x-4 gap-y-7 sm:grid-cols-2 lg:grid-cols-3';

/** Compact cuisine card — same layout as the dish card on the restaurant detail page. */
const CuisineCard = ({ cuisine: c, index, onOpen }) => (
  <article
    role="button"
    tabIndex={0}
    onClick={() => onOpen(c)}
    onKeyDown={(e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onOpen(c);
      }
    }}
    className="fade-in-up group flex h-full cursor-pointer gap-3 rounded-3xl border border-[#ececec] bg-white p-4 pb-6 text-left shadow-[0_1px_2px_rgba(0,0,0,0.03)] outline-none transition duration-300 hover:-translate-y-0.5 hover:border-[#FC8019]/30 hover:shadow-[0_14px_36px_-10px_rgba(0,0,0,0.14)] focus-visible:ring-2 focus-visible:ring-[#FC8019] focus-visible:ring-offset-2"
    style={{ animationDelay: `${Math.min(index, 12) * 0.05}s` }}
  >
    {/* Details */}
    <div className="min-w-0 flex-1">
      <span className="mb-2 inline-flex items-center gap-1 rounded-md bg-[#fff3e8] px-1.5 py-0.5 text-[10px] font-black uppercase text-[#FC8019]">
        <Utensils className="h-2.5 w-2.5" />
        Cuisine
      </span>
      <h3 className="line-clamp-2 text-[15.5px] font-bold leading-snug text-[#0a0a0a]">{c.name}</h3>
      {c.desc && <p className="mt-1.5 line-clamp-3 text-[12.5px] leading-relaxed text-[#6b6b6b]">{c.desc}</p>}
    </div>

    {/* Image + explore */}
    <div className="relative flex-shrink-0">
      <div className="h-[112px] w-[112px] overflow-hidden rounded-2xl bg-gradient-to-br from-[#ffe9d6] to-[#fdd4b0] shadow-sm">
        {c.image ? (
          <img
            src={c.image}
            alt={c.name}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[32px]">🍽️</div>
        )}
      </div>
      <span className="absolute -bottom-4 left-1/2 flex h-9 w-[100px] -translate-x-1/2 items-center justify-center gap-0.5 rounded-xl border border-[#e0e0e0] bg-white text-[12.5px] font-black uppercase tracking-wide text-[#FC8019] shadow-[0_6px_16px_rgba(0,0,0,0.12)] transition group-hover:border-[#FC8019] group-hover:bg-[#FC8019] group-hover:text-white">
        Explore
        <ChevronRight className="h-3.5 w-3.5" strokeWidth={3} />
      </span>
    </div>
  </article>
);

/** "Category To Explore" grid of all cuisines */
export default function CategoryToExplore({ cuisines, loading, searchQuery, onClearSearch, onOpen }) {
  return (
    <section className="fade-in-up mb-8" style={{ animationDelay: '0.4s' }}>
      <SectionHeader
        icon={Utensils}
        badge="Browse All"
        title="Category To Explore"
        subtitle={searchQuery ? `Showing categories matching "${searchQuery}"` : ''}
        right={
          !loading && (
            <span className="flex-shrink-0 rounded-full bg-[#FC8019]/10 px-4 py-2 text-xs font-bold text-[#FC8019]">
              {cuisines.length} {cuisines.length === 1 ? 'Cuisine' : 'Cuisines'}
            </span>
          )
        }
      />

      {loading ? (
        <div className={GRID}>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex gap-3 rounded-3xl border border-[#eeeeee] bg-white p-4">
              <div className="flex-1 space-y-3">
                <div className="shimmer h-3 w-14 rounded" />
                <div className="shimmer h-4 w-2/3 rounded" />
                <div className="shimmer h-3 w-full rounded" />
              </div>
              <div className="shimmer h-[112px] w-[112px] rounded-2xl" />
            </div>
          ))}
        </div>
      ) : cuisines.length === 0 ? (
        <EmptyBlock
          icon={Search}
          title="No categories found"
          text={searchQuery ? `No category matches "${searchQuery}".` : 'No categories available right now.'}
          action={
            searchQuery && (
              <button
                onClick={onClearSearch}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#FC8019] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#e8730f] active:scale-95"
              >
                <X className="h-4 w-4" />
                Clear search
              </button>
            )
          }
        />
      ) : (
        <div className={GRID}>
          {cuisines.map((c, i) => (
            <CuisineCard key={c.id} cuisine={c} index={i} onOpen={onOpen} />
          ))}
        </div>
      )}
    </section>
  );
}

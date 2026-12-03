import { useState } from 'react';
import {
  MdArrowForward,
  MdKeyboardReturn,
  MdLocalDining,
  MdRestaurant,
  MdSearchOff,
  MdStar,
  MdStorefront,
  MdInventory2,
  MdAccessTime,
  MdNearMe,
  MdCategory,
  MdLayers,
} from 'react-icons/md';
import { TYPE_ORDER } from '@/user/utils/searchFilter';

const PER_TYPE_ALL = 4; // "All" tab: top N per group
const PER_TYPE_ONE = 25; // single-type tab

// Look & label of every result type
const TYPES = {
  Restaurant: {
    label: 'Restaurants',
    single: 'Restaurant',
    icon: MdRestaurant,
    tint: 'bg-orange-50 text-orange-600 ring-orange-100',
    dot: 'bg-orange-500',
  },
  'Restaurant Item': {
    label: 'Dishes',
    single: 'Dish',
    icon: MdLocalDining,
    tint: 'bg-rose-50 text-rose-600 ring-rose-100',
    dot: 'bg-rose-500',
  },
  Store: {
    label: 'Service Providers',
    single: 'Provider',
    icon: MdStorefront,
    tint: 'bg-violet-50 text-violet-600 ring-violet-100',
    dot: 'bg-violet-500',
  },
  Product: {
    label: 'Services',
    single: 'Service',
    icon: MdInventory2,
    tint: 'bg-sky-50 text-sky-600 ring-sky-100',
    dot: 'bg-sky-500',
  },
  Category: {
    label: 'Categories',
    single: 'Category',
    icon: MdCategory,
    tint: 'bg-yellow-50 text-yellow-700 ring-yellow-100',
    dot: 'bg-yellow-500',
  },
  SubCategory: {
    label: 'Sub Categories',
    single: 'Sub Category',
    icon: MdLayers,
    tint: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
    dot: 'bg-emerald-500',
  },
};

/** Bold the matched part of the text */
const Highlight = ({ text, query }) => {
  const q = query.trim();
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded bg-yellow-200/70 px-0.5 text-gray-900">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
};

function Thumb({ item }) {
  const [failed, setFailed] = useState(false);
  const meta = TYPES[item.type] || TYPES.Product;
  const Icon = meta.icon;
  return (
    <div className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-xl bg-gray-100 ring-1 ring-black/5">
      {item.image && !failed ? (
        <img
          src={item.image}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-110"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className={`flex h-full w-full items-center justify-center ${meta.tint}`}>
          <Icon className="h-5 w-5" />
        </div>
      )}
    </div>
  );
}

const Chip = ({ children, className = '' }) => (
  <span className={`inline-flex items-center gap-0.5 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${className}`}>
    {children}
  </span>
);

function ResultRow({ item, query, index, onSelect }) {
  const meta = TYPES[item.type] || TYPES.Product;
  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      style={{ animationDelay: `${Math.min(index, 10) * 30}ms` }}
      className="sr-row group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-gray-50 focus:bg-gray-50 focus:outline-none"
    >
      <Thumb item={item} />

      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold text-gray-900">
          <Highlight text={item.title} query={query} />
        </p>
        {item.subtitle && <p className="truncate text-[11px] text-gray-500">{item.subtitle}</p>}

        <div className="mt-1 flex flex-wrap items-center gap-1">
          {item.rating && (
            <Chip className="bg-green-600 text-white">
              <MdStar className="h-3 w-3" />
              {item.rating}
              {item.reviews && <span className="font-normal opacity-80">({item.reviews})</span>}
            </Chip>
          )}
          {item.deliveryTime && (
            <Chip className="bg-gray-100 text-gray-600">
              <MdAccessTime className="h-3 w-3" />
              {item.deliveryTime}
            </Chip>
          )}
          {item.distance && (
            <Chip className="bg-gray-100 text-gray-600">
              <MdNearMe className="h-3 w-3" />
              {item.distance}
            </Chip>
          )}
          {item.status && (
            <Chip className={item.status === 'open' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}>
              <span className={`h-1.5 w-1.5 rounded-full ${item.status === 'open' ? 'bg-emerald-500' : 'bg-red-500'}`} />
              {item.status === 'open' ? 'Open' : 'Closed'}
            </Chip>
          )}
        </div>
      </div>

      <div className="flex flex-shrink-0 flex-col items-end gap-1.5">
        <span className={`rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wide ring-1 ${meta.tint}`}>
          {meta.single}
        </span>
        <MdArrowForward className="h-4 w-4 -translate-x-1 text-gray-300 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:text-gray-700 group-hover:opacity-100" />
      </div>
    </button>
  );
}

const SkeletonRows = () => (
  <div className="space-y-1 p-2">
    {Array.from({ length: 5 }, (_, i) => (
      <div key={i} className="flex items-center gap-3 px-2.5 py-2">
        <div className="sr-shimmer h-12 w-12 rounded-xl" />
        <div className="flex-1 space-y-2">
          <div className="sr-shimmer h-3 w-2/3 rounded" />
          <div className="sr-shimmer h-2.5 w-1/2 rounded" />
        </div>
      </div>
    ))}
  </div>
);

/**
 * Header search dropdown (UI only).
 *   results  -> filterSearchItems() output
 *   variant  -> 'desktop' (wide panel under the box) | 'mobile' (full width under the header)
 */
export default function SearchResults({ results, loading, query, onSelect, variant = 'desktop' }) {
  // active tab, reset whenever the query changes
  const [tab, setTab] = useState({ q: query, type: 'all' });
  const activeType = tab.q === query ? tab.type : 'all';

  const counts = TYPE_ORDER.reduce((acc, t) => ({ ...acc, [t]: results.filter((r) => r.type === t).length }), {});
  const typesWithResults = TYPE_ORDER.filter((t) => counts[t] > 0);
  const groups = (activeType === 'all' ? typesWithResults : [activeType])
    .map((t) => ({
      type: t,
      items: results.filter((r) => r.type === t).slice(0, activeType === 'all' ? PER_TYPE_ALL : PER_TYPE_ONE),
    }))
    .filter((g) => g.items.length);

  const position =
    variant === 'mobile'
      ? 'fixed inset-x-2 top-[calc(var(--app-header-h)+4px)]'
      : // centred under the search box, never wider than the screen
        'absolute left-1/2 top-full mt-3 w-[min(680px,calc(100vw-2rem))] -translate-x-1/2';

  let rowIndex = 0;

  return (
    <div
      className={`sr-panel ${position} z-50 flex max-h-[min(72vh,560px)] flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white/95 shadow-[0_24px_60px_-12px_rgba(11,11,43,0.28)] backdrop-blur-xl`}
      role="listbox"
    >
      {/* accent bar */}
      <div className="h-1 w-full flex-shrink-0 bg-gradient-to-r from-yellow-400 via-orange-400 to-violet-500" />

      {/* header: count + type tabs */}
      {results.length > 0 && (
        <div className="flex-shrink-0 border-b border-gray-100 px-3 pb-2.5 pt-3">
          <p className="mb-2 px-1 text-[11px] font-medium text-gray-500">
            <span className="font-bold text-gray-800">{results.length}</span> result{results.length === 1 ? '' : 's'} for{' '}
            <span className="font-semibold text-gray-800">“{query.trim()}”</span>
          </p>
          <div className="sr-noscroll -mx-1 flex gap-1.5 overflow-x-auto px-1">
            {['all', ...typesWithResults].map((t) => {
              const active = activeType === t;
              const meta = TYPES[t];
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab({ q: query, type: t })}
                  className={`flex flex-shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-semibold transition-all duration-200 ${
                    active
                      ? 'bg-gray-900 text-white shadow-md'
                      : 'bg-gray-50 text-gray-600 ring-1 ring-gray-200 hover:bg-white hover:text-gray-900'
                  }`}
                >
                  {meta && <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />}
                  {t === 'all' ? 'All' : meta.label}
                  <span className={`rounded-full px-1.5 text-[10px] ${active ? 'bg-white/20' : 'bg-white text-gray-500'}`}>
                    {t === 'all' ? results.length : counts[t]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* body */}
      <div className="sr-scroll flex-1 overflow-y-auto">
        {loading && results.length === 0 ? (
          <SkeletonRows />
        ) : results.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <div className="sr-pop mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-yellow-50 text-yellow-600">
              <MdSearchOff className="h-7 w-7" />
            </div>
            <p className="text-sm font-bold text-gray-800">No results for “{query.trim()}”</p>
            <p className="mt-1 text-xs text-gray-500">Try a restaurant, dish, service or provider name.</p>
          </div>
        ) : (
          <div className="p-2">
            {groups.map((g) => {
              const meta = TYPES[g.type];
              const Icon = meta.icon;
              const more = counts[g.type] - g.items.length;
              return (
                <section key={g.type} className="mb-1 last:mb-0">
                  <div className="flex items-center justify-between px-2.5 pb-1 pt-2">
                    <p className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-gray-400">
                      <Icon className="h-3.5 w-3.5" />
                      {meta.label}
                    </p>
                    {activeType === 'all' && more > 0 && (
                      <button
                        type="button"
                        onClick={() => setTab({ q: query, type: g.type })}
                        className="text-[11px] font-semibold text-violet-600 hover:underline"
                      >
                        +{more} more
                      </button>
                    )}
                  </div>
                  {g.items.map((item) => (
                    <ResultRow key={item.key} item={item} query={query} index={rowIndex++} onSelect={onSelect} />
                  ))}
                </section>
              );
            })}
          </div>
        )}
      </div>

      {/* footer hint (desktop) */}
      {results.length > 0 && variant === 'desktop' && (
        <div className="flex flex-shrink-0 items-center justify-between border-t border-gray-100 bg-gray-50/70 px-4 py-2 text-[10.5px] text-gray-500">
          <span className="flex items-center gap-1.5">
            <kbd className="inline-flex items-center rounded border border-gray-200 bg-white px-1.5 py-0.5 font-sans text-[10px] font-semibold text-gray-600 shadow-sm">
              <MdKeyboardReturn className="h-3 w-3" />
            </kbd>
            open top result
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="rounded border border-gray-200 bg-white px-1.5 py-0.5 font-sans text-[10px] font-semibold text-gray-600 shadow-sm">
              Esc
            </kbd>
            close
          </span>
        </div>
      )}
    </div>
  );
}

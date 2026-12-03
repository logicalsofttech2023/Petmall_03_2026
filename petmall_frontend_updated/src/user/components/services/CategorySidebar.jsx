import { useState, useEffect, useMemo, useRef } from 'react';
import { ChevronLeft, ChevronRight, Tag } from 'lucide-react';
import { getCategories } from '@/user/api/userApi';
import { toSlug } from '@/user/utils/slug';

// ============================================================================
// CategorySidebar.jsx
// Left side category cards (MainCategory wala card design).
// Har screen par: 2 columns x 6 rows = 12 cards per page + pagination.
//
// Props:
//   activeCategoryId : currently selected category id
//   onSelect(cat)    : { id, name, image, slug } ke saath call hota hai
// ============================================================================

const API_URL = import.meta.env.VITE_API_BASE_URL;

const NAVY = '#0B0B2B';
const PURPLE = '#6C4DF6';
const YELLOW = '#FFC20E';

// 2 columns x 3 rows = 6 categories per page, uske baad pagination
const COLUMNS = 2;
const ROWS = 3;
const PAGE_SIZE = COLUMNS * ROWS;

const getImageUrl = (imagePath) => {
  if (!imagePath) return '';
  if (imagePath.startsWith('http')) return imagePath;
  if (imagePath.startsWith('/')) return `${API_URL}${imagePath}`;
  return `${API_URL}/assets/images/${imagePath}`;
};

// Soft pastel ring colours for the mobile tiles (cycled by position)
const PASTELS = ['#E3F5EC', '#FFF0DC', '#ECEBFF', '#FDE8EF', '#E2F1FB', '#FFF6D2'];

const isOk = (res) => res?.result === true || res?.result === 'true';

// Pagination numbers: max 5 ka sliding window
const getPageNumbers = (total, current) => {
  const maxVisible = 5;
  if (total <= maxVisible) return Array.from({ length: total }, (_, i) => i + 1);
  let start = Math.max(1, current - Math.floor(maxVisible / 2));
  let end = start + maxVisible - 1;
  if (end > total) {
    end = total;
    start = end - maxVisible + 1;
  }
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
};

// Category image API se; na ho / load na ho to neutral Tag icon
function CategoryImage({ src, alt = '', bg = '#E0ECFF', className = '', shape = 'rounded-lg' }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span
        className={`${className} ${shape} flex items-center justify-center shadow-sm`}
        style={{ background: bg }}
      >
        <Tag size={16} />
      </span>
    );
  }
  return (
    <img
      src={getImageUrl(src)}
      alt={alt}
      loading="lazy"
      className={`${className} ${shape} object-cover shadow-sm`}
      onError={() => setFailed(true)}
    />
  );
}

// Whole photo visible inside the circle (no cropping, works for any size/ratio).
// A blurred copy of the same photo fills the empty space behind it.
function CircleImage({ src, alt = '', bg = '#E0ECFF' }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span className="absolute inset-0 flex items-center justify-center" style={{ background: bg }}>
        <Tag size={16} />
      </span>
    );
  }
  return (
    <img
        src={getImageUrl(src)}
        alt={alt}
        loading="lazy"
        className="absolute inset-0 h-full w-full max-w-none object-cover object-center"
        onError={() => setFailed(true)}
      />
  );
}

// Mobile: all categories in one swipeable row, small circular images
function MobileCategoryStrip({ categories, loading, isActive, onPick }) {
  const rowRef = useRef(null);
  const activeId = categories.find(isActive)?.id;

  // keep the selected category visible
  useEffect(() => {
    if (activeId == null) return;
    rowRef.current
      ?.querySelector(`[data-cat-id="${CSS.escape(String(activeId))}"]`)
      ?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [activeId]);

  if (!loading && categories.length === 0) return null;

  return (
    <div className="lg:hidden bg-white rounded-2xl border border-gray-100 shadow-sm py-3">
      <div className="px-4 pb-2 flex items-center justify-between">
        <h2 className="text-sm font-extrabold" style={{ color: NAVY }}>
          Browse Categories
        </h2>
        <span className="block w-6 h-1 rounded-full" style={{ background: YELLOW }} />
      </div>

      <div
        ref={rowRef}
        className="flex gap-2 overflow-x-auto px-4 pt-2 pb-4 snap-x scroll-px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {loading
          ? Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex w-[84px] flex-shrink-0 flex-col items-center animate-pulse">
                <div className="h-[76px] w-[76px] rounded-2xl bg-[#F5F5FC]" />
                <div className="mt-1.5 h-2.5 w-14 rounded bg-[#F5F5FC]" />
              </div>
            ))
          : categories.map((cat, idx) => {
              const name = cat.category_name || cat.name || '';
              const img = cat.category_image || cat.image || cat.icon || '';
              const active = isActive(cat);
              return (
                <button
                  key={cat.id ?? idx}
                  data-cat-id={cat.id}
                  onClick={() => onPick(cat)}
                  aria-pressed={active}
                  className="group flex w-[84px] flex-shrink-0 snap-start flex-col items-center text-center"
                >
                  {/* white card -> pastel circle -> round photo */}
                  <span
                    className={`flex h-[76px] w-[76px] flex-shrink-0 items-center justify-center rounded-2xl bg-white shadow-[0_4px_14px_rgba(15,23,42,0.08)] transition duration-200 group-hover:-translate-y-0.5 group-hover:shadow-[0_8px_20px_rgba(15,23,42,0.12)] ${
                      active ? 'ring-2 ring-[#6C4DF6]' : 'ring-1 ring-gray-100'
                    }`}
                  >
                    <span
                      className="flex h-16 w-16 items-center justify-center rounded-full"
                      style={{ background: PASTELS[idx % PASTELS.length] }}
                    >
                      <span className="relative block h-[52px] w-[52px] overflow-hidden rounded-full shadow-sm ring-2 ring-white">
                        <CircleImage src={img} alt={name} bg={cat.bg_color || '#E0ECFF'} />
                      </span>
                    </span>
                  </span>
                  <span
                    className={`mt-1.5 w-full truncate text-[11px] leading-tight ${active ? 'font-bold' : 'font-medium'}`}
                    style={{ color: active ? PURPLE : NAVY }}
                  >
                    {name}
                  </span>
                </button>
              );
            })}
      </div>
    </div>
  );
}

export default function CategorySidebar({ activeCategoryId, onSelect }) {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  useEffect(() => {
    let isMounted = true;

    const fetchCategories = async () => {
      setLoading(true);
      try {
        const res = await getCategories();
        if (!isMounted) return;
const list = (isOk(res) ? res?.data || [] : []).filter(
  (c) => String(c.category_name ?? c.name ?? '').trim().toLowerCase() !== 'restaurants',
);
        setCategories(list);

        // Active category jis page par hai, wahi page pehle kholo
        const idx = list.findIndex((c) => String(c.id) === String(activeCategoryId));
        if (idx >= 0) setPage(Math.floor(idx / PAGE_SIZE) + 1);
      } catch (err) {
        console.error('❌ [CategorySidebar] Categories error:', err);
        if (isMounted) setCategories([]);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchCategories();
    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalPages = Math.max(1, Math.ceil(categories.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const pageItems = useMemo(
    () => categories.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [categories, currentPage],
  );

  const handleClick = (cat) => {
    const name = cat.category_name || cat.name || '';
    const img = cat.category_image || cat.image || cat.icon || '';
    onSelect?.({
      id: String(cat.id),
      name,
      description: cat.description || cat.sort_description || cat.category_description || '',
      image: img ? getImageUrl(img) : '',
      slug: toSlug(name) || String(cat.id),
    });
  };

  const isActive = (cat) => String(cat.id) === String(activeCategoryId);

  return (
    <aside className="w-full lg:w-64 xl:w-72 flex-shrink-0">
      {/* Mobile / tablet: horizontal scroll strip with small round images */}
      <MobileCategoryStrip
        categories={categories}
        loading={loading}
        isActive={isActive}
        onPick={handleClick}
      />

      {/* Desktop (lg+): 2-column grid with pagination (unchanged) */}
      <div className="hidden lg:block bg-white rounded-2xl border border-gray-100 shadow-sm p-3">
        <div className="px-1 pb-2.5">
          <h2 className="text-sm font-extrabold" style={{ color: NAVY }}>
            Browse Categories
          </h2>
          <span className="block mt-1.5 w-6 h-1 rounded-full" style={{ background: YELLOW }} />
        </div>

        {/* 2 x 6 grid */}
        <div className="grid grid-cols-2 border-t border-l border-gray-100 rounded-xl overflow-hidden bg-white">
          {loading &&
            Array.from({ length: PAGE_SIZE }).map((_, i) => (
              <div
                key={i}
                className="flex flex-col py-2 px-1.5 border-r border-b border-gray-100 animate-pulse"
              >
                <div className="w-full max-w-[48px] mx-auto aspect-square rounded-lg bg-[#F5F5FC]" />
                <div className="mt-1.5 h-2.5 w-3/4 mx-auto rounded bg-[#F5F5FC]" />
              </div>
            ))}

          {!loading &&
            pageItems.map((cat, idx) => {
              const name = cat.category_name || cat.name || '';
              const img = cat.category_image || cat.image || cat.icon || '';
              const active = isActive(cat);
              return (
                <button
                  key={cat.id ?? idx}
                  onClick={() => handleClick(cat)}
                  className={`flex flex-col items-center text-center py-2 px-1.5 border-r border-b border-gray-100 transition min-w-0 ${
                    active ? 'bg-[#F1EEFF]' : 'bg-white hover:bg-[#FAFAFF] hover:shadow-md'
                  }`}
                >
                  <CategoryImage
                    src={img}
                    alt={name}
                    bg={cat.bg_color || '#E0ECFF'}
                    className={`w-full max-w-[48px] aspect-square ${
                      active ? 'ring-2 ring-[#6C4DF6] ring-offset-1' : ''
                    }`}
                  />
                  <span
                    className={`mt-1.5 w-full truncate text-[11px] ${
                      active ? 'font-bold' : 'font-normal'
                    }`}
                    style={{ color: active ? PURPLE : NAVY }}
                  >
                    {name}
                  </span>
                </button>
              );
            })}
        </div>

        {!loading && categories.length === 0 && (
          <p className="text-sm text-gray-500 text-center py-6">No categories found</p>
        )}

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <nav
            className="mt-3 flex items-center justify-center gap-1"
            aria-label="Category pagination"
          >
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              aria-label="Previous page"
              className="h-7 w-7 flex items-center justify-center rounded-full border border-gray-200 text-gray-600 transition hover:bg-[#F5F5FC] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
            >
              <ChevronLeft size={14} />
            </button>

            {getPageNumbers(totalPages, currentPage).map((n) => (
              <button
                key={n}
                onClick={() => setPage(n)}
                aria-current={n === currentPage ? 'page' : undefined}
                className={`h-7 min-w-[1.75rem] px-1.5 rounded-full text-[11px] font-bold transition ${
                  n === currentPage
                    ? 'shadow-sm'
                    : 'border border-gray-200 text-gray-600 hover:bg-[#F5F5FC]'
                }`}
                style={n === currentPage ? { background: YELLOW, color: NAVY } : undefined}
              >
                {n}
              </button>
            ))}

            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              aria-label="Next page"
              className="h-7 w-7 flex items-center justify-center rounded-full border border-gray-200 text-gray-600 transition hover:bg-[#F5F5FC] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
            >
              <ChevronRight size={14} />
            </button>
          </nav>
        )}
      </div>
    </aside>
  );
}
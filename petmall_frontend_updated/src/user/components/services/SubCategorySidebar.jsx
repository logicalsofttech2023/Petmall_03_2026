import { useState, useEffect, useMemo, useRef } from 'react';
import { FaBroom } from 'react-icons/fa';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { category_by_user_subcategory_list } from '@/user/api/userApi';

// ============================================================================
// SubCategorySidebar.jsx
// Left side sub-category cards (CategorySidebar jaisa same design).
// category_by_user_subcategory_list API yahin call hoti hai.
// Har screen par: 2 columns x 3 rows = 6 cards per page + pagination.
//
// Props:
//   categoryId          : jis category ki sub-categories chahiye
//   userId              : API ke liye userid
//   activeSubCategoryId : currently selected sub-category id
//   onSelect(sub)       : { id, name, description } ke saath call hota hai
//   onLoaded(list)      : API ka raw sub-category list (parent slug resolve ke liye use kare)
// ============================================================================

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const IMAGE_BASE_URL = (import.meta.env.VITE_IMAGE_BASE_URL || '').replace(/\/+$/, '');

const NAVY = '#0B0B2B';
const PURPLE = '#6C4DF6';
const YELLOW = '#FFC20E';

// API default limit 10 hai; saari sub-categories ek baar me lane ke liye bada limit
const SUB_LIMIT = 100;

// 2 columns x 3 rows = 6 per page, uske baad pagination
const COLUMNS = 2;
const ROWS = 3;
const PAGE_SIZE = COLUMNS * ROWS;

// Soft pastel ring colours for the mobile tiles (cycled by position)
const PASTELS = ['#E3F5EC', '#FFF0DC', '#ECEBFF', '#FDE8EF', '#E2F1FB', '#FFF6D2'];

const isOk = (res) => res?.result === true || res?.result === 'true';

const subIdOf = (s) => String(s?.sub_category_id || s?.id || '');
const subNameOf = (s) =>
  s?.sub_category_name || s?.name || s?.subcategory_name || s?.scat_name || '';
const subDescOf = (s) => s?.sort_description || s?.description || '';

const pickSubImage = (sub) =>
  sub?.sub_category_image ||
  sub?.subcategory_image ||
  sub?.sub_cat_image ||
  sub?.image ||
  sub?.category_image ||
  sub?.icon ||
  sub?.img ||
  sub?.image_url ||
  '';

const buildImageCandidates = (src) => {
  if (!src || typeof src !== 'string') return [];
  if (/^(https?:|data:)/i.test(src)) return [src];
  const clean = src.replace(/^\/+/, '');
  const out = [];
  [API_BASE_URL, IMAGE_BASE_URL].filter(Boolean).forEach((base) => {
    if (clean.startsWith('assets/')) out.push(`${base}/${clean}`);
    else {
      out.push(`${base}/assets/images/${clean}`);
      out.push(`${base}/${clean}`);
    }
  });
  return [...new Set(out)];
};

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

// Sub-category image; na ho / load na ho to FaBroom fallback (CategoryImage jaisa tile)
function SubImage({ src, alt = '', className = '' }) {
  const candidates = useMemo(() => buildImageCandidates(src), [src]);
  const [i, setI] = useState(0);
  useEffect(() => {
    setI(0);
  }, [candidates]);

  if (!candidates.length || i >= candidates.length) {
    return (
      <span
        className={`${className} rounded-lg flex items-center justify-center shadow-sm`}
        style={{ background: '#FFF4D6' }}
      >
        <FaBroom size={16} style={{ color: '#D99A00' }} />
      </span>
    );
  }
  return (
    <img
      src={candidates[i]}
      alt={alt}
      loading="lazy"
      className={`${className} rounded-lg object-cover shadow-sm`}
      onError={() => setI((n) => n + 1)}
    />
  );
}

// Circle image (tries each image URL candidate)
function CircleSubImage({ src, alt = '' }) {
  const candidates = buildImageCandidates(src);
  const key = candidates.join('|');
  const [failed, setFailed] = useState({ key: '', count: 0 });
  const i = failed.key === key ? failed.count : 0;

  if (!candidates.length || i >= candidates.length) {
    return (
      <span className="absolute inset-0 flex items-center justify-center" style={{ background: '#FFF4D6' }}>
        <FaBroom size={16} style={{ color: '#D99A00' }} />
      </span>
    );
  }
  return (
    <img
        src={candidates[i]}
        alt={alt}
        loading="lazy"
        className="absolute inset-0 h-full w-full max-w-none object-cover object-center"
        onError={() => setFailed({ key, count: i + 1 })}
      />
  );
}

// Mobile / tablet: all sub-categories in one swipeable row, small circular images
function MobileSubStrip({ subs, loading, activeId, onPick }) {
  const rowRef = useRef(null);

  // keep the selected sub-category visible
  useEffect(() => {
    if (!activeId) return;
    rowRef.current
      ?.querySelector(`[data-sub-id="${CSS.escape(String(activeId))}"]`)
      ?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [activeId, subs.length]);

  return (
    <div className="lg:hidden bg-white rounded-2xl border border-gray-100 shadow-sm py-3">
      <div className="px-4 pb-2 flex items-center justify-between">
        <h2 className="text-sm font-extrabold" style={{ color: NAVY }}>
          Browse Services
        </h2>
        <span className="block w-6 h-1 rounded-full" style={{ background: YELLOW }} />
      </div>

      {!loading && subs.length === 0 ? (
        <p className="text-sm text-gray-500 text-center py-4">No services found</p>
      ) : (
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
            : subs.map((sub, idx) => {
                const id = subIdOf(sub);
                const name = subNameOf(sub) || `Service ${idx + 1}`;
                const active = id !== '' && id === String(activeId);
                return (
                  <button
                    key={id || idx}
                    data-sub-id={id}
                    onClick={() => onPick(sub)}
                    aria-current={active ? 'true' : undefined}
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
                          <CircleSubImage src={pickSubImage(sub)} alt={name} />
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
      )}
    </div>
  );
}

export default function SubCategorySidebar({
  categoryId,
  userId = '',
  activeSubCategoryId,
  onSelect,
  onLoaded,
}) {
  const [subs, setSubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  // onLoaded ko ref me rakho taaki parent ke naye function se API dobara na chale
  const onLoadedRef = useRef(onLoaded);
  useEffect(() => {
    onLoadedRef.current = onLoaded;
  }, [onLoaded]);

  // activeSubCategoryId ko bhi ref me rakho taaki API dobara na chale
  const activeIdRef = useRef(activeSubCategoryId);
  useEffect(() => {
    activeIdRef.current = activeSubCategoryId;
  }, [activeSubCategoryId]);

  useEffect(() => {
    if (!categoryId) return;
    let alive = true;

    (async () => {
      setLoading(true);
      let list = [];
      try {
        const response = await category_by_user_subcategory_list({
          userid: userId,
          category_id: categoryId,
          limit: SUB_LIMIT,
          page: 1,
        });

        if (isOk(response)) {
          const data = response?.data || {};
          if (Array.isArray(data?.sub_category)) list = data.sub_category;
          else if (Array.isArray(data?.subcategories)) list = data.subcategories;
          else if (Array.isArray(data)) list = data;
        }
      } catch (err) {
        console.error('❌ [SubCategorySidebar] Sub-categories error:', err);
      }

      if (!alive) return;
      setSubs(list);

      // Active sub-category jis page par hai, wahi page pehle kholo
      const idx = list.findIndex((s) => subIdOf(s) === String(activeIdRef.current));
      setPage(idx >= 0 ? Math.floor(idx / PAGE_SIZE) + 1 : 1);

      setLoading(false);
      onLoadedRef.current?.(list);
    })();

    return () => {
      alive = false;
    };
  }, [categoryId, userId]);

  const totalPages = Math.max(1, Math.ceil(subs.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const pageItems = useMemo(
    () => subs.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [subs, currentPage],
  );

  const handleClick = (sub) => {
    const id = subIdOf(sub);
    if (id && id === String(activeSubCategoryId)) return;
    onSelect?.({ id, name: subNameOf(sub), description: subDescOf(sub) });
  };

  return (
    <aside className="w-full lg:w-64 xl:w-72 flex-shrink-0">
      {/* Mobile / tablet: horizontal strip with round images */}
      <MobileSubStrip
        subs={subs}
        loading={loading}
        activeId={activeSubCategoryId}
        onPick={handleClick}
      />

      {/* Desktop (lg+): 2-column grid with pagination (unchanged) */}
      <div className="hidden lg:block bg-white rounded-2xl border border-gray-100 shadow-sm p-3">
        <div className="px-1 pb-2.5">
          <h2 className="text-sm font-extrabold" style={{ color: NAVY }}>
            Browse Services
          </h2>
          <span className="block mt-1.5 w-6 h-1 rounded-full" style={{ background: YELLOW }} />
        </div>

        {/* 2 x 3 grid */}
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
            pageItems.map((sub, idx) => {
              const id = subIdOf(sub);
              const name = subNameOf(sub) || `Service ${idx + 1}`;
              const active = id !== '' && id === String(activeSubCategoryId);
              return (
                <button
                  key={id || idx}
                  onClick={() => handleClick(sub)}
                  aria-current={active ? 'true' : undefined}
                  className={`flex flex-col items-center text-center py-2 px-1.5 border-r border-b border-gray-100 transition min-w-0 cursor-pointer ${
                    active ? 'bg-[#F1EEFF]' : 'bg-white hover:bg-[#FAFAFF] hover:shadow-md'
                  }`}
                >
                  <SubImage
                    src={pickSubImage(sub)}
                    alt={name}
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

        {!loading && subs.length === 0 && (
          <p className="text-sm text-gray-500 text-center py-6">No services found</p>
        )}

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <nav
            className="mt-3 flex items-center justify-center gap-1"
            aria-label="Services pagination"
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
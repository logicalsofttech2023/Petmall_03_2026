import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Search, Tag, X } from 'lucide-react';
import { getCategories } from '@/user/api/userApi';
import { goToCategory } from '@/user/utils/serviceFlow';

// Same look as the home "Browse Services by Category" section (MainCategory.jsx):
// bordered tile grid, small square image + name.

const API_URL = import.meta.env.VITE_API_BASE_URL;
const IMAGE_BASE_URL = (import.meta.env.VITE_IMAGE_BASE_URL || '').replace(/\/+$/, '');

const NAVY = '#0B0B2B';
const PURPLE = '#6C4DF6';
const SKELETON_COUNT = 22;

const RESTAURANT_CATEGORY_ID = '118';
const isRestaurantCategory = (id) => String(id) === RESTAURANT_CATEGORY_ID;
const isOk = (res) => res?.result === true || res?.result === 'true';

// Image path .env ke VITE_IMAGE_BASE_URL se banta hai
const getImageUrl = (imagePath) => {
  if (!imagePath) return '';
  if (/^(https?:|data:)/i.test(imagePath)) return imagePath;
  const clean = imagePath.replace(/^\/+/, '');
  // API ne already full path diya ho (assets/images/...) to API base use karo
  if (clean.startsWith('assets/')) return `${API_URL}/${clean}`;
  return `${IMAGE_BASE_URL}/${clean}`;
};

const mapCategory = (cat, index) => ({
  id: cat.id || cat._id || index + 1,
  name: cat.name || cat.category_name || 'Unnamed',
  desc: cat.desc || cat.description || cat.category_description || cat.sort_description || '',
  image: getImageUrl(cat.category_image || cat.image || cat.icon || ''),
  bg: cat.bg_color || '#E0ECFF',
  count: cat.count || cat.service_count || (cat.total_services ? `${cat.total_services}+ services` : ''),
});

// Category image; missing / failed -> neutral Tag icon (same as home section)
function CategoryImage({ src, alt = '', bg }) {
  const [failed, setFailed] = useState(false);
  const cls = 'w-full max-w-[80px] sm:max-w-[88px] lg:max-w-[96px] mx-auto aspect-square rounded-xl shadow-sm';
  if (!src || failed) {
    return (
      <span className={`${cls} flex items-center justify-center`} style={{ background: bg }}>
        <Tag size={20} />
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className={`${cls} object-cover transition-transform duration-300 group-hover:scale-105`}
      onError={() => setFailed(true)}
    />
  );
}

function AllCategoryListing() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  // { loaded, list, error } — loading is derived from `loaded`
  const [state, setState] = useState({ loaded: false, list: [], error: null });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getCategories()
      .then((res) => {
        if (cancelled) return;
        setState({ loaded: true, list: isOk(res) ? (res?.data || []).map(mapCategory) : [], error: null });
      })
      .catch((err) => {
        if (cancelled) return;
        setState({
          loaded: true,
          list: [],
          error: err?.response?.data?.message || err?.message || 'Failed to load categories. Please try again.',
        });
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const loading = !state.loaded;
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return q ? state.list.filter((c) => c.name.toLowerCase().includes(q)) : state.list;
  }, [state.list, searchQuery]);

  const openCategory = (category) => {
    if (isRestaurantCategory(category.id)) navigate('/restaurant/categories');
    else goToCategory(navigate, { id: category.id, name: category.name }, category.image || '');
  };

  return (
    <div className="min-h-screen w-full bg-[#FAFAFF]">
      <main className="w-full px-2 sm:px-3 md:px-4 lg:px-5 xl:px-6 py-6 sm:py-8">
        {/* Header (same style as the home section) */}
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <button
              onClick={() => navigate(-1)}
              className="mb-2 inline-flex items-center gap-1 text-sm font-semibold hover:underline"
              style={{ color: PURPLE }}
            >
              <ArrowLeft size={14} /> Back
            </button>
            <h1 className="text-xl sm:text-2xl font-extrabold" style={{ color: NAVY }}>
              All Categories
            </h1>
            <p className="mt-0.5 text-sm text-gray-500">
              {loading
                ? 'Loading categories...'
                : `${filtered.length} ${filtered.length === 1 ? 'category' : 'categories'} · tap one to see its services`}
            </p>
          </div>

          <div className="flex h-11 w-full items-center gap-2 rounded-full border border-gray-200 bg-white px-4 transition-colors focus-within:border-gray-400 sm:w-80 lg:w-96">
            <Search size={18} className="flex-shrink-0 text-gray-500" />
            <input
              type="text"
              placeholder="Search category (e.g. Cleaning, Fitness...)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-transparent text-xs text-gray-800 placeholder-gray-400 focus:outline-none sm:text-sm"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="flex-shrink-0 text-gray-400 hover:text-gray-600"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        {/* Error */}
        {!loading && state.error && (
          <div className="mx-auto mt-8 rounded-2xl border border-gray-100 bg-white px-6 py-14 text-center sm:w-1/2">
            <h3 className="text-base font-bold text-[#b32306]">Something went wrong</h3>
            <p className="mt-1 text-sm text-gray-500">{state.error}</p>
            <button
              onClick={() => {
                setState({ loaded: false, list: [], error: null });
                setReloadKey((k) => k + 1);
              }}
              className="mt-5 rounded-full px-7 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
              style={{ background: PURPLE }}
            >
              Retry
            </button>
          </div>
        )}

        {/* Empty */}
        {!loading && !state.error && filtered.length === 0 && (
          <div className="mx-auto mt-8 rounded-2xl border border-gray-100 bg-white px-6 py-14 text-center sm:w-1/2">
            <div
              className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#F1EDFF]"
              style={{ color: PURPLE }}
            >
              <Search size={22} />
            </div>
            <h3 className="text-base font-bold" style={{ color: NAVY }}>
              No categories found
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              {searchQuery
                ? `We couldn't find anything matching "${searchQuery}".`
                : 'No categories available right now.'}
            </p>
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="mt-5 rounded-full bg-[#F1EDFF] px-6 py-2.5 text-sm font-semibold transition hover:bg-[#e2d9fa]"
                style={{ color: PURPLE }}
              >
                Clear search
              </button>
            )}
          </div>
        )}

        {/* Tile grid — identical to "Browse Services by Category" */}
        {(loading || (!state.error && filtered.length > 0)) && (
          <div className="grid grid-cols-3 overflow-hidden rounded-2xl border-l border-t border-gray-100 bg-white md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-11">
            {loading
              ? Array.from({ length: SKELETON_COUNT }, (_, i) => (
                  <div key={i} className="flex animate-pulse flex-col border-b border-r border-gray-100 px-2 py-2 sm:p-2.5">
                    <div className="mx-auto aspect-square w-full max-w-[80px] rounded-xl bg-[#F5F5FC] sm:max-w-[88px] lg:max-w-[96px]" />
                    <div className="mx-auto mt-1.5 h-3 w-3/4 rounded bg-[#F5F5FC]" />
                  </div>
                ))
              : filtered.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => openCategory(cat)}
                    title={cat.desc || cat.name}
                    className="group flex min-w-0 flex-col items-center border-b border-r border-gray-100 bg-white px-2 py-2 text-center transition hover:bg-[#FAFAFF] hover:shadow-md sm:p-2.5"
                  >
                    <CategoryImage src={cat.image} alt={cat.name} bg={cat.bg} />
                    <span
                      className="mt-1.5 w-full truncate text-[11px] font-normal sm:text-xs lg:text-[13px]"
                      style={{ color: NAVY }}
                    >
                      {cat.name}
                    </span>
                    {cat.count && <span className="mt-0.5 text-[10px] text-gray-500">{cat.count}</span>}
                  </button>
                ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default AllCategoryListing;

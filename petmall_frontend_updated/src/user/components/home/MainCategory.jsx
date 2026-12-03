import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Tag } from 'lucide-react';
import { getCategories, getHomeContent } from '@/user/api/userApi';
import { goToCategory } from '@/user/utils/serviceFlow';
import { isLoggedIn } from '@/shared/utils/auth';

// ============================================================================
// MainCategory.jsx
// "Browse Services by Category" section — poora integration isi file me:
//   - getCategories   -> categories grid
//   - getHomeContent  -> section title / "view all" text (na aaye to default)
// HomePage me sirf <MainCategory /> lagana hai.
// ============================================================================

const API_URL = import.meta.env.VITE_API_BASE_URL;

const NAVY = '#0B0B2B';
const PURPLE = '#6C4DF6';

// Header ke default texts (API se aaye to wahi dikhega)
const DEFAULT_TITLE = 'Browse Services by Category';
const DEFAULT_VIEW_ALL = 'View All Categories';

// Desktop (md aur upar) par kitne cards dikhane hain. Mobile par saari categories.
const DESKTOP_LIMIT = 33;

// Loading ke time kitne skeleton cards dikhane hain
const SKELETON_COUNT = 22;

const getImageUrl = (imagePath) => {
  if (!imagePath) return '';
  if (imagePath.startsWith('http')) return imagePath;
  if (imagePath.startsWith('/')) return `${API_URL}${imagePath}`;
  return `${API_URL}/assets/images/${imagePath}`;
};

// Sirf "Restaurants" category (id 118) apne alag page par jati hai; baaki sab pehle jaisi
const RESTAURANT_CATEGORY_ID = '118';
const isRestaurantCategory = (id) => String(id) === RESTAURANT_CATEGORY_ID;

const isOk = (res) => res?.result === true || res?.result === 'true';

// Category image API se; na ho / load na ho to neutral Tag icon
function CategoryImage({ src, alt = '', bg = '#E0ECFF' }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span
        className="w-full max-w-[80px] sm:max-w-[88px] lg:max-w-[96px] mx-auto aspect-square rounded-xl flex items-center justify-center shadow-sm"
        style={{ background: bg }}
      >
        <Tag size={20} />
      </span>
    );
  }
  return (
    <img
      src={getImageUrl(src)}
      alt={alt}
      loading="lazy"
      className="w-full max-w-[80px] sm:max-w-[88px] lg:max-w-[96px] mx-auto aspect-square rounded-xl object-cover shadow-sm"
      onError={() => setFailed(true)}
    />
  );
}

export default function MainCategory() {
  const navigate = useNavigate();

  const isAuthenticated = isLoggedIn();
  const [categories, setCategories] = useState([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [sections, setSections] = useState({});

  useEffect(() => {
    let isMounted = true;

    const fetchCategories = async () => {
      setIsLoadingCategories(true);
      try {
        const res = await getCategories();
        if (!isMounted) return;
        setCategories(isOk(res) ? res?.data || [] : []);
      } catch (err) {
        console.error('❌ [MainCategory] Categories error:', err);
        if (isMounted) setCategories([]);
      } finally {
        if (isMounted) setIsLoadingCategories(false);
      }
    };

    const fetchSections = async () => {
      try {
        const res = await getHomeContent();
        if (!isMounted) return;
        setSections(isOk(res) ? res?.data?.sections || {} : {});
      } catch (err) {
        console.error('❌ [MainCategory] Sections error:', err);
      }
    };

    fetchCategories();
    fetchSections();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleItemClick = (targetPath, navState) => {
    if (!isAuthenticated) navigate('/auth/login');
    else navigate(targetPath, navState ? { state: navState } : undefined);
  };

  const categoryList = categories;
  // md+ par DESKTOP_LIMIT ke baad ke cards chhupao (mobile par sab dikhte hain)
  const cardVisibility = (idx) => (idx >= DESKTOP_LIMIT ? 'flex md:hidden' : 'flex');

  const title = sections.categories_title || DEFAULT_TITLE;
  const viewAllText = sections.categories_view_all || DEFAULT_VIEW_ALL;

  return (
    <section>
      <div className="flex items-center justify-between gap-3 mb-5">
        <h2 className="text-xl sm:text-2xl font-extrabold" style={{ color: NAVY }}>
          {title}
        </h2>
        <button
          onClick={() => handleItemClick('/all-categories')}
          className="text-sm font-semibold flex items-center gap-1 hover:underline whitespace-nowrap"
          style={{ color: PURPLE }}
        >
          {viewAllText} <ArrowRight size={14} />
        </button>
      </div>

      <div className="grid grid-cols-3 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-11 border-t border-l border-gray-100 rounded-2xl overflow-hidden bg-white">
        {isLoadingCategories &&
          Array.from({ length: SKELETON_COUNT }).map((_, i) => (
            <div
              key={i}
              className={`flex flex-col py-2 px-2 sm:p-2.5 border-r border-b border-gray-100 animate-pulse`}
            >
              <div className="w-full max-w-[80px] sm:max-w-[88px] lg:max-w-[96px] mx-auto aspect-square rounded-xl bg-[#F5F5FC]" />
              <div className="mt-1.5 h-3 w-3/4 mx-auto rounded bg-[#F5F5FC]" />
            </div>
          ))}

        {!isLoadingCategories &&
          categoryList.map((cat, idx) => {
            const name = cat.category_name || cat.name || '';
            const img = cat.category_image || cat.image || cat.icon || '';
            const count =
              cat.count ||
              cat.service_count ||
              (cat.total_services ? `${cat.total_services}+ services` : '');
            return (
              <button
                key={cat.id ?? idx}
                onClick={() =>
                  !isAuthenticated
                    ? navigate('/auth/login')
                    : isRestaurantCategory(cat.id)
                      ? navigate('/restaurant/categories')
                      : goToCategory(navigate, { id: cat.id, name }, img ? getImageUrl(img) : '')
                }
                className={`${cardVisibility(idx)} flex-col items-center text-center py-2 px-2 sm:p-2.5 border-r border-b border-gray-100 bg-white hover:bg-[#FAFAFF] hover:shadow-md transition min-w-0`}
              >
                <CategoryImage src={img} alt={name} bg={cat.bg_color || '#E0ECFF'} />
                <span
                  className="mt-1.5 w-full truncate text-[11px] sm:text-xs lg:text-[13px] font-normal"
                  style={{ color: NAVY }}
                >
                  {name}
                </span>
                {count && <span className="mt-0.5 text-[10px] text-gray-500">{count}</span>}
              </button>
            );
          })}
      </div>
    </section>
  );
} 
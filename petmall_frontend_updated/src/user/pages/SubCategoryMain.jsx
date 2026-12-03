import { useState, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  FiSearch,
  FiChevronLeft,
  FiChevronRight,
  FiStar,
  FiShield,
  FiCheckCircle,
  FiTruck,
  FiLock,
  FiX,
} from 'react-icons/fi';
import { BsGrid3X3GapFill } from 'react-icons/bs';
import { FaBroom } from 'react-icons/fa';

import { IMAGE_BASE_URL, category_by_user_subcategory_list, vendor_rating_review, getStored } from '@/user/api/userApi';
import CategorySidebar from '@/user/components/services/CategorySidebar';
import { FROM, goToListing, goToProvider } from '@/user/utils/serviceFlow';

const PLACEHOLDER_IMAGE = 'https://placehold.co/200x200/f3f4f6/9ca3af?text=No+Image';

const YELLOW = '#FFC20E';
const NAVY = '#0B0B2B';
const PURPLE = '#6C4DF6';

// Available Services: 9 per page (3 x 3 on desktop), then pagination
const SERVICES_PAGE_SIZE = 9;

// Pagination numbers: sliding window of max 5 (same as Browse Categories)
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

const reviewShimmerStyle = `
  @keyframes reviewShimmer {
    0% { background-position: -200% 0; }
    100% { background-position: 200% 0; }
  }
  .review-shimmer {
    background: linear-gradient(90deg, #eceaf6 0%, #f7f6fc 50%, #eceaf6 100%);
    background-size: 200% 100%;
    animation: reviewShimmer 1.5s infinite linear;
  }
`;

const API_URL = import.meta.env.VITE_API_BASE_URL;

const buildImageCandidates = (src) => {
  const raws = Array.isArray(src) ? src : [src];
  const out = [];
  raws.forEach((img) => {
    if (!img || typeof img !== 'string') return;
    if (/^(https?:|data:)/i.test(img)) {
      out.push(img);
      return;
    }
    const clean = img.replace(/^\/+/, '');
    [API_URL, IMAGE_BASE_URL].filter(Boolean).forEach((b) => {
      const base = String(b).replace(/\/+$/, '');
      if (clean.startsWith('assets/')) out.push(`${base}/${clean}`);
      else {
        out.push(`${base}/assets/images/${clean}`);
        out.push(`${base}/${clean}`);
      }
    });
  });
  return [...new Set(out)];
};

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

const SmartImg = ({ src, alt, className, iconClass = 'text-3xl' }) => {
  const candidates = buildImageCandidates(src);
  const key = candidates.join('|');
  // src badle to index apne aap 0 (key pattern, reset effect ki zarurat nahi)
  const [failed, setFailed] = useState({ key: '', count: 0 });
  const i = failed.key === key ? failed.count : 0;

  if (!candidates.length || i >= candidates.length) {
    return <FaBroom className={iconClass} style={{ color: '#D99A00' }} />;
  }
  return (
    <img
      src={candidates[i]}
      alt={alt}
      className={className}
      onError={() => setFailed((f) => ({ key, count: (f.key === key ? f.count : 0) + 1 }))}
    />
  );
};

const getUserId = () => {
  try {
    const user = getStored('user', null) || getStored('userData', null);
    return user?.id || user?.user_id || getStored('userId', '') || '';
  } catch {
    return '';
  }
};

function SubCategoryMain() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state || {};

  const isVendorMode = state?.from === FROM.LISTING;

  const [provider, setProvider] = useState({
    id: state?.id,
    name: state?.name,
    rating: state?.rating,
    totalReviews: state?.totalReviews,

    categoryId: state?.categoryId || state?.category?.id,
    categoryName: state?.category?.name || state?.subCategory || '',
    description: state?.description || state?.category?.description || '',
    image: state?.image || PLACEHOLDER_IMAGE,
    experience: state?.experience,
    location: state?.location,
  });

  const [subcategories, setSubcategories] = useState([]);
  const [loadingSub, setLoadingSub] = useState(true);
  const [subError, setSubError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [reviews, setReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(false);

  useEffect(() => {
    // category pata nahi (state nahi mila) to API mat chalao
    if (!provider.categoryId) {
      setSubcategories([]);
      setLoadingSub(false);
      return;
    }

    const fetchSubcategories = async () => {
      setLoadingSub(true);
      setSubError(null);
      try {
        const userId = getUserId();
        const categoryId = provider.categoryId;

        const response = await category_by_user_subcategory_list({
          userid: userId,
          category_id: categoryId,
        });

        if (response?.result === true || response?.result === 'true') {
          const data = response?.data || {};
          let list = [];
          if (data?.sub_category && Array.isArray(data.sub_category)) {
            list = data.sub_category;
          } else if (data?.subcategories && Array.isArray(data.subcategories)) {
            list = data.subcategories;
          } else if (Array.isArray(data)) {
            list = data;
          }

          setSubcategories(list);
        } else {
          setSubcategories([]);
          setSubError(response?.msg || 'Failed to fetch');
        }
      } catch (err) {
        console.error('❌ Error:', err);
        setSubcategories([]);
        setSubError(err.message);
      } finally {
        setLoadingSub(false);
      }
    };
    fetchSubcategories();
  }, [provider.categoryId]);

  useEffect(() => {
    if (!isVendorMode || !provider?.id) return;

    const fetchReviews = async () => {
      setLoadingReviews(true);
      try {
        const response = await vendor_rating_review({
          vendor_id: provider.id,
        });

        if (response?.result === true || response?.result === 'true') {
          setReviews(response?.data || []);
        } else {
          setReviews([]);
        }
      } catch (err) {
        console.error('❌ Reviews error:', err);
        setReviews([]);
      } finally {
        setLoadingReviews(false);
      }
    };

    fetchReviews();
  }, [isVendorMode, provider?.id]);

  const filteredSubcategories = useMemo(() => {
    if (!searchQuery.trim()) return subcategories;
    const q = searchQuery.toLowerCase();
    return subcategories.filter((sub) => {
      const name = (sub?.sub_category_name || sub?.name || '').toLowerCase();
      return name.includes(q);
    });
  }, [subcategories, searchQuery]);

  /* ── Available Services pagination (9 per page, same UI as Browse Categories) ── */
  const servicesTopRef = useRef(null);
  // page resets to 1 whenever the category / search / list changes
  const pageKey = `${provider.categoryId}|${searchQuery}|${filteredSubcategories.length}`;
  const [servicePage, setServicePage] = useState({ key: pageKey, page: 1 });
  const totalServicePages = Math.max(1, Math.ceil(filteredSubcategories.length / SERVICES_PAGE_SIZE));
  const currentServicePage = Math.min(servicePage.key === pageKey ? servicePage.page : 1, totalServicePages);
  const pagedSubcategories = filteredSubcategories.slice(
    (currentServicePage - 1) * SERVICES_PAGE_SIZE,
    currentServicePage * SERVICES_PAGE_SIZE,
  );
  const goToServicePage = (n) => {
    setServicePage({ key: pageKey, page: Math.min(Math.max(1, n), totalServicePages) });
    servicesTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const avgReviewRating = useMemo(() => {
    if (!reviews.length) return 0;
    const sum = reviews.reduce((acc, r) => acc + Number(r?.rating || 0), 0);
    return (sum / reviews.length).toFixed(1);
  }, [reviews]);

  // Sidebar se category change hone par: right side ki services refetch hongi
  const handleCategorySelect = (cat) => {
    if (String(cat.id) === String(provider.categoryId)) return;

    setSearchQuery('');
    setProvider((prev) => ({
      ...prev,
      categoryId: cat.id,
      categoryName: cat.name,
      description: cat.description || '',
      image: cat.image || PLACEHOLDER_IMAGE,
    }));

    // URL bhi sync rakho (history me extra entry nahi banegi)
    navigate(`/services/${cat.slug}`, {
      replace: true,
      state: {
        ...state,
        categoryId: cat.id,
        category: { id: cat.id, name: cat.name },
        image: cat.image || '',
      },
    });
  };

  const handleSubcategoryClick = (sub) => {
    const subItem = {
      id: sub?.sub_category_id || sub?.id || '',
      name: sub?.sub_category_name || sub?.name || '',
      description: sub?.sort_description || sub?.description || '',
    };

    // Step 4: vendor mode -> Provider page
    if (isVendorMode) {
      goToProvider(
        navigate,
        {
          ...provider,
          image: provider.image !== PLACEHOLDER_IMAGE ? provider.image : '',
        },
        subItem,
      );
      return;
    }

    // Step 2: category mode -> SubCategoryListing
    goToListing(navigate, { id: provider.categoryId, name: provider.categoryName }, subItem);
  };

  return (
    <div className="min-h-screen bg-[#FAFAFF] flex flex-col pb-28">
      <style>{reviewShimmerStyle}</style>

      {/* Page width badhayi: max-w-7xl -> max-w-[1600px] */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-10 py-6">
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0B0B2B] via-[#1B1659] to-[#3B2A9E] px-5 py-5 sm:px-8 sm:py-6 mb-6 shadow-lg shadow-[#6C4DF6]/10">
          {/* decorative glows + dot pattern */}
          <div className="pointer-events-none absolute -top-20 -right-10 h-56 w-56 rounded-full bg-[#FFC20E]/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/4 h-52 w-52 rounded-full bg-[#6C4DF6]/40 blur-3xl" />
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)',
              backgroundSize: '18px 18px',
            }}
          />

          <div className="relative z-10 grid grid-cols-[1fr_auto] md:grid-cols-[1fr_auto_auto] items-center gap-x-5 gap-y-4 md:gap-x-8">
            {/* Left: badge + title + description */}
            <div className="order-1 min-w-0">
              <span className="inline-flex items-center gap-1.5 bg-[#FFC20E]/15 border border-[#FFC20E]/30 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#FFD85A]">
                <BsGrid3X3GapFill className="text-[9px]" />
                Services
              </span>

              <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight capitalize text-white truncate">
                {provider.categoryName}
              </h1>

              <p className="mt-1.5 text-xs sm:text-sm text-white/70 leading-relaxed max-w-xl line-clamp-2">
                {provider.description ||
                  `Find trusted ${provider.categoryName || 'service'} professionals for every need — verified, background checked, and ready to serve you.`}
              </p>
            </div>

            {/* Middle: search */}
            <div className="order-3 md:order-2 col-span-2 md:col-span-1 flex items-center gap-3 rounded-full bg-white px-4 py-2.5 shadow-xl w-full md:w-72 lg:w-80 ring-2 ring-transparent focus-within:ring-[#FFC20E] transition">
              <FiSearch className="text-gray-500 text-base flex-shrink-0" />
              <input
                type="text"
                placeholder={`Search ${provider.categoryName || 'services'}...`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-transparent focus:outline-none text-sm text-gray-800 placeholder-gray-400"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="text-gray-400 hover:text-gray-700"
                >
                  <FiX />
                </button>
              )}
            </div>

            {/* Right: image */}
            <div className="order-2 md:order-3 flex-shrink-0 w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24 rounded-2xl overflow-hidden border border-white/25 bg-white/10 backdrop-blur-sm shadow-lg ring-4 ring-[#FFC20E]/20 flex items-center justify-center">
              <SmartImg
                src={[
                  provider.image !== PLACEHOLDER_IMAGE ? provider.image : '',
                  pickSubImage(subcategories[0]),
                ]}
                alt={provider.name}
                className="w-full h-full object-cover"
                iconClass="text-4xl"
              />
            </div>
          </div>
        </section>

        {/* ===== Layout: left = Category sidebar, right = Available Services ===== */}
        <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 items-start">
          <CategorySidebar
            activeCategoryId={provider.categoryId}
            onSelect={handleCategorySelect}
          />

          <div ref={servicesTopRef} className="flex-1 min-w-0 w-full scroll-mt-28">
            <div className="mb-6 flex justify-between items-end">
              <div>
                <h2 className="text-2xl font-extrabold" style={{ color: NAVY }}>
                  Available Services
                </h2>
                <p className="text-sm text-gray-500 mt-1">
                  Choose a service to see providers near you
                </p>
                <span
                  className="block mt-3 w-8 h-1 rounded-full"
                  style={{ background: YELLOW }}
                />
              </div>
              <span className="text-xs font-semibold text-gray-600 bg-white border border-gray-200 rounded-full px-3.5 py-1.5">
                {filteredSubcategories.length}{' '}
                {filteredSubcategories.length === 1 ? 'Item' : 'Items'}
              </span>
            </div>

            {loadingSub && (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-4 bg-white rounded-2xl p-4 border border-gray-100"
                  >
                    <div className="w-20 h-20 rounded-2xl review-shimmer flex-shrink-0"></div>
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 review-shimmer rounded w-2/3"></div>
                      <div className="h-2.5 review-shimmer rounded w-1/2"></div>
                    </div>
                    <div className="h-8 w-8 rounded-full review-shimmer"></div>
                  </div>
                ))}
              </div>
            )}

            {!loadingSub && subError && (
              <div className="text-center py-14 bg-white rounded-3xl border border-red-100 shadow-sm max-w-md mx-auto">
                <div className="w-14 h-14 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
                  <FiSearch className="text-xl" />
                </div>
                <h3 className="text-base font-bold text-red-600">Something went wrong</h3>
                <p className="text-sm text-gray-500 mt-1">{subError}</p>
              </div>
            )}

            {!loadingSub && !subError && filteredSubcategories.length === 0 && (
              <div className="text-center py-14 bg-white rounded-3xl border border-gray-100 shadow-sm max-w-md mx-auto">
                <div className="w-14 h-14 bg-[#F1EEFF] text-[#6C4DF6] rounded-full flex items-center justify-center mx-auto mb-4">
                  <FiSearch className="text-xl" />
                </div>
                <h3 className="text-base font-bold" style={{ color: NAVY }}>
                  No Services Found
                </h3>
                <p className="text-sm text-gray-500 mt-1">
                  {searchQuery
                    ? `Nothing matches "${searchQuery}"`
                    : 'No services available right now.'}
                </p>
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="mt-5 text-sm font-bold px-5 py-2 rounded-full transition hover:brightness-95"
                    style={{ background: YELLOW, color: NAVY }}
                  >
                    Clear Search
                  </button>
                )}
              </div>
            )}

            {!loadingSub && !subError && filteredSubcategories.length > 0 && (
              <>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {pagedSubcategories.map((sub, idx) => {
                  const subId = sub?.sub_category_id || sub?.id || idx;
                  const subName = sub?.sub_category_name || sub?.name || `Service ${idx + 1}`;
                  const subDesc = sub?.sort_description || sub?.description || '';
                  const subImage = pickSubImage(sub);

                  return (
                    <button
                      key={subId}
                      onClick={() => handleSubcategoryClick(sub)}
                      className="flex items-center gap-4 w-full bg-white rounded-2xl p-4 border border-gray-100 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:border-[#E8E3FF] active:translate-y-0 cursor-pointer focus:outline-none group text-left"
                    >
                      <div className="w-20 h-20 rounded-2xl overflow-hidden bg-[#F5F5FC] flex-shrink-0 flex items-center justify-center">
                        <SmartImg
                          src={subImage}
                          alt={subName}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <h3
                          className="text-[15px] font-bold truncate transition-colors group-hover:text-[#6C4DF6]"
                          style={{ color: NAVY }}
                        >
                          {subName}
                        </h3>
                        {subDesc && (
                          <p className="text-xs text-gray-500 mt-0.5 line-clamp-2 leading-snug">
                            {subDesc}
                          </p>
                        )}
                      </div>

                      <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-[#F5F5FC] text-gray-500 transition-all duration-300 group-hover:text-[#0B0B2B] group-hover:bg-[#FFC20E]">
                        <FiChevronRight className="text-base group-hover:translate-x-0.5 transition-transform" />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Pagination (same style as Browse Categories) */}
              {totalServicePages > 1 && (
                <nav
                  className="mt-6 flex items-center justify-center gap-1"
                  aria-label="Services pagination"
                >
                  <button
                    onClick={() => goToServicePage(currentServicePage - 1)}
                    disabled={currentServicePage === 1}
                    aria-label="Previous page"
                    className="h-7 w-7 flex items-center justify-center rounded-full border border-gray-200 text-gray-600 transition hover:bg-[#F5F5FC] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                  >
                    <FiChevronLeft size={14} />
                  </button>

                  {getPageNumbers(totalServicePages, currentServicePage).map((n) => (
                    <button
                      key={n}
                      onClick={() => goToServicePage(n)}
                      aria-current={n === currentServicePage ? 'page' : undefined}
                      className={`h-7 min-w-[1.75rem] px-1.5 rounded-full text-[11px] font-bold transition ${
                        n === currentServicePage
                          ? 'shadow-sm'
                          : 'border border-gray-200 text-gray-600 hover:bg-[#F5F5FC]'
                      }`}
                      style={n === currentServicePage ? { background: YELLOW, color: NAVY } : undefined}
                    >
                      {n}
                    </button>
                  ))}

                  <button
                    onClick={() => goToServicePage(currentServicePage + 1)}
                    disabled={currentServicePage === totalServicePages}
                    aria-label="Next page"
                    className="h-7 w-7 flex items-center justify-center rounded-full border border-gray-200 text-gray-600 transition hover:bg-[#F5F5FC] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                  >
                    <FiChevronRight size={14} />
                  </button>
                </nav>
              )}
              </>
            )}

            {isVendorMode && (
            <section className="mt-14 rounded-3xl bg-[#F5F5FC] p-6 md:p-8">
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <span
                    className="text-xs font-bold uppercase tracking-[0.16em]"
                    style={{ color: PURPLE }}
                  >
                    Feedback
                  </span>
                  <h2 className="text-2xl font-extrabold mt-1" style={{ color: NAVY }}>
                    Customer Reviews
                  </h2>
                  <p className="text-sm text-gray-500 mt-1">
                    Reviews from real customers who booked this service
                  </p>
                  <span
                    className="block mt-3 w-8 h-1 rounded-full"
                    style={{ background: YELLOW }}
                  />
                </div>
                {reviews.length > 0 && (
                  <div className="flex items-center gap-3 bg-white rounded-2xl border border-gray-100 shadow-sm px-4 py-2.5">
                    <span className="text-2xl font-extrabold" style={{ color: NAVY }}>
                      {avgReviewRating}
                    </span>
                    <div>
                      <div className="flex items-center gap-0.5">
                        {[...Array(5)].map((_, i) => (
                          <FiStar
                            key={i}
                            className={`text-xs ${i < Math.round(avgReviewRating) ? 'text-amber-400 fill-amber-400' : 'text-gray-200'}`}
                          />
                        ))}
                      </div>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        {reviews.length} {reviews.length === 1 ? 'Review' : 'Reviews'}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {loadingReviews && (
                <div className="grid md:grid-cols-2 gap-4">
                  {[...Array(2)].map((_, i) => (
                    <div key={i} className="bg-white rounded-2xl p-5 border border-gray-100">
                      <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-full review-shimmer flex-shrink-0"></div>
                        <div className="flex-1 space-y-2">
                          <div className="h-4 review-shimmer rounded w-1/3"></div>
                          <div className="h-3 review-shimmer rounded w-full"></div>
                          <div className="h-3 review-shimmer rounded w-2/3"></div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {!loadingReviews && reviews.length > 0 && (
                <div className="grid md:grid-cols-2 gap-4">
                  {reviews.map((review, idx) => (
                    <div
                      key={review.id || idx}
                      className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-full overflow-hidden bg-[#FFF6D6] border border-[#FBE3A0] flex-shrink-0">
                          <img
                            src={
                              review.image
                                ? `${IMAGE_BASE_URL}/${review.image.replace(/^\/+/, '')}`
                                : `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                    review.user_name || 'User',
                                  )}&background=fbbf24&color=fff`
                            }
                            alt={review.user_name}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                review.user_name || 'User',
                              )}&background=fbbf24&color=fff`;
                            }}
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-3 flex-wrap">
                            <div>
                              <h4 className="text-sm font-bold" style={{ color: NAVY }}>
                                {review.user_name || 'Anonymous'}
                              </h4>
                              <div className="flex items-center gap-1 mt-1">
                                {[...Array(5)].map((_, i) => (
                                  <FiStar
                                    key={i}
                                    className={`text-sm ${
                                      i < Number(review.rating || 0)
                                        ? 'text-amber-400 fill-amber-400'
                                        : 'text-gray-200'
                                    }`}
                                  />
                                ))}
                                <span className="text-[11px] font-semibold text-gray-500 ml-1">
                                  {review.rating || 0}.0
                                </span>
                              </div>
                            </div>

                            {review.date_time && (
                              <span className="text-[11px] text-gray-400">
                                {review.date_time}
                              </span>
                            )}
                          </div>

                          {review.review && (
                            <p className="text-sm text-gray-600 mt-3 leading-relaxed">
                              {review.review}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {!loadingReviews && reviews.length === 0 && (
                <div className="bg-white rounded-2xl p-8 border border-gray-100 shadow-sm text-center max-w-md mx-auto">
                  <div className="flex items-center justify-center gap-1 mb-3">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <FiStar key={i} className="text-amber-400 fill-amber-400 text-xl" />
                    ))}
                  </div>
                  <p className="text-base font-bold" style={{ color: NAVY }}>
                    No verified transactions yet
                  </p>
                  <p className="text-sm text-gray-500 mt-1">
                    Be the first to book and review this service
                  </p>
                </div>
              )}
            </section>
            )}
          </div>
        </div>
      </main>

      <div className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur border-t border-gray-100 shadow-[0_-4px_20px_rgba(0,0,0,0.05)] z-40">
        <div className="max-w-[1600px] mx-auto px-4 py-3 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-2 sm:divide-x divide-gray-100">
          <TrustItem
            icon={<FiShield className="text-green-500" />}
            title="Vetted & Trusted"
            subtitle="Background checked"
          />
          <TrustItem
            icon={<FiCheckCircle className="text-purple-500" />}
            title="TruAnon Verified"
            subtitle="Identity verified"
          />
          <TrustItem
            icon={<FiTruck className="text-blue-500" />}
            title="Satisfaction"
            subtitle="Quality assured"
          />
          <TrustItem
            icon={<FiLock className="text-emerald-600" />}
            title="Secure & Prepaid"
            subtitle="Cashless payments"
          />
        </div>
      </div>
    </div>
  );
}

const TrustItem = ({ icon, title, subtitle }) => (
  <div className="flex items-center justify-center gap-2.5 px-2">
    <div className="w-9 h-9 rounded-full bg-[#F5F5FC] flex items-center justify-center text-lg flex-shrink-0">
      {icon}
    </div>
    <div className="text-left min-w-0">
      <p className="text-xs font-bold leading-tight" style={{ color: NAVY }}>
        {title}
      </p>
      <p className="text-[10px] text-gray-500 leading-tight mt-0.5">{subtitle}</p>
    </div>
  </div>
);

export default SubCategoryMain;
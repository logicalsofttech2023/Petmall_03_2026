import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import {
  FiSearch,
  FiStar,
  FiShield,
  FiCheckCircle,
  FiCheck,
  FiTruck,
  FiLock,
  FiX,
  FiArrowRight,
  FiSliders,
  FiChevronLeft,
  FiChevronRight,
} from 'react-icons/fi';
import { BsGrid3X3GapFill } from 'react-icons/bs';
import { FaBroom } from 'react-icons/fa';

import { getVendors, getCategories, getStored } from '@/user/api/userApi';

import { isValidLatLng } from '@/shared/utils/location';
import useUserLocation from '@/shared/hooks/useUserLocation';
import { toSlug } from '@/user/utils/slug';
import { goToVendorServices, goToListing } from '@/user/utils/serviceFlow';
import SubCategorySidebar from '@/user/components/services/SubCategorySidebar';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const IMAGE_BASE_URL = (import.meta.env.VITE_IMAGE_BASE_URL || '').replace(/\/+$/, '');

const YELLOW = '#FFC20E';
const NAVY = '#0B0B2B';
const PLACEHOLDER_IMG = 'https://placehold.co/200x200/f3f4f6/9ca3af?text=No+Image';

const shimmerStyle = `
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

// Image path .env ke VITE_IMAGE_BASE_URL se banta hai
const getImageUrl = (img) => {
  if (!img) return '';
  if (/^(https?:|data:)/i.test(img)) return img;
  const clean = img.replace(/^\/+/, '');
  if (clean.startsWith('assets/')) return `${API_BASE_URL}/${clean}`;
  return `${IMAGE_BASE_URL}/${clean}`;
};

// SubCategoryMain wala same image fallback logic (hero image ke liye)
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
    [API_BASE_URL, IMAGE_BASE_URL].filter(Boolean).forEach((base) => {
      if (clean.startsWith('assets/')) out.push(`${base}/${clean}`);
      else {
        out.push(`${base}/assets/images/${clean}`);
        out.push(`${base}/${clean}`);
      }
    });
  });
  return [...new Set(out)];
};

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

// API pagination config
const PAGE_SIZE = 50;
const FIRST_PAGE = 1;

// UI pagination: ek page par kitne vendor cards (2/3/4 columns me barabar bante hain)
const VENDORS_PER_PAGE = 12;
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

// API response ke alag-alag key names ko ek jagah normalize karo
const categoryIdOf = (c) => String(c?.id ?? '');
const categoryNameOf = (c) => c?.category_name || c?.name || '';
const subIdOf = (s) => s?.sub_category_id || s?.id || '';
const subNameOf = (s) => s?.sub_category_name || s?.name || s?.subcategory_name || s?.scat_name || '';

function SubCategoryListing() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    categoryId: legacyCategoryId,
    subCategoryId: legacySubId,
    categorySlug,
    subCategorySlug,
  } = useParams();

  // getStored har render par naya object deta hai (JSON.parse), isliye
  // callbacks ki deps me object nahi, sirf stable string userId use karo.
  const user = getStored('user');
  const userId = String(user?.id || user?._id || localStorage.getItem('userId') || '');

  const [vendors, setVendors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('recommended');

  // Vendor cards ki pagination
  const [vendorPage, setVendorPage] = useState(1);
  const listTopRef = useRef(null);

  // direct-URL slug case me: sidebar ki subcategory API khatam hone ke baad hi vendors API chalegi
  const [subsLoaded, setSubsLoaded] = useState(false);

  // localStorage (userLocation_v2) se, location badle to apne aap update
  const userLocation = useUserLocation();

  const categoryFromState = location.state?.category;
  const subcategoryFromState = location.state?.subcategory;

  // ---- Category: state se, warna URL (slug / legacy id) se API se resolve ----
  const needsCategoryLookup = !(categoryFromState?.id && categoryFromState?.name);
  const [resolvedCategory, setResolvedCategory] = useState(null);
  const [lookupDone, setLookupDone] = useState(false);
  const categoryReady = !needsCategoryLookup || lookupDone;

  useEffect(() => {
    if (!needsCategoryLookup) return;
    let alive = true;

    (async () => {
      try {
        const res = await getCategories();
        const list = res?.result === true || res?.result === 'true' ? res?.data || [] : [];
        const found = list.find((c) =>
          legacyCategoryId
            ? categoryIdOf(c) === String(legacyCategoryId)
            : toSlug(categoryNameOf(c)) === categorySlug,
        );
        if (alive && found) {
          setResolvedCategory({ id: categoryIdOf(found), name: categoryNameOf(found) });
        }
      } catch (err) {
        console.error('❌ [SubCategoryListing] Category resolve error:', err);
      } finally {
        if (alive) setLookupDone(true);
      }
    })();

    return () => {
      alive = false;
    };
  }, [needsCategoryLookup, legacyCategoryId, categorySlug]);

  // ---- Sub-category: state se, warna fetched subcategory list me slug match karke ----
  const [resolvedSub, setResolvedSub] = useState(null);

  const activeCategoryId = categoryFromState?.id || resolvedCategory?.id || '';
  const activeSubCategoryId = subcategoryFromState?.id || legacySubId || resolvedSub?.id || '';
  const activeSubCategoryName = subcategoryFromState?.name || resolvedSub?.name || '';

  const [selectedSubCategory, setSelectedSubCategory] = useState(activeSubCategoryName || 'All');

  useEffect(() => {
    setSelectedSubCategory(activeSubCategoryName || 'All');
  }, [activeSubCategoryName]);

  const selectedCategory = useMemo(
    () => ({
      id: activeCategoryId,
      name: categoryFromState?.name || resolvedCategory?.name || '',
    }),
    [activeCategoryId, categoryFromState?.name, resolvedCategory?.name],
  );

  const displayName = activeSubCategoryName || selectedCategory.name;

  // SubCategorySidebar category_by_user_subcategory_list call karta hai aur list yahan deta hai.
  // State nahi aayi (direct URL) to sub-category slug se id resolve karo.
  const handleSubsLoaded = useCallback(
    (subs) => {
      if (!subcategoryFromState?.id && !legacySubId && subCategorySlug) {
        const match = (subs || []).find((sub) => toSlug(subNameOf(sub)) === subCategorySlug);
        setResolvedSub(match ? { id: String(subIdOf(match)), name: subNameOf(match) } : null);
      }
      setSubsLoaded(true);
    },
    [subcategoryFromState?.id, legacySubId, subCategorySlug],
  );

  // Category hi nahi mili to sidebar API nahi chalegi; vendors ko atakne se bachao
  useEffect(() => {
    if (categoryReady && !activeCategoryId) setSubsLoaded(true);
  }, [categoryReady, activeCategoryId]);

  const fetchVendors = useCallback(async () => {
    if (!activeCategoryId) {
      setVendors([]);
      setIsLoading(false);
      return;
    }

    // getVendors ko valid lat/lng chahiye. Location aane tak loading dikhao
    if (!isValidLatLng(userLocation.lat, userLocation.lng)) {
      setVendors([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const response = await getVendors({
        userid: userId,
        cat_id: activeCategoryId,
        subcategory_id: activeSubCategoryId,
        limit: PAGE_SIZE,
        page: FIRST_PAGE,
      });

      let vendorData = [];
      if (response?.result === true || response?.result === 'true') {
        vendorData = response?.data || [];
      }

      setVendors(vendorData);
    } catch (error) {
      console.error('Error fetching vendors:', error);
      setVendors([]);
    } finally {
      setIsLoading(false);
    }
  }, [activeCategoryId, activeSubCategoryId, userId, userLocation.lat, userLocation.lng]);

  // getVendors sub-category list ka wait NAHI karti (parallel chalti hai).
  // Sirf direct-URL slug case me sub-category id resolve hone tak ruko.
  const needsSubResolve = !subcategoryFromState?.id && !legacySubId && !!subCategorySlug;
  useEffect(() => {
    if (!categoryReady) return;
    if (needsSubResolve && !subsLoaded) return;
    fetchVendors();
  }, [categoryReady, needsSubResolve, subsLoaded, fetchVendors]);

  const handleVendorClick = (vendor) => {
    // Step 3: SubCategoryListing -> SubCategoryMain (vendor mode)
    goToVendorServices(navigate, selectedCategory, {
      id: vendor?.id || vendor?.vendor_id,
      name: vendor?.vendor_name || vendor?.name,
      rating: vendor?.rating,
      totalReviews: vendor?.total_reviews ?? vendor?.review_count,
      categoryId: vendor?.cat_id || vendor?.category_id || activeCategoryId,
      subCategory: vendor?.subcategory_name || selectedCategory.name,
      image: vendor?.profile_image || vendor?.image,
      experience: vendor?.experience,
      location: vendor?.shop_name || vendor?.location || vendor?.address,
      starting_price: vendor?.starting_price ?? vendor?.price,
    });
  };

  // Sidebar se sub-category chunne par: us sub-category ke vendors dikhao
  const handleSubCategorySelect = (sub) => {
    setSearchTerm('');
    goToListing(navigate, { id: activeCategoryId, name: selectedCategory.name }, sub);
  };

  const filteredAndSortedVendors = useMemo(() => {
    let result = [...vendors];

    if (searchTerm.trim() !== '') {
      const term = searchTerm.toLowerCase();
      result = result.filter(
        (v) =>
          (v.name || v.vendor_name || '').toLowerCase().includes(term) ||
          (v.shop_name || '').toLowerCase().includes(term) ||
          (v.location || v.address || '').toLowerCase().includes(term),
      );
    }

    if (selectedSubCategory !== 'All') {
      const vendorsCarrySubcategoryInfo = vendors.some(
        (v) => v.subcategory_name || v.subCategory || v.subcategory_id,
      );
      if (vendorsCarrySubcategoryInfo) {
        result = result.filter(
          (v) => (v.subcategory_name || v.subCategory || '') === selectedSubCategory,
        );
      }
    }

    const getDistance = (vendor) => {
      if (!vendor.distance) return Infinity;
      const num = parseFloat(String(vendor.distance).replace(/[^0-9.]/g, ''));
      return isNaN(num) ? Infinity : num;
    };

    const getRating = (vendor) => {
      const num = parseFloat(vendor.rating);
      return isNaN(num) ? 0 : num;
    };

    if (sortBy === 'rating') {
      result.sort((a, b) => getRating(b) - getRating(a));
    } else if (sortBy === 'distanceAsc') {
      result.sort((a, b) => getDistance(a) - getDistance(b));
    } else if (sortBy === 'distanceDesc') {
      result.sort((a, b) => getDistance(b) - getDistance(a));
    }

    return result;
  }, [vendors, searchTerm, selectedSubCategory, sortBy]);

  const resultCount = filteredAndSortedVendors.length;

  // ---- Vendor cards pagination ----
  const totalVendorPages = Math.max(1, Math.ceil(resultCount / VENDORS_PER_PAGE));
  const currentVendorPage = Math.min(vendorPage, totalVendorPages);

  const pagedVendors = useMemo(
    () =>
      filteredAndSortedVendors.slice(
        (currentVendorPage - 1) * VENDORS_PER_PAGE,
        currentVendorPage * VENDORS_PER_PAGE,
      ),
    [filteredAndSortedVendors, currentVendorPage],
  );

  // Filter / sort / category badalne par wapas page 1
  useEffect(() => {
    setVendorPage(1);
  }, [searchTerm, sortBy, selectedSubCategory, activeCategoryId, activeSubCategoryId]);

  const goToVendorPage = (n) => {
    setVendorPage(n);
    listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-[#FAFAFF] flex flex-col pb-28 font-sans">
      <style>{shimmerStyle}</style>

      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-10 py-6">
        {/* ===== Hero (SubCategoryMain jaisa) ===== */}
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
                {userLocation.city || 'Near You'} &middot; Verified Local Professionals
              </span>

              <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight capitalize text-white truncate">
                {selectedCategory.name}
              </h1>

              <p className="mt-1.5 text-xs sm:text-sm text-white/70 leading-relaxed max-w-xl line-clamp-2">
                Choose a trusted {displayName.toLowerCase() || 'service'} partner near you —
                verified, background checked, and ready to serve you.
              </p>
            </div>

            {/* Middle: search */}
            <div className="order-3 md:order-2 col-span-2 md:col-span-1 flex items-center gap-3 rounded-full bg-white px-4 py-2.5 shadow-xl w-full md:w-72 lg:w-80 ring-2 ring-transparent focus-within:ring-[#FFC20E] transition">
              <FiSearch className="text-gray-500 text-base flex-shrink-0" />
              <input
                type="text"
                placeholder={`Search ${displayName.toLowerCase() || 'professionals'}...`}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-transparent focus:outline-none text-sm text-gray-800 placeholder-gray-400"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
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
                  location.state?.image || '',
                  vendors[0]?.profile_image || vendors[0]?.image || '',
                ]}
                alt={displayName}
                className="w-full h-full object-cover"
                iconClass="text-4xl"
              />
            </div>
          </div>
        </section>

        {/* ===== Layout: left = Sub-category sidebar, right = Providers ===== */}
        <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 items-start">
          <SubCategorySidebar
            categoryId={activeCategoryId}
            userId={userId}
            activeSubCategoryId={activeSubCategoryId}
            onSelect={handleSubCategorySelect}
            onLoaded={handleSubsLoaded}
          />

          <div ref={listTopRef} className="flex-1 min-w-0 w-full scroll-mt-4">
            <div className="mb-6 flex flex-wrap justify-between items-end gap-3">
              <div>
                <h2 className="text-2xl font-extrabold" style={{ color: NAVY }}>
                  Top {displayName} Professionals
                </h2>
                <p className="text-sm text-gray-500 mt-1">
                  Choose a professional to see their services
                </p>
                <span className="block mt-3 w-8 h-1 rounded-full" style={{ background: YELLOW }} />
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-full pl-3.5 pr-1.5 py-1">
                  <FiSliders className="text-gray-400 text-sm flex-shrink-0" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    aria-label="Sort providers"
                    className="bg-transparent text-xs font-semibold text-gray-700 py-1.5 pr-2 focus:outline-none cursor-pointer"
                  >
                    <option value="recommended">Recommended</option>
                    <option value="rating">Top Rated</option>
                    <option value="distanceAsc">Distance: Near to Far</option>
                    <option value="distanceDesc">Distance: Far to Near</option>
                  </select>
                </div>
                <span className="text-xs font-semibold text-gray-600 bg-white border border-gray-200 rounded-full px-3.5 py-1.5">
                  {resultCount} {resultCount === 1 ? 'Provider' : 'Providers'}
                </span>
              </div>
            </div>

            {/* Loading skeleton */}
            {isLoading && (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className="bg-white rounded-xl border border-gray-100 overflow-hidden"
                  >
                    <div className="aspect-[16/8] review-shimmer"></div>
                    <div className="p-3 space-y-2.5">
                      <div className="h-3 review-shimmer rounded w-1/3"></div>
                      <div className="h-4 review-shimmer rounded w-2/3"></div>
                      <div className="h-7 review-shimmer rounded-full w-full"></div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Vendors grid */}
            {!isLoading && resultCount > 0 && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3">
                  {pagedVendors.map((vendor, index) => {
                    const imageSrc = getImageUrl(vendor.profile_image || vendor.image);
                    const reviewCount = vendor.total_reviews ?? vendor.review_count;

                    return (
                      <div
                        key={vendor.id || vendor.vendor_id || index}
                        onClick={() => handleVendorClick(vendor)}
                        className="group bg-white rounded-xl border border-gray-100 overflow-hidden flex flex-col cursor-pointer transition-all duration-300 shadow-sm hover:shadow-lg hover:border-[#E8E3FF] hover:-translate-y-0.5 h-full min-w-0"
                      >
                        <div className="relative w-full aspect-[16/8] flex-shrink-0 overflow-hidden bg-[#F5F5FC]">
                          <img
                            src={imageSrc || PLACEHOLDER_IMG}
                            alt={vendor.vendor_name || vendor.name}
                            className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = PLACEHOLDER_IMG;
                            }}
                          />
                          <div className="absolute top-2 left-2">
                            <span
                              className={`inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider text-white shadow-sm ${vendor.is_available !== false ? 'bg-green-600' : 'bg-gray-400'
                                }`}
                            >
                              <span className="h-1.5 w-1.5 rounded-full bg-white/90" />
                              {vendor.is_available !== false ? 'Available' : 'Busy'}
                            </span>
                          </div>
                        </div>

                        <div className="flex-1 p-3 flex flex-col gap-2 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            {vendor.subcategory_name && (
                              <span className="text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider bg-[#FFF6D6] text-[#8A6100] border border-[#FBE3A0]">
                                {vendor.subcategory_name}
                              </span>
                            )}
                            {vendor.rating != null && vendor.rating !== '' && (
                              <div className="flex items-center gap-1 text-xs font-bold text-gray-800">
                                <FiStar className="h-3.5 w-3.5 text-amber-400 fill-amber-400" />
                                <span>{vendor.rating}</span>
                                {reviewCount != null && (
                                  <span className="font-medium text-gray-400 text-[11px]">
                                    ({reviewCount})
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          <h3
                            className="text-base font-bold tracking-tight flex items-center gap-1.5 transition-colors group-hover:text-[#6C4DF6] min-w-0"
                            style={{ color: NAVY }}
                          >
                            <span className="truncate">{vendor.shop_name || vendor.shop_name}</span>
                            {vendor.is_verified && (
                              <FiCheckCircle className="h-4 w-4 flex-shrink-0 text-emerald-600" />
                            )}
                          </h3>

                          <div className="mt-auto pt-2.5 border-t border-gray-100 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="relative flex h-6 w-6 flex-shrink-0 items-center justify-center text-green-500">
                                <FiShield className="h-6 w-6" strokeWidth={1.5} />
                                <FiCheck className="absolute h-3 w-3" strokeWidth={2.5} />
                              </span>
                              <span className="truncate text-xs font-medium text-gray-600">
                                TruAnon Verified
                              </span>
                            </div>
                            <div
                              className="px-3 py-1.5 rounded-full text-xs font-bold transition-all duration-200 group-hover:brightness-95 active:scale-95 flex items-center gap-1 shrink-0 whitespace-nowrap cursor-pointer shadow-sm"
                              style={{ background: YELLOW, color: NAVY }}
                            >
                              View Services
                              <FiArrowRight className="h-3.5 w-3.5 transform transition-transform group-hover:translate-x-0.5" />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Vendors pagination */}
                {totalVendorPages > 1 && (
                  <nav
                    className="mt-6 flex items-center justify-center gap-1.5"
                    aria-label="Providers pagination"
                  >
                    <button
                      onClick={() => goToVendorPage(Math.max(1, currentVendorPage - 1))}
                      disabled={currentVendorPage === 1}
                      aria-label="Previous page"
                      className="h-8 w-8 flex items-center justify-center rounded-full border border-gray-200 bg-white text-gray-600 transition hover:bg-[#F5F5FC] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white"
                    >
                      <FiChevronLeft size={16} />
                    </button>

                    {getPageNumbers(totalVendorPages, currentVendorPage).map((n) => (
                      <button
                        key={n}
                        onClick={() => goToVendorPage(n)}
                        aria-current={n === currentVendorPage ? 'page' : undefined}
                        className={`h-8 min-w-[2rem] px-2 rounded-full text-xs font-bold transition ${n === currentVendorPage
                            ? 'shadow-sm'
                            : 'border border-gray-200 bg-white text-gray-600 hover:bg-[#F5F5FC]'
                          }`}
                        style={
                          n === currentVendorPage ? { background: YELLOW, color: NAVY } : undefined
                        }
                      >
                        {n}
                      </button>
                    ))}

                    <button
                      onClick={() =>
                        goToVendorPage(Math.min(totalVendorPages, currentVendorPage + 1))
                      }
                      disabled={currentVendorPage === totalVendorPages}
                      aria-label="Next page"
                      className="h-8 w-8 flex items-center justify-center rounded-full border border-gray-200 bg-white text-gray-600 transition hover:bg-[#F5F5FC] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white"
                    >
                      <FiChevronRight size={16} />
                    </button>
                  </nav>
                )}
              </>
            )}

            {/* Empty state */}
            {!isLoading && resultCount === 0 && (
              <div className="text-center py-14 bg-white rounded-3xl border border-gray-100 shadow-sm max-w-md mx-auto">
                <div className="w-14 h-14 bg-[#F1EEFF] text-[#6C4DF6] rounded-full flex items-center justify-center mx-auto mb-4">
                  <FiSearch className="text-xl" />
                </div>
                <h3 className="text-base font-bold" style={{ color: NAVY }}>
                  No Professionals Found
                </h3>
                <p className="text-sm text-gray-500 mt-1">
                  {searchTerm
                    ? `Nothing matches "${searchTerm}"`
                    : 'No professionals available near you right now.'}
                </p>
                <button
                  onClick={() => {
                    setSearchTerm('');
                    setSelectedSubCategory('All');
                    setSortBy('recommended');
                  }}
                  className="mt-5 text-sm font-bold px-5 py-2 rounded-full transition hover:brightness-95 active:scale-95 cursor-pointer"
                  style={{ background: YELLOW, color: NAVY }}
                >
                  Reset Filters
                </button>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* ===== Fixed bottom trust bar (SubCategoryMain jaisa) ===== */}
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

export default SubCategoryListing; 
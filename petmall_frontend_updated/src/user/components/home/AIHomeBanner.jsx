import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdChevronLeft, MdChevronRight } from 'react-icons/md';
import { HiOutlineArrowRight } from 'react-icons/hi';
import { IoSend } from 'react-icons/io5';
import { ShieldCheck, Zap, Star } from 'lucide-react';
import bee from '@/assets/images/bee.jpeg';
import { getHomeSlider, getHomeContent, get_ai_text } from '@/user/api/userApi';
import { isLoggedIn } from '@/shared/utils/auth';
import { goToProvider } from '@/user/utils/serviceFlow';

// ============================================================================
// AIHomeBanner.jsx
// Reference: plain full-width banner (no card/shell)
//   - Mobile (<=480px): white bg + bold black centered text, no image
//   - Desktop/tablet: full-width banner image (object-cover), fixed height
// ============================================================================

const YELLOW = '#FFC20E';
const GOLD = '#D99A00';
const NAVY = '#0B0B2B';
const API_URL = import.meta.env.VITE_API_BASE_URL;

const isOk = (res) => res?.result === true || res?.result === 'true';
const FALLBACK_ICONS = [ShieldCheck, Zap, Star];

// Reference jaisa height logic
const getBannerHeight = () => {
  if (typeof window === 'undefined') return '660px';
  const width = window.innerWidth;
  if (width <= 480) return 'auto';
  if (width <= 768) return '300px';
  return '660px';
};

const getImageUrl = (imagePath) => {
  if (!imagePath) return '';
  if (imagePath.startsWith('http')) return imagePath;
  if (imagePath.startsWith('/')) return `${API_URL}${imagePath}`;
  return `${API_URL}/assets/images/${imagePath}`;
};

// ----------------------------------------------------------------------------
// HeroSlider: plain full-width banner (no card, no shell)
// ----------------------------------------------------------------------------
const HeroSlider = ({
  slides: slidesProp,
  autoPlayInterval = 5000,
  onCtaClick,
  isLoading: isLoadingProp,
  overlay,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isHovering, setIsHovering] = useState(false);
  const [internalSlides, setInternalSlides] = useState([]);
  const [isInternalLoading, setIsInternalLoading] = useState(true);

  const [bannerHeight] = useState(getBannerHeight);


  const touchStartX = useRef(0);
  const touchEndX = useRef(0);

  const slides = slidesProp && slidesProp.length > 0 ? slidesProp : internalSlides;
  const isLoading = isLoadingProp !== undefined ? isLoadingProp : isInternalLoading;

  

  useEffect(() => {
    if (slidesProp && slidesProp.length > 0) {
      setIsInternalLoading(false);
      return;
    }

    const fetchSlides = async () => {
      try {
        const response = await getHomeSlider();

        if (response?.result === true || response?.result === 'true') {
          const sliderData = response?.data || [];

          const formattedSliders = sliderData.map((slide, index) => {
            const imagePath =
              slide.image || slide.image_url || slide.img || slide.url || slide.slider_image || '';
            const fullImageUrl = imagePath ? getImageUrl(imagePath) : '';

            return {
              ...slide,
              id: slide.id || index + 1,
              image: fullImageUrl,
              title: slide.title || slide.name || '',
              description: slide.description || slide.desc || '',
            };
          });

          setInternalSlides(formattedSliders);
        }
      } catch (error) {
        console.error('❌ Banner fetch error:', error);
      } finally {
        setIsInternalLoading(false);
      }
    };

    fetchSlides();
  }, [slidesProp]);

  useEffect(() => {
    if (isHovering || isLoading || slides.length <= 1) return;

    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % slides.length);
    }, autoPlayInterval);

    return () => clearInterval(interval);
  }, [isHovering, isLoading, slides.length, autoPlayInterval]);

  useEffect(() => {
    setCurrentIndex(0);
  }, [slides.length]);

  const handleNext = useCallback(() => {
    if (slides.length === 0) return;
    setCurrentIndex((prev) => (prev + 1) % slides.length);
  }, [slides.length]);

  const handlePrev = useCallback(() => {
    if (slides.length === 0) return;
    setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }, [slides.length]);

  const handleDotClick = (index) => {
    setCurrentIndex(index);
  };

  const handleTouchStart = (e) => {
    touchStartX.current = e.targetTouches[0].clientX;
  };

  const handleTouchMove = (e) => {
    touchEndX.current = e.targetTouches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (!touchStartX.current || !touchEndX.current) return;
    const diffX = touchStartX.current - touchEndX.current;

    if (diffX > 50) handleNext();
    else if (diffX < -50) handlePrev();

    touchStartX.current = 0;
    touchEndX.current = 0;
  };



  // ===== LOADING (desktop/tablet) =====
  if (isLoading) {
    return (
      <div
        className="relative w-full overflow-hidden bg-gray-200 animate-pulse"
        style={{ height: bannerHeight }}
      />
    );
  }

  // ===== EMPTY (desktop/tablet) =====
  if (!slides || slides.length === 0) {
    return (
      <div className="relative w-full overflow-hidden" style={{ height: bannerHeight }}>
        {overlay && <div className="relative z-10 pointer-events-none">{overlay}</div>}
      </div>
    );
  }

  // ===== DESKTOP/TABLET: full-width banner, no card =====
// ===== DESKTOP/TABLET: full-width banner, no card =====
return (
  <div
className="relative overflow-hidden group cursor-pointer w-screen left-1/2 -translate-x-1/2 -mt-1 sm:-mt-2 md:-mt-3 lg:-mt-4"  style={{ height: bannerHeight}}
    onClick={() => onCtaClick && slides[currentIndex] && onCtaClick(slides[currentIndex])}
    onMouseEnter={() => setIsHovering(true)}
    onMouseLeave={() => setIsHovering(false)}
    onTouchStart={handleTouchStart}
    onTouchMove={handleTouchMove}
    onTouchEnd={handleTouchEnd}
  >
    <div
      className="flex h-full w-full transition-transform duration-700 ease-out"
      style={{ transform: `translateX(-${currentIndex * 100}%)` }}
    >
      {slides.map((slide, index) => {
        const imageUrl = slide.image || slide.image_url || slide.img || slide.url || '';

        return (
          <div
            key={slide.id || slide._id || index}
            className="w-full h-full flex-shrink-0 relative overflow-hidden"
          >
            {/* ===== IMAGE: full width + fixed height, object-cover ===== */}
            {imageUrl && (
              <img
                src={imageUrl}
                alt={slide.title || slide.name || ''}
                style={{
                  width: '100%',
                  height: bannerHeight,
                  objectFit: 'cover',
                  display: 'block',
                  cursor: onCtaClick ? 'pointer' : 'default',
                }}
                onError={(e) => {
                  console.error(`❌ Image failed: ${imageUrl}`);
                  e.currentTarget.style.display = 'none';
                }}
              />
            )}

            {/* ===== Halka premium shade ===== */}
            <div className="absolute inset-0 bg-gradient-to-r from-black/35 via-black/15 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent pointer-events-none" />

            {/* ===== TEXT: left side overlay ===== */}
            <div className="absolute inset-y-0 left-0 z-10 flex flex-col items-start justify-center text-left p-5 sm:p-6 md:p-10 lg:p-12 w-full max-w-[92%] md:max-w-[52%] lg:max-w-[50%]">
              {slide.badge && (
                <span className="inline-flex items-center gap-2 bg-white/80 backdrop-blur border border-[#FBE3A0] rounded-full px-3 py-1.5 text-xs font-semibold text-gray-800 mb-4 shadow-sm">
                  <span className="h-2 w-2 rounded-full" style={{ background: YELLOW }} />
                  {slide.badge}
                </span>
              )}

          

              {slide.highlight && (
                <p
                  className="mt-3 text-xl sm:text-2xl font-bold bg-clip-text text-transparent drop-shadow-[0_2px_8px_rgba(0,0,0,0.35)]"
                  style={{ backgroundImage: `linear-gradient(90deg, ${GOLD}, ${YELLOW})` }}
                >
                  {slide.highlight}
                </p>
              )}

              {slide.description && (
                <p className="mt-4 text-sm sm:text-base md:text-lg text-white/90 max-w-full md:max-w-[95%] line-clamp-3 drop-shadow-[0_1px_6px_rgba(0,0,0,0.35)]">
                  {slide.description}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>

    {/* ===== Arrows + dots ===== */}
    {slides.length > 1 && (
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute top-4 right-4 md:top-6 md:right-6 z-20 flex items-center gap-2 rounded-full bg-white/70 backdrop-blur-xl border border-white/70 px-2 py-1.5 shadow-[0_10px_30px_-10px_rgba(11,11,43,0.35)]">
        <button
          onClick={handlePrev}
          aria-label="Previous"
          className="w-7 h-7 rounded-full flex items-center justify-center text-gray-700 hover:bg-white cursor-pointer transition-colors"
        >
          <MdChevronLeft className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-1.5">
          {slides.map((_, index) => (
            <button
              key={index}
              onClick={() => handleDotClick(index)}
              aria-label={`Slide ${index + 1}`}
              className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                currentIndex === index ? 'w-6' : 'w-2 bg-gray-300 hover:bg-gray-400'
              }`}
              style={
                currentIndex === index
                  ? { background: `linear-gradient(90deg, ${YELLOW}, ${GOLD})` }
                  : undefined
              }
            />
          ))}
        </div>
        <button
          onClick={handleNext}
          aria-label="Next"
          className="w-7 h-7 rounded-full flex items-center justify-center text-gray-700 hover:bg-white cursor-pointer transition-colors"
        >
          <MdChevronRight className="w-5 h-5" />
        </button>
      </div>
    )}

    {overlay && <div className="absolute inset-0 z-10 pointer-events-none">{overlay}</div>}
  </div>
);
};

// ----------------------------------------------------------------------------
// AI section (unchanged)
// ----------------------------------------------------------------------------
const aiBannerShimmerStyle = `
  @keyframes aiBannerShimmer {
    0% { background-position: -200% 0; }
    100% { background-position: 200% 0; }
  }
  .ai-banner-shimmer {
    background: linear-gradient(90deg, #e5e7eb 0%, #f3f4f6 50%, #e5e7eb 100%);
    background-size: 200% 100%;
    animation: aiBannerShimmer 1.5s infinite linear;
  }
  .ai-banner-shimmer-light {
    background: linear-gradient(90deg, #ece8ff 0%, #f6f4ff 50%, #ece8ff 100%);
    background-size: 200% 100%;
    animation: aiBannerShimmer 1.5s infinite linear;
  }
  @keyframes beeFloat { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-4px)} }
  .animate-bee-float { animation: beeFloat 2.5s ease-in-out infinite; }
`;

const PURPLE = '#6C4DF6';

const SparkleIcon = ({ className = 'w-4 h-4 text-indigo-400' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z" />
  </svg>
);

const IMAGE_BASE_URL = import.meta.env.VITE_API_BASE_URL;

function AiAssistantSection() {
  const [currentPlaceholder, setCurrentPlaceholder] = useState(0);
  const [fade, setFade] = useState(true);

  const [placeholders, setPlaceholders] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [isAiLoading, setIsAiLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const fetchAiText = async () => {
      setIsAiLoading(true);
      try {
        const res = await get_ai_text();
        if (!isMounted) return;

        if (res?.result && Array.isArray(res.data)) {
          const items = res.data;

          const placeholderTexts = items.map(
            (it) => it.title.replace(/^Hey Pollen,?\s*/i, '').replace(/\.$/, '') + '...',
          );
          setPlaceholders(placeholderTexts);

          const mappedSuggestions = items.map((it) => ({
            key: it.id,
            text: it.title,
            icon: (
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl overflow-hidden bg-[#F1EEFF]">
                <img
                  src={`${IMAGE_BASE_URL}/assets/images/${it.image}`}
                  alt={it.title}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>
            ),
          }));
          setSuggestions(mappedSuggestions);
        }
      } catch (err) {
        console.error('❌ AI Text API error:', err);
      } finally {
        if (isMounted) setIsAiLoading(false);
      }
    };

    fetchAiText();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!placeholders.length) return;

    const interval = setInterval(() => {
      setFade(false);
      setTimeout(() => {
        setCurrentPlaceholder((prev) => (prev + 1) % placeholders.length);
        setFade(true);
      }, 3000);
    }, 3800);
    return () => clearInterval(interval);
  }, [placeholders]);

  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#F1EEFF] to-[#F7F5FF] border border-[#E8E3FF] p-5 md:p-8">
      <style>{aiBannerShimmerStyle}</style>

      <SparkleIcon className="absolute top-5 right-1/3 w-3 h-3 text-indigo-300/70" />
      <SparkleIcon className="absolute bottom-24 left-1/2 w-3.5 h-3.5 text-indigo-300/60" />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-center">
        <div className="flex items-center gap-5">
          <div className="relative flex-shrink-0">
            <div className="flex h-24 w-24 md:h-28 md:w-28 items-center justify-center rounded-[36px] bg-white/70 shadow-inner animate-bee-float">
              <img
                src={bee}
                alt="Pollen"
                className="h-20 w-20 md:h-24 md:w-24 rounded-[28px] object-cover"
              />
            </div>
            <span
              className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white text-xs font-bold text-white"
              style={{ background: PURPLE }}
            >
              AI
            </span>
          </div>

          <div>
            <h2 className="text-2xl md:text-3xl font-extrabold leading-tight text-[#0B0B2B]">
              Meet <span style={{ color: PURPLE }}>Pollen</span> – Your AI Service Assistant
            </h2>
            <p className="mt-2 text-sm text-gray-600 max-w-[380px] leading-relaxed">
              Tell us what you need, and Pollen will help you find the right service, compare
              options and get you started — fast.
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-3 md:p-4 shadow-sm">
          <button
            // onClick={() => navigate('/dashboard/ai-assistant')}
            className="group flex w-full items-center gap-3 rounded-xl border border-[#E8E3FF] bg-[#FAF9FF] px-3 py-2.5 text-left transition-all duration-300 hover:border-indigo-300 hover:bg-white active:scale-[0.99]"
          >
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              className="h-6 w-6 flex-shrink-0"
              style={{ color: PURPLE }}
            >
              <path d="M10 3L12 9L18 11L12 13L10 19L8 13L2 11L8 9L10 3Z" />
              <path d="M19 3L19.8 5.2L22 6L19.8 6.8L19 9L18.2 6.8L16 6L18.2 5.2L19 3Z" />
            </svg>

            <span className="flex-1 min-w-0">
              {isAiLoading ? (
                <span className="inline-block h-3 w-48 rounded-md ai-banner-shimmer" />
              ) : (
                <span
                  className={`block truncate text-sm text-gray-500 transition-all duration-300 ${
                    fade ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-1'
                  }`}
                >
                  {placeholders.length
                    ? `Ask Pollen to ${placeholders[currentPlaceholder]}`
                    : 'Ask Pollen anything...'}
                </span>
              )}
            </span>

            <span
              className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full text-white transition-transform group-hover:scale-105"
              style={{ background: PURPLE }}
            >
              <IoSend className="text-sm" />
            </span>
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {isAiLoading
          ? [...Array(4)].map((_, i) => (
              <div key={i} className="flex items-center gap-4 rounded-xl bg-white p-4 shadow-sm">
                <div className="h-14 w-14 flex-shrink-0 rounded-2xl ai-banner-shimmer-light" />
                <div className="h-3 flex-1 rounded-md ai-banner-shimmer-light" />
              </div>
            ))
          : suggestions.map((item) => (
              <button
                key={item.key}
                // onClick={() => handlePromptClick(item.key, item.text)}
                className="group flex items-center gap-4 rounded-xl bg-white p-4 text-left shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 cursor-pointer"
              >
                <div className="flex-shrink-0 transition-transform duration-500 group-hover:rotate-3">
                  {item.icon}
                </div>
                <span className="flex-1 text-sm leading-snug text-gray-700 group-hover:text-indigo-950 transition-colors">
                  {item.text}
                </span>
                <HiOutlineArrowRight
                  className="flex-shrink-0 text-base transition-transform group-hover:translate-x-0.5"
                  style={{ color: PURPLE }}
                />
              </button>
            ))}
      </div>
    </section>
  );
}

const getAssetUrl = (path) => {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  if (path.startsWith('/')) return `${API_URL}${path}`;
  return `${API_URL}/assets/images/${path}`;
};

function ApiIcon({ src, alt = '', size = 16, FallbackIcon = ShieldCheck }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <FallbackIcon size={size} style={{ color: GOLD }} />;
  return (
    <img
      src={getAssetUrl(src)}
      alt={alt}
      style={{ width: size, height: size }}
      className="object-contain"
      onError={() => setFailed(true)}
    />
  );
}

// ----------------------------------------------------------------------------
// Default export
// ----------------------------------------------------------------------------
export default function AIHomeBanner() {
  const navigate = useNavigate();
const isAuthenticated = isLoggedIn();
  const [content, setContent] = useState(null);

  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const res = await getHomeContent();
        if (isMounted) setContent(isOk(res) ? res?.data || null : null);
      } catch (err) {
        console.error('❌ Home content error:', err);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  const hero = content?.hero || {};
  const trustItems = content?.trust_items || [];
  const steps = content?.steps || [];

  // Slider click -> /:categorySlug/:vendorId (ProviderServicesPage), same as goToProvider flow
  const handleCtaClick = (slide) => {
    if (!isAuthenticated) {
      navigate('/auth/login');
      return;
    }

    const vendorId = slide?.VendorId;
    if (!vendorId) return; // vendor id ke bina provider page nahi khul sakta

    goToProvider(
      navigate,
      {
        id: String(vendorId),
        categoryId: String(slide?.categoryId || ''),
        categoryName: slide?.CategoryName || '',
        subCategory: slide?.CategoryName || '',
        image: slide?.shopImage || '',
      },
      {
        id: String(slide?.subCategoryId || ''),
        name: slide?.subCategoryName || '',
      },
    );
  };

  return (
    <>
      <HeroSlider
        onCtaClick={handleCtaClick}
        overlay={
          <>
            <div className="absolute left-5 right-5 sm:left-6 sm:right-6 md:left-10 lg:left-12 bottom-5 sm:bottom-6 md:right-auto md:w-[58%] lg:w-[55%] pointer-events-auto">
              {hero.badge && (
                <span className="inline-flex items-center gap-2 bg-white/80 backdrop-blur border border-[#FBE3A0] rounded-full px-3 py-1.5 text-xs font-semibold text-gray-800 shadow-sm">
                  <ShieldCheck size={14} style={{ color: GOLD }} /> {hero.badge}
                </span>
              )}
              {hero.title && (
                <h1
                  className="mt-4 md:mt-5 text-3xl md:text-4xl lg:text-5xl font-extrabold leading-[1.05] tracking-tight"
                  style={{ color: NAVY }}
                >
                  {hero.title}
                </h1>
              )}
              {hero.description && (
                <p className="mt-4 md:mt-5 text-base md:text-lg text-gray-600 max-w-full md:max-w-[90%]">
                  {hero.description}
                </p>
              )}
              {trustItems.length > 0 && (
                <div className="mt-5 md:mt-6 flex flex-wrap gap-x-5 gap-y-3">
                  {trustItems.map((item, i) => (
                    <div
                      key={item.id ?? i}
                      className="flex items-center gap-2 text-xs font-medium text-gray-700"
                    >
                      <span className="w-9 h-9 rounded-full bg-white/90 border border-[#EADFC2] shadow-sm flex items-center justify-center">
                        <ApiIcon
                          src={item.icon || item.image}
                          alt={item.title}
                          FallbackIcon={FALLBACK_ICONS[i % FALLBACK_ICONS.length]}
                        />
                      </span>
                      {item.title}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {steps.length > 0 && (
              <div className="hidden md:block absolute right-6 lg:right-8 bottom-6 w-[34%] min-w-[300px] max-w-[420px] bg-white/80 backdrop-blur-xl border border-white/70 rounded-2xl px-6 py-4 shadow-[0_20px_50px_-15px_rgba(11,11,43,0.35)] pointer-events-auto">
                <div className="flex items-center">
                  {steps.map((s, i) => (
                    <div key={s.id ?? i} className="flex items-center flex-1 last:flex-none">
                      <span
                        className="w-6 h-6 rounded-full text-[10px] font-bold flex items-center justify-center flex-shrink-0 shadow-sm"
                        style={
                          i === 0
                            ? { background: `linear-gradient(135deg, ${YELLOW}, ${GOLD})`, color: NAVY }
                            : { background: '#E5E7EB', color: '#4B5563' }
                        }
                      >
                        {i + 1}
                      </span>
                      {i < steps.length - 1 && (
                        <span className="flex-1 h-px bg-gradient-to-r from-[#EADFC2] to-gray-200 mx-2" />
                      )}
                    </div>
                  ))}
                </div>
                <div className="flex justify-between gap-2 mt-2 text-[11px]">
                  {steps.map((s, i) => (
                    <span
                      key={s.id ?? i}
                      className={i === 0 ? 'font-semibold text-gray-900' : 'text-gray-500'}
                    >
                      {s.title}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </>
        }
      />

      <AiAssistantSection />
    </>
  );
}
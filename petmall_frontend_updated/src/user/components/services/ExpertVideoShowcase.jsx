import { useState, useEffect, useMemo } from 'react';
import {
  FiPlay,
  FiVideo,
  FiImage,
  FiGrid,
  FiChevronRight,
  FiChevronLeft,
} from 'react-icons/fi';
import { IMAGE_BASE_URL, VIDEO_BASE_URL, get_expert_videos } from '@/user/api/userApi';
import { getUserId } from '@/shared/utils/auth';

// Props:
//   vendor         : { id, name, image, categoryName }
//   renderServices : (compact: boolean) => ReactNode
//                    - media hai to right panel me compact=true ke saath render hota hai
//                    - media nahi hai to full width me compact=false ke saath render hota hai
//
// API se video aur image dono type aa sakte hain:
//   { type: 'video', video: 'x.mp4', image: '' }
//   { type: 'image', image: 'x.jpg', video: '' }

const NAVY = '#0B0B2B';
const YELLOW = '#FFC20E';

const shimmerStyle = `
  @keyframes evShimmer {
    0% { background-position: -200% 0; }
    100% { background-position: 200% 0; }
  }
  .ev-shimmer {
    background: linear-gradient(90deg, #1B1659 0%, #2a2380 50%, #1B1659 100%);
    background-size: 200% 100%;
    animation: evShimmer 1.5s infinite linear;
  }
  .ev-noscroll::-webkit-scrollbar { height: 4px; }
  .ev-noscroll::-webkit-scrollbar-thumb { background: #E3DEFA; border-radius: 9999px; }
  .ev-vscroll::-webkit-scrollbar { width: 4px; }
  .ev-vscroll::-webkit-scrollbar-thumb { background: #E3DEFA; border-radius: 9999px; }
`;

// base + file, exactly one "/" between them (.env bases already end with "/")
const joinUrl = (base, file) => {
  if (!file || typeof file !== 'string') return '';
  if (/^(https?:|data:|blob:)/i.test(file)) return file;
  return `${String(base || '').replace(/\/+$/, '')}/${file.replace(/^\/+/, '')}`;
};

// Videos live in /assets/videos/, images in /assets/images/
const toImageUrl = (file) => joinUrl(IMAGE_BASE_URL, file);
const toVideoUrl = (file) => joinUrl(VIDEO_BASE_URL, file);

// Raw API item -> common shape. API `type` ("video" | "image") decides the path.
const normalizeMedia = (v, i) => {
  const videoFile = v?.video || v?.video_url || v?.url || v?.file || '';
  const imageFile = v?.image || v?.thumbnail || v?.poster || '';
  const apiType = String(v?.type || '').toLowerCase();
  const type = apiType === 'video' || apiType === 'image' ? apiType : videoFile ? 'video' : 'image';
  const videoUrl = type === 'video' ? toVideoUrl(videoFile) : '';
  const imageUrl = toImageUrl(imageFile);
  return {
    id: v?.id ?? i,
    type,
    src: type === 'video' ? videoUrl : imageUrl,
    thumb: type === 'video' ? imageUrl : '',
    title: v?.title || v?.name || v?.video_title || '',
    desc: v?.description || v?.desc || v?.sort_description || '',
  };
};

// Image na ho / load na ho to gradient fallback
function Cover({ src, alt = '', className = '' }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div
        className={`absolute inset-0 bg-gradient-to-br from-[#1B1659] via-[#3B2A9E] to-[#0B0B2B] ${className}`}
      />
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className={`absolute inset-0 w-full h-full object-cover ${className}`}
      onError={() => setFailed(true)}
    />
  );
}

// Thumbnail: image ho to image, video ho to poster ya video ka first frame
function Thumb({ item, fallback }) {
  if (item.type === 'image') return <Cover key={item.src} src={item.src} alt="" />;
  if (item.thumb || fallback)
    return <Cover key={item.thumb || fallback} src={item.thumb || fallback} alt="" />;
  return (
    <>
      <div className="absolute inset-0 bg-gradient-to-br from-[#1B1659] via-[#3B2A9E] to-[#0B0B2B]" />
      <video
        src={`${item.src}#t=0.5`}
        preload="metadata"
        muted
        playsInline
        className="absolute inset-0 w-full h-full object-cover"
      />
    </>
  );
}

export default function ExpertVideoShowcase({ vendor, renderServices }) {
  const vendorId = vendor?.id;

  const [media, setMedia] = useState([]);
  const [loading, setLoading] = useState(!!vendorId);
  const [tab, setTab] = useState('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!vendorId) {
      setLoading(false);
      return;
    }
    let isMounted = true;

    const fetchMedia = async () => {
      setLoading(true);
      try {
        const res = await get_expert_videos({ userid: getUserId(), vendor_id: vendorId });
        if (!isMounted) return;

        if (res?.result === true || res?.result === 'true') {
          let list = [];
          if (Array.isArray(res?.data)) list = res.data;
          else if (Array.isArray(res?.videos)) list = res.videos;
          else if (Array.isArray(res?.expert_videos)) list = res.expert_videos;

          setMedia(
            list
              .filter((v) => v?.status === undefined || Number(v.status) === 1)
              .map(normalizeMedia)
              .filter((m) => m.src),
          );
        } else {
          setMedia([]);
        }
        setTab('all');
        setActiveIndex(0);
        setPlaying(false);
      } catch (err) {
        console.error('❌ Expert media fetch error:', err);
        if (isMounted) setMedia([]);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchMedia();
    return () => {
      isMounted = false;
    };
  }, [vendorId]);

  const videoCount = useMemo(() => media.filter((m) => m.type === 'video').length, [media]);
  const imageCount = media.length - videoCount;

  const list = useMemo(
    () => (tab === 'all' ? media : media.filter((m) => m.type === tab)),
    [media, tab],
  );

  // Media bilkul nahi hai -> showcase hide, services full width me
  if (!loading && media.length === 0) {
    return renderServices ? <div className="mb-10">{renderServices(false)}</div> : null;
  }

  const safeIndex = Math.min(activeIndex, Math.max(0, list.length - 1));
  const active = list[safeIndex] || null;
  const vendorImage =
    vendor?.image && !/placehold\.co/i.test(vendor.image) ? toImageUrl(vendor.image) : '';

  const labelFor = (m, idx) => {
    if (m?.title) return m.title;
    const sameType = list.slice(0, idx + 1).filter((x) => x.type === m.type).length;
    return m.type === 'video' ? `Video ${sameType}` : `Photo ${sameType}`;
  };

  const activeTitle = active ? labelFor(active, safeIndex) : '';

  const select = (i) => {
    setActiveIndex(i);
    setPlaying(list[i]?.type === 'video');
  };

  const go = (dir) => {
    if (list.length < 2) return;
    select((safeIndex + dir + list.length) % list.length);
  };

  const changeTab = (key) => {
    setTab(key);
    setActiveIndex(0);
    setPlaying(false);
  };

  const tabs = [
    { key: 'all', label: 'All', count: media.length, icon: <FiGrid /> },
    { key: 'video', label: 'Videos', count: videoCount, icon: <FiVideo /> },
    { key: 'image', label: 'Photos', count: imageCount, icon: <FiImage /> },
  ];

  const emptyLabel = tab === 'video' ? 'No videos yet' : tab === 'image' ? 'No photos yet' : 'Nothing to show';

  return (
    <section className="mb-10 rounded-[28px] bg-white border border-[#EEEAFB] shadow-[0_24px_60px_-24px_rgba(108,77,246,0.30)] p-4 sm:p-5 lg:p-6">
      <style>{shimmerStyle}</style>

      {/* Section header */}
      <div className="mb-5">
       
    
        

        {/* Tabs: All / Videos / Photos */}
        <div className="mt-4 inline-flex max-w-full overflow-x-auto rounded-full bg-[#F5F5FC] border border-[#EEEAFB] p-1">
          {tabs.map((t) => {
            const on = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => changeTab(t.key)}
                disabled={loading}
                aria-pressed={on}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold transition ${
                  on ? 'shadow-sm' : 'text-gray-500 hover:text-gray-800'
                }`}
                style={on ? { background: YELLOW, color: NAVY } : undefined}
              >
                <span className="text-sm">{t.icon}</span>
                {t.label}
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none ${
                    on ? 'bg-[#0B0B2B]/10' : 'bg-white text-gray-500'
                  }`}
                >
                  {loading ? '–' : t.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] gap-5 lg:gap-6">
        {/* ===== Left: Stage + thumbnail strip ===== */}
        <div className="min-w-0">
          {/* Stage */}
          <div className="relative aspect-video rounded-2xl overflow-hidden bg-[#0B0B2B] shadow-xl ring-1 ring-black/5">
            {loading ? (
              <div className="absolute inset-0 ev-shimmer" />
            ) : !active ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/70">
                {tab === 'image' ? <FiImage className="text-3xl" /> : <FiVideo className="text-3xl" />}
                <span className="text-sm font-semibold">{emptyLabel}</span>
              </div>
            ) : active.type === 'video' && playing ? (
              <video
                key={active.src}
                className="absolute inset-0 w-full h-full object-contain bg-black"
                controls
                autoPlay
                playsInline
                poster={active.thumb || undefined}
              >
                <source src={active.src} type="video/mp4" />
                Your browser does not support the video tag.
              </video>
            ) : active.type === 'video' ? (
              <button
                type="button"
                onClick={() => setPlaying(true)}
                aria-label={`Play ${activeTitle}`}
                className="group absolute inset-0 w-full h-full text-left focus:outline-none"
              >
                <Thumb item={active} fallback={vendorImage} />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B2B]/85 via-[#0B0B2B]/20 to-[#0B0B2B]/30" />

                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="relative flex h-20 w-20 items-center justify-center">
                    <span className="absolute inline-flex h-full w-full rounded-full bg-[#FFC20E] opacity-40 animate-ping" />
                    <span
                      className="relative flex h-20 w-20 items-center justify-center rounded-full shadow-[0_0_0_10px_rgba(255,194,14,0.25)] transition-transform duration-300 group-hover:scale-110"
                      style={{ background: YELLOW, color: NAVY }}
                    >
                      <FiPlay className="text-3xl ml-1" />
                    </span>
                  </span>
                </span>

                <span className="absolute bottom-0 left-0 right-0 p-4 sm:p-5">
                  <span className="block text-base sm:text-lg font-bold text-white line-clamp-1">
                    {activeTitle}
                  </span>
                  <span className="block mt-0.5 text-xs text-white/70">Tap to watch</span>
                </span>
              </button>
            ) : (
              <>
                {/* Image: blurred backdrop + full image (kata nahi) */}
                <img
                  src={active.src}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-60"
                />
                <img
                  key={active.src}
                  src={active.src}
                  alt={activeTitle}
                  className="absolute inset-0 w-full h-full object-contain"
                />
                <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0B0B2B]/70 to-transparent pointer-events-none" />
                <span className="absolute bottom-4 left-4 text-sm sm:text-base font-bold text-white line-clamp-1 pr-24">
                  {activeTitle}
                </span>
              </>
            )}

            {/* Type badge + counter */}
            {!loading && active && !(active.type === 'video' && playing) && (
              <>
                <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/25 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
                  {active.type === 'video' ? (
                    <FiVideo className="text-[#FFD85A]" />
                  ) : (
                    <FiImage className="text-[#FFD85A]" />
                  )}
                  {active.type === 'video' ? 'Expert Video' : 'Photo'}
                </span>
                {list.length > 1 && (
                  <span className="absolute top-4 right-4 rounded-full bg-black/40 backdrop-blur-md px-3 py-1 text-[11px] font-semibold text-white">
                    {safeIndex + 1} / {list.length}
                  </span>
                )}
              </>
            )}

            {/* Prev / Next arrows (video play ho raha ho to controls se na takraye isliye chhupe) */}
            {!loading && list.length > 1 && !(active?.type === 'video' && playing) && (
              <>
                <button
                  type="button"
                  onClick={() => go(-1)}
                  aria-label="Previous"
                  className="absolute left-3 top-1/2 -translate-y-1/2 h-9 w-9 flex items-center justify-center rounded-full bg-white/90 text-[#0B0B2B] shadow-md transition hover:bg-white hover:scale-105"
                >
                  <FiChevronLeft />
                </button>
                <button
                  type="button"
                  onClick={() => go(1)}
                  aria-label="Next"
                  className="absolute right-3 top-1/2 -translate-y-1/2 h-9 w-9 flex items-center justify-center rounded-full bg-white/90 text-[#0B0B2B] shadow-md transition hover:bg-white hover:scale-105"
                >
                  <FiChevronRight />
                </button>
              </>
            )}
          </div>

          {/* Description (agar API se aaya ho) */}
          {!loading && active?.desc && (
            <p className="mt-3 text-sm text-gray-600 leading-relaxed line-clamp-3">{active.desc}</p>
          )}

          {/* Thumbnail strip */}
          {!loading && list.length > 1 && (
            <div className="ev-noscroll mt-3 flex gap-2.5 overflow-x-auto pb-2">
              {list.map((m, i) => {
                const isActive = i === safeIndex;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => select(i)}
                    aria-label={labelFor(m, i)}
                    aria-current={isActive ? 'true' : undefined}
                    className={`relative flex-shrink-0 w-28 sm:w-32 aspect-video rounded-xl overflow-hidden bg-[#0B0B2B] transition ${
                      isActive
                        ? 'ring-2 ring-[#6C4DF6] ring-offset-2'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    <Thumb item={m} fallback={vendorImage} />
                    {m.type === 'video' ? (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FFC20E] text-[#0B0B2B]">
                          <FiPlay className="text-xs ml-0.5" />
                        </span>
                      </span>
                    ) : (
                      <span className="absolute bottom-1 right-1 inline-flex items-center gap-1 rounded-full bg-black/55 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                        <FiImage className="text-[10px]" />
                        Photo
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* ===== Right: Available Services (parent se aata hai) ===== */}
        <div className="flex flex-col min-w-0 min-h-0 rounded-2xl bg-[#FAFAFF] border border-[#EEEAFB] p-4 sm:p-5 lg:max-h-[620px]">
          {renderServices?.(true)}
        </div>
      </div>
    </section>
  );
}
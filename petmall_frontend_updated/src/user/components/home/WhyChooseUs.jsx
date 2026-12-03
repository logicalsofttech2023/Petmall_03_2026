import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Heart, ShieldCheck, Sparkles, Star, Zap } from 'lucide-react';

// ============================================================================
// WhyChooseUs.jsx
// "Why Choose bHyyve?" section — abhi data hardcoded hai.
// Backend endpoint (get_home_content -> why_choose) ready hone par
// WHY_TITLE / WHY_SUBTITLE / WHY_ITEMS ko API se replace kar dena.
// ============================================================================

const WHY_SUBTITLE = 'A safer, simpler and smarter way to find local services.';

const WHY_ITEMS = [
  { icon: ShieldCheck, title: 'Verified & Trusted', text: 'All service providers are vetted and reviewed.' },
  { icon: Zap, title: 'Fast & Convenient', text: 'Get quotes and book in minutes.' },
  { icon: Star, title: 'Local Experts', text: 'Support your community and local businesses.' },
  { icon: Heart, title: 'Built for You', text: 'A better, easier experience — every time.' },
];

// Honeycomb background (inline SVG, very faint)
const HONEYCOMB = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='98' viewBox='0 0 56 98'%3E%3Cpath d='M28 66L0 50V16L28 0l28 16v34L28 66zm0 32L0 82V66l28 16 28-16v16L28 98z' fill='none' stroke='%23FFC20E' stroke-width='1'/%3E%3C/svg%3E")`;

export default function WhyChooseUs() {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  // reveal the cards when the section scrolls into view (once)
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return undefined;
    }
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <section
      ref={ref}
      className={`wcu relative overflow-hidden rounded-3xl bg-[#0B0B2B] px-6 py-10 text-white md:px-10 md:py-14 ${visible ? 'wcu-in' : ''}`}
    >
      {/* background: honeycomb + glows */}
      <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: HONEYCOMB }} />
      <div className="wcu-glow pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[#FFC20E]/25 blur-3xl" />
      <div className="wcu-glow pointer-events-none absolute -bottom-28 right-0 h-80 w-80 rounded-full bg-[#6C4DF6]/30 blur-3xl [animation-delay:-3s]" />

      <div className="relative grid items-center gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        {/* left: heading */}
        <div className="wcu-rise">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFC20E]/30 bg-[#FFC20E]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-[#FFD54F]">
            <Sparkles className="h-3.5 w-3.5" />
            Why us
          </span>

          <h2 className="mt-4 text-3xl font-black leading-tight tracking-tight sm:text-4xl">
            Why Choose <span className="wcu-gold">Petmall</span>?
          </h2>
          <p className="mt-3 max-w-md text-[15px] leading-relaxed text-white/70">{WHY_SUBTITLE}</p>

          <div className="mt-5 flex items-center gap-2">
            <span className="h-1 w-10 rounded-full bg-[#FFC20E]" />
            <span className="h-1 w-4 rounded-full bg-[#FFC20E]/50" />
            <span className="h-1 w-2 rounded-full bg-[#FFC20E]/30" />
          </div>

          <Link
            to="/all-categories"
            className="group mt-7 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#FFD54F] to-[#FFC20E] px-6 py-3 text-sm font-bold text-[#0B0B2B] shadow-[0_12px_30px_-10px_rgba(255,194,14,0.8)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_16px_36px_-10px_rgba(255,194,14,1)] active:scale-95"
          >
            Explore services
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        </div>

        {/* right: feature cards */}
        <div className="grid gap-4 sm:grid-cols-2">
          {WHY_ITEMS.map(({ icon: Icon, title, text }, i) => (
            <div
              key={title}
              className="wcu-card wcu-rise group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur-sm transition-all duration-500 hover:-translate-y-1.5 hover:border-[#FFC20E]/50 hover:bg-white/[0.09] hover:shadow-[0_20px_40px_-18px_rgba(255,194,14,0.55)]"
              style={{ animationDelay: `${150 + i * 120}ms` }}
            >
              {/* corner glow on hover */}
              <span className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-[#FFC20E]/0 blur-2xl transition-colors duration-500 group-hover:bg-[#FFC20E]/25" />

              <div className="relative flex items-start justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FFD54F] to-[#F5A300] text-[#0B0B2B] shadow-[0_10px_24px_-8px_rgba(255,194,14,0.8)] transition-transform duration-500 group-hover:rotate-[-8deg] group-hover:scale-110">
                  <Icon className="h-6 w-6" strokeWidth={2.2} />
                </span>
                <span className="text-2xl font-black text-white/10 transition-colors duration-500 group-hover:text-[#FFC20E]/40">
                  0{i + 1}
                </span>
              </div>

              <h3 className="relative mt-4 text-base font-bold text-white">{title}</h3>
              <p className="relative mt-1 text-[13px] leading-relaxed text-white/60">{text}</p>
            </div>
          ))}
        </div>
      </div>

      <style>{`
        /* hidden until the section scrolls into view */
        .wcu .wcu-rise { opacity: 0; transform: translateY(22px); }
        .wcu.wcu-in .wcu-rise { animation: wcu-rise .7s cubic-bezier(.16,1,.3,1) both; }
        @keyframes wcu-rise { from { opacity: 0; transform: translateY(22px); } to { opacity: 1; transform: none; } }

        .wcu-gold {
          background: linear-gradient(90deg, #F5A300, #FFC20E, #FFE082, #F5A300);
          background-size: 200% 100%;
          -webkit-background-clip: text; background-clip: text; color: transparent;
          animation: wcu-shimmer 4s linear infinite;
        }
        @keyframes wcu-shimmer { from { background-position: 0% 50%; } to { background-position: 200% 50%; } }

        .wcu-glow { animation: wcu-float 8s ease-in-out infinite; }
        @keyframes wcu-float { 0%,100% { transform: translate(0,0); } 50% { transform: translate(24px,18px); } }

        @media (prefers-reduced-motion: reduce) {
          .wcu .wcu-rise { opacity: 1; transform: none; }
          .wcu.wcu-in .wcu-rise, .wcu-gold, .wcu-glow { animation: none; }
        }
      `}</style>
    </section>
  );
}

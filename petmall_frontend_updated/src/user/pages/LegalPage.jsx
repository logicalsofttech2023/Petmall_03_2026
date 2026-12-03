import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiArrowLeft, FiFileText, FiLock, FiShield } from 'react-icons/fi';
import { about_company } from '@/user/api/userApi';

const TABS = [
  { key: 'terms', path: '/terms', label: 'Terms & Conditions', icon: FiFileText },
  { key: 'privacy', path: '/privacy-policy', label: 'Privacy Policy', icon: FiLock },
];

/**
 * Admin HTML -> readable plain text, keeping paragraphs / line breaks / list items.
 * (No raw HTML is injected into the page.)
 */
const htmlToText = (html) =>
  String(html || '')
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\s*li[^>]*>/gi, '\n• ')
    .replace(/<\/\s*(p|div|h[1-6]|li|ul|ol|tr)\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;|&lsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

// Same response parsing as the Footer
const pickLegal = (res) => ({
  terms: res?.terms_conditions || res?.data?.terms_conditions || null,
  privacy: res?.privacy_policy || res?.data?.privacy_policy || null,
});

function LegalPage() {
  const { pathname } = useLocation();
  const active = TABS.find((t) => t.path === pathname) || TABS[0];

  // { loaded, data } — fetched once, both documents come in one response
  const [state, setState] = useState({ loaded: false, data: { terms: null, privacy: null } });

  useEffect(() => {
    let cancelled = false;
    about_company()
      .then((res) => !cancelled && setState({ loaded: true, data: pickLegal(res) }))
      .catch(() => !cancelled && setState((s) => ({ ...s, loaded: true })));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const ActiveIcon = active.icon;
  const doc = state.data[active.key];
  const title = htmlToText(doc?.title) || active.label;
  const content = htmlToText(doc?.content);

  return (
    <div className="min-h-screen bg-gradient-to-br from-yellow-50 via-white to-yellow-100">
      <div className="h-1.5 bg-yellow-400" />

      <main className="w-full px-4 py-8 sm:px-6 sm:py-12 lg:px-10">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-yellow-700 hover:text-yellow-600 hover:underline"
        >
          <FiArrowLeft /> Back to home
        </Link>

        {/* Tabs */}
        <div className="mb-6 flex flex-wrap gap-2">
          {TABS.map((t) => {
            const Icon = t.icon;
            const isActive = t.key === active.key;
            return (
              <Link
                key={t.key}
                to={t.path}
                replace
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold transition ${
                  isActive
                    ? 'bg-yellow-400 text-slate-900 shadow-md'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-900 hover:ring-yellow-300'
                }`}
              >
                <Icon />
                {t.label}
              </Link>
            );
          })}
        </div>

        <article className="rounded-[28px] border border-white/70 bg-white p-6 shadow-[0_20px_50px_-24px_rgba(0,0,0,0.25)] sm:p-10">
          <div className="mb-6 flex items-center gap-3 border-b border-slate-100 pb-5">
            <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-yellow-100 text-xl text-yellow-600">
              <ActiveIcon />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-black uppercase tracking-widest text-yellow-600">bHyyve Inc</p>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
            </div>
          </div>

          {!state.loaded ? (
            <div className="space-y-3">
              {[90, 100, 85, 95, 70, 100, 80].map((w, i) => (
                <div key={i} className="h-3.5 animate-pulse rounded bg-slate-100" style={{ width: `${w}%` }} />
              ))}
            </div>
          ) : content ? (
            <div className="whitespace-pre-line text-[15px] leading-7 text-slate-700">{content}</div>
          ) : (
            <p className="py-10 text-center text-slate-500">
              {active.key === 'terms' ? 'No terms available right now.' : 'No privacy policy available right now.'}
            </p>
          )}
        </article>

        <p className="mt-6 flex items-center justify-center gap-2 text-sm text-slate-500">
          <FiShield className="text-yellow-500" />
          Your data is safe and secure with us
        </p>
      </main>
    </div>
  );
}

export default LegalPage;

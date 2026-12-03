import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { userLogout, getStored } from '@/user/api/userApi';
import { useSearchData } from '@/user/context/SearchDataContext';
import SearchResults from './SearchResults';
import { filterSearchItems } from '@/user/utils/searchFilter';
import { goToProvider, goToCategory, goToListing } from '@/user/utils/serviceFlow';
import { searchPetmall, petmallImage } from '@/user/api/petmallApi';
import { saveUserLocation, detectUserLocation, getCurrentLocation } from '@/shared/utils/location';
import useUserLocation from '@/shared/hooks/useUserLocation';
import { saveAddressViaApi } from '@/user/utils/addressFlow';
import { getUser, getUserId } from '@/shared/utils/auth';
import { Avatar } from '@/user/components/common';
import {
  MdLocationOn,
  MdKeyboardArrowDown,
  MdSearch,
  MdClose,
  MdPersonOutline,
  MdHome,
  MdGridView,
  MdEventNote,
  MdLogout,
  MdNotificationsNone,
  MdMenu,
  MdLogin,
} from 'react-icons/md';
import logo from '@/assets/images/bHyyve.png';
import LocationModal from './LocationModal';
import { toast } from 'react-toastify';

const YELLOW = '#FFC20E';
const NAVY = '#0B0B2B';

const NAV_LINKS = [
  { label: 'Home', to: '/', icon: MdHome },
  { label: 'Categories', to: '/all-categories', icon: MdGridView },
];

// Search placeholder rotates through these hints while the box is empty
const SEARCH_HINTS = [
  'Search restaurants...',
  'Search cleaning services...',
  'Search dishes & drinks...',
  'Search stores & products...',
];

const Header = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const user = getStored('user');
  // same check as the rest of the app: user_id / userId / userid key, or user.id / _id / user_id
  const currentUserId = getUserId();
  const isAuthenticated = currentUserId !== '';
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [dropdownOpen, setDropdownOpen] = React.useState(false);
  const dropdownRef = React.useRef(null);

  const [searchQuery, setSearchQuery] = React.useState('');
  const [showSuggestions, setShowSuggestions] = React.useState(false);
  const [searchFocused, setSearchFocused] = React.useState(false);
  const searchBoxRef = React.useRef(null);
  const mobileSearchBoxRef = React.useRef(null);

  // header gets a stronger shadow once the page is scrolled
  const [scrolled, setScrolled] = React.useState(false);
  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 6);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // rotating search placeholder
  const [hintIndex, setHintIndex] = React.useState(0);
  React.useEffect(() => {
    const t = setInterval(() => setHintIndex((i) => (i + 1) % SEARCH_HINTS.length), 2800);
    return () => clearInterval(t);
  }, []);
  const searchHint = SEARCH_HINTS[hintIndex];

  // localStorage (userLocation_v2) ka live copy - kahin se bhi location badle to Header update hota hai
  const { location } = useUserLocation();
  const [locationStatus, setLocationStatus] = React.useState(location ? 'ready' : 'idle');
  const [, setLocationError] = React.useState('');

  const hasLocation = !!location;
  const isLocationLoading = locationStatus === 'loading';
  const city = location?.city || '';
  const savedAddress = location?.address || '';

  const setLocation = (loc) => {
    const saved = saveUserLocation(loc);
    if (!saved) return false;
    setLocationStatus('ready');
    setLocationError('');
    return true;
  };

  const detect = async () => {
    setLocationStatus('loading');
    setLocationError('');
    try {
      const u = getUser();
      const uid = u?.id || u?._id;
      if (uid) {
        // logged-in: add_address -> address_id -> get_my_all_addresses -> localStorage
        const loc = await getCurrentLocation();
        await saveAddressViaApi({ userId: uid, ...loc });
      } else {
        await detectUserLocation();
      }
      setLocationStatus('ready');
    } catch (err) {
      setLocationStatus(/denied|permission/i.test(err?.message || '') ? 'denied' : 'error');
      setLocationError(err?.message || 'Unable to detect location');
    }
  };
  const [isLocationModalOpen, setIsLocationModalOpen] = React.useState(false);

  const selectedLocation = isLocationLoading
    ? 'Detecting...'
    : hasLocation
      ? savedAddress || city || 'Current location'
      : 'Select location';

  React.useEffect(() => {
    if (!hasLocation && locationStatus === 'idle') {
      detect();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectLocation = (address, selLat, selLng, extra = {}) => {
    const ok = setLocation({ address, lat: selLat, lng: selLng, ...extra });
    if (!ok) toast.error('Location ke coordinates nahi mile. Dobara select karein.');
  };

  // Home page load par 4 search APIs ka data ek baar aa chuka hota hai (SearchDataContext)
  const { items: searchItems, loading, load: loadSearchData } = useSearchData();
  const localResults = React.useMemo(
    () => filterSearchItems(searchItems, searchQuery),
    [searchItems, searchQuery],
  );

  // PetMall backend search: GET /search?q= (categories + sub categories), 300ms debounce
  const [apiResults, setApiResults] = React.useState({ q: '', items: [], loading: false });
  React.useEffect(() => {
    const q = searchQuery.trim();
    if (!q) return undefined;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setApiResults((p) => ({ ...p, loading: true }));
      try {
        const r = await searchPetmall(q, ctrl.signal);
        const items = [
          ...(r.categories || []).map((c) => ({
            key: `Category-${c.id}`,
            type: 'Category',
            id: String(c.id),
            title: c.name,
            subtitle: '',
            image: petmallImage(c.imageUrl),
          })),
          ...(r.subCategories || []).map((s) => ({
            key: `SubCategory-${s.id}`,
            type: 'SubCategory',
            id: String(s.id),
            title: s.name,
            subtitle: s.categoryName || '',
            image: petmallImage(s.imageUrl),
            categoryId: String(s.categoryId),
            categoryName: s.categoryName || '',
          })),
        ];
        setApiResults({ q, items, loading: false });
      } catch (e) {
        if (e?.code !== 'ERR_CANCELED') setApiResults({ q, items: [], loading: false });
      }
    }, 300);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [searchQuery]);

  // purane results + PetMall results (sirf current query ke)
  const results = React.useMemo(
    () => [...localResults, ...(apiResults.q === searchQuery.trim() ? apiResults.items : [])],
    [localResults, apiResults, searchQuery],
  );
  const searching = loading || apiResults.loading;

  React.useEffect(() => {
    const handler = (e) => {
      const insideDesktop = searchBoxRef.current?.contains(e.target);
      const insideMobile = mobileSearchBoxRef.current?.contains(e.target);
      if (!insideDesktop && !insideMobile) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  React.useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearchQuery(val);
    setShowSuggestions(val.trim().length >= 1);
  };

  // Search box par click/focus: data na aaya ho (home ke bahar se aaye) to ab load karo
  const handleSearchFocus = () => {
    setSearchFocused(true);
    loadSearchData();
    if (searchQuery.trim().length >= 1) setShowSuggestions(true);
  };

  const handleSuggestionClick = (item) => {
    setShowSuggestions(false);
    setSearchQuery('');

    if (item.type === 'Category') {
      goToCategory(navigate, { id: item.id, name: item.title }, item.image || '');
    } else if (item.type === 'SubCategory') {
      goToListing(navigate, { id: item.categoryId, name: item.categoryName }, { id: item.id, name: item.title });
    } else if (item.type === 'Restaurant') {
      navigate(`/restaurant/detail/${item.id}`);
    } else if (item.type === 'Restaurant Item') {
      navigate(`/restaurant/detail/${item.vendorId}`);
    } else {
      // Store -> id = vendor id | Product -> vendorId
      goToProvider(
        navigate,
        {
          id: item.vendorId,
          categoryId: item.categoryId,
          categoryName: item.categoryName,
          subCategory: item.categoryName,
          image: item.shopImage,
        },
        { id: item.subCategoryId, name: item.subCategoryName },
      );
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (results[0]) handleSuggestionClick(results[0]); // pehla match open
    }
    if (e.key === 'Escape') setShowSuggestions(false);
  };

  const handleLogout = async () => {
    try {
      if (currentUserId) await userLogout({ user_id: currentUserId });
      toast.success('Logged out successfully!');
      localStorage.clear();
    } catch {
      toast.error('Logout failed');
    } finally {
      ['user', 'user_id', 'userId', 'userid'].forEach((k) => localStorage.removeItem(k));
      navigate('/auth/login');
    }
  };

  const clearSearch = () => {
    setSearchQuery('');
    setShowSuggestions(false);
  };

  const renderSuggestions = (variant) => {
    if (!showSuggestions || !searchQuery.trim()) return null;
    return (
      <SearchResults
        variant={variant}
        results={results}
        loading={searching}
        query={searchQuery}
        onSelect={handleSuggestionClick}
      />
    );
  };

  const isActive = (to) =>
    to === '/' ? pathname === '/' : pathname.startsWith(to.split('#')[0]) && to.split('#')[0] !== '/';

  const renderNavLink = ({ label, to, icon: Icon }, onClick) => {
    const active = isActive(to);
    return (
      <Link
        key={label}
        to={to}
        onClick={onClick}
        className={`hdr-link group relative inline-flex items-center gap-1.5 py-2 text-[13.5px] font-semibold transition-colors ${
          active ? 'text-[#0B0B2B]' : 'text-gray-500 hover:text-[#0B0B2B]'
        }`}
        data-active={active || undefined}
      >
        <Icon
          className={`h-[18px] w-[18px] transition-transform duration-300 group-hover:-translate-y-0.5 ${
            active ? 'text-[#F5A300]' : ''
          }`}
        />
        {label}
      </Link>
    );
  };

  // shared bits
  const locationPill = (compact) => (
    <button
      onClick={() => setIsLocationModalOpen(true)}
      title={selectedLocation}
      className={`group flex flex-shrink-0 cursor-pointer select-none items-center gap-2 rounded-full border border-[#FFE7A3] bg-gradient-to-r from-[#FFF8E1] to-white text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-[#FFC20E] hover:shadow-[0_8px_20px_-8px_rgba(255,194,14,0.6)] ${
        compact ? 'h-10 max-w-[42%] pl-2 pr-2' : 'h-11 max-w-[210px] pl-2 pr-3'
      }`}
    >
      <span className="relative flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-[#FFC20E] text-[#0B0B2B] shadow-sm">
        {isLocationLoading && <span className="absolute inset-0 animate-ping rounded-full bg-[#FFC20E]/60" />}
        <MdLocationOn className="relative h-4 w-4" />
      </span>
      <span className="min-w-0 leading-tight">
        {!compact && (
          <span className="block text-[9.5px] font-bold uppercase tracking-wider text-[#B07A00]">Deliver to</span>
        )}
        <span className={`block truncate font-semibold text-gray-800 ${compact ? 'text-xs' : 'max-w-[120px] text-[12.5px]'}`}>
          {selectedLocation}
        </span>
      </span>
      <MdKeyboardArrowDown className="h-4 w-4 flex-shrink-0 text-gray-400 transition-transform duration-300 group-hover:translate-y-0.5" />
    </button>
  );

  const searchBox = (variant) => (
    <div
      ref={variant === 'desktop' ? searchBoxRef : mobileSearchBoxRef}
      className={`hdr-search relative flex min-w-0 flex-1 items-center gap-2 rounded-full border bg-white transition-all duration-300 ${
        variant === 'desktop' ? 'h-11 pl-1.5 pr-3' : 'h-10 pl-1 pr-2.5'
      } ${
        searchFocused
          ? 'border-[#FFC20E] shadow-[0_0_0_4px_rgba(255,194,14,0.18),0_10px_24px_-12px_rgba(11,11,43,0.35)]'
          : 'border-gray-200 hover:border-gray-300'
      }`}
    >
      <span
        className={`flex flex-shrink-0 items-center justify-center rounded-full transition-colors duration-300 ${
          variant === 'desktop' ? 'h-8 w-8' : 'h-8 w-8'
        } ${searchFocused ? 'bg-[#FFC20E] text-[#0B0B2B]' : 'bg-[#FFF8E1] text-[#B07A00]'}`}
      >
        <MdSearch className="h-[18px] w-[18px]" />
      </span>
      <div className="relative min-w-0 flex-1">
        <input
          type="text"
          aria-label="Search"
          value={searchQuery}
          onChange={handleSearchChange}
          onKeyDown={handleKeyDown}
          onFocus={handleSearchFocus}
          onBlur={() => setSearchFocused(false)}
          className="w-full min-w-0 bg-transparent text-[13px] text-gray-800 focus:outline-none"
        />
        {/* animated rotating placeholder */}
        {!searchQuery && (
          <span
            key={hintIndex}
            className="hdr-hint pointer-events-none absolute inset-y-0 left-0 flex items-center truncate text-[13px] text-gray-400"
          >
            {searchHint}
          </span>
        )}
      </div>
      {searchQuery && (
        <button
          type="button"
          onClick={clearSearch}
          aria-label="Clear search"
          className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-500 transition hover:bg-gray-200 hover:text-gray-700"
        >
          <MdClose className="h-3.5 w-3.5" />
        </button>
      )}
      {renderSuggestions(variant)}
    </div>
  );

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-[box-shadow,border-color] duration-300 ${
        scrolled
          ? 'border-gray-100 shadow-[0_10px_30px_-18px_rgba(11,11,43,0.35)]'
          : 'border-transparent shadow-sm'
      }`}
    >
      {/* glass background on its own layer (blur/transform on <header> would trap the fixed LocationModal) */}
      <span
        className={`pointer-events-none absolute inset-0 -z-10 backdrop-blur-xl transition-colors duration-300 ${
          scrolled ? 'bg-white/90' : 'bg-white/95'
        }`}
      />

      {/* animated honey line along the bottom edge */}
      <span className="hdr-honey pointer-events-none absolute inset-x-0 bottom-0 h-[2px]" />

      <div className="hdr-enter mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* ───────── Desktop / tablet ───────── */}
        <div className="hidden h-[82px] items-center gap-4 md:flex lg:gap-6">
          {/* Logo */}
          <Link to="/" className="group flex flex-shrink-0 items-center gap-2.5" aria-label="bHyyve home">
            <span className="relative">
              <span className="absolute -inset-1 rounded-2xl bg-gradient-to-br from-[#FFD54F] to-[#FFC20E] opacity-0 blur-md transition-opacity duration-500 group-hover:opacity-70" />
              <img
                src={logo}
                alt="bHyyve Logo"
                className="relative h-11 w-11 rounded-xl object-cover ring-2 ring-[#FFE7A3] transition-transform duration-500 group-hover:rotate-[-8deg] group-hover:scale-105"
              />
            </span>
            <span className="text-[26px] font-black tracking-tight" style={{ color: NAVY }}>
              Pet<span className="hdr-wordmark">Mall</span>
            </span>
          </Link>

          {/* Location + search */}
          <div className="mx-auto flex min-w-0 max-w-[600px] flex-1 items-center gap-3">
            {locationPill(false)}
            {searchBox('desktop')}
          </div>

          {/* Nav */}
          <nav className="ml-auto hidden items-center gap-6 lg:flex">{NAV_LINKS.map((l) => renderNavLink(l))}</nav>

          {/* Right side */}
          <div className="ml-auto flex items-center gap-3 lg:ml-2">
            {isAuthenticated ? (
              <>
                <button
                  className="hdr-bell relative flex h-10 w-10 items-center justify-center rounded-full text-gray-700 transition-colors hover:bg-[#FFF8E1]"
                  aria-label="Notifications"
                >
                  <MdNotificationsNone className="h-[22px] w-[22px]" />
                  <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                    <span className="absolute inset-0 animate-ping rounded-full bg-red-400 opacity-60" />
                    <span className="relative">2</span>
                  </span>
                </button>

                <div className="relative" ref={dropdownRef}>
                  <button
                    onClick={() => setDropdownOpen((o) => !o)}
                    aria-expanded={dropdownOpen}
                    className={`flex cursor-pointer select-none items-center gap-2 rounded-full border py-1 pl-1 pr-2.5 transition-all duration-300 focus:outline-none ${
                      dropdownOpen
                        ? 'border-[#FFC20E] bg-[#FFF8E1]'
                        : 'border-gray-200 bg-white hover:border-[#FFC20E] hover:shadow-[0_8px_20px_-10px_rgba(255,194,14,0.7)]'
                    }`}
                  >
                    <Avatar initials={user?.name?.charAt(0) || 'U'} size="md" />
                    <span className="hidden flex-col text-left leading-tight sm:flex">
                      <span className="max-w-[110px] truncate text-[13.5px] font-bold text-gray-800">
                        {user?.name || 'User'}
                      </span>
                      <span className="text-[10px] capitalize text-gray-400">{user?.role || 'Customer'}</span>
                    </span>
                    <MdKeyboardArrowDown
                      className={`h-4 w-4 text-gray-400 transition-transform duration-300 ${dropdownOpen ? 'rotate-180' : ''}`}
                    />
                  </button>

                  {dropdownOpen && (
                    <div className="hdr-pop absolute right-0 z-50 mt-3 w-60 origin-top-right overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-[0_24px_50px_-16px_rgba(11,11,43,0.35)]">
                      <div className="flex items-center gap-3 bg-gradient-to-r from-[#FFF8E1] to-white px-4 py-3.5">
                        <Avatar initials={user?.name?.charAt(0) || 'U'} size="md" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-gray-900">{user?.name || 'User'}</p>
                          <p className="truncate text-[11px] text-gray-500">{user?.email || ''}</p>
                        </div>
                      </div>
                      <div className="p-1.5">
                        {[
                          { to: '/dashboard/profile', label: 'My Profile', icon: MdPersonOutline },
                          { to: '/dashboard/bookings', label: 'My Bookings', icon: MdEventNote },
                        ].map(({ to, label, icon: Icon }) => (
                          <Link
                            key={to}
                            to={to}
                            onClick={() => setDropdownOpen(false)}
                            className="group flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-gray-700 transition-colors hover:bg-[#FFF8E1] hover:text-[#0B0B2B]"
                          >
                            <Icon className="h-[18px] w-[18px] text-gray-400 transition-colors group-hover:text-[#F5A300]" />
                            {label}
                          </Link>
                        ))}
                        <div className="my-1 border-t border-gray-100" />
                        <button
                          onClick={() => {
                            setDropdownOpen(false);
                            handleLogout();
                          }}
                          className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold text-red-600 transition-colors hover:bg-red-50"
                        >
                          <MdLogout className="h-[18px] w-[18px]" />
                          Logout
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2.5">
                <Link
                  to="/auth/login"
                  className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-800 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#0B0B2B] hover:shadow-md active:scale-95"
                >
                  <MdLogin className="h-[18px] w-[18px]" />
                  Login
                </Link>
                <Link
                  to="/auth/register"
                  className="hdr-shine relative inline-flex items-center gap-1.5 overflow-hidden rounded-full px-5 py-2.5 text-sm font-bold shadow-[0_10px_22px_-10px_rgba(255,194,14,0.9)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-10px_rgba(255,194,14,1)] active:scale-95"
                  style={{ background: `linear-gradient(135deg, #FFD54F, ${YELLOW})`, color: NAVY }}
                >
                  <MdPersonOutline className="h-[18px] w-[18px]" />
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* ───────── Mobile: location + search + menu in ONE row ───────── */}
        <div className="flex h-14 items-center gap-2 md:hidden">
          {locationPill(true)}
          {searchBox('mobile')}
          <button
            onClick={() => setMobileMenuOpen((o) => !o)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border transition-all duration-300 ${
              mobileMenuOpen
                ? 'rotate-90 border-[#FFC20E] bg-[#FFC20E] text-[#0B0B2B]'
                : 'border-gray-200 text-gray-700 hover:bg-gray-100'
            }`}
          >
            {mobileMenuOpen ? <MdClose className="h-5 w-5" /> : <MdMenu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="hdr-drop flex flex-col gap-4 border-t border-gray-100 pb-4 pt-3 md:hidden">
            <nav className="grid grid-cols-2 gap-2">
              {NAV_LINKS.map(({ label, to, icon: Icon }) => {
                const active = isActive(to);
                return (
                  <Link
                    key={label}
                    to={to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                      active ? 'bg-[#FFF8E1] text-[#0B0B2B]' : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <Icon className={`h-[18px] w-[18px] ${active ? 'text-[#F5A300]' : 'text-gray-400'}`} />
                    {label}
                  </Link>
                );
              })}
            </nav>

            {isAuthenticated ? (
              <div className="rounded-2xl border border-gray-100 bg-gradient-to-br from-[#FFF8E1] to-white p-3">
                <div className="flex items-center gap-3 border-b border-[#FFE7A3] px-1 pb-3">
                  <Avatar initials={user?.name?.charAt(0) || 'U'} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-gray-800">{user?.name || 'User'}</p>
                    <p className="truncate text-[11px] text-gray-500">{user?.email || ''}</p>
                  </div>
                </div>
                <Link
                  to="/dashboard/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="mt-1 flex items-center gap-2.5 rounded-lg px-2 py-2.5 text-sm font-medium text-gray-700 hover:bg-white"
                >
                  <MdPersonOutline className="h-[18px] w-[18px] text-gray-400" /> My Profile
                </Link>
                <Link
                  to="/dashboard/bookings"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-2 py-2.5 text-sm font-medium text-gray-700 hover:bg-white"
                >
                  <MdEventNote className="h-[18px] w-[18px] text-gray-400" /> My Bookings
                </Link>
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleLogout();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2.5 text-left text-sm font-semibold text-red-600 hover:bg-red-50"
                >
                  <MdLogout className="h-[18px] w-[18px]" /> Logout
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Link
                  to="/auth/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-gray-200 px-5 py-2.5 text-sm font-semibold text-gray-800 transition-all duration-300 hover:bg-gray-50 active:scale-95"
                >
                  <MdLogin className="h-[18px] w-[18px]" /> Login
                </Link>
                <Link
                  to="/auth/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="hdr-shine relative inline-flex items-center justify-center gap-1.5 overflow-hidden rounded-full px-5 py-2.5 text-sm font-bold shadow-sm transition-all duration-300 active:scale-95"
                  style={{ background: `linear-gradient(135deg, #FFD54F, ${YELLOW})`, color: NAVY }}
                >
                  <MdPersonOutline className="h-[18px] w-[18px]" /> Register
                </Link>
              </div>
            )}
          </div>
        )}
      </div>

      <LocationModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        onSelectLocation={handleSelectLocation}
      />
    </header>
  );
};

export default Header;

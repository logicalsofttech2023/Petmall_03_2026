import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, MapPin, Search, Sparkles, Store, X } from 'lucide-react';
import useUserLocation from '@/shared/hooks/useUserLocation';
import { getUserId } from '@/shared/utils/auth';
import { getRestaurantsByCuisine } from '../api/restaurantApi';
import { loadRestaurantHome } from '../utils/loaders';
import { mapApiRestaurant } from '../utils/mappers';
import RestaurantBanner from '../components/RestaurantBanner';
import RestaurantListCard from '../components/RestaurantListCard';
import CuisineTabs from '../components/CuisineTabs';
import { EmptyBlock } from '../components/SectionUI';
import '../restaurant.css';

const GRID = 'grid grid-cols-1 gap-x-4 gap-y-7 sm:grid-cols-2 lg:grid-cols-3';
const EMPTY_HOME = { banners: [], restaurants: [], cuisines: [] };
const EMPTY_LIST = { restaurants: [], name: '' };

const loadCuisineRestaurants = async (userid, subcategoryId) => {
  const res = await getRestaurantsByCuisine({ userid, subcategory_id: subcategoryId });
  return {
    restaurants: Array.isArray(res?.data) ? res.data.map(mapApiRestaurant) : [],
    name: res?.subcategory?.name || '',
  };
};

const CardSkeleton = () => (
  <div className="flex gap-3 rounded-3xl border border-[#eeeeee] bg-white p-4">
    <div className="flex-1 space-y-3">
      <div className="shimmer h-3 w-14 rounded" />
      <div className="shimmer h-4 w-2/3 rounded" />
      <div className="shimmer h-3 w-1/2 rounded" />
      <div className="shimmer h-3 w-full rounded" />
    </div>
    <div className="shimmer h-[112px] w-[112px] rounded-2xl" />
  </div>
);

function RestaurantListing() {
  const navigate = useNavigate();
  const { subcategoryId } = useParams();
  const { state } = useLocation();
  const { lat, lng } = useUserLocation();
  const userId = getUserId();
  const hasLocation = !!(lat && lng);
  const canFetch = !!(userId && hasLocation);

  // Banner + cuisine tabs: loaded once per user/location (not on every tab change)
  const homeKey = `${userId}:${lat}:${lng}`;
  const [home, setHome] = useState({ key: null, data: EMPTY_HOME });
  useEffect(() => {
    if (!canFetch) return undefined;
    let cancelled = false;
    loadRestaurantHome(userId)
      .catch(() => EMPTY_HOME)
      .then((data) => !cancelled && setHome({ key: homeKey, data }));
    return () => {
      cancelled = true;
    };
  }, [canFetch, userId, homeKey]);

  // Restaurants of the selected cuisine: reloaded whenever the tab (URL id) changes
  const listKey = `${homeKey}:${subcategoryId}`;
  const [list, setList] = useState({ key: null, data: EMPTY_LIST });
  useEffect(() => {
    if (!canFetch || !subcategoryId) return undefined;
    let cancelled = false;
    loadCuisineRestaurants(userId, subcategoryId)
      .catch(() => EMPTY_LIST)
      .then((data) => !cancelled && setList({ key: listKey, data }));
    return () => {
      cancelled = true;
    };
  }, [canFetch, userId, subcategoryId, listKey]);

  const homeLoading = canFetch && home.key !== homeKey;
  const listLoading = canFetch && list.key !== listKey;
  const { banners, restaurants: allRestaurants, cuisines } = canFetch ? home.data : EMPTY_HOME;
  const restaurants = useMemo(
    () => (canFetch && !listLoading ? list.data.restaurants : []),
    [canFetch, listLoading, list.data.restaurants],
  );

  const activeCuisine = cuisines.find((c) => String(c.id) === String(subcategoryId));
  const cuisineName = list.data.name && !listLoading ? list.data.name : activeCuisine?.name || state?.cuisineName || '';

  // Search (resets when the tab changes)
  const [search, setSearch] = useState({ id: subcategoryId, q: '' });
  const query = search.id === subcategoryId ? search.q : '';
  const setQuery = (q) => setSearch({ id: subcategoryId, q });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return restaurants;
    return restaurants.filter((r) =>
      [r.name, r.location, r.description, ...r.subcategories].some((s) => String(s || '').toLowerCase().includes(q)),
    );
  }, [restaurants, query]);

  const selectCuisine = (c) =>
    navigate(`/restaurant/list/${c.id}`, { replace: true, state: { cuisineName: c.name } });
  const openRestaurant = (restaurant) =>
    navigate(`/restaurant/detail/${restaurant.id}`, { state: { restaurant } });

  if (!hasLocation) {
    return (
      <div className="flex min-h-screen w-full flex-col bg-gray-50/50 px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        <EmptyBlock
          icon={MapPin}
          title="Set your location"
          text="Choose a delivery location to see restaurants near you."
          action={
            <button
              onClick={() => navigate('/select-location')}
              className="mt-6 rounded-xl bg-[#FC8019] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#e8730f] active:scale-95"
            >
              Select location
            </button>
          }
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-gray-50/50">
      <main className="w-full flex-grow px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        {/* Breadcrumb */}
        <nav className="mb-4 flex items-center gap-2 text-sm text-gray-500">
          <Link
            to="/restaurant/categories"
            className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 font-semibold shadow-sm ring-1 ring-gray-100 transition hover:text-[#FC8019]"
          >
            <ChevronLeft className="h-4 w-4" />
            All restaurants
          </Link>
          {cuisineName && (
            <>
              <span className="text-gray-300">/</span>
              <span className="font-bold capitalize text-gray-800">{cuisineName}</span>
            </>
          )}
        </nav>

        <RestaurantBanner banners={banners} restaurants={allRestaurants} loading={homeLoading} />

        <div className="mt-6">
          <CuisineTabs cuisines={cuisines} activeId={subcategoryId} loading={homeLoading} onSelect={selectCuisine} />
        </div>

        {/* Hero heading + search */}
        <section className="relative mt-6 overflow-hidden rounded-3xl bg-gradient-to-br from-[#1c1917] via-[#7c2d12] to-[#FC8019] p-5 text-white shadow-[0_20px_50px_-20px_rgba(252,128,25,0.6)] sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.08]"
            style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '18px 18px' }}
          />

          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              <div className="h-16 w-16 flex-shrink-0 overflow-hidden rounded-2xl bg-white/15 ring-4 ring-white/20 sm:h-20 sm:w-20">
                {activeCuisine?.image ? (
                  <img src={activeCuisine.image} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-3xl">🍽️</div>
                )}
              </div>
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-[#FFD2A8]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Cuisine
                </p>
                <h1
                  className="truncate font-black capitalize leading-tight tracking-tight"
                  style={{ fontSize: 'clamp(1.5rem, 1rem + 2vw, 2.25rem)' }}
                >
                  {cuisineName || 'Restaurants'}
                </h1>
                <p className="mt-0.5 text-sm font-medium text-white/75">
                  {listLoading
                    ? 'Finding restaurants near you...'
                    : `${filtered.length} ${filtered.length === 1 ? 'restaurant' : 'restaurants'} near you`}
                </p>
              </div>
            </div>

            <div className="flex w-full items-center gap-3 rounded-2xl bg-white px-4 py-3 text-gray-800 shadow-xl transition focus-within:ring-4 focus-within:ring-white/30 lg:max-w-md">
              <Search className="h-5 w-5 flex-shrink-0 text-[#FC8019]" strokeWidth={2.5} />
              <input
                type="text"
                placeholder={`Search in ${cuisineName || 'restaurants'}...`}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full min-w-0 bg-transparent text-[15px] font-semibold placeholder-gray-400 focus:outline-none"
              />
              {query && (
                <button
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Restaurants */}
        <section className="mt-8 pb-10">
          {listLoading ? (
            <div className={GRID}>
              {Array.from({ length: 6 }, (_, i) => (
                <CardSkeleton key={i} />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyBlock
              icon={query ? Search : Store}
              title={query ? `No match for "${query}"` : 'No restaurants here yet'}
              text={
                query
                  ? 'Try a different name or area.'
                  : 'No restaurant serves this cuisine near you. Try another category above.'
              }
              action={
                query && (
                  <button
                    onClick={() => setQuery('')}
                    className="mt-6 rounded-xl bg-[#FC8019] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#e8730f] active:scale-95"
                  >
                    Clear search
                  </button>
                )
              }
            />
          ) : (
            <div className={GRID}>
              {filtered.map((r, i) => (
                <RestaurantListCard key={r.id} restaurant={r} index={i} onOpen={openRestaurant} />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default RestaurantListing;

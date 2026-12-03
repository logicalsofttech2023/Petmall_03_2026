import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Sparkles, Utensils } from 'lucide-react';
import useUserLocation from '@/shared/hooks/useUserLocation';
import { getUserId } from '@/shared/utils/auth';
import { loadRestaurantHome } from '../utils/loaders';
import RestaurantBanner from '../components/RestaurantBanner';
import RestaurantSearchBar from '../components/RestaurantSearchBar';
import RestaurantsToExplore from '../components/RestaurantsToExplore';
import WhatsOnYourMind from '../components/WhatsOnYourMind';
import CategoryToExplore from '../components/CategoryToExplore';
import { EmptyBlock, SectionDivider } from '../components/SectionUI';
import '../restaurant.css';

const EMPTY = { banners: [], restaurants: [], cuisines: [] };

const matches = (q, ...fields) => fields.some((f) => String(f || '').toLowerCase().includes(q));

function RestaurantCategories() {
  const navigate = useNavigate();
  const { lat, lng } = useUserLocation();
  const userId = getUserId();
  const canFetch = !!(userId && lat && lng);
  const requestKey = `${userId}:${lat}:${lng}`;

  // { key, data } — loading is derived, so a location change shows the skeleton again
  const [home, setHome] = useState({ key: null, data: EMPTY });
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!canFetch) return undefined;
    let cancelled = false;
    loadRestaurantHome(userId)
      .catch(() => EMPTY)
      .then((data) => !cancelled && setHome({ key: requestKey, data }));
    return () => {
      cancelled = true;
    };
  }, [canFetch, userId, requestKey]);

  const loading = canFetch && home.key !== requestKey;
  const { banners, restaurants, cuisines } = canFetch ? home.data : EMPTY;

  const q = searchQuery.trim().toLowerCase();
  const visibleRestaurants = useMemo(
    () =>
      q
        ? restaurants.filter(
            (r) => matches(q, r.name, r.location, r.description) || r.subcategories.some((s) => matches(q, s)),
          )
        : restaurants,
    [restaurants, q],
  );
  const visibleCuisines = useMemo(
    () => (q ? cuisines.filter((c) => matches(q, c.name, c.desc)) : cuisines),
    [cuisines, q],
  );

  const openRestaurant = (restaurant) =>
    navigate(`/restaurant/detail/${restaurant.id}`, { state: { restaurant } });
  const openCuisine = (cuisine) =>
    navigate(`/restaurant/list/${cuisine.id}`, { state: { cuisineName: cuisine.name } });

  return (
    <div className="flex min-h-screen w-full flex-col bg-gray-50/50">
      <main className="w-full flex-grow px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        {!lat || !lng ? (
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
        ) : (
          <>
            <RestaurantBanner banners={banners} restaurants={restaurants} loading={loading} />
            <RestaurantSearchBar value={searchQuery} onChange={setSearchQuery} />

            <RestaurantsToExplore
              restaurants={visibleRestaurants}
              loading={loading}
              searchQuery={searchQuery}
              onOpen={openRestaurant}
            />

            {!q && (
              <>
                <SectionDivider icon={Sparkles} text="Top Picks" />
                <WhatsOnYourMind cuisines={cuisines} loading={loading} onOpen={openCuisine} />
              </>
            )}

            <SectionDivider icon={Utensils} text="All Cuisines" />
            <CategoryToExplore
              cuisines={visibleCuisines}
              loading={loading}
              searchQuery={searchQuery}
              onClearSearch={() => setSearchQuery('')}
              onOpen={openCuisine}
            />
          </>
        )}
      </main>
    </div>
  );
}

export default RestaurantCategories;

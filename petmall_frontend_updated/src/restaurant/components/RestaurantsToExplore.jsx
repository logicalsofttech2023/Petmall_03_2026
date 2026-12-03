import { useRef } from 'react';
import { MapPin, Star } from 'lucide-react';
import RestaurantCard from './RestaurantCard';
import { EmptyBlock, SectionHeader, SliderArrows } from './SectionUI';
import { scrollByAmount } from '../utils/scroll';

/** "Restaurants To Explore" horizontal slider */
export default function RestaurantsToExplore({ restaurants, loading, searchQuery, onOpen }) {
  const scrollRef = useRef(null);

  return (
    <section className="fade-in-up mt-10" style={{ animationDelay: '0.3s' }}>
      <SectionHeader
        icon={Star}
        badge="Featured"
        title="Restaurants To Explore"
        right={
          <SliderArrows
            onLeft={() => scrollByAmount(scrollRef, 'left', 340)}
            onRight={() => scrollByAmount(scrollRef, 'right', 340)}
          />
        }
      />

      {loading ? (
        <div className="rest-noscroll flex gap-4 overflow-hidden sm:gap-6">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="shimmer aspect-[4/3] w-[clamp(220px,72vw,320px)] flex-shrink-0 rounded-2xl" />
          ))}
        </div>
      ) : restaurants.length === 0 ? (
        <EmptyBlock
          icon={MapPin}
          title={searchQuery ? `No restaurants matching "${searchQuery}"` : 'No restaurants available'}
          text={searchQuery ? 'Try adjusting your search' : 'No restaurants deliver to your location yet.'}
        />
      ) : (
        <div
          ref={scrollRef}
          className="rest-noscroll -mx-4 flex snap-x gap-4 overflow-x-auto scroll-smooth px-4 pb-4 pt-2 sm:gap-6"
        >
          {restaurants.map((r) => (
            <RestaurantCard key={r.id} restaurant={r} variant="slider" onClick={onOpen} />
          ))}
        </div>
      )}
    </section>
  );
}

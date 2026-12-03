import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Search, UtensilsCrossed } from 'lucide-react';
import { getUserId } from '@/shared/utils/auth';
import { addRestaurantToCart, toggleRestaurantQuickOrder } from '../api/restaurantApi';
import { loadAddons, loadCartTotals, loadMenu, loadQuickOrder, loadRestaurantDetail } from '../utils/loaders';
import { isOk } from '../utils/mappers';
import { getActiveRestaurant, saveActiveRestaurant } from '../utils/session';
import RestaurantHero from '../components/detail/RestaurantHero';
import OffersStrip from '../components/detail/OffersStrip';
import MenuToolbar from '../components/detail/MenuToolbar';
import MenuHeader from '../components/detail/MenuHeader';
import MenuItemCard from '../components/detail/MenuItemCard';
import CartBar from '../components/detail/CartBar';
import ImageLightbox from '../components/detail/ImageLightbox';
import QuickOrderModal from '../components/detail/QuickOrderModal';
import AddonsModal from '../components/detail/AddonsModal';
import { EmptyBlock } from '../components/SectionUI';
import '../restaurant.css';

// Site header (taller on mobile) + sticky category tabs (~78px)
const stickyOffset = () => (document.querySelector('header')?.offsetHeight || 82) + 78;

const EMPTY_RESTAURANT = {
  id: '',
  name: '',
  image: '',
  businessLogo: '',
  rating: '',
  reviews: '',
  deliveryTime: '',
  distance: '',
  location: '',
  description: '',
  subcategories: [],
  status: '',
  phone: '',
};

const sectionId = (cat) => `menu-${String(cat).replace(/\W+/g, '-')}`;

const MenuSkeleton = () => (
  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
    {Array.from({ length: 6 }, (_, i) => (
      <div key={i} className="flex gap-3 rounded-3xl border border-[#eeeeee] bg-white p-4">
        <div className="flex-1 space-y-3">
          <div className="shimmer h-3 w-14 rounded" />
          <div className="shimmer h-4 w-2/3 rounded" />
          <div className="shimmer h-3 w-16 rounded" />
          <div className="shimmer h-3 w-full rounded" />
        </div>
        <div className="shimmer h-[112px] w-[112px] rounded-2xl" />
      </div>
    ))}
  </div>
);

function RestaurantDetail() {
  const { restaurantId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const userId = getUserId();
  const incoming = location.state?.restaurant;

  // What we already know before the API answers (router state, else saved session)
  const base = useMemo(() => {
    const saved = getActiveRestaurant();
    const known = incoming?.id === restaurantId ? incoming : saved?.id === restaurantId ? saved : null;
    return { ...EMPTY_RESTAURANT, ...known, id: restaurantId };
  }, [incoming, restaurantId]);

  /* ---------------- page data ---------------- */
  const [data, setData] = useState({ key: null });
  const loading = !!userId && data.key !== restaurantId;
  const ready = data.key === restaurantId;
  const restaurant = ready ? data.restaurant : base;
  const items = useMemo(() => (ready ? data.items : []), [ready, data.items]);
  const quickIds = ready ? data.quickIds : new Set();
  const cartCount = ready ? data.cartCount : 0;
  const cartTotal = ready ? (data.totals?.total ?? null) : null;

  useEffect(() => {
    if (!userId || !restaurantId) return undefined;
    let cancelled = false;
    loadRestaurantDetail(userId, restaurantId, base)
      .then((d) => !cancelled && setData({ key: restaurantId, ...d }))
      .catch(() => {
        if (cancelled) return;
        toast.error('Could not load this restaurant. Please try again.');
        setData({ key: restaurantId, restaurant: base, items: [], cartCount: 0, offers: [], quickIds: new Set(), totals: null });
      });
    return () => {
      cancelled = true;
    };
  }, [userId, restaurantId, base]);

  // Keep the restaurant for checkout (survives refresh)
  useEffect(() => {
    if (restaurant.name) saveActiveRestaurant(restaurant);
  }, [restaurant]);

  /** Update page data only if it still belongs to this restaurant */
  const patch = useCallback(
    (fn) => setData((prev) => (prev.key === restaurantId ? { ...prev, ...fn(prev) } : prev)),
    [restaurantId],
  );

  /* ---------------- menu filtering + categories ---------------- */
  const [dishSearch, setDishSearch] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [activeCategory, setActiveCategory] = useState('');

  const visibleItems = useMemo(() => {
    const q = dishSearch.trim().toLowerCase();
    return items.filter(
      (it) => (!vegOnly || it.isVeg) && (!q || it.name.toLowerCase().includes(q) || it.description.toLowerCase().includes(q)),
    );
  }, [items, dishSearch, vegOnly]);

  const sections = useMemo(() => {
    const map = new Map();
    visibleItems.forEach((it) => {
      if (!map.has(it.category)) map.set(it.category, []);
      map.get(it.category).push(it);
    });
    return [...map.entries()].map(([name, list]) => ({ name, items: list, count: list.length }));
  }, [visibleItems]);

  const currentCategory = sections.some((s) => s.name === activeCategory) ? activeCategory : sections[0]?.name || '';

  // Scroll spy: highlight the category currently on screen
  useEffect(() => {
    if (sections.length < 2) return undefined;
    const obs = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActiveCategory(e.target.dataset.cat)),
      { rootMargin: `-${stickyOffset()}px 0px -60% 0px` },
    );
    sections.forEach((s) => {
      const el = document.getElementById(sectionId(s.name));
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [sections]);

  const scrollToCategory = (cat) => {
    setActiveCategory(cat);
    const el = document.getElementById(sectionId(cat));
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - stickyOffset() + 8, behavior: 'smooth' });
  };

  /* ---------------- cart ---------------- */
  const [pendingId, setPendingId] = useState(null);

  const refreshCart = useCallback(async () => {
    const [menu, totals] = await Promise.all([
      loadMenu(userId, restaurantId),
      loadCartTotals(userId).catch(() => null),
    ]);
    patch(() => ({ items: menu.items, cartCount: menu.cartCount, totals }));
  }, [userId, restaurantId, patch]);

  /** Backend sets the ABSOLUTE quantity (0 removes). Keeps the item's current addons by default. */
  const setItemQty = async (item, quantity, addonIds = item.selectedAddonIds) => {
    setPendingId(item.id);
    try {
      const res = await addRestaurantToCart({
        user_id: userId,
        vendor_id: restaurantId,
        item_id: item.id,
        quantity,
        addons: addonIds,
      });
      if (!isOk(res)) {
        toast.error(res?.msg || 'Could not update cart');
        return false;
      }
      await refreshCart();
      return true;
    } finally {
      setPendingId(null);
    }
  };

  /* ---------------- addons popup ---------------- */
  const [addons, setAddons] = useState(null); // null = closed
  const [addonsSaving, setAddonsSaving] = useState(false);
  const closeAddons = useCallback(() => setAddons(null), []);

  /**
   * Add / − / + on a card just open the modal. Nothing changes by itself:
   * the quantity starts at the current cart quantity (1 if not in cart) and the
   * user changes it inside the modal; add-ons load only when the user asks.
   */
  const openItem = (item) => {
    setAddons({
      item,
      loaded: false, // add-ons not fetched yet
      loading: false,
      groups: [],
      selected: {},
      previewTotal: null,
      quantity: item.cartQuantity || 1,
      dirty: false,
    });
  };

  /** "Add add-ons & toppings" inside the modal -> addionsToppingsByRestaurant */
  const loadItemAddons = async () => {
    const item = addons?.item;
    if (!item) return;
    const sameItem = (prev) => prev && prev.item.id === item.id;
    setAddons((prev) => (sameItem(prev) ? { ...prev, loading: true } : prev));
    try {
      const options = await loadAddons(userId, item);
      setAddons((prev) =>
        sameItem(prev)
          ? {
              ...prev,
              ...options,
              loaded: true,
              loading: false,
              // keep the quantity the user already chose in the modal
              quantity: prev.quantity,
              dirty: true,
            }
          : prev,
      );
    } catch {
      toast.error('Could not load add-ons');
      setAddons((prev) => (sameItem(prev) ? { ...prev, loading: false } : prev));
    }
  };

  const toggleAddon = (group, optionId) =>
    setAddons((prev) => {
      const key = `${group.id}:${optionId}`;
      const selected = { ...prev.selected };
      if (group.required) {
        // single choice
        Object.keys(selected).forEach((k) => k.startsWith(`${group.id}:`) && delete selected[k]);
        selected[key] = true;
      } else if (selected[key]) delete selected[key];
      else selected[key] = true;
      return { ...prev, selected, dirty: true };
    });

  const confirmAddons = async () => {
    const { item, quantity, groups, selected, loaded } = addons;
    // Add-ons never opened: keep whatever add-ons this item already has in the cart
    if (!loaded) {
      setAddonsSaving(true);
      const ok = await setItemQty(item, quantity, quantity > 0 ? item.selectedAddonIds : []);
      setAddonsSaving(false);
      if (ok) closeAddons();
      return;
    }
    if (quantity > 0) {
      const missing = groups
        .filter((g) => g.required && !Object.keys(selected).some((k) => k.startsWith(`${g.id}:`)))
        .map((g) => g.title);
      if (missing.length) {
        toast.warn(`Please select: ${missing.join(', ')}`);
        return;
      }
    }
    const addonIds = [...new Set(Object.keys(selected).map((k) => k.split(':').pop()))];
    setAddonsSaving(true);
    const ok = await setItemQty(item, quantity, quantity > 0 ? addonIds : []);
    setAddonsSaving(false);
    if (ok) closeAddons();
  };

  /* ---------------- quick order ---------------- */
  const [quick, setQuick] = useState(null); // null = closed, else { items }
  const [quickLoading, setQuickLoading] = useState(false);
  const [quickSubmitting, setQuickSubmitting] = useState(false);
  const closeQuick = useCallback(() => setQuick(null), []);

  const setQuickId = (id, on) =>
    patch((prev) => {
      const next = new Set(prev.quickIds);
      if (on) next.add(id);
      else next.delete(id);
      return { quickIds: next };
    });

  // Backend toggles the item; update optimistically and roll back on failure
  const toggleQuick = async (item) => {
    const wasOn = quickIds.has(item.id);
    setQuickId(item.id, !wasOn);
    const res = await toggleRestaurantQuickOrder({ user_id: userId, vendor_id: restaurantId, item_id: item.id });
    if (res?.result === false) {
      setQuickId(item.id, wasOn);
      toast.error(res?.msg || 'Could not update Quick Order');
    }
  };

  const openQuick = async () => {
    setQuickLoading(true);
    try {
      const list = await loadQuickOrder(userId, restaurantId);
      patch(() => ({ quickIds: new Set(list.map((q) => q.id)) }));
      setQuick({ items: list });
    } catch {
      toast.error('Could not load Quick Order');
    } finally {
      setQuickLoading(false);
    }
  };

  const removeFromQuick = async (it) => {
    setQuick((prev) => ({ items: prev.items.filter((x) => x.id !== it.id) }));
    setQuickId(it.id, false);
    await toggleRestaurantQuickOrder({ user_id: userId, vendor_id: restaurantId, item_id: it.id });
  };

  const setQuickQty = (id, quantity) =>
    setQuick((prev) => ({ items: prev.items.map((x) => (x.id === id ? { ...x, quantity: Math.max(1, quantity) } : x)) }));

  const goToCheckout = () => navigate('/restaurant/checkout', { state: { restaurant } });

  const checkoutQuick = async () => {
    setQuickSubmitting(true);
    try {
      // Sequential: the cart API is not safe for parallel writes
      for (const it of quick.items) {
        const res = await addRestaurantToCart({
          user_id: userId,
          vendor_id: restaurantId,
          item_id: it.id,
          quantity: it.quantity,
          addons: it.addonIds,
        });
        if (!isOk(res)) {
          toast.error(res?.msg || `Could not add ${it.name}`);
          await refreshCart();
          return;
        }
      }
      closeQuick();
      goToCheckout();
    } finally {
      setQuickSubmitting(false);
    }
  };

  /* ---------------- image ---------------- */
  const [showImage, setShowImage] = useState(false);
  const closeImage = useCallback(() => setShowImage(false), []);

  const showCartBar = cartCount > 0 && !addons && !quick;
  const filtersActive = dishSearch.trim() !== '' || vegOnly;

  return (
    <div className="flex min-h-screen flex-col bg-gray-50/50" style={{ paddingBottom: showCartBar ? 110 : 32 }}>
      <main className="w-full">
        <RestaurantHero
          restaurant={restaurant}
          loading={loading}
          onBack={() => navigate(-1)}
          onViewPhoto={() => setShowImage(true)}
          onQuickOrder={openQuick}
          quickCount={quickIds.size}
          quickLoading={quickLoading}
        />

        {restaurant.status === 'closed' && (
          <div className="mt-5 px-4 sm:px-6 lg:px-10">
            <p className="rounded-2xl border border-[#f9d9d7] bg-[#fdf3f2] px-4 py-3 text-[13px] font-semibold text-[#b1273a]">
              This restaurant is closed right now. You can browse the menu, but orders may not be accepted.
            </p>
          </div>
        )}

        <div className="px-4 sm:px-6 lg:px-10">
          <OffersStrip offers={ready ? data.offers : []} />
          <div className="mb-6 mt-10">
            <MenuHeader
              restaurantName={restaurant.name}
              dishCount={visibleItems.length}
              loading={loading}
              search={dishSearch}
              onSearch={setDishSearch}
            />
          </div>
        </div>

        <MenuToolbar
          loading={loading}
          vegOnly={vegOnly}
          onVegOnly={setVegOnly}
          categories={sections}
          active={currentCategory}
          onSelect={scrollToCategory}
        />

        <section className="px-4 pt-8 sm:px-6 lg:px-10">
          {loading ? (
            <MenuSkeleton />
          ) : items.length === 0 ? (
            <EmptyBlock icon={UtensilsCrossed} title="No menu items available" text="The menu is being updated. Please check back soon." />
          ) : sections.length === 0 ? (
            <EmptyBlock
              icon={Search}
              title="No dishes match"
              text="Try a different search or turn off filters."
              action={
                filtersActive && (
                  <button
                    onClick={() => {
                      setDishSearch('');
                      setVegOnly(false);
                    }}
                    className="mt-5 rounded-full bg-[#0a0a0a] px-5 py-2.5 text-[12.5px] font-bold text-white transition active:scale-95"
                  >
                    Clear filters
                  </button>
                )
              }
            />
          ) : (
            sections.map((section) => (
              <div key={section.name} id={sectionId(section.name)} data-cat={section.name} className="mb-12">
                <div className="mb-6 flex items-center gap-3 px-1">
                  <span className="h-8 w-1.5 rounded-full bg-gradient-to-b from-[#FC8019] to-[#7c2d12]" />
                  <h2 className="text-[20px] font-black tracking-tight text-[#0a0a0a] sm:text-[24px]">{section.name}</h2>
                  <span className="rounded-full bg-gradient-to-r from-[#FC8019] to-[#ff9a3c] px-2.5 py-0.5 text-[11px] font-black text-white shadow-sm">
                    {section.count} {section.count === 1 ? 'item' : 'items'}
                  </span>
                  <div className="h-px flex-1 bg-gradient-to-r from-[#f3d9c2] to-transparent" />
                </div>

                <div className="grid grid-cols-1 gap-x-4 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
                  {section.items.map((item) => (
                    <MenuItemCard
                      key={item.id}
                      item={item}
                      busy={pendingId === item.id}
                      isQuick={quickIds.has(item.id)}
                      onAdd={(it) => openItem(it)}
                      onChangeQty={(it) => openItem(it)}
                      onToggleQuick={toggleQuick}
                    />
                  ))}
                </div>
              </div>
            ))
          )}
        </section>
      </main>

      {showImage && restaurant.image && <ImageLightbox src={restaurant.image} alt={restaurant.name} onClose={closeImage} />}

      {quick && (
        <QuickOrderModal
          items={quick.items}
          submitting={quickSubmitting}
          onClose={closeQuick}
          onRemove={removeFromQuick}
          onQuantityChange={setQuickQty}
          onCheckout={checkoutQuick}
        />
      )}

      {addons && (
        <AddonsModal
          popup={addons}
          submitting={addonsSaving}
          onClose={closeAddons}
          onToggle={toggleAddon}
          onQuantity={(q) => setAddons((prev) => ({ ...prev, quantity: Math.max(0, q), dirty: true }))}
          onLoadAddons={loadItemAddons}
          onConfirm={confirmAddons}
        />
      )}

      {showCartBar && <CartBar count={cartCount} total={cartTotal} onClick={goToCheckout} />}
    </div>
  );
}

export default RestaurantDetail;

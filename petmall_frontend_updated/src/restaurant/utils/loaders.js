// Plain async loaders (no hooks). Pages call these inside useEffect.
import {
  getAddonsToppingsByRestaurant,
  getAllRestaurants,
  getRestaurantBanners,
  getRestaurantCart,
  getRestaurantCuisines,
  getRestaurantItems,
  getRestaurantOfferByVendor,
  getRestaurantQuickOrder,
} from '../api/restaurantApi';
import {
  flattenMenu,
  fullImg,
  isOk,
  mapApiBanner,
  mapApiCuisine,
  mapApiRestaurant,
  mapQuickOrderItem,
  pickCartTotals,
} from './mappers';

const list = (res) => (isOk(res) && Array.isArray(res?.data) ? res.data : []);

export const loadBanners = async (userid) =>
  list(await getRestaurantBanners({ userid }))
    .map(mapApiBanner)
    .filter((b) => b.image);

export const loadRestaurants = async (userid) =>
  list(await getAllRestaurants({ userid })).map(mapApiRestaurant);

/**
 * Restaurant home data, fetched ONCE in parallel
 * (previously each section fetched its own copy of the same APIs).
 * Cuisines are limited to those at least one nearby restaurant serves.
 */
export const loadRestaurantHome = async (userid) => {
  const [banners, restaurants, cuisinesRes] = await Promise.all([
    loadBanners(userid),
    loadRestaurants(userid),
    getRestaurantCuisines({ userid }),
  ]);

  const served = new Set(
    restaurants.flatMap((r) => r.subcategories.map((s) => s.trim().toLowerCase())),
  );
  const cuisines = list(cuisinesRes)
    .map(mapApiCuisine)
    .filter((c) => c.name && served.has(c.name.trim().toLowerCase()));

  return { banners, restaurants, cuisines };
};

/* ----------------------------- detail page ----------------------------- */


const LIVE_FIELDS = ['location', 'deliveryTime', 'distance', 'description', 'status', 'rating', 'ratingNum', 'reviews', 'phone'];
const IDENTITY_FIELDS = ['name', 'image', 'businessLogo'];
const filled = (v) => (Array.isArray(v) ? v.length > 0 : v !== '' && v !== null && v !== undefined);

/**
 * Merge restaurant info: `base` (from router state / session) + fields the
 * menu API returns. Live fields (status, address, timing) prefer the API,
 * identity fields (name, image) keep what we already had.
 */
export const mergeRestaurant = (base, fromApi) => {
  const out = { ...base };
  LIVE_FIELDS.forEach((k) => filled(fromApi[k]) && (out[k] = fromApi[k]));
  IDENTITY_FIELDS.forEach((k) => !filled(out[k]) && filled(fromApi[k]) && (out[k] = fromApi[k]));
  if (fromApi.subcategories.length) out.subcategories = fromApi.subcategories;
  return out;
};

/** Menu items + cart count (refetched after every cart change for cart_quantity). */
export const loadMenu = async (userid, vendorId) => {
  const res = await getRestaurantItems({ userid, vendor_id: vendorId });
  return {
    items: flattenMenu(res),
    cartCount: Number(res?.restaurant_cart_count ?? 0) || 0,
    info: mapApiRestaurant({ ...res, restaurant_status: res?.restaurant_status ?? res?.is_open }),
  };
};

export const loadCartTotals = async (userid) => pickCartTotals(await getRestaurantCart({ user_id: userid }));

export const loadQuickOrder = async (userid, vendorId) => {
  const res = await getRestaurantQuickOrder({ user_id: userid, vendor_id: vendorId });
  return Array.isArray(res?.data) ? res.data.map(mapQuickOrderItem) : [];
};

/** Everything the detail page needs on first load, in parallel. */
export const loadRestaurantDetail = async (userid, vendorId, base) => {
  const [menu, offersRes, quickItems, totals] = await Promise.all([
    loadMenu(userid, vendorId),
    getRestaurantOfferByVendor({ userid, vendor_id: vendorId }),
    loadQuickOrder(userid, vendorId).catch(() => []),
    loadCartTotals(userid).catch(() => null),
  ]);

  let restaurant = mergeRestaurant(base, menu.info);
  // Opened via direct link / refresh without any saved info -> find it in the nearby list
  if (!restaurant.name) {
    const found = (await loadRestaurants(userid).catch(() => [])).find((r) => r.id === vendorId);
    if (found) restaurant = mergeRestaurant(found, menu.info);
  }

  const offers = (isOk(offersRes) && Array.isArray(offersRes?.data) ? offersRes.data : []).map((o, i) => ({
    code: o?.coupon_code ?? o?.code ?? `OFFER${i}`,
    label: o?.offer_text ?? o?.label ?? o?.title ?? 'Special Offer',
  }));

  const quickIds = new Set([
    ...quickItems.map((q) => q.id),
    ...menu.items.filter((it) => it.quickStatus).map((it) => it.id),
  ]);

  return { restaurant, items: menu.items, cartCount: menu.cartCount, offers, quickIds, totals };
};

/** addionsToppingsByRestaurant -> { groups, selected, quantity, previewTotal } for AddonsModal */
export const loadAddons = async (userid, item) => {
  const res = await getAddonsToppingsByRestaurant({ item_id: item.id, user_id: userid });

  let data = res?.data;
  if (data?.data && !data?.base_addons && !data?.base_toppings) data = data.data;
  if (!data?.base_addons && !data?.base_toppings && (res?.base_addons || res?.base_toppings)) data = res;

  const toGroup = (g, kind) => ({
    id: `${kind}-${g?.id}`,
    title: g?.title || (kind === 'a' ? 'Add-ons' : 'Toppings'),
    required: String(g?.is_required) === '1',
    options: (g?.addons || g?.toppings || []).map((a) => ({
      id: String(a?.id),
      name: a?.name || '',
      price: Number(a?.price ?? 0) || 0,
      image: a?.image ? fullImg(a.image) : '',
    })),
  });

  const groups = [
    ...(Array.isArray(data?.base_addons) ? data.base_addons.map((g) => toGroup(g, 'a')) : []),
    ...(Array.isArray(data?.base_toppings) ? data.base_toppings.map((g) => toGroup(g, 't')) : []),
  ].filter((g) => g.options.length > 0);

  // Pre-select: options already in the cart, else the free/first option of required groups
  const already = new Set(item.selectedAddonIds);
  const selected = {};
  groups.forEach((g) => {
    const inCart = g.options.filter((o) => already.has(o.id));
    const pick = inCart.length
      ? inCart
      : g.required
        ? [g.options.find((o) => o.price === 0) || g.options[0]]
        : [];
    pick.forEach((o) => (selected[`${g.id}:${o.id}`] = true));
  });

  return {
    groups,
    selected,
    quantity: Number(data?.cart?.quantity) || item.cartQuantity || 1,
    previewTotal: data?.cart?.total_price != null ? Number(data.cart.total_price) : null,
  };
};

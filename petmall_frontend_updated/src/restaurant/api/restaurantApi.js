import { apiClient } from '@/shared/api/client';
import { getUserCoords } from '@/shared/utils/location';
import { getUserId } from '@/shared/utils/auth';

// ============================================================================
// Restaurant APIs. Every function resolves (never throws) with the backend
// payload, or `{ result: false, msg, data }` on network/validation failure.
// ============================================================================

// Restaurant category id (fixed in backend)
export const RESTAURANT_CATEGORY_ID = '118';

const str = (v) => (v === undefined || v === null ? '' : String(v));

// lat/lng always from localStorage (userLocation_v2)
const getCoords = () => {
  const { lat, lng } = getUserCoords() || {};
  return { lat: lat ? String(lat) : '', lng: lng ? String(lng) : '' };
};

const post = async (url, body, fallbackMsg, fallbackData = []) => {
  try {
    const res = await apiClient.post(url, body);
    return res?.data;
  } catch (error) {
    return {
      result: false,
      msg: error?.response?.data?.msg || fallbackMsg,
      data: fallbackData,
    };
  }
};

const missing = (msg = 'missing params') => ({ result: false, msg, data: [] });

/** APIs that cannot work without user + location. */
const postWithLocation = (url, extra, fallbackMsg, userid = getUserId()) => {
  const { lat, lng } = getCoords();
  if (!userid || !lat || !lng) return Promise.resolve(missing());
  return post(url, { userid: str(userid), lat, lng, ...extra }, fallbackMsg);
};

/* ----------------------------- Discovery ----------------------------- */

export const getRestaurantBanners = ({ userid } = {}) =>
  postWithLocation('/Api_user/get_restaurant_banners', {}, 'Banner fetch failed', userid);

export const getAllRestaurants = ({ userid } = {}) =>
  postWithLocation('/Api_user/allRestaurants', {}, 'Restaurants fetch failed', userid);

/** All restaurant cuisines (sub categories) of category 118. */
export const getRestaurantCuisines = ({ userid } = {}) =>
  postWithLocation(
    '/Api_user/subCategory_Restaurant',
    { category_id: RESTAURANT_CATEGORY_ID },
    'Cuisines fetch failed',
    userid,
  );

/** Restaurants of one cuisine. Response also carries `subcategory.name`. */
export const getRestaurantsByCuisine = ({ userid, subcategory_id }) =>
  postWithLocation(
    '/Api_user/subcateByRestaurant',
    { category_id: RESTAURANT_CATEGORY_ID, subcategory_id: str(subcategory_id) },
    'Subcategory fetch failed',
    userid,
  );

/* ----------------------------- Restaurant detail ----------------------------- */

export const getRestaurantItems = ({ userid, vendor_id }) =>
  post('/Api_user/restaurant_get_items', { userid, vendor_id }, 'Menu fetch failed');

export const getRestaurantOfferByVendor = ({ userid, vendor_id }) =>
  post(
    '/Api_user/restaurant_offer_by_vendor',
    {
      userid: str(userid),
      ...getCoords(),
      category_id: RESTAURANT_CATEGORY_ID,
      vendor_id: str(vendor_id),
    },
    'Offer fetch failed',
  );

export const getAddonsToppingsByRestaurant = ({ item_id, user_id }) =>
  post(
    '/Api_user/addionsToppingsByRestaurant',
    { item_id: str(item_id), user_id: str(user_id) },
    'Addons fetch failed',
    null,
  );

/* ----------------------------- Quick order ----------------------------- */

/** Toggles an item in the quick-order list (backend toggles). */
export const toggleRestaurantQuickOrder = ({ user_id, vendor_id, item_id }) =>
  post(
    '/Api_user/restaurant_quick_order',
    { user_id: str(user_id), vendor_id: str(vendor_id), item_id: str(item_id) },
    'Quick order failed',
  );

export const getRestaurantQuickOrder = ({ user_id, vendor_id }) =>
  post(
    '/Api_user/get_quick_order',
    {
      user_id: str(user_id),
      ...getCoords(),
      category_id: RESTAURANT_CATEGORY_ID,
      vendor_id: str(vendor_id),
    },
    'Quick order fetch failed',
  );

/* ----------------------------- Cart ----------------------------- */

/** Backend sets the ABSOLUTE quantity (0 = remove). addons = comma separated ids. */
export const addRestaurantToCart = ({ user_id, vendor_id, item_id, quantity = 1, addons = [] }) =>
  post(
    '/Api_user/restaurant_add_to_cart',
    {
      user_id: str(user_id),
      vendor_id: str(vendor_id),
      item_id: str(item_id),
      quantity: str(quantity),
      addons: Array.isArray(addons) ? addons.join(',') : str(addons),
    },
    'Add to cart failed',
  );

export const getRestaurantCart = ({ user_id, orderBookingType = 'Delivery' }) =>
  post(
    '/Api_user/restaurant_get_cart',
    { user_id: str(user_id), orderBookingType: str(orderBookingType), ...getCoords() },
    'Cart fetch failed',
  );

/* ----------------------------- Coupons ----------------------------- */

export const getRestaurantCouponCodes = ({ userid }) =>
  userid
    ? post('/Api_user/restaurant_get_coupon_codes', { userid: str(userid) }, 'Coupon fetch failed')
    : Promise.resolve(missing('REQ: userid'));

export const applyRestaurantCoupon = ({ userid, coupon_code_id }) =>
  userid && coupon_code_id
    ? post(
        '/Api_user/retaurant_apply_coupon',
        { userid: str(userid), coupon_code_id: str(coupon_code_id) },
        'Apply coupon failed',
      )
    : Promise.resolve(missing('userid & coupon_code_id required'));

export const removeRestaurantCoupon = ({ userid, coupon_code_id }) => {
  if (!userid) return Promise.resolve(missing('userid required'));
  const body = { userid: str(userid) };
  if (coupon_code_id) body.coupon_code_id = str(coupon_code_id);
  return post('/Api_user/restaurant_remove_coupon', body, 'Remove coupon failed');
};

/* ----------------------------- Order ----------------------------- */

const REQUIRED_ORDER_FIELDS = [
  'user_id',
  'vendor_id',
  'address_id',
  'finalamount',
  'payamount',
  'wallet_type',
];

export const placeRestaurantOrder = (payload) => {
  const lacking = REQUIRED_ORDER_FIELDS.filter((k) => str(payload?.[k]) === '');
  if (lacking.length) return Promise.resolve(missing(`Required: ${lacking.join(', ')}`));

  const body = {};
  Object.entries(payload).forEach(([k, v]) => {
    if (str(v) !== '') body[k] = str(v);
  });
  return post('/Api_user/restaurant_order_place', body, 'Order place failed');
};

export const getRestaurantBookingById = (bookedId, userid) =>
  post(
    '/Api_user/restaurant_get_book_detail',
    { userid: str(userid), booked_id: str(bookedId) },
    'Booking not found',
    null,
  );

// API response -> UI objects. All restaurant pages use these, so every card,
// banner and detail page sees the same shape.

/* ----------------------------- primitives ----------------------------- */

export const fullImg = (img) => {
  if (!img || typeof img !== 'string' || img === 'undefined') return '';
  if (/^(https?:|data:)/i.test(img)) return img;
  return `${import.meta.env.VITE_IMAGE_BASE_URL || ''}${img}`;
};

export const toNumber = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = parseFloat(String(v).replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? n : null;
};

/** 'open' | 'closed' | '' */
export const normalizeStatus = (raw) => {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'open' || s === '1' || s === 'true') return 'open';
  if (s === 'closed' || s === '0' || s === 'false') return 'closed';
  return '';
};

/** "10 min" / "10" / 10  ->  "10-30 min" */
export const formatDeliveryRange = (min, max) => {
  const a = String(min ?? '').replace(/[^0-9]/g, '');
  const b = String(max ?? '').replace(/[^0-9]/g, '');
  if (a && b) return a === b ? `${a} min` : `${a}-${b} min`;
  if (a || b) return `${a || b} min`;
  return '';
};

export const getInitials = (name = '') => {
  const words = String(name).trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'R';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
};

export const money = (n) => {
  const v = Number(n) || 0;
  return `$${v.toFixed(Number.isInteger(v) ? 0 : 2)}`;
};

/** Backend can wrap lists as data / data.data / items. */
export const isOk = (res) => res?.result === true || res?.status === true || res?.result === 'true';

/* ----------------------------- restaurant ----------------------------- */

export const mapApiRestaurant = (r = {}, index = 0) => {
  const ratingNum = toNumber(r.review ?? r.rating ?? r.average_rating);
  const subcategories = Array.isArray(r.subcategories)
    ? r.subcategories.filter(Boolean).map(String)
    : [];

  return {
    id: String(r.vendor_id ?? r.id ?? r.restaurant_id ?? `r-${index}`),
    name: r.shop_name || r.name || r.restaurant_name || '',
    image: fullImg(r.image || r.restaurant_image || r.cover_image || ''),
    businessLogo: fullImg(r.business_logo || r.logo || r.restaurant_logo || ''),
    rating: ratingNum && ratingNum > 0 ? String(r.review ?? r.rating ?? r.average_rating) : '',
    ratingNum: ratingNum && ratingNum > 0 ? ratingNum : null,
    reviews: r.total_reviews || '',
    deliveryTime: formatDeliveryRange(r.minimum_delivery_time, r.maximum_delivery_time),
    distance: r.distance || '',
    distanceNum: toNumber(r.distance),
    location: r.shopaddress || r.address || r.restaurant_address || '',
    description: r.business_description || '',
    offer: r.offer || r.offer_text || '',
    subcategories,
    status: normalizeStatus(r.restaurant_status),
    phone: r.phone || r.mobile || '',
  };
};

export const mapApiCuisine = (c = {}) => ({
  id: String(c.id ?? ''),
  name: c.sub_category_name ?? c.category_name ?? c.name ?? '',
  desc: c.sub_category_description ?? c.description ?? '',
  image: fullImg(c.image ?? ''),
});

export const mapApiBanner = (b = {}, index = 0) => ({
  id: String(b.id ?? index),
  vendorId: String(b.vendor_id ?? ''),
  image: fullImg(b.image || b.banner_image || b.banner || b.image_url || ''),
  title: b.title || '',
  restaurantName: b.restaurant_name || '',
  description: b.business_description || '',
  address: b.restaurant_address || '',
  deliveryTime: formatDeliveryRange(b.minimum_delivery_time, b.maximum_delivery_time),
  rating: Number(b.average_rating) > 0 ? Number(b.average_rating).toFixed(1) : '',
  reviews: Number(b.total_reviews) > 0 ? String(b.total_reviews) : '',
  distance: b.distance || '',
});

/* ----------------------------- menu ----------------------------- */

const detectVeg = (m) => {
  const t = String(m?.item_type ?? m?.type ?? '').toLowerCase();
  if (t.includes('non') || t.includes('chicken') || t.includes('egg')) return false;
  return t.includes('veg') || m?.is_veg === true || m?.is_veg === '1' || m?.isVeg === true;
};

export const mapApiMenuItem = (m = {}, index = 0) => {
  const unitPrice = Number(m.unit_price ?? m.price ?? m.item_price ?? 0) || 0;
  const discountPrice = Number(m.discount_price ?? 0) || 0;
  // Backend cart always charges discount_price when present
  const price = discountPrice > 0 ? discountPrice : unitPrice;

  return {
    id: String(m.id ?? m.item_id ?? `m-${index}`),
    name: String(m.name ?? m.item_name ?? '').trim(),
    price,
    originalPrice: discountPrice > 0 && discountPrice < unitPrice ? unitPrice : null,
    // Shown on the card exactly as the API sends them: unit_price struck through, discount_price beside it
    unitPriceText: String(m.unit_price ?? m.price ?? m.item_price ?? '').trim(),
    discountPriceText: discountPrice > 0 ? String(m.discount_price).trim() : '',
    description: m.description ?? m.item_description ?? '',
    category: m.category ?? m.menu_name ?? 'Menu',
    isVeg: detectVeg(m),
    isBestseller: m.is_bestseller === true || m.is_bestseller === '1' || m.isBestseller === true,
    image: fullImg(m.item_image || m.image || m.item_image_url || ''),
    quickStatus: m.quick_status === true || m.quick_status === 1 || m.quick_status === '1',
    cartQuantity: Number(m.cart_quantity ?? 0) || 0,
    discountPercent: Number(m.discount_percent ?? m.discount_percentage ?? 0) || 0,
    selectedAddonIds: Array.isArray(m.addons)
      ? m.addons.filter((a) => a?.is_selected === true).map((a) => String(a.id))
      : [],
  };
};

/** restaurant_get_items response -> flat item list (category = menu group name) */
export const flattenMenu = (res) => {
  if (isOk(res) && Array.isArray(res?.data)) {
    return res.data.flatMap((group) => {
      const category = group?.menu_name || group?.category_name || 'Menu';
      const items = Array.isArray(group?.items) ? group.items : [];
      return items.map((item, i) => mapApiMenuItem({ ...item, category }, i));
    });
  }
  return Array.isArray(res?.items) ? res.items.map(mapApiMenuItem) : [];
};

/** get_quick_order list entry -> popup item */
export const mapQuickOrderItem = (q = {}, idx = 0) => {
  const it = q.item || q;
  const unit = Number(it.unit_price ?? it.price ?? 0) || 0;
  const disc = Number(it.discount_price ?? 0) || 0;
  return {
    id: String(it.item_id ?? it.id ?? `qo-${idx}`),
    name: it.item_name || it.name || 'Item',
    image: fullImg(it.item_image || it.image || ''),
    price: Number(it.price ?? (disc > 0 && disc < unit ? disc : unit)) || 0,
    quantity: Math.max(1, Number(it.quantity ?? 1) || 1),
    isVeg: detectVeg(it),
    description: it.item_description ?? it.description ?? '',
    addonIds: String(it.addion ?? '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean),
  };
};

/* ----------------------------- cart totals ----------------------------- */

const firstNum = (objs, keys) => {
  for (const o of objs) {
    if (!o || typeof o !== 'object') continue;
    for (const k of keys) {
      const n = toNumber(o[k]);
      if (n !== null) return n;
    }
  }
  return null;
};

/** restaurant_get_cart response -> totals (all computed by backend). null if none. */
export const pickCartTotals = (res) => {
  if (!res || typeof res !== 'object') return null;
  const d = res.data && !Array.isArray(res.data) ? res.data : null;
  const objs = [res, d, res.summary, d?.summary, res.cart_summary, d?.cart_summary, res.bill_details, d?.bill_details];

  const totals = {
    subtotal: firstNum(objs, ['item_total', 'sub_total', 'subtotal', 'items_total']),
    gst: firstNum(objs, ['hst_amount', 'gst_amount', 'gst', 'tax_amount', 'tax']),
    discount: firstNum(objs, ['discount', 'discount_amount']),
    platformFee: firstNum(objs, ['platform_fee', 'platform_charge', 'platformFee']),
    deliveryFee: firstNum(objs, ['delivery_fee', 'delivery_charge', 'deliveryFee']),
    total: firstNum(objs, ['price_final', 'total_amount', 'final_amount', 'grand_total', 'payable_amount', 'to_pay']),
  };

  const taxRaw = objs.map((o) => o?.hst).find((v) => typeof v === 'string' && v.trim() !== '');
  totals.taxLabel = taxRaw ? `HST @ ${taxRaw.trim()}` : null;

  // shown exactly as the API sends it (no formatting / "%" added)
  const pctRaw = objs.map((o) => o?.discount_percent).find((v) => v !== undefined && v !== null && String(v).trim() !== '');
  totals.discountPercent = pctRaw !== undefined ? String(pctRaw).trim() : '';
  // "wallet" = reward credited to the user's wallet after the order
  totals.reward = firstNum(objs, ['wallet', 'reward', 'cashback']);

  const hasAny = ['subtotal', 'gst', 'platformFee', 'deliveryFee', 'total'].some((k) => totals[k] !== null);
  return hasAny ? totals : null;
};

/** restaurant_get_cart response -> list of cart lines */
export const pickCartItems = (res) => {
  const list =
    (Array.isArray(res?.data?.cart_products) && res.data.cart_products) ||
    (Array.isArray(res?.cart_products) && res.cart_products) ||
    (Array.isArray(res?.data?.data) && res.data.data) ||
    (Array.isArray(res?.data) && res.data) ||
    (Array.isArray(res?.items) && res.items) ||
    [];

  return list.map((it, idx) => ({
    id: String(it.item_id || it.product_id || it.id || idx),
    vendorId: String(it.vendor_id ?? ''),
    name: it.item_name || it.product_name || it.name || 'Item',
    price: Number(it.rate || it.price || 0) || 0,
    qty: Number(it.quantity || it.qty || 1) || 1,
    isVeg:
      it.is_veg === '1' ||
      it.is_veg === true ||
      (/veg/i.test(String(it.selected_service_type || '')) &&
        !/non/i.test(String(it.selected_service_type || ''))),
    image: it.image || '',
    // addon ids of this cart line (kept when only the quantity changes)
    addonIds: parseAddonIds(it.addion ?? it.addons ?? it.addon_ids ?? it.addons_id),
  }));
};

/** "1,2" | [1,2] | [{id:1, is_selected:true}] -> ['1','2'] */
const parseAddonIds = (raw) => {
  if (Array.isArray(raw)) {
    return raw
      .filter((a) => (a && typeof a === 'object' ? a.is_selected !== false : true))
      .map((a) => String(a && typeof a === 'object' ? a.id ?? a.addon_id ?? '' : a))
      .filter(Boolean);
  }
  return String(raw ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
};

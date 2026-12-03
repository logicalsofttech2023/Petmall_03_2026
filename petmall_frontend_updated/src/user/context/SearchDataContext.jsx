import React from 'react';
import { getAllSearchData } from '@/user/api/userApi';
import { getUserId } from '@/shared/utils/auth';
import { getUserCoords } from '@/shared/utils/location';

const SearchDataContext = React.createContext(null);

/** Keywords API se string ya object dono ho sakte hain -> plain string array */
const toKeywordList = (kw) =>
  (Array.isArray(kw) ? kw : [])
    .map((k) => (typeof k === 'string' ? k : k?.keyword ?? k?.name ?? k?.title ?? ''))
    .map((k) => String(k).trim())
    .filter(Boolean);

/** "https://.../a.png,b.png" -> first full URL (product images come comma separated) */
const firstImage = (raw) => {
  const parts = String(raw || '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (!parts.length) return '';
  const first = parts[0];
  return /^(https?:|data:)/i.test(first)
    ? first
    : `${String(import.meta.env.VITE_IMAGE_BASE_URL || '').replace(/\/+$/, '')}/${first.replace(/^\/+/, '')}`;
};

const deliveryRange = (min, max) => {
  const a = String(min ?? '').trim();
  const b = String(max ?? '').trim();
  if (a && b) return a === b ? `${a} min` : `${a}-${b} min`;
  return a || b ? `${a || b} min` : '';
};

const normalize = (row, index) => {
  const keywords = toKeywordList(row.vendorKeywords);
  const type = row.type;
  const business = String(row.business_name || '').trim();
  const name = String(row.name || '').trim();

  // Restaurant / Store -> business name; Dish / Product -> the item's own name
  const title =
    type === 'Restaurant' || type === 'Store' ? business || name : name || business;

  const subtitle =
    type === 'Restaurant Item'
      ? business
        ? `from ${business}`
        : ''
      : type === 'Product'
        ? [row.category_name, row.sub_category_name].filter(Boolean).join(' • ')
        : type === 'Store'
          ? row.category_name || row.bussiness_description || ''
          : row.bussiness_address || row.bussiness_description || '';

  const status = String(row.restaurant_status ?? row.restraurant_status ?? '').trim().toLowerCase();

  return {
    key: `${type}-${row.id}-${index}`,
    type,
    id: String(row.id ?? ''),
    vendorId: String(row.vendor_id ?? row.id ?? ''),
    title: title || 'Untitled',
    name,
    business,
    subtitle,
    address: row.bussiness_address || '',
    distance: row.distance || '',
    rating: Number(row.average_rating) > 0 ? Number(row.average_rating).toFixed(1) : '',
    reviews: Number(row.total_reviews) > 0 ? String(row.total_reviews) : '',
    deliveryTime: deliveryRange(row.minimum_delivery_time, row.maximum_delivery_time),
    status: status === 'open' ? 'open' : status === 'closed' ? 'closed' : '',
    image: firstImage(row.image) || firstImage(row.business_logo) || firstImage(row.shop_image),
    categoryId: String(row.category_id ?? ''),
    categoryName: row.category_name || '',
    subCategoryId: String(row.scat_id ?? ''),
    subCategoryName: row.sub_category_name || '',
    shopImage: firstImage(row.shop_image) || firstImage(row.image),
    keywords,
    // lowercase blob: search ke time ek hi includes() check
    haystack: [title, row.name, row.business_name, row.category_name, row.sub_category_name, ...keywords]
      .filter(Boolean)
      .join(' ')
      .toLowerCase(),
  };
};

export const SearchDataProvider = ({ children }) => {
  const [items, setItems] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const loadedKeyRef = React.useRef('');

  /** Same user + location ke liye dobara API call nahi hoti (force=true se hoti hai). */
  const load = React.useCallback(async (force = false) => {
    const userid = getUserId();
    const coords = getUserCoords();
    if (!userid || !coords) return;

    const key = `${userid}|${coords.lat}|${coords.lng}`;
    if (!force && loadedKeyRef.current === key) return;
    loadedKeyRef.current = key; // in-flight par bhi set => duplicate call nahi

    setLoading(true);
    try {
      const rows = await getAllSearchData({ userid, ...coords });
      if (loadedKeyRef.current !== key) return; // beech me location/user badal gaya
      setItems(rows.map(normalize));
    } catch {
      if (loadedKeyRef.current === key) loadedKeyRef.current = ''; // retry allow
    } finally {
      if (loadedKeyRef.current === key || loadedKeyRef.current === '') setLoading(false);
    }
  }, []);

  const value = React.useMemo(() => ({ items, loading, load }), [items, loading, load]);
  return <SearchDataContext.Provider value={value}>{children}</SearchDataContext.Provider>;
};

export const useSearchData = () => {
  const ctx = React.useContext(SearchDataContext);
  if (!ctx) throw new Error('useSearchData must be used inside <SearchDataProvider>');
  return ctx;
};
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ShieldCheck,
  Package,
  BadgePercent,
  Plus,
  Minus,
  ShoppingBag,
  Sparkles,
  FileText,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  IMAGE_BASE_URL,
  get_products,
  add_to_cart,
  show_cart,
  category_by_user_subcategory_list,
  getCategories,
  getStored,
} from '@/user/api/userApi';
import WarrantyTermsModal, { DEFAULT_WARRANTY_NOTE } from '@/user/components/services/WarrantyTermsModal';

const PLACEHOLDER_IMAGE = 'https://placehold.co/200x200/e5e7eb/9ca3af?text=No+Image';

const NAVY = '#0B0B2B';
const PURPLE = '#6C4DF6';
const YELLOW = '#FFC20E';
//Work on sheetal
   const SERVICE_TYPE = { home: 'home', onSite: 'onsite' };
   //end this

// Ek page par kitne products dikhane hain
const PAGE_SIZE = 2;

const styles = `
  @keyframes ucShimmer { 0%{background-position:-200% 0} 100%{background-position:200% 0} }
  .uc-shimmer { background:linear-gradient(90deg,#eceaf6 0%,#f7f6fc 50%,#eceaf6 100%); background-size:200% 100%; animation:ucShimmer 1.4s infinite linear; }
  .uc-noscroll::-webkit-scrollbar{display:none} .uc-noscroll{-ms-overflow-style:none;scrollbar-width:none}
  .uc-thin::-webkit-scrollbar{width:4px;height:4px} .uc-thin::-webkit-scrollbar-thumb{background:#E3DEFA;border-radius:9999px}
  .uc-btn-add{border:1.5px solid ${PURPLE};color:${PURPLE};background:#fff;transition:all .2s}
  .uc-btn-add:hover{background:#F1EEFF}
  .uc-btn-primary{background:${YELLOW};color:${NAVY};transition:filter .2s, transform .2s}
  .uc-btn-primary:hover{filter:brightness(.95)}
  .uc-btn-primary:active{transform:scale(.99)}
`;

/* ------------------------------ helpers ------------------------------ */

const getServiceImage = (img) => {
  if (!img) return PLACEHOLDER_IMAGE;
  if (Array.isArray(img)) img = img[0];
  if (typeof img !== 'string') return PLACEHOLDER_IMAGE;
  if (img.startsWith('http://') || img.startsWith('https://') || img.startsWith('data:'))
    return img;
  return `${IMAGE_BASE_URL}/${img.replace(/^\/+/, '')}`;
};

const getLocalStorageSafeUserId = () => {
  try {
    const user = getStored('user', null) || getStored('userData', null);
    return user?.id || user?.user_id || getStored('userId', '') || '';
  } catch {
    return '';
  }
};

const isFoodCategory = (catName, scatId) => {
  const name = String(catName || '')
    .trim()
    .toLowerCase();
  return name === 'food & beverage' || name === 'food and beverage' || String(scatId) === '53';
};

const normType = (v) =>
  String(v || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');

// Service ke radio options (home / on-site / pickup / delivery)
const getServiceOptions = (service) => {
  if (service.isFood) {
    return [
      { label: 'Pickup', value: 'Pickup', aliases: ['pickup'] },
      { label: 'Delivery', value: 'Delivery', aliases: ['delivery'] },
    ];
  }
   // work on sheetal
  return [
    service.showHome && {
      label: service.homeLabel,
      value: SERVICE_TYPE.home,
      aliases: ['home', 'home_service', normType(service.homeLabel)],
    },
    service.showOnSite && {
      label: service.onSiteLabel,
      value: SERVICE_TYPE.onSite,
      aliases: ['on_site', 'onsite', normType(service.onSiteLabel)],
    },
  ].filter(Boolean);
  // end this sheetal work
};

//Work on shetal 
// API se 'home' / 'on_site' / 'onsite' aaye ya label ('Home Data'), dono se option match hoga
const toBackendServiceType = (service, picked) => {
  if (!service || service.isFood) return picked;
  const n = normType(picked);
  if (!n) return picked;
 
  // showHomeService ("Home Data") ya 'home' -> home
  if (n === normType(service.homeLabel) || n === 'home' || n === 'home_service') {
    return SERVICE_TYPE.home;
  }
  // showOnSiteService ("New Data") ya 'on_site' / 'onsite' -> onsite
  if (n === normType(service.onSiteLabel) || n === 'on_site' || n === 'onsite') {
    return SERVICE_TYPE.onSite;
  }
  return picked;
};
// end this sheetal

// API se 'home' / 'on_site' aaye ya label ('Home Data'), dono se option match hoga
const isOptionSelected = (selected, opt) => {
  const n = normType(selected);
  return !!n && (n === normType(opt.value) || opt.aliases.includes(n));
};

// Service name -> URL slug (unicode safe)
const slugify = (str) =>
  String(str || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');

const readJSON = (key) => {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : null;
  } catch {
    return null;
  }
};

const writeJSON = (key, val) => {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // storage full / blocked -> ignore
  }
};

const formatWarrantyDuration = (d) => {
  if (!d) return '180 Days';
  const s = String(d).trim();
  return /^\d+$/.test(s) ? `${s} Days` : s;
};

// Sirf "> 0" check ke liye (display backend ki string se hota hai)
const toNum = (v) => parseFloat(String(v ?? '0').replace(/,/g, '')) || 0;

// Pagination numbers: max 5 ka sliding window
const getPageNumbers = (total, current) => {
  const maxVisible = 5;
  if (total <= maxVisible) return Array.from({ length: total }, (_, i) => i + 1);
  let start = Math.max(1, current - Math.floor(maxVisible / 2));
  let end = start + maxVisible - 1;
  if (end > total) {
    end = total;
    start = end - maxVisible + 1;
  }
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
};

/* --------------------------- small components --------------------------- */
/** 2 line ke baad clamp, text lamba ho tabhi "Read more" dikhta hai */
function ExpandableText({ text, className = '' }) {
  const ref = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [clamped, setClamped] = useState(false);

  useEffect(() => {
    const check = () => {
      const el = ref.current;
      if (el && !expanded) setClamped(el.scrollHeight > el.clientHeight + 1);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, [text, expanded]);

  return (
    <div className={className}>
      <p
        ref={ref}
        className={`text-xs sm:text-[13px] leading-relaxed text-gray-600 ${
          expanded ? '' : 'line-clamp-2'
        }`}
      >
        {text}
      </p>
      {(clamped || expanded) && (
       <button
  type="button"
  onClick={() => setExpanded((v) => !v)}
  className="mt-0.5 text-[2px] font-normal leading-none hover:underline"
  style={{ color: PURPLE }}
>
  {expanded ? 'Show less' : 'Read more'}
</button>
      )}
    </div>
  );
}
function Stepper({ service, qty, onInc, onDec }) {
  return (
    <div className="flex items-center justify-between w-28 rounded-xl uc-btn-add px-2.5 py-1.5 shadow-md">
      <button
        onClick={() => onDec(service)}
        aria-label="Decrease quantity"
        className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-[#E3DEFA] transition"
      >
        <Minus size={14} strokeWidth={3} />
      </button>
      <span className="font-bold text-sm">{qty}</span>
      <button
        onClick={() => onInc(service)}
        aria-label="Increase quantity"
        className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-[#E3DEFA] transition"
      >
        <Plus size={14} strokeWidth={3} />
      </button>
    </div>
  );
}

function SubTile({ sub, active, onSelect, size = 'w-14 h-14', stacked = true }) {
  return (
    <button
      onClick={() => onSelect(sub.id)}
      className={`group flex ${stacked ? 'flex-col' : 'flex-col'} items-center gap-1.5 rounded-xl p-1.5 transition ${
        active ? 'bg-[#F1EEFF]' : 'hover:bg-[#FAFAFF]'
      }`}
    >
      <div
        className={`${size} rounded-xl overflow-hidden bg-[#F5F5FC] shadow-sm transition ${
          active ? 'ring-2 ring-[#6C4DF6] ring-offset-2' : 'group-hover:shadow-md'
        }`}
      >
        <img
          src={sub.image || PLACEHOLDER_IMAGE}
          alt={sub.name}
          className="w-full h-full object-cover"
          onError={(e) => {
            e.currentTarget.src = PLACEHOLDER_IMAGE;
          }}
        />
      </div>
      <span
        className={`text-[11px] text-center leading-tight line-clamp-2 ${
          active ? 'font-bold' : 'text-gray-600'
        }`}
        style={active ? { color: PURPLE } : undefined}
      >
        {sub.name}
      </span>
    </button>
  );
}

/* ------------------------------- main page ------------------------------- */

function ProviderServicesPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams();

  const categoryPath = params?.categorySlug || 'services';

  // URL: /:categorySlug/:serviceSlug  -> id URL me nahi dikhti.
  // Entry/purani URL /:categorySlug/:id (numeric) bhi chalti hai, use turant saaf kar diya jata hai.
  const urlSegments = [params?.id, ...String(params?.['*'] || '').split('/')].filter(Boolean);
  const idInUrl = /^\d+$/.test(urlSegments[0] || '');
  const serviceSlug = (idInUrl ? urlSegments[1] : urlSegments[0]) || '';

  // Provider id: URL (numeric) > router state > is mount ka last id > category ka last saved id
  const [lastId, setLastId] = useState('');
  const warrantyLock = useRef(new Set());

  // Service whose "Warranty Terms & Conditions" modal is open (null = closed)
  const [warrantyTermsFor, setWarrantyTermsFor] = useState(null);
  const closeWarrantyTerms = useCallback(() => setWarrantyTermsFor(null), []);
  const savedLastId = useMemo(() => readJSON(`ps_last_${categoryPath}`), [categoryPath]);

  let providerId = idInUrl ? urlSegments[0] : '';
  if (!providerId) {
    const match = location.pathname.match(/\/provider\/([^/]+)/);
    if (match && match[1]) providerId = match[1];
  }
  if (!providerId) providerId = location.state?.id;
  if (!providerId) providerId = lastId || savedLastId;
  providerId = String(providerId || '');
  // render ke dauraan state adjust (React pattern) -> next render me lastId milega
  if (providerId && providerId !== lastId) setLastId(providerId);

  // Manual URL edit / reload par router state chala jata hai -> last saved state use karo
  const hasNavState = !!location.state;
  const savedState = useMemo(
    () => (providerId ? readJSON(`ps_state_${providerId}`) : null),
    [providerId],
  );
  const providerFromState = location.state || savedState || {};

  const initialCategoryName =
    providerFromState?.categoryName ||
    providerFromState?.category?.name ||
    providerFromState?.category_name ||
    providerFromState?.subCategory ||
    providerFromState?.sub_category_name ||
    providerFromState?.name ||
    '';

  const [catId] = useState(
    String(providerFromState?.categoryId || providerFromState?.cat_id || '23'),
  );

  const [provider, setProvider] = useState({
    id: providerId,
    name: initialCategoryName,
    image: providerFromState?.image || providerFromState?.category?.image || '',
  });

  const [subcategories, setSubcategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedGroup, setSelectedGroup] = useState('');
  const [quantities, setQuantities] = useState({});
  const [warranties, setWarranties] = useState({});
  const [serviceTypes, setServiceTypes] = useState({});
  const [typeErrors, setTypeErrors] = useState({});
  // CHANGED: backendCartTotal ki jagah poora show_cart response
  const [cartData, setCartData] = useState(null);
  const [servicesBySub, setServicesBySub] = useState({});
  const [loadingServices, setLoadingServices] = useState(false);
  const [page, setPage] = useState(1);

  const [resolvedCatName, setResolvedCatName] = useState(initialCategoryName);
  const [deliveryCharge, setDeliveryCharge] = useState('');
  const [deliveryChargeMsg, setDeliveryChargeMsg] = useState('');

  // CHANGED: ab total calculate nahi hota, poora show_cart response cartData me save hota hai
  const loadCartFromBackend = useCallback(async () => {
    try {
      const userId = getLocalStorageSafeUserId();
      const res = await show_cart({ userid: userId });
      if (res?.result === 'false' || res?.result === false) {
        setQuantities({});
        setWarranties({});
        setServiceTypes({});
        setCartData(null);
        return;
      }
      const items = res?.cart_products || res?.data || [];
      console.log('show_cart items:', JSON.stringify(items, null, 2));
      const responseVendorId = String(res?.vendor_id || '');
      const currentVendorId = String(providerId || '');
      if (responseVendorId && responseVendorId !== currentVendorId) {
        setQuantities({});
        setWarranties({});
        setServiceTypes({});
        setCartData(null);
        return;
      }
      const qty = {};
      const warr = {};
      const types = {};
      items.forEach((it) => {
        const itemVendorId = String(it.vendor_id ?? res?.vendor_id ?? currentVendorId);
        if (itemVendorId !== currentVendorId) return;
        const pid = String(it.product_id || it.id);
        const itemQty = Number(it.quantity || it.qty || 1);
        qty[pid] = itemQty;

        // backend me spelling "warrenty_status" aati hai
        const w = it.warrenty_status ?? it.warranty_status ?? it.selected_warranty_status;
        warr[pid] = String(w) === '1' || w === true;
        types[pid] = it.selected_service_type || 'home';
      });
      setQuantities(qty);
      setWarranties(warr);
      setServiceTypes(types);
      setCartData(res);
    } catch (err) {
      console.error('loadCart error:', err);
    }
  }, [providerId]);

  useEffect(() => {
    if (!providerId) {
      setIsLoading(false);
      return;
    }
    let isMounted = true;
    const userId = getLocalStorageSafeUserId();

    const fetchEverything = async () => {
      setIsLoading(true);
      loadCartFromBackend();
      try {
        const resolvedCatId =
          providerFromState?.categoryId || providerFromState?.cat_id || catId || '';
        const subRes = await category_by_user_subcategory_list({
          userid: userId,
          category_id: resolvedCatId,
        });
        if (!isMounted) return;

        let subList = [];
        if (subRes?.result === true || subRes?.result === 'true') {
          const data = subRes?.data || {};
          if (data?.sub_category && Array.isArray(data.sub_category)) subList = data.sub_category;
          else if (data?.subcategories && Array.isArray(data.subcategories))
            subList = data.subcategories;
          else if (Array.isArray(data)) subList = data;
        }

        const formattedSubs = subList.map((sub, idx) => {
          const rawImage =
            sub?.sub_category_image ||
            sub?.subcategory_image ||
            sub?.image ||
            sub?.sub_cat_image ||
            sub?.category_image ||
            sub?.icon ||
            '';
          return {
            id: String(sub?.sub_category_id || sub?.subcategory_id || sub?.id || idx),
            name:
              sub?.sub_category_name || sub?.subcategory_name || sub?.name || `Service ${idx + 1}`,
            image: getServiceImage(rawImage),
            description: sub?.sort_description || sub?.description || '',
          };
        });

        setSubcategories(formattedSubs);
        if (formattedSubs.length > 0) {
          const urlSlug = slugify(serviceSlug);
          const wantedId = String(providerFromState?.selectedSubId || '');
          const wantedName = String(providerFromState?.selectedSubName || '')
            .trim()
            .toLowerCase();
          const savedSubId = String(readJSON(`ps_sub_${providerId}`) || '');

          const bySlug = urlSlug && formattedSubs.find((x) => slugify(x.name) === urlSlug);
          const byState =
            hasNavState &&
            (formattedSubs.find((x) => wantedId && x.id === wantedId) ||
              formattedSubs.find((x) => wantedName && x.name.trim().toLowerCase() === wantedName));
          const bySaved =
            !hasNavState && savedSubId && formattedSubs.find((x) => x.id === savedSubId);

          const match = bySlug || byState || bySaved;
          setSelectedGroup((match || formattedSubs[0]).id);
        }

        let finalCategoryName = initialCategoryName;

        if (!finalCategoryName) {
          finalCategoryName =
            subRes?.cat_name ||
            subRes?.category_name ||
            subRes?.data?.cat_name ||
            subRes?.data?.category_name ||
            '';
        }

        if (!finalCategoryName) {
          try {
            const catRes = await getCategories();
            if (catRes?.result === true || catRes?.result === 'true') {
              const allCats = catRes?.data || [];
              const matchedCat = allCats.find(
                (c) => String(c?.cat_id || c?.id) === String(resolvedCatId),
              );
              if (matchedCat) {
                finalCategoryName =
                  matchedCat?.cat_name || matchedCat?.name || matchedCat?.category_name || '';
              }
            }
          } catch {
            // category name lookup optional hai
          }
        }

        setResolvedCatName(finalCategoryName);

        setProvider((prev) => ({
          ...prev,
          name: finalCategoryName,
          image: providerFromState?.image || providerFromState?.category?.image || prev.image,
        }));

        setIsLoading(false);
      } catch (err) {
        console.error('Main fetch error:', err);
        if (isMounted) setIsLoading(false);
      }
    };

    fetchEverything();
    return () => {
      isMounted = false;
    };
  }, [providerId]);

  // get_products: ek sub-category ke products laao.
  // silent=true -> loader/skeleton nahi dikhta (add_to_cart ke baad refresh ke liye)
  const loadProducts = useCallback(
    async (subId, silent = false) => {
      if (!subId || !providerId) return;
      if (!silent) setLoadingServices(true);
      try {
        const userId = getLocalStorageSafeUserId();
        const selectedSub = subcategories.find((s) => s.id === subId);
        if (!selectedSub) return;

        const prodRes = await get_products({
          vendor_id: providerId,
          userid: userId,
          scat_name: selectedSub.name,
        });

        if (prodRes?.charge !== undefined) setDeliveryCharge(String(prodRes.charge || ''));
        if (prodRes?.charge_msg) setDeliveryChargeMsg(String(prodRes.charge_msg || ''));

        if (prodRes?.charge !== undefined) {
          try {
            localStorage.setItem('delivery_charge', String(prodRes.charge || '0'));
          } catch {
            // storage blocked -> ignore
          }
        }
        if (prodRes?.charge_msg) {
          try {
            localStorage.setItem('delivery_charge_msg', String(prodRes.charge_msg || ''));
          } catch {
            // storage blocked -> ignore
          }
        }

        const prodCatName = prodRes?.cat_name || prodRes?.data?.[0]?.cat_name || '';
        if (prodCatName && !resolvedCatName) setResolvedCatName(prodCatName);

        const services = prodRes?.data || prodRes?.result_data || [];

        const formattedServices = services.map((s) => {
          const rawType = String(s?.service_type || 'home')
            .toLowerCase()
            .trim();
          const showHome = rawType === 'home' || rawType === 'both' || rawType === 'home_service';
          const showOnSite =
            rawType === 'on_site' ||
            rawType === 'onsite' ||
            rawType === 'on-site' ||
            rawType === 'both';

          const itemCatName = s?.cat_name || prodCatName || resolvedCatName;
          const itemScatId = s?.scat_id;

          return {
            id: String(s?.id || s?.product_id),
            name: s?.product_name || s?.name || 'Service',
            price: Number(s?.rate || 0),
            about: s?.about || s?.description || '',
            image: getServiceImage(s?.image),
            serviceType: s?.service_type || 'home',
            showHome,
            showOnSite,
            homeLabel: (s?.showHomeService && String(s.showHomeService).trim()) || 'Home Service',
            onSiteLabel: (s?.showOnSiteService && String(s.showOnSiteService).trim()) || 'On Site',
            warrantyStatus: String(s?.warranty_status) === '1',
            warrantyPrice: Number(s?.warranty_price || 0),
            warrantyNote: s?.warranty_note || '',
            warrantyDuration: s?.warranty_duration || '',
            isFood: isFoodCategory(itemCatName, itemScatId),
            catName: itemCatName,
            scatId: itemScatId,
            // API ka cart status (get_products response)
            apiQty: Number(s?.qty || 0),
            selectedType: s?.selected_service_type || '',
            selectedWarranty:
              String(s?.selected_warranty_status) === '1' || s?.selected_warranty_status === true,
          };
        });

        // Jo products cart me hain unka qty / service type / warranty API ke hisaab se set karo.
        // Cart me nahi hain to kuch select/on nahi hoga.
       const inCart = formattedServices.filter((x) => x.apiQty > 0);
        if (!silent && inCart.length) {
          setQuantities((prev) => {
            const n = { ...prev };
            inCart.forEach((x) => {
              n[x.id] = x.apiQty;
            });
            return n;
          });
          setWarranties((prev) => {
            const n = { ...prev };
            inCart.forEach((x) => {
              n[x.id] = x.selectedWarranty;
            });
            return n;
          });
          setServiceTypes((prev) => {
            const n = { ...prev };
            inCart.forEach((x) => {
              if (x.selectedType) n[x.id] = x.selectedType;
            });
            return n;
          });
        }

        setServicesBySub((prev) => ({ ...prev, [subId]: formattedServices }));
      } catch (err) {
        console.error('Products fetch error:', err);
        if (!silent) setServicesBySub((prev) => ({ ...prev, [subId]: [] }));
      } finally {
        if (!silent) setLoadingServices(false);
      }
    },
    [providerId, subcategories, resolvedCatName],
  );

  // Sub-category pehli baar khule to products laao (cache me nahi hain to)
  useEffect(() => {
    if (!selectedGroup || !providerId) return;
    if (!servicesBySub[selectedGroup]) loadProducts(selectedGroup);
  }, [selectedGroup, providerId, subcategories]);

  // add_to_cart ke baad: show_cart + get_products dono
  const refreshAfterCart = async () => {
    await loadCartFromBackend(); // show_cart
    await loadProducts(selectedGroup, true); // get_products
  };

  const removeKey = (setter, id) =>
    setter((prev) => {
      const c = { ...prev };
      delete c[id];
      return c;
    });

//   const cartPayload = (service, qty, extra = {}) => {
//     const opts = getServiceOptions(service);
//     const type = serviceTypes[service.id] || (opts.length === 1 ? opts[0].value : 'home');
//     return {
//       userid: getLocalStorageSafeUserId(),
//       vendor_id: provider.id,
//       cat_id: catId,
//       product_id: service.id,
//       qty,
//       warrenty_status: warranties[service.id] ? '1' : '0',
//       service_type: type,
//       addons: '',
//       ...extra,
//     };
//   };

// // Work on sheetal
//   payload.service_type = toBackendServiceType(service, payload.service_type);
//     return payload;
//   };
// // end this 

  const cartPayload = (service, qty, extra = {}) => {
    const opts = getServiceOptions(service);
    const type = serviceTypes[service.id] || (opts.length === 1 ? opts[0].value : 'home');
    const payload = {                          // ✅ "return {" ki jagah "const payload = {"
      userid: getLocalStorageSafeUserId(),
      vendor_id: provider.id,
      cat_id: catId,
      product_id: service.id,
      qty,
      warrenty_status: warranties[service.id] ? '1' : '0',
      service_type: type,
      addons: '',
      ...extra,
    };

    // Work on sheetal
    payload.service_type = toBackendServiceType(service, payload.service_type);
    return payload;
    // end this
  };


  const handleIncrease = async (service) => {
    const current = quantities[service.id] || 0;

    // Do ya zyada options (home/on-site, pickup/delivery) hon to pehle radio select karna zaroori
    if (current === 0) {
      const opts = getServiceOptions(service);
      const hasChoice = opts.some((o) => isOptionSelected(serviceTypes[service.id], o));
      if (opts.length > 1 && !hasChoice) {
        setTypeErrors((prev) => ({ ...prev, [service.id]: true }));
        return;
      }
    }

    const newQty = current + 1;
    setQuantities((prev) => ({ ...prev, [service.id]: newQty }));
    if (!catId) {
      removeKey(setQuantities, service.id);
      return;
    }
    try {
      const res = await add_to_cart(cartPayload(service, newQty));
      if (res?.result === 'true' || res?.result === true) {
        // add_to_cart ke baad show_cart + get_products
        await refreshAfterCart();
      } else removeKey(setQuantities, service.id);
    } catch {
      removeKey(setQuantities, service.id);
    }
  };

  const handleDecrease = async (service) => {
    const current = quantities[service.id] || 0;
    if (current <= 1) {
      // payload pehle bana lo, taaki state hatne se pehle ki warranty/service type use ho
       const payload = cartPayload(service, 0, { warrenty_status: '0' });

      removeKey(setQuantities, service.id);
      removeKey(setWarranties, service.id);
      removeKey(setServiceTypes, service.id);
      if (!catId) return;
      try {
        // delete_cart ki jagah add_to_cart, qty 0 ke saath
        await add_to_cart(payload);
        await refreshAfterCart();
      } catch (err) {
        console.error(err);
      }
    } else {
      const newQty = current - 1;
      setQuantities((prev) => ({ ...prev, [service.id]: newQty }));
      if (!catId) return;
      try {
        await add_to_cart(cartPayload(service, newQty));
        // add_to_cart ke baad show_cart + get_products
        await refreshAfterCart();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleToggleWarranty = async (service, enabled) => {
    const qty = quantities[service.id] || 0;
    if (qty <= 0 || !catId) return;
    if (warrantyLock.current.has(service.id)) return; // request chal rahi hai, tap ignore
    warrantyLock.current.add(service.id);

    setWarranties((prev) => ({ ...prev, [service.id]: enabled }));
    try {
      const payload = cartPayload(service, qty, { warrenty_status: enabled ? '1' : '0' });
      console.log('payload before api:', payload);

      const res = await add_to_cart(payload);

      if (res?.result === 'true' || res?.result === true) {
        await refreshAfterCart();
      } else {
        setWarranties((prev) => ({ ...prev, [service.id]: !enabled })); // fail -> revert
      }
    } catch (err) {
      console.error(err);
      setWarranties((prev) => ({ ...prev, [service.id]: !enabled }));
    } finally {
      warrantyLock.current.delete(service.id);
    }
  };
  const handleServiceTypeSelect = async (service, type) => {
    setServiceTypes((prev) => ({ ...prev, [service.id]: type }));
    setTypeErrors((prev) => {
      if (!prev[service.id]) return prev;
      const c = { ...prev };
      delete c[service.id];
      return c;
    });
    const qty = quantities[service.id] || 0;
    if (!catId) return;

    if (qty > 0) {
      // Pehle se cart me hai -> service type update
      try {
        await add_to_cart(cartPayload(service, qty, { service_type: type }));
        // add_to_cart ke baad show_cart + get_products
        await refreshAfterCart();
      } catch (err) {
        console.error(err);
      }
      return;
    }
    //work on sheetal
       try {
      await add_to_cart(cartPayload(service, 0, { service_type: type }));
    } catch (err) {
      console.error(err);
    }

    // Cart me nahi hai -> radio select karte hi add_to_cart (qty 1)
    // setQuantities((prev) => ({ ...prev, [service.id]: 1 }));
    // try {
    //   const res = await add_to_cart(cartPayload(service, 1, { service_type: type }));
    //   if (res?.result === 'true' || res?.result === true) {
    //     // add_to_cart ke baad show_cart + get_products
    //     await refreshAfterCart();
    //   } else removeKey(setQuantities, service.id);
    // } catch (err) {
    //   removeKey(setQuantities, service.id);
    // }
    //// End this work sheetal
    
  };

  const allServices = useMemo(() => Object.values(servicesBySub).flat(), [servicesBySub]);

  // CHANGED: cart items ab show_cart ke cart_products se aate hain (frontend calculation nahi)
  const cartItems = useMemo(() => {
    return (cartData?.cart_products || []).map((p) => {
      const id = String(p.id);
      const service = allServices.find((s) => String(s.id) === id) || {};
      const w = p.warrenty_status ?? p.warranty_status;
      return {
        ...service,
        id,
        name: p.product_name || service.name,
        price: Number(p.rate || 0),
        qty: Number(p.quantity || 1),
        warranty: String(w) === '1' || w === true,
        warrantyPrice: Number(p.warranty_price || 0),
        selectedType: p.selected_service_type,
      };
    });
  }, [cartData, allServices]);

  const cartCount = cartItems.reduce((sum, item) => sum + item.qty, 0);

  // CHANGED: totals seedha backend se (string jaise "7,498.00" - number me convert nahi kiya)
  const cartTotal = cartData?.cart_total ?? '0';
  const priceFinal = cartData?.price_final ?? cartTotal;

  const activeSub = subcategories.find((s) => s.id === selectedGroup);
  const activeServices = servicesBySub[selectedGroup] || [];

  // Pagination: PAGE_SIZE products per page
  const totalPages = Math.max(1, Math.ceil(activeServices.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = activeServices.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const goToPage = (n) => {
    setPage(n);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Sub-category badalne par wapas pehle page par
  useEffect(() => {
    setPage(1);
  }, [selectedGroup]);

  // Router state + provider id save karo (id URL me nahi hai, isliye reload/manual edit ke liye)
  useEffect(() => {
    if (!providerId) return;
    if (location.state) writeJSON(`ps_state_${providerId}`, location.state);
    writeJSON(`ps_last_${categoryPath}`, providerId);
  }, [providerId, categoryPath]);

  // URL me sirf service ka naam rakho (id nahi). Koi hata de ya galat likh de to
  // wahi (selected) service wapas aa jati hai.
  useEffect(() => {
    if (!providerId || !activeSub) return;
    const wanted = slugify(activeSub.name);
    if (!wanted) return;

    writeJSON(`ps_sub_${providerId}`, activeSub.id);

    if (!idInUrl && slugify(serviceSlug) === wanted) return;
    navigate(`/${categoryPath}/${encodeURIComponent(wanted)}`, {
      replace: true,
      state: location.state,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSub?.id, activeSub?.name, serviceSlug, idInUrl, providerId]);

  const goToCart = () =>
    navigate('/dashboard/bookings/create', {
      state: { provider, selectedServices: cartItems, totalAmount: priceFinal },
    });

  const coverImage = provider.image ? getServiceImage(provider.image) : '';

  const pageTitle = provider.name || 'Services';

  return (
    <div className="min-h-screen bg-[#FAFAFF] flex flex-col">
      <style>{styles}</style>

      <div className="max-w-[1420px] mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 pb-28 lg:pb-10">
        {/* ===== Hero ===== */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0B0B2B] via-[#1B1659] to-[#3B2A9E] px-5 py-5 sm:px-8 sm:py-6 mb-6 shadow-lg shadow-[#6C4DF6]/10">
          <div className="pointer-events-none absolute -top-20 -right-10 h-56 w-56 rounded-full bg-[#FFC20E]/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/4 h-52 w-52 rounded-full bg-[#6C4DF6]/40 blur-3xl" />
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)',
              backgroundSize: '18px 18px',
            }}
          />

          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 bg-[#FFC20E]/15 border border-[#FFC20E]/30 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#FFD85A]">
                <Sparkles size={11} />
                Services
              </span>
              <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight text-white truncate">
                {pageTitle}
              </h1>
            </div>

            {coverImage && (
              <div className="hidden sm:flex flex-shrink-0 w-20 h-20 md:w-24 md:h-24 rounded-2xl overflow-hidden border border-white/25 bg-white/10 backdrop-blur-sm shadow-lg ring-4 ring-[#FFC20E]/20 items-center justify-center">
                <img
                  src={coverImage}
                  alt={pageTitle}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>
            )}
          </div>
        </section>

        {/* ===== Mobile: horizontal service picker ===== */}
        <div className="lg:hidden -mx-4 px-4 mb-5 overflow-x-auto uc-noscroll">
          <div className="flex gap-2 w-max">
            {isLoading
              ? [...Array(5)].map((_, i) => (
                  <div key={i} className="w-16 h-20 rounded-xl uc-shimmer" />
                ))
              : subcategories.map((sub) => (
                  <div key={sub.id} className="w-[76px]">
                    <SubTile
                      sub={sub}
                      size="w-14 h-14"
                      active={selectedGroup === sub.id}
                      onSelect={setSelectedGroup}
                    />
                  </div>
                ))}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)_300px] lg:items-start">
          {/* ===== Left: sub-category picker (desktop) ===== */}
          <aside className="hidden lg:block">
            <div className="sticky top-24 rounded-2xl bg-white border border-[#EEEAFB] shadow-sm p-4 max-h-[calc(100vh-7rem)] overflow-y-auto uc-thin">
              <div className="mb-4">
                <h2 className="text-sm font-extrabold" style={{ color: NAVY }}>
                  Select a service
                </h2>
                <span className="block mt-1.5 w-6 h-1 rounded-full" style={{ background: YELLOW }} />
              </div>

              <div className="grid grid-cols-3 gap-x-1 gap-y-3">
                {isLoading ? (
                  [...Array(6)].map((_, i) => <div key={i} className="h-20 rounded-xl uc-shimmer" />)
                ) : subcategories.length === 0 ? (
                  <p className="text-xs text-gray-400 col-span-3 text-center py-4">
                    No services available
                  </p>
                ) : (
                  subcategories.map((sub) => (
                    <SubTile
                      key={sub.id}
                      sub={sub}
                      size="w-14 h-14"
                      active={selectedGroup === sub.id}
                      onSelect={setSelectedGroup}
                    />
                  ))
                )}
              </div>
            </div>
          </aside>

          {/* ===== Center: media + services ===== */}
          <main className="min-w-0">
            {isLoading || loadingServices ? (
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-44 rounded-2xl uc-shimmer" />
                ))}
              </div>
            ) : !activeSub || activeServices.length === 0 ? (
              <div className="text-center py-14 bg-white rounded-3xl border border-[#EEEAFB] shadow-sm">
                <div className="w-14 h-14 bg-[#F1EEFF] text-[#6C4DF6] rounded-full flex items-center justify-center mx-auto mb-4">
                  <Package size={22} />
                </div>
                <h3 className="text-base font-bold" style={{ color: NAVY }}>
                  No services available
                </h3>
                <p className="text-sm text-gray-500 mt-1">
                  Nothing to show in this category right now.
                </p>
              </div>
            ) : (
              <section>
                <div className="mb-5 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <h2
                      className="text-2xl sm:text-[28px] font-extrabold leading-tight"
                      style={{ color: NAVY }}
                    >
                      {activeSub.name}
                    </h2>
                    {activeSub.description && (
                      <p className="text-sm text-gray-500 mt-1 line-clamp-2">
                        {activeSub.description}
                      </p>
                    )}
                    <span
                      className="block mt-3 w-8 h-1 rounded-full"
                      style={{ background: YELLOW }}
                    />
                  </div>
                  <span className="flex-shrink-0 text-xs font-semibold text-gray-600 bg-white border border-gray-200 rounded-full px-3.5 py-1.5">
                    {activeServices.length} {activeServices.length === 1 ? 'Package' : 'Packages'}
                  </span>
                </div>

                <div className="space-y-4">
                  {pageItems.map((service) => {
                    const qty = quantities[service.id] || 0;
                    const warrantyEnabled = qty > 0 && (warranties[service.id] || false);
                    const foodCat = service.isFood;

                    const displayOptions = getServiceOptions(service);

                    const hasImage = service.image && service.image !== PLACEHOLDER_IMAGE;

                    return (
                      <article
                        key={service.id}
                        className={`rounded-2xl bg-white border p-4 sm:p-5 shadow-sm transition-all duration-300 hover:shadow-lg ${
                          qty > 0 ? 'border-[#6C4DF6]/40' : 'border-[#EEEAFB] hover:border-[#E3DEFA]'
                        }`}
                      >
                        <div className="flex gap-4 sm:gap-6">
                          {/* Info */}
                          <div className="flex-1 min-w-0">
                            <h3
                              className="mt-2 text-base sm:text-lg font-bold leading-snug"
                              style={{ color: NAVY }}
                            >
                              {service.name}
                            </h3>

                            <div className="mt-2 flex flex-wrap items-baseline gap-2">
                              <span className="text-lg font-extrabold" style={{ color: NAVY }}>
                                ${service.price}
                              </span>
                            </div>

                            {service.about && (
                             <ExpandableText text={service.about} className="mt-3" />
                            )}

                            {displayOptions.length > 0 && (
                              <p className="mt-4 text-[11px] font-bold uppercase tracking-wide text-gray-500">
                                Service Type
                              </p>
                            )}

                            {displayOptions.length > 0 && (
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                {displayOptions.map((opt) => {
                                  const isSelected =
                                    displayOptions.length === 1 ||
                                    isOptionSelected(serviceTypes[service.id], opt);
                                  const hasError = typeErrors[service.id] && !isSelected;
                                  return (
                                    <label
                                      key={opt.value}
                                      className={`inline-flex items-center gap-2 cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                                        isSelected
                                          ? 'border-[#6C4DF6] bg-[#F1EEFF] text-[#6C4DF6]'
                                          : hasError
                                            ? 'border-red-300 bg-red-50 text-red-600'
                                            : 'border-gray-200 bg-white text-gray-600 hover:border-[#E3DEFA]'
                                      }`}
                                    >
                                      <span
                                        className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border ${
                                          isSelected ? 'border-[#6C4DF6]' : 'border-gray-400'
                                        }`}
                                      >
                                        {isSelected && (
                                          <span className="h-1.5 w-1.5 rounded-full bg-[#6C4DF6]" />
                                        )}
                                      </span>
                                      <input
                                        type="radio"
                                        name={`serviceType-${service.id}`}
                                        checked={isSelected}
                                        onChange={() => handleServiceTypeSelect(service, opt.value)}
                                        className="hidden"
                                      />
                                      <span>{opt.label}</span>
                                    </label>
                                  );
                                })}
                              </div>
                            )}

                            {typeErrors[service.id] && (
                              <p className="mt-2 text-[11px] font-semibold text-red-600">
                                Please select a service type to add this to cart
                              </p>
                            )}

                            {foodCat && (deliveryCharge || deliveryChargeMsg) && (
                              <div className="mt-3 rounded-xl border border-yellow-200 bg-yellow-50 px-3 py-2">
                                {deliveryCharge && (
                                  <p className="text-xs font-semibold text-yellow-800">
                                    Charge: {deliveryCharge}
                                  </p>
                                )}
                                {deliveryChargeMsg && (
                                  <p className="text-[11px] text-yellow-700 mt-0.5">
                                    {deliveryChargeMsg}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Image + Add */}
                          <div className="w-28 sm:w-36 flex-shrink-0 flex flex-col items-center">
                            <div className="w-full h-28 sm:h-32 rounded-2xl overflow-hidden bg-[#F5F5FC] flex items-center justify-center shadow-sm">
                              {hasImage ? (
                                <img
                                  src={service.image}
                                  alt={service.name}
                                  loading="lazy"
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    e.currentTarget.src = PLACEHOLDER_IMAGE;
                                  }}
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#F1EEFF] to-[#FFF6D6] text-[#6C4DF6]">
                                  <Package size={34} />
                                </div>
                              )}
                            </div>
                            <div className="-mt-4 relative z-10">
                              {qty > 0 ? (
                                <Stepper
                                  service={service}
                                  qty={qty}
                                  onInc={handleIncrease}
                                  onDec={handleDecrease}
                                />
                              ) : (
                                <button
                                  onClick={() => handleIncrease(service)}
                                  className="w-28 py-2 rounded-xl text-sm font-bold uc-btn-add shadow-md"
                                >
                                  Add
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Warranty */}
                        {service.warrantyStatus && (
                          <div className="mt-5 pt-5 border-t border-dashed border-gray-200">
                            <div
                              role="switch"
                              aria-checked={warrantyEnabled}
                              aria-disabled={qty === 0}
                              onClick={() => handleToggleWarranty(service, !warrantyEnabled)}
                              className={`flex items-center gap-3 rounded-2xl border px-4 py-3.5 transition-all ${
                                qty === 0 ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'
                              } ${
                                warrantyEnabled
                                  ? 'border-green-300 bg-green-50'
                                  : 'border-gray-200 bg-white hover:border-[#E3DEFA]'
                              }`}
                            >
                              <div
                                className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                                  warrantyEnabled
                                    ? 'bg-green-100 text-green-600'
                                    : 'bg-[#F5F5FC] text-gray-400'
                                }`}
                              >
                                <ShieldCheck size={20} />
                              </div>

                              <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                  <p
                                    className={`text-sm font-bold ${
                                      warrantyEnabled ? 'text-green-700' : 'text-gray-800'
                                    }`}
                                  >
                                    {warrantyEnabled ? 'Warranty applied' : 'Apply Warranty'}
                                  </p>
                                  <span
                                    className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                                      warrantyEnabled
                                        ? 'border-green-200 bg-white text-green-700'
                                        : 'border-gray-200 bg-gray-50 text-gray-700'
                                    }`}
                                  >
                                    +${service.warrantyPrice}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-xs leading-snug text-gray-500">
                                  {qty > 0
                                    ? 'Protect your service against the same issue'
                                    : 'Add this service to cart first to apply warranty'}
                                </p>
                              </div>

                              <div
                                className={`relative h-6 w-11 flex-shrink-0 rounded-full transition-colors ${
                                  warrantyEnabled ? 'bg-green-600' : 'bg-gray-300'
                                }`}
                              >
                                <div
                                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                                    warrantyEnabled ? 'translate-x-5' : 'translate-x-0.5'
                                  }`}
                                />
                              </div>
                            </div>

                            {/* Details hamesha dikhte hain (toggle on/off se fark nahi) */}
                            <>
                              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="flex items-center gap-3 rounded-2xl border border-green-200 bg-green-50/70 px-3.5 py-3">
                                  <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-white text-green-600 shadow-sm">
                                    <ShieldCheck size={17} />
                                  </span>
                                  <div className="min-w-0">
                                    <p className="text-[11px] font-semibold uppercase tracking-wide text-green-700">
                                      Warranty
                                    </p>
                                    <p className="text-[15px] font-extrabold leading-tight text-gray-900">
                                      {formatWarrantyDuration(service.warrantyDuration)}
                                    </p>
                                    <p className="text-[11px] text-gray-500">Valid after service</p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-3 rounded-2xl border border-green-200 bg-green-50/70 px-3.5 py-3">
                                  <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-white text-green-600 shadow-sm">
                                    <BadgePercent size={17} />
                                  </span>
                                  <div className="min-w-0">
                                    <p className="text-[11px] font-semibold uppercase tracking-wide text-green-700">
                                      Price
                                    </p>
                                    <p className="text-[15px] font-extrabold leading-tight text-gray-900">
                                      ${service.warrantyPrice}
                                    </p>
                                    <p className="text-[11px] text-gray-500">One-time fee</p>
                                  </div>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation(); // don't toggle the warranty switch
                                  setWarrantyTermsFor(service);
                                }}
                                className="mt-3 flex w-full items-start gap-3 rounded-2xl border border-yellow-200 bg-yellow-50 px-4 py-3 text-left transition hover:border-yellow-300 hover:bg-yellow-100/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
                              >
                                <span className="mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-white text-yellow-700 shadow-sm">
                                  <FileText size={14} />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block text-xs font-bold text-yellow-800 underline-offset-2 hover:underline">
                                    Warranty Terms &amp; Conditions
                                  </span>
                                  <span className="mt-1 line-clamp-2 break-words text-xs leading-relaxed text-gray-600">
                                    {service.warrantyNote || DEFAULT_WARRANTY_NOTE}
                                  </span>
                                  <span className="mt-1 inline-flex items-center gap-0.5 text-[11px] font-bold text-yellow-800">
                                    Read full terms <ChevronRight size={12} />
                                  </span>
                                </span>
                              </button>
                            </>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <nav
                    className="mt-6 flex items-center justify-center gap-1.5"
                    aria-label="Services pagination"
                  >
                    <button
                      onClick={() => goToPage(Math.max(1, currentPage - 1))}
                      disabled={currentPage === 1}
                      aria-label="Previous page"
                      className="h-8 w-8 flex items-center justify-center rounded-full border border-gray-200 text-gray-600 transition hover:bg-[#F5F5FC] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
                    >
                      <ChevronLeft size={15} />
                    </button>

                    {getPageNumbers(totalPages, currentPage).map((n) => (
                      <button
                        key={n}
                        onClick={() => goToPage(n)}
                        aria-current={n === currentPage ? 'page' : undefined}
                        className={`h-8 min-w-[2rem] px-2 rounded-full text-xs font-bold transition ${
                          n === currentPage
                            ? 'shadow-sm'
                            : 'border border-gray-200 text-gray-600 hover:bg-[#F5F5FC]'
                        }`}
                        style={n === currentPage ? { background: YELLOW, color: NAVY } : undefined}
                      >
                        {n}
                      </button>
                    ))}

                    <button
                      onClick={() => goToPage(Math.min(totalPages, currentPage + 1))}
                      disabled={currentPage === totalPages}
                      aria-label="Next page"
                      className="h-8 w-8 flex items-center justify-center rounded-full border border-gray-200 text-gray-600 transition hover:bg-[#F5F5FC] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
                    >
                      <ChevronRight size={15} />
                    </button>
                  </nav>
                )}
              </section>
            )}
          </main>

          {/* ===== Right: offer + promise + cart (desktop) ===== */}
          <aside className="hidden lg:block">
            <div className="sticky top-28 space-y-4">
              <div className="rounded-2xl border border-[#EEEAFB] bg-white shadow-[0_24px_60px_-28px_rgba(108,77,246,0.35)] overflow-hidden">
                {cartItems.length > 0 ? (
                  <>
                    <div className="flex items-center justify-between px-4 pt-4 pb-3">
                      <h3 className="text-sm font-extrabold" style={{ color: NAVY }}>
                        Your Cart
                      </h3>
                      <span className="text-[11px] font-semibold text-gray-500 bg-[#F5F5FC] rounded-full px-2.5 py-1">
                        {cartCount} {cartCount === 1 ? 'item' : 'items'}
                      </span>
                    </div>

                    <div className="uc-thin max-h-56 overflow-y-auto px-4 space-y-3">
                      {cartItems.map((item) => (
                        <div key={item.id} className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p
                              className="text-xs font-semibold line-clamp-2"
                              style={{ color: NAVY }}
                            >
                              {item.name}
                            </p>
                            <p className="text-[11px] text-gray-500 mt-0.5">
                              {item.qty} × ${item.price}
                              {item.warranty ? ' + warranty' : ''}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* CHANGED: breakup seedha show_cart response se */}
                    <div className="mt-3 border-t border-dashed border-gray-200 px-4 py-3 space-y-1.5 text-xs">
                      <div className="flex justify-between text-gray-500">
                        <span>Item total</span>
                        <span>${cartData?.amount_after_discount ?? cartTotal}</span>
                      </div>
                      {toNum(cartData?.warranty_total) > 0 && (
                        <div className="flex justify-between text-gray-500">
                          <span>Warranty</span>
                          <span>${cartData?.warranty_total}</span>
                        </div>
                      )}
                      {toNum(cartData?.discount) > 0 && (
                        <div className="flex justify-between text-green-600">
                          <span>Discount</span>
                          <span>-${cartData?.discount}</span>
                        </div>
                      )}
                      {cartData?.hst && (
                        <div className="flex justify-between text-gray-500">
                          <span>HST ({cartData.hst})</span>
                          <span>${cartData.hst_amount}</span>
                        </div>
                      )}
                      <div className="flex justify-between items-center pt-1">
                        <span className="font-semibold text-gray-500">Total</span>
                        <span className="text-lg font-extrabold" style={{ color: NAVY }}>
                          ${priceFinal}
                        </span>
                      </div>
                    </div>

                    <div className="px-3 pb-3">
                      <button
                        onClick={goToCart}
                        className="w-full uc-btn-primary rounded-xl px-4 py-3 flex items-center justify-center gap-2 text-sm font-bold shadow-sm"
                      >
                        <ShoppingBag size={16} />
                        View Cart
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="px-4 py-8 text-center">
                    <div className="w-12 h-12 mx-auto rounded-full bg-[#F5F5FC] flex items-center justify-center mb-3">
                      <ShoppingBag size={20} className="text-gray-400" />
                    </div>
                    <h3 className="text-sm font-bold" style={{ color: NAVY }}>
                      Your cart is empty
                    </h3>
                    <p className="text-[11px] text-gray-500 mt-1 leading-4">
                      Add a service to get started
                    </p>
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* ===== Mobile cart bar ===== */}
      {cartItems.length > 0 && (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur border-t border-gray-100 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] p-3 z-50">
          <div className="flex items-center justify-between max-w-lg mx-auto gap-4">
            <div>
              <p className="text-lg font-extrabold leading-tight" style={{ color: NAVY }}>
                ${priceFinal}
              </p>
              <p className="text-[11px] text-gray-500">
                {cartCount} {cartCount === 1 ? 'item' : 'items'}
              </p>
            </div>
            <button
              onClick={goToCart}
              className="uc-btn-primary font-bold px-7 py-3 rounded-xl text-sm shadow-sm inline-flex items-center gap-2"
            >
              <ShoppingBag size={16} />
              View cart
            </button>
          </div>
        </div>
      )}

      {warrantyTermsFor && (
        <WarrantyTermsModal
          notes={[{ title: warrantyTermsFor.name, note: warrantyTermsFor.warrantyNote }]}
          onClose={closeWarrantyTerms}
        />
      )}
    </div>
  );
}

export default ProviderServicesPage;
// User-side APIs (services, bookings, auth, wallet, addresses).
import axios from 'axios';
import { GOOGLE_API_KEY, getUserCoords, isValidLatLng } from '@/shared/utils/location';
import { API_URL, apiClient } from '@/shared/api/client';
import {
  fetchBanners,
  fetchCategories,
  fetchSubCategories,
  fetchFaqs,
  fetchTerms,
  fetchPrivacy,
  fetchAbout,
  logoutUser,
  petmallImage,
  updateProfile,
  changePasswordApi,
  sendContactMessage,
  getErrorMessage,
  fetchAddresses,
  createAddress,
  updateAddress,
  deleteAddress,
  startSession,
} from '@/user/api/petmallApi';

// Re-exported so existing user imports keep working
export { API_URL, IMAGE_BASE_URL, VIDEO_BASE_URL, apiClient, getStored } from '@/shared/api/client';

// apiClient.interceptors.request.use((config) => {
//   const token = getStored('authToken', null);
//   if (token) config.headers.Authorization = `Bearer ${token}`;
//   return config;
// });

export const userSignup = async (data) => {
  const response = await axios.post(
    `${API_URL}/Api_user/user_signup`,
    {
      fname: data.fname,
      lname: data.lname,
      email: data.email,
      password: data.password,
      phone: data.phone,
      country_code: data.country_code || '+91',
      post_code: data.post_code || '452001',
      fcm_id: data.fcm_id || 'fcm_' + Date.now(),
    },
    {
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    },
  );

  return response.data;
};

/** Sends the password-reset link to the email. Payload: { email } only. */
export const forgotPasswordNow = async (email) => {
  try {
    const response = await apiClient.post('/Api_user/forgot_password_now', {
      email: String(email || '').trim(),
    });
    return response.data;
  } catch (error) {
    return {
      result: false,
      msg:
        error?.response?.data?.msg ||
        error?.response?.data?.message ||
        'Something went wrong. Please try again.',
    };
  }
};

export const userLogin = async (data) => {
  const response = await axios.post(`${API_URL}/Api_user/login`, data);

  return response.data;
};

export const verifyOtp = async (data) => {
  const response = await axios.post(
    `${API_URL}/Api_user/verify_otp`,
    {
      user_id: data.user_id,
      otp: data.otp,
      mobile: data.mobile,
    },
    {
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    },
  );

  return response.data;
};

export const resendOtp = async (data) => {
  const response = await axios.post(
    `${API_URL}/Api_user/resend_otp`,
    {
      user_id: data.user_id,
      mobile: data.mobile,
    },
    {
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    },
  );

  return response.data;
};

// Logout: PetMall refresh token revoke + local session clear
export const userLogout = async () => {
  try {
    await logoutUser();
  } catch {
    // server error pe bhi local session clear ho chuka hota hai
  }
  return { result: true };
};

// PetMall: POST /addresses (type 'add') ya PUT /addresses/:id (type 'update').
// Purani shape: lat + lang (lang = longitude), response { result, address_id }
export const addAddress = async (data) => {
  const body = {
    address: data.address,
    lat: Number(data.lat),
    lng: Number(data.lang ?? data.lng),
    landmark: data.landmark || '',
    city: data.city || '',
    state: data.state || '',
    pincode: data.pincode || '',
    addressType: ['home', 'work', 'other'].includes(data.address_type) ? data.address_type : 'home',
  };
  if (data.is_default) body.isDefault = true;
  try {
    const saved =
      data.type === 'update' && data.address_id
        ? await updateAddress(data.address_id, body)
        : await createAddress(body);
    return { result: true, address_id: saved.id, msg: 'Address saved' };
  } catch (error) {
    return { result: false, msg: getErrorMessage(error) };
  }
};

// export const getProfile = async (userId) => {
//   const response = await apiClient.post('/Api_user/get_profile', {
//     userid: userId,
//   });

//   return response.data;
// };


export const getProfile = async (userId) => {
  const response = await apiClient.post('/Api_user/get_profile', { userid: userId });
  return response.data;
};

// PetMall categories (purane bhyyve response shape me, taaki saare pages pehle jaise chalein)
export const getCategories = async () => {
  try {
    const list = await fetchCategories();
    return {
      result: true,
      data: list.map((c) => ({
        id: c.id,
        name: c.name,
        category_name: c.name,
        category_image: petmallImage(c.imageUrl),
        sub_category: c.subCategories || [],
      })),
    };
  } catch (error) {
    return { result: false, msg: error?.response?.data?.message || error.message, data: [] };
  }
};

// PetMall banners
export const getHomeSlider = async () => {
  try {
    const list = await fetchBanners();
    return {
      result: true,
      data: list.map((b) => ({
        id: b.id,
        title: b.title || '',
        image: petmallImage(b.imageUrl),
        link: b.linkUrl || '',
      })),
    };
  } catch (error) {
    return { result: false, msg: error?.response?.data?.message || error.message, data: [] };
  }
};

export const getHomeContent = async () => {
  try {
    const response = await apiClient.get('/Api_user/get_home_content');

    return response.data;
  } catch (error) {
    return { result: false, msg: error.message, data: null };
  }
};

export const getVendors = async (params = {}) => {
  // lat/lng only from localStorage (userLocation_v2)
  const { lat = '', lng: lang = '' } = getUserCoords() || {};
  if (!isValidLatLng(lat, lang)) {
    return { result: false, msg: 'location required', data: [] };
  }

  const response = await apiClient.post('/Api_user/get_vendors', {
    userid: params.userid || '',
    cat_id: params.cat_id || params.category_id || '',
    sub_cate_id: params.subcategory_id || '',
    lat: String(lat),
    lang: String(lang),
    search: params.search || '',
    rating: params.rating || '',
    sort_by: params.sort_by || 'recommended',
    limit: params.limit || 50,
    page: params.page || 1,
  });

  return response.data;
};

export const get_ai_text = async (data) => {
  try {
    const response = await apiClient.get('/Api_user/get_ai_text', data);
    return response.data;
  } catch (error) {
    return { result: false, msg: error.message };
  }
};

// PetMall: PUT /profile (FormData: firstName, lastName, email, phone, serviceAddress, postalCode, image)
export const user_update_profile = async (data) => {
  try {
    const user = await updateProfile(data);
    // Header / purane pages localStorage ka `user` padhte hain -> sync (tokens same rehte hain)
    startSession({ user });
    return { result: true, msg: 'Profile updated', user };
  } catch (error) {
    return { result: false, msg: getErrorMessage(error) };
  }
};

export const get_wallet_history = async (data) => {
  try {
    const payload = {
      user_id: data.user_id || data.userid || '',
    };

    const response = await apiClient.post('/Api_user/get_wallet_history', payload);
    return response.data;
  } catch (error) {
    return { result: false, msg: error.message };
  }
};

// PetMall: PUT /profile/password
export const change_password = async (data) => {
  try {
    await changePasswordApi({
      currentPassword: data.old_password,
      newPassword: data.new_password,
      confirmPassword: data.confirm_password,
    });
    return { result: true, msg: 'Password updated' };
  } catch (error) {
    return { result: false, msg: getErrorMessage(error) };
  }
};

// PetMall: POST /contact-us (login chahiye)
export const add_contact_us = async (data) => {
  try {
    const res = await sendContactMessage({
      subject: data.title || data.subject || '',
      message: data.description || data.message || '',
    });
    return { result: true, msg: res?.message || 'Your message has been sent' };
  } catch (error) {
    return { result: false, msg: getErrorMessage(error) };
  }
};

// PetMall FAQ
export const get_faq = async () => {
  try {
    const list = await fetchFaqs();
    return { result: true, data: list.map((f) => ({ id: f.id, question: f.question, answer: f.answer })) };
  } catch (error) {
    return { result: false, msg: error?.response?.data?.message || error.message, data: [] };
  }
};

const asLegal = (page) => (page ? { title: page.title, content: page.description } : null);

// About Us, Terms & Conditions, Privacy Policy: teeno PetMall backend se (admin se add/update hote hain)
export const about_company = async () => {
  const [about, terms, privacy] = await Promise.all([
    fetchAbout().catch(() => null),
    fetchTerms().catch(() => null),
    fetchPrivacy().catch(() => null),
  ]);
  const about_us = asLegal(about);
  return {
    result: !!about_us,
    data: { about_us },
    about_us,
    terms_conditions: asLegal(terms),
    privacy_policy: asLegal(privacy),
  };
};

export const contact_us = async () => {
  try {
    const response = await apiClient.get('/Api_user/contact_us');
    return response.data;
  } catch (error) {
    return { result: false, msg: error.message };
  }
};

// PetMall: GET /addresses -> purani shape (id, address, lat, lang, city, state, pin_code, landmark...)
export const get_my_all_addresses = async () => {
  try {
    const list = await fetchAddresses();
    return {
      result: true,
      data: list.map((a) => ({
        id: a.id,
        address: a.address,
        lat: a.lat,
        lang: a.lng, // purani API me longitude ki key "lang" hai
        city: a.city || '',
        state: a.state || '',
        pin_code: a.pincode || '',
        landmark: a.landmark || '',
        address_type: a.addressType,
        is_default: a.isDefault,
      })),
    };
  } catch (error) {
    return { result: false, msg: getErrorMessage(error), data: [] };
  }
};

export const get_my_addresses = async (data) => {
  try {
    const response = await apiClient.post('/Api_user/get_my_addresses', data);
    return response.data;
  } catch (error) {
    return { result: false, msg: error.message };
  }
};




// PetMall: DELETE /addresses/:id
export const usre_delete_address = async (data) => {
  try {
    const res = await deleteAddress(data.address_id);
    return { result: true, msg: res?.message || 'Address deleted' };
  } catch (error) {
    return { result: false, msg: getErrorMessage(error) };
  }
};


export const get_products = async (data) => {
  try {
    const response = await apiClient.post('/Api_user/get_products', {
      vendor_id: data.vendor_id,
      userid: data.userid,
      scat_name: data.scat_name,
    });
    return response.data;
  } catch (error) {
    return { result: false, msg: error.message };
  }
};

export const add_to_cart = async (data) => {
  try {
    const response = await apiClient.post('/Api_user/add_to_cart', {
      vendor_id: data.vendor_id,
      cat_id: data.cat_id || data.categoryId || '',
      product_id: data.product_id,
      userid: data.userid,
      qty: data.qty ?? 1,
      addons: data.addons || '',
      warrenty_status: data.warrenty_status ?? data.warranty_status ?? '0',
      service_type: data.service_type || '',
    });
    return response.data;
  } catch (error) {
    return { result: false, msg: error.message };
  }
};

export const show_cart = async (data) => {
  try {
    const response = await apiClient.post('/Api_user/show_cart', {
      userid: data.userid,
    });
    return response.data;
  } catch (error) {
    return { result: false, msg: error.message };
  }
};

export const category_by_user_subcategory_list = async (data) => {
  // Sirf category_id ho (subcategory_id nahi) => us category ki sub categories PetMall backend se
  const categoryId = data.category_id || data.cat_id || '';
  const subId = data.subcategory_id || data.subcat_id || '';
  if (categoryId && !subId) {
    try {
      const list = await fetchSubCategories(categoryId);
      return {
        result: true,
        data: {
          sub_category: list.map((s) => ({
            id: s.id,
            sub_category_id: s.id,
            name: s.name,
            sub_category_name: s.name,
            sub_category_image: petmallImage(s.imageUrl),
          })),
        },
      };
    } catch (error) {
      return { result: false, msg: error?.response?.data?.message || error.message };
    }
  }

  try {
    const response = await apiClient.post('/Api_user/category_by_user_subcategory_list', {
      userid: data.userid || data.user_id || '',
      category_id: data.category_id || data.cat_id || '',
      subcategory_id: data.subcategory_id || data.subcat_id || '',
      page: data.page || 1,
      limit: data.limit || 10,
    });

    return response.data;
  } catch (error) {
    return { result: false, msg: error.message };
  }
};

export const delete_cart = async (data) => {
  try {
    const response = await apiClient.post('/Api_user/delete_cart', data);
    return response.data;
  } catch (error) {
    return { result: false, msg: error.message };
  }
};

export const time_slots = async (data) => {
  try {
    const response = await apiClient.post('/Api_user/time_slots', data);
    return response.data;
  } catch (error) {
    return { result: false, msg: error.message };
  }
};

export const get_coupon_codes = async (params = {}) => {
  const response = await apiClient.post('/Api_user/get_coupon_codes', {
    userid: params.userid || '',
  });

  return response.data;
};

/** Home "Latest offers" slider — same response shape as get_coupon_codes. No userid needed. */
export const getCoupanCodeforWeb = async () => {
  try {
    const response = await apiClient.get('/Api_user/get_all_coupon_codes');
    return response.data;
  } catch (error) {
    return { result: false, msg: error?.response?.data?.msg || error.message, data: [] };
  }
};

export const home_signup_last_date = async (data) => {
  try {
    const response = await apiClient.post('/Api_user/home_signup_last_date', data);
    return response.data;
  } catch (error) {
    return { result: false, msg: error.message };
  }
};

export const nearby_bookings = async (data) => {
  try {
    const response = await apiClient.post('/Api_user/nearby_bookings', data);
    return response.data;
  } catch (error) {
    return { result: false, msg: error.message };
  }
};

export const get_testimonials = async (data) => {
  try {
    const response = await apiClient.post('/Api_user/get_testimonials', data);
    return response.data;
  } catch (error) {
    return { result: false, msg: error.message };
  }
};

export const get_expert_videos = async (data) => {
  try {
    const response = await apiClient.post('/Api_user/get_expert_videos', data);
    return response.data;
  } catch (error) {
    return { result: false, msg: error.message };
  }
};

export const get_scat_by_vendor = async (data) => {
  try {
    const response = await apiClient.post('/Api_user/get_scat_by_vendor', data);
    return response.data;
  } catch (error) {
    return { result: false, msg: error.message };
  }
};

export const vendor_rating_review = async (data) => {
  try {
    const response = await apiClient.post('/Api_user/vendor_rating_review', data);
    return response.data;
  } catch (error) {
    return { result: false, msg: error.message };
  }
};

export const apply_coupon = async ({ userid, coupon_code_id }) => {
  try {
    const response = await apiClient.post('/Api_user/apply_coupon', {
      userid,
      coupon_code_id,
    });
    return response.data;
  } catch (error) {
    return {
      result: false,
      msg: error?.response?.data?.msg || 'Something went wrong',
    };
  }
};

export const remove_coupon = async ({ userid }) => {
  try {
    const response = await apiClient.post('/Api_user/remove_coupon', {
      userid,
    });
    return response.data;
  } catch (error) {
    return {
      result: false,
      msg: error?.response?.data?.msg || 'Something went wrong',
    };
  }
};

export const new_payment_process = async (data) => {
  try {
    const payload = {
      userid: data.userid || '',
      amount: Math.round(Number(data.amount || 0)), // cents me (Stripe integer maangta hai)
      currency: data.currency || 'usd',
    };

    const response = await apiClient.post('/Api_user/new_payment_process', payload);
    return response.data;
  } catch (error) {
    const msg = error?.response?.data?.message || error.message;
    return { status: false, result: false, message: msg, msg };
  }
}; 

export const get_upcoming_booking = async (userid) => {
  try {
    const response = await apiClient.post('/Api_user/get_upcoming_booking', {
      userid: userid,
    });
    const data = response.data;

    if (!data?.result) return [];
    return data?.data || data?.bookings || [];
  } catch {
    return [];
  }
};

export const get_completed_booking = async (userid) => {
  try {
    const response = await apiClient.post('/Api_user/get_completed_booking', {
      userid: userid,
    });
    const data = response.data;

    if (!data?.result) return [];
    return data?.data || data?.bookings || [];
  } catch {
    return [];
  }
};

export const get_cancelled_bookings = async (userid) => {
  try {
    const response = await apiClient.post('/Api_user/get_cancelled_bookings', {
      userid: userid,
    });
    const data = response.data;

    if (!data?.result) return [];
    return data?.data || data?.bookings || [];
  } catch {
    return [];
  }
};

export const get_my_warranties_booking = async (userid, type = 'active') => {
  try {
    const response = await apiClient.post('/Api_user/get_my_warranties_booking', {
      userid: userid,
      type, // 'active' | 'claims' | 'expired'
    });
    const data = response.data;

    if (!data?.result) return [];
    return data?.data || data?.bookings || [];
  } catch {
    return [];
  }
}; 

export const getBookingById = async (bookedId, userid) => {
  try {
    const response = await apiClient.post('/Api_user/get_book_detail', {
      userid: userid,
      booked_id: bookedId,
    });

    return response.data;
  } catch (error) {
    return {
      result: false,
      msg: error?.response?.data?.msg || 'Booking not found',
      data: null,
    };
  }
};

export const book_now = async (data) => {
  const url = `${API_URL}/Api_user/services_book_now`;

  try {
    const response = await axios.post(
      url,
      {
        vendor_id: String(data.vendor_id || ''),
        address_id: String(data.address_id || ''),
        vendor_address_id: String(data.vendor_address_id || ''),
        date: String(data.date || ''),
        time_slote_id: String(data.time_slote_id || ''),
        onsite_date: String(data.onsite_date || data.date || ''),
        onsite_time_slote_id: String(data.onsite_time_slote_id || data.time_slote_id || ''),
        userid: String(data.userid || ''),
        transaction_id: String(data.transaction_id || ''),
        totalAmount: String(data.totalAmount || data.amount || ''),
        walletAmount: String(data.walletAmount || '0'),
        wallet_type: String(data.wallet_type || 'stripe'),
        amount: String(data.amount || ''),
        cat_id: String(data.cat_id || ''),
        // lat/lng only from localStorage (userLocation_v2)
        lat: String(getUserCoords()?.lat || ''),
        lang: String(getUserCoords()?.lng || ''),
        product_id: String(data.product_id || ''),
      },
      {
        headers: { 'Content-Type': 'application/json' },
      },
    );

    return response.data;
  } catch (error) {
    return {
      result: false,
      msg: error?.response?.data?.msg || error?.message || 'Booking failed. Try again.',
    };
  }
};

export const submitBookingRating = async ({ booking_id, userid, vendor_id, rating, review }) => {
  const response = await apiClient.post('/Api_user/booking_rating_review', {
    booking_id: Number(booking_id),
    userid: Number(userid),
    vendor_id: Number(vendor_id),
    rating: Number(rating),
    review: review || '',
  });
  return response.data;
};

export const check_cart_vendor_in_range = async (userid, address_id) => {
  try {
    const response = await apiClient.post('/Api_user/check_cart_vendor_in_range', {
      user_id: userid,
      address_id: address_id,
    });

    return response.data;
  } catch (error) {
    return {
      result: false,
      vendor_available: false,
      msg: error?.response?.data?.msg || 'Vendor not available',
    };
  }
};

export const fetchPlaceSuggestions = async (input) => {
  if (!input || input.trim().length < 2) return [];

  const location = getUserCoords(); // localStorage (userLocation_v2)
  if (!location) {
    return [];
  }

  try {
    const res = await fetch(`${API_URL}/Api_user/search_restorent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: input.trim(),
        lat: String(location.lat),
        lang: String(location.lng),
      }),
    });

    const data = await res.json();

    if (!data.result) {
      return [];
    }

    return data.data || [];
  } catch {
    return [];
  }
};

export const fetchPlaceDetails = async (placeId) => {
  const res = await fetch(`${API_URL}/Api_user/place_details`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ place_id: placeId }),
  });

  const data = await res.json();

  if (!data.result || !data.data) {
    throw new Error(data.msg || 'No details found');
  }

  const r = data.data;

  return {
    lat: r.geometry?.location?.lat,
    lng: r.geometry?.location?.lng,
    address: r.formatted_address,
    name: r.name,
    types: r.types || [],
    photo: r.photos?.[0]?.photo_reference || null,
  };
};

export const getPhotoUrl = (photoReference, maxWidth = 200) => {
  if (!photoReference) return null;
  if (!GOOGLE_API_KEY) return null;
  return `https://maps.googleapis.com/maps/api/place/photo?maxwidth=${maxWidth}&photo_reference=${photoReference}&key=${GOOGLE_API_KEY}`;
};

export const getPlaceTypeLabel = (types = []) => {
  if (types.includes('restaurant') || types.includes('food')) return 'Restaurant';
  if (types.includes('cafe')) return 'Cafe';
  if (types.includes('store') || types.includes('shopping_mall')) return 'Product';
  if (types.includes('lodging')) return 'Hotel';
  return 'Restaurant Item';
};


export const cancel_booking = async ({ userid, booking_id, reason, type = 'other' }) => {
  try {
    const response = await apiClient.post('/Api_user/get_cancel_booking', {
      userid: String(userid),
      booking_id: String(booking_id),
      reason: reason || '',
      type,
    });
    return response.data;
  } catch (error) {
    return {
      result: false,
      msg: error?.response?.data?.msg || error.message || 'Could not cancel booking.',
    };
  }
}; 

export const get_pdf = async ({ vendor_id, booking_id }) => {
  try {
    const response = await apiClient.get('/Api_user/get_pdf',
      {   params:{
      vendor_id: String(vendor_id),
      booking_id: String(booking_id),
    }}
   );
    return response.data;
  } catch (error) {
    return {
      result: false,
      msg: error?.response?.data?.msg || error.message || 'Could not get PDF.',
    };
  }
};


export const submit_warranty_claim = async (formData) => {
  try {
    const response = await apiClient.post('/Api_user/submit_warranty_claim', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000, // video upload ke liye
    });
    return response.data;
  } catch (error) {
    return {
      result: false,
      msg: error?.response?.data?.msg || error.message || 'Could not submit warranty claim.',
    };
  }
}; 

/* ───────────── Header search: 4 "for_search" APIs (home load par ek baar) ───────────── */

const SEARCH_ENDPOINTS = [
  { type: 'Restaurant', url: '/Api_user/restaurant_for_search' },
  { type: 'Restaurant Item', url: '/Api_user/restaurant_item_for_search' },
  { type: 'Store', url: '/Api_user/vendor_for_search' },
  { type: 'Product', url: '/Api_user/product_for_search' },
];

/** Ek search API call -> hamesha array deta hai (kabhi throw nahi karta). */
const fetchSearchList = async (url, body) => {
  try {
    const res = await apiClient.post(url, body);
    const d = res?.data;
    const ok = d?.result === true || d?.result === 'true';
    return ok && Array.isArray(d.data) ? d.data : [];
  } catch {
    return [];
  }
};

/**
 * Chaaron search APIs parallel call karke ek flat list deta hai.
 * Payload: { userid, lat, lng, lang }  (lang = lng, backend dono naam use karta hai)
 */
export const getAllSearchData = async ({ userid, lat, lng }) => {
  const body = { userid: String(userid), lat: String(lat), lng: String(lng), lang: String(lng) };
  const lists = await Promise.all(SEARCH_ENDPOINTS.map((e) => fetchSearchList(e.url, body)));
  return lists.flatMap((rows, i) =>
    rows.map((row) => ({ ...row, type: row.type || SEARCH_ENDPOINTS[i].type })),
  );
};
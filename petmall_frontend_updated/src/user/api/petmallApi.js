// PetMall backend APIs: login / register + website content (banner, category, FAQ, terms, privacy).
import { petmallClient, petmallImage, saveSession, clearSession, getRefreshToken } from '@/shared/api/petmallClient';

export { getErrorMessage } from '@/shared/api/petmallClient';

// ===================== Auth =====================

// Country list (name, dial code, otpLogin: true => mobile OTP login, postalRequired)
let countriesCache = null;
export const getCountries = async () => {
  if (countriesCache) return countriesCache;
  const { data } = await petmallClient.get('/meta/countries');
  countriesCache = data.countries || [];
  return countriesCache;
};

/** Register. India => password nahi, baaki countries => password. Returns { loginMethod: 'otp' | 'password' } */
export const registerUser = async (payload) => {
  const { data } = await petmallClient.post('/auth/register', payload);
  return data;
};

/** Login ka response (user + tokens) save karta hai */
export const startSession = (data) => {
  saveSession({ user: data.user, accessToken: data.accessToken, refreshToken: data.refreshToken });
  return data.user;
};

/** Other countries: email + password */
export const loginWithPassword = async ({ email, password }) => {
  const { data } = await petmallClient.post('/auth/login', { email, password });
  return startSession(data);
};

/** India: OTP bhejo. Dev me backend `otp` bhi return karta hai (SHOW_OTP_IN_RESPONSE=true) */
export const requestLoginOtp = async (phone) => {
  const { data } = await petmallClient.post('/auth/login/otp/request', { phone });
  return data; // { message, otp? }
};

/** India: OTP verify -> login */
export const verifyLoginOtp = async ({ phone, otp }) => {
  const { data } = await petmallClient.post('/auth/login/otp/verify', { phone, otp });
  return startSession(data);
};

export const logoutUser = async () => {
  const refreshToken = getRefreshToken();
  try {
    if (refreshToken) await petmallClient.post('/auth/logout', { refreshToken });
  } finally {
    clearSession();
  }
};

export const getMe = async () => (await petmallClient.get('/auth/me')).data.user;

// ===================== Website content =====================

export const fetchBanners = async () => (await petmallClient.get('/banners')).data.banners || [];
export const fetchFaqs = async () => (await petmallClient.get('/faqs')).data.faqs || [];

// Categories + unki sub categories (nested)
export const fetchCategories = async () => (await petmallClient.get('/categories')).data.categories || [];
export const fetchSubCategories = async (categoryId) =>
  (await petmallClient.get(`/categories/${categoryId}/sub-categories`)).data.subCategories || [];

// Terms & Conditions / Privacy Policy => { title, description }
export const fetchTerms = async () => (await petmallClient.get('/terms-and-conditions')).data.page;
export const fetchPrivacy = async () => (await petmallClient.get('/privacy-policy')).data.page;

// About Company => { title, description }
export const fetchAbout = async () => (await petmallClient.get('/about-us')).data.page;

// ===================== Profile / Contact / Search (login chahiye, search public) =====================

/**
 * Profile update. `payload` = FormData (image field: `image`) ya plain object.
 * Fields: firstName, lastName, email, phone, serviceAddress, postalCode (India me mat bhejo)
 * Returns updated user.
 */
export const updateProfile = async (payload) => {
  const isForm = typeof FormData !== 'undefined' && payload instanceof FormData;
  const { data } = await petmallClient.put('/profile', payload, isForm ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined);
  return data.user;
};

/** Change password. Backend naye tokens deta hai (baaki devices logout) -> session me save */
export const changePasswordApi = async ({ currentPassword, newPassword, confirmPassword }) => {
  const { data } = await petmallClient.put('/profile/password', { currentPassword, newPassword, confirmPassword });
  saveSession({ accessToken: data.accessToken, refreshToken: data.refreshToken });
  return data;
};

/** Contact Us message: { subject, message } */
export const sendContactMessage = async ({ subject, message }) =>
  (await petmallClient.post('/contact-us', { subject, message })).data;

// ===================== Saved addresses (login chahiye) =====================
export const fetchAddresses = async () => (await petmallClient.get('/addresses')).data.addresses || [];
/** { address, lat, lng, landmark?, city?, state?, pincode?, addressType?, isDefault? } -> address */
export const createAddress = async (payload) => (await petmallClient.post('/addresses', payload)).data.address;
export const updateAddress = async (id, payload) => (await petmallClient.put(`/addresses/${id}`, payload)).data.address;
export const deleteAddress = async (id) => (await petmallClient.delete(`/addresses/${id}`)).data;
export const setDefaultAddress = async (id) => (await petmallClient.patch(`/addresses/${id}/default`)).data.address;

/** Header search: categories + sub categories */
export const searchPetmall = async (q, signal) =>
  (await petmallClient.get('/search', { params: { q }, signal })).data.results || { categories: [], subCategories: [] };

export { petmallImage };

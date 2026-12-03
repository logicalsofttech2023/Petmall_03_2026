import { addAddress, get_my_all_addresses } from '@/user/api/userApi';
import {
  saveUserLocation,
  getCurrentLocation,
  getUserCoords,
  getUserLocationRaw,
  restoreUserLocationRaw,
} from '@/shared/utils/location';

/**
 * RULE: lat/lng sent to any API always come from localStorage (userLocation_v2).
 * A location picked via Google / device GPS is first saved to localStorage,
 * then the API call reads it back from there. If the API fails, the previous
 * location is restored.
 */
const withStoredLocation = async (loc, apiCall) => {
  const previous = getUserLocationRaw();
  if (!saveUserLocation(loc)) throw new Error('Invalid coordinates');
  const coords = getUserCoords();
  try {
    return await apiCall(coords);
  } catch (err) {
    restoreUserLocationRaw(previous);
    throw err;
  }
};

// Saved address par "Continue" dabane par add_address ko ye type jaata hai.
// Backend ke hisaab se 'add' ya 'update' kar sakte ho.
export const CONTINUE_ADDRESS_TYPE = 'update';

// get_my_all_addresses ka ek record -> localStorage (userLocation_v2)
export const saveSavedAddressToStorage = (addr, extra = {}) =>
  saveUserLocation({
    address_id: addr.id,
    address: addr.address,
    lat: addr.lat,
    lng: addr.lang, // API me key "lang" hai
    city: extra.city || addr.city || '',
    state: extra.state || addr.state || '',
    pincode: extra.pincode || addr.pin_code || '',
  });

/**
 * Flow (map page Confirm, search result, current location):
 * 1. add_address API (type: "add") -> address_id
 * 2. get_my_all_addresses se wahi id wala record dhundo
 * 3. address_id + address + lat + lang localStorage me save
 */
export const saveAddressViaApi = async ({ userId, address, lat, lng, city, state, pincode }) => {
  if (!userId) throw new Error('Login required');

  const res = await withStoredLocation({ address, lat, lng, city, state, pincode }, async (coords) => {
    const r = await addAddress({
      userid: userId,
      type: 'add',
      address,
      lat: Number(coords.lat),
      lang: Number(coords.lng),
      city,
      state,
      pincode,
    });
    if (!r?.result || !r?.address_id) throw new Error(r?.msg || 'Address save nahi ho paya');
    return r;
  });
  const stored = getUserCoords();

  const all = await get_my_all_addresses(userId);
  const match =
    (all?.data || []).find((a) => String(a.id) === String(res.address_id)) ||
    { id: res.address_id, address, lat: stored.lat, lang: stored.lng };

  const saved = saveSavedAddressToStorage(match, { city, state, pincode });
  if (!saved) throw new Error('Invalid coordinates');
  return saved;
};

/**
 * Saved address select karke "Continue" dabane par:
 * add_address API (type: update + selected address_id) -> address + lat + lang + address_id localStorage me save
 * (addr = get_my_all_addresses ka record)
 */
export const confirmSavedAddress = async ({ userId, addr }) => {
  if (!userId) throw new Error('Login required');

  const res = await withStoredLocation(
    { address_id: addr.id, address: addr.address, lat: addr.lat, lng: addr.lang },
    async (coords) => {
      const r = await addAddress({
        userid: userId,
        type: CONTINUE_ADDRESS_TYPE, // 'update'
        address_id: addr.id, // radio me selected address ki id
        address: addr.address,
        lat: Number(coords.lat),
        lang: Number(coords.lng),
        city: addr.city,
        state: addr.state,
        pincode: addr.pin_code,
      });
      if (!r?.result) throw new Error(r?.msg || 'Address save nahi ho paya');
      return r;
    },
  );

  const saved = saveUserLocation({
    // response me id aaye to wahi, warna selected address ki id
    address_id: res.address_id || addr.id,
    address: addr.address,
    lat: addr.lat,
    lng: addr.lang, // API me key "lang" hai
    city: addr.city || '',
    state: addr.state || '',
    pincode: addr.pin_code || '',
  });
  if (!saved) throw new Error('Invalid coordinates');
  return saved;
};

/**
 * verify_otp success ke baad address sync:
 *  - user_address_status === 'true'  -> verify_otp response ka address_id/address/lat/lang seedha localStorage me
 *  - user_address_status === 'false' -> current location nikal kar add_address API (type: 'add')
 * Koi bhi error aaye to throw nahi karta (login flow na rukey); Header ka detect() fallback hai.
 */
export const syncAddressAfterVerify = async (data = {}, userId) => {
  const hasAddress = data?.user_address_status === true || data?.user_address_status === 'true';

  try {
    if (hasAddress) {
      return saveUserLocation({
        address_id: data.address_id,
        address: data.address,
        lat: data.lat,
        lng: data.lang, // API me key "lang" hai
        city: data.city || '',
        state: data.state || '',
        pincode: data.pincode || '',
      });
    }

    // address nahi hai -> current location + add_address API
    const loc = await getCurrentLocation();
    return await saveAddressViaApi({ userId, ...loc });
  } catch (err) {
    console.warn('Address sync after OTP skipped:', err?.message || err);
    return null;
  }
};
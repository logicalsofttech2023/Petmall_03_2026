import { useMemo, useSyncExternalStore } from 'react';
import { getUserLocationRaw, subscribeUserLocation, isValidLatLng } from '@/shared/utils/location';

const EMPTY = {
  location: null,
  hasLocation: false,
  addressId: null,
  lat: '',
  lng: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
};

/**
 * localStorage "userLocation_v2" ka single source of truth.
 *
 * {
 *   address_id, lat, lng, address, city, state, pincode
 * }
 *
 * Location kahin se bhi badle (Header, LocationModal, map page, login) to ye hook
 * use karne wale saare components apne aap re-render ho jaate hain.
 * Google Maps API yahan kabhi call nahi hoti.
 */
export default function useUserLocation() {
  const raw = useSyncExternalStore(subscribeUserLocation, getUserLocationRaw, () => '');

  return useMemo(() => {
    if (!raw) return EMPTY;
    try {
      const saved = JSON.parse(raw);
      if (!saved || !isValidLatLng(saved.lat, saved.lng)) return EMPTY;
      return {
        location: saved,
        hasLocation: true,
        addressId: saved.address_id ?? null,
        lat: String(saved.lat),
        lng: String(saved.lng),
        address: saved.address || '',
        city: saved.city || '',
        state: saved.state || '',
        pincode: saved.pincode || '',
      };
    } catch {
      return EMPTY;
    }
  }, [raw]);
}

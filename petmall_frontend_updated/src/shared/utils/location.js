

export const GOOGLE_API_KEY = String(
  import.meta.env.VITE_GOOGLE_API_KEY 
)
  .replace(/["';\s]/g, '')
  .trim();

/* ───────────── Google Maps JavaScript SDK ─────────────
 * All Google calls go through the official browser SDK (Geocoder / Places).
 * The old `/google-maps` REST proxy only existed in the Vite dev server, so in
 * production it returned index.html ("Unexpected token '<'"). The SDK works the
 * same on localhost and on the live domain.
 * Google Cloud key needs: Maps JavaScript API, Geocoding API, Places API,
 * and the live domain in its HTTP-referrer restrictions.
 */
let mapsPromise = null;

export const loadGoogleMaps = () => {
  if (window.google?.maps?.places && window.google?.maps?.Geocoder) {
    return Promise.resolve(window.google.maps);
  }
  if (mapsPromise) return mapsPromise;

  mapsPromise = new Promise((resolve, reject) => {
    if (!GOOGLE_API_KEY) {
      reject(new Error('Google Maps API key missing (VITE_GOOGLE_API_KEY).'));
      return;
    }
    window.__bhyyveMapsReady = () => resolve(window.google.maps);
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      GOOGLE_API_KEY,
    )}&libraries=places&callback=__bhyyveMapsReady`;
    script.async = true;
    script.defer = true;
    script.onerror = () => {
      mapsPromise = null;
      reject(new Error('Google Maps could not be loaded. Please check your internet.'));
    };
    document.head.appendChild(script);
  });
  return mapsPromise;
};

const statusMessage = (status) =>
  ({
    REQUEST_DENIED: 'Google Maps request denied (check API key / allowed domains).',
    OVER_QUERY_LIMIT: 'Too many requests. Please try again in a moment.',
    INVALID_REQUEST: 'Invalid location request.',
  })[status] || 'Something went wrong. Please try again.';

/** google.maps.Geocoder wrapper -> { results, status } (never rejects on status) */
const geocode = async (request) => {
  const maps = await loadGoogleMaps();
  const geocoder = new maps.Geocoder();
  return new Promise((resolve) => {
    geocoder.geocode(request, (results, status) => resolve({ results, status }));
  });
};

let placesDiv = null;
const getPlacesService = (maps) => {
  if (!placesDiv) placesDiv = document.createElement('div');
  return new maps.places.PlacesService(placesDiv);
};

export const fetchPlacePredictions = async (query, options = {}) => {
  const { country = 'in', language = 'en' } = options;

  if (!query || query.trim().length < 3) {
    return { success: true, predictions: [] };
  }

  try {
    const maps = await loadGoogleMaps();
    const service = new maps.places.AutocompleteService();
    const { predictions, status } = await new Promise((resolve) => {
      service.getPlacePredictions(
        { input: query, componentRestrictions: { country }, language },
        (p, s) => resolve({ predictions: p, status: s }),
      );
    });

    const S = maps.places.PlacesServiceStatus;
    if (status === S.OK && predictions) return { success: true, predictions };
    if (status === S.ZERO_RESULTS) return { success: true, predictions: [], error: 'No locations found' };
    return { success: false, predictions: [], error: statusMessage(status) };
  } catch (err) {
    console.error('❌ Places API Error:', err);
    return { success: false, predictions: [], error: err?.message || 'Network error. Please try again.' };
  }
};

export const fetchPlaceDetails = async (placeId) => {
  try {
    const maps = await loadGoogleMaps();
    const { place, status } = await new Promise((resolve) => {
      getPlacesService(maps).getDetails(
        { placeId, fields: ['formatted_address', 'name', 'geometry', 'address_components'] },
        (p, s) => resolve({ place: p, status: s }),
      );
    });

    if (status === maps.places.PlacesServiceStatus.OK && place) {
      return { success: true, data: parsePlaceResult(place) };
    }
    return { success: false, error: statusMessage(status) };
  } catch (err) {
    console.error('❌ Place Details Error:', err);
    return { success: false, error: err?.message || 'Network error. Please try again.' };
  }
};

export const reverseGeocode = async (latitude, longitude) => {
  try {
    const { results, status } = await geocode({
      location: { lat: Number(latitude), lng: Number(longitude) },
    });
    if (status === 'OK' && results?.[0]) {
      return { success: true, data: parsePlaceResult(results[0]) };
    }
    return { success: false, error: status === 'ZERO_RESULTS' ? 'Address not found' : statusMessage(status) };
  } catch (err) {
    console.error('❌ Reverse Geocode Error:', err);
    return { success: false, error: err?.message || 'Network error. Please try again.' };
  }
};

export const getCurrentLocation = () => {

  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Geolocation is not supported by your browser."));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
       
  const { latitude, longitude, accuracy } = position.coords;

        const result = await reverseGeocode(latitude, longitude);

        if (result.success) {
          resolve({
            success: true,
            accuracy,
            address: result.data.formatted_address,
            lat: latitude.toString(),
            lng: longitude.toString(),
            ...result.data,
          });
        } else {

          resolve({
            success: true,
            accuracy,
            address: "Current Location",
            lat: latitude.toString(),
            lng: longitude.toString(),
            city: "",
            state: "",
            pincode: "",
          });
        }
      },
      (error) => {
        console.error("Geolocation error:", error);
        reject(new Error("Location permission denied. Please allow access."));
      },
      // enableHighAccuracy:false => GPS fix ka wait nahi (wifi/network se turant),
      // maximumAge => 5 min tak ki cached position chalegi
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 5 * 60 * 1000 }
    );
  });
};

// FAST: sirf lat/lng deta hai, reverse-geocode (Google API) ka wait NAHI karta.
// Listing pages par isse vendors API turant chal sakti hai; address baad me
// reverseGeocode() se background me bharo.

export const getCurrentCoords = () => {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Geolocation is not supported by your browser."));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: position.coords.latitude.toString(),
          lng: position.coords.longitude.toString(),
        });
      },
      (error) => {
        console.error("Geolocation error:", error);
        reject(new Error("Location permission denied. Please allow access."));
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 5 * 60 * 1000 }
    );
  });
};

export const getLatLngFromAddress = async (address) => {
  if (!address || !address.trim()) {
    return { success: false, error: 'Address is required' };
  }
  try {
    const { results, status } = await geocode({ address });
    if (status === 'OK' && results?.[0]) return { success: true, data: parsePlaceResult(results[0]) };
    return { success: false, error: status === 'ZERO_RESULTS' ? 'Address not found' : statusMessage(status) };
  } catch (err) {
    console.error('❌ Geocode Address Error:', err);
    return { success: false, error: err?.message || 'Network error. Please try again.' };
  }
};

export const getAddressFromLatLng = async (lat, lng) => {
  if (lat === undefined || lng === undefined || lat === null || lng === null) {
    return { success: false, error: "Latitude and Longitude required" };
  }

  const result = await reverseGeocode(lat, lng);

  if (result.success) {
    return {
      success: true,
      address: result.data.formatted_address,
      ...result.data,
    };
  }

  return result;
};

export const getDistanceBetween = (lat1, lng1, lat2, lng2) => {
  const toRad = (val) => (val * Math.PI) / 180;

  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;

  return {
    success: true,
    distanceKm: parseFloat(distance.toFixed(2)),
    distanceMeters: Math.round(distance * 1000),
  };
};

export const formatLatLng = (lat, lng, decimals = 6) => {
  return {
    lat: Number(lat).toFixed(decimals),
    lng: Number(lng).toFixed(decimals),
  };
};

export const isValidLatLng = (lat, lng) => {
  const latNum = parseFloat(lat);
  const lngNum = parseFloat(lng);

  return (
    !isNaN(latNum) &&
    !isNaN(lngNum) &&
    latNum >= -90 &&
    latNum <= 90 &&
    lngNum >= -180 &&
    lngNum <= 180
  );
};

export const getGoogleMapsLink = (lat, lng, label = "") => {
  if (!isValidLatLng(lat, lng)) return "";

  const base = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  return label ? `${base}&query_place_id=${encodeURIComponent(label)}` : base;
};

const parsePlaceResult = (result) => {
  const { formatted_address, geometry, address_components, name } = result;

  // REST gives numbers, the JS SDK gives LatLng objects with lat()/lng()
  const loc = geometry?.location;
  const read = (v) => (typeof v === 'function' ? v.call(loc) : v);
  const lat = loc ? String(read(loc.lat) ?? '') : '';
  const lng = loc ? String(read(loc.lng) ?? '') : '';

  const getComponent = (type) => {
    const comp = address_components?.find((c) => c.types.includes(type));
    return comp?.long_name || "";
  };

  return {
    formatted_address: formatted_address || name || "",
    name: name || "",
    lat,
    lng,
    city:
      getComponent("locality") ||
      getComponent("administrative_area_level_2") ||
      "",
    state: getComponent("administrative_area_level_1") || "",
    pincode: getComponent("postal_code") || "",
  };
};

const LOCATION_KEY = 'userLocation_v2';
export const USER_LOCATION_EVENT = 'userLocationChanged';

// Same tab me localStorage change par 'storage' event nahi aata, isliye custom event.
const notifyLocationChange = () => {
  try {
    window.dispatchEvent(new Event(USER_LOCATION_EVENT));
  } catch {
    /* ignore */
  }
};

// Raw string (useSyncExternalStore ke liye stable snapshot)
export const getUserLocationRaw = () => {
  try {
    return localStorage.getItem(LOCATION_KEY) || '';
  } catch {
    return '';
  }
};

// localStorage (userLocation_v2) badalne par callback chalta hai (same tab + dusre tab)
export const subscribeUserLocation = (callback) => {
  window.addEventListener(USER_LOCATION_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(USER_LOCATION_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
};

export const getUserLocation = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(LOCATION_KEY));
    return saved && isValidLatLng(saved.lat, saved.lng) ? saved : null;
  } catch {
    return null;
  }
};

export const getUserCoords = () => {
  const loc = getUserLocation();
  return loc ? { lat: String(loc.lat), lng: String(loc.lng) } : null;
};

export const saveUserLocation = ({ address, lat, lng, city, state, pincode, address_id }) => {
  if (!isValidLatLng(lat, lng)) return null;
  const location = {
    address_id: address_id ?? null, // id from add_address / get_my_all_addresses API
    lat: String(lat),
    lng: String(lng),
    address: address || '',
    city: city || '',
    state: state || '',
    pincode: pincode || '',
  };
  localStorage.setItem(LOCATION_KEY, JSON.stringify(location));
  notifyLocationChange();
  return location;
};

/** Put back a value captured with getUserLocationRaw() (used to undo a failed save). */
export const restoreUserLocationRaw = (raw) => {
  if (raw) localStorage.setItem(LOCATION_KEY, raw);
  else localStorage.removeItem(LOCATION_KEY);
  notifyLocationChange();
};

export const clearUserLocation = () => {
  localStorage.removeItem(LOCATION_KEY);
  notifyLocationChange();
};

export const detectUserLocation = async () => {
  const loc = await getCurrentLocation();
  const saved = saveUserLocation(loc);
  if (!saved) throw new Error('Invalid coordinates received');
  return saved;
}; 
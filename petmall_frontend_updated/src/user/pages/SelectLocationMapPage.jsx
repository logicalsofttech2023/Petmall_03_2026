import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { MdArrowBack, MdMyLocation, MdSearch, MdLocationOn } from 'react-icons/md';
import {
  loadGoogleMaps,
  fetchPlacePredictions,
  fetchPlaceDetails,
  reverseGeocode,
  getCurrentCoords,
  getUserLocation,
} from '@/shared/utils/location';
import { saveAddressViaApi } from '@/user/utils/addressFlow';
import { getUser } from '@/shared/utils/auth';

const YELLOW = '#FFC20E';
const NAVY = '#0B0B2B';
const DEFAULT_CENTER = { lat: 22.7196, lng: 75.8577 }; // Indore

const SelectLocationMapPage = () => {
  const navigate = useNavigate();

  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const lastCoordsRef = useRef(null); // jin coordinates ka address pehle se pata hai
  const geoSeqRef = useRef(0);

  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState('');
  const [dragging, setDragging] = useState(false);

  const [place, setPlace] = useState(null); // { address, lat, lng, city, state, pincode }
  const [resolving, setResolving] = useState(false);
  const [saving, setSaving] = useState(false);

  const [showSearch, setShowSearch] = useState(false);
  const [query, setQuery] = useState('');
  const [predictions, setPredictions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  // Map ke center ka address nikalo
  const resolveCenter = useCallback(async (lat, lng) => {
    const seq = ++geoSeqRef.current;
    lastCoordsRef.current = { lat, lng };
    setResolving(true);
    const res = await reverseGeocode(lat, lng);
    if (seq !== geoSeqRef.current) return; // purana response ignore
    setPlace({
      address: res.success ? res.data.formatted_address : '',
      lat,
      lng,
      city: res.success ? res.data.city : '',
      state: res.success ? res.data.state : '',
      pincode: res.success ? res.data.pincode : '',
    });
    setResolving(false);
  }, []);

  // Map ko kisi jagah le jao (known address ho to dobara geocode nahi hoga)
  const moveTo = useCallback((lat, lng, knownPlace = null) => {
    if (!mapRef.current) return;
    if (knownPlace) {
      lastCoordsRef.current = { lat, lng };
      geoSeqRef.current++;
      setPlace(knownPlace);
      setResolving(false);
    }
    mapRef.current.setCenter({ lat, lng });
  }, []);

  // ---- Map init ----
  useEffect(() => {
    let cancelled = false;
    let mapInstance = null;

    const saved = getUserLocation();
    const start = saved
      ? { lat: Number(saved.lat), lng: Number(saved.lng) }
      : DEFAULT_CENTER;

    window.gm_authFailure = () =>
      setMapError('Google Maps key me "Maps JavaScript API" enable nahi hai.');

    loadGoogleMaps()
      .then((maps) => {
        if (cancelled || !mapElRef.current) return;

        mapInstance = new maps.Map(mapElRef.current, {
          center: start,
          zoom: 16,
          disableDefaultUI: true,
          gestureHandling: 'greedy',
          clickableIcons: false,
        });
        mapRef.current = mapInstance;

        mapInstance.addListener('dragstart', () => setDragging(true));
        mapInstance.addListener('dragend', () => setDragging(false));
        mapInstance.addListener('idle', () => {
          const c = mapInstance.getCenter();
          const lat = c.lat();
          const lng = c.lng();

          // Map resize / re-render par idle dobara fire hota hai.
          // Center same hai to dobara address mat mango (infinite loop se bachne ke liye)
          const last = lastCoordsRef.current;
          if (last && Math.abs(last.lat - lat) < 1e-5 && Math.abs(last.lng - lng) < 1e-5) {
            return;
          }
          resolveCenter(lat, lng);
        });

        setMapReady(true);

        // saved location nahi hai to current location try karo
        if (!saved) {
          getCurrentCoords()
            .then((c) => moveTo(Number(c.lat), Number(c.lng)))
            .catch(() => {});
        }
      })
      .catch((err) => setMapError(err.message));

    return () => {
      cancelled = true;
      if (mapInstance && window.google?.maps?.event) {
        window.google.maps.event.clearInstanceListeners(mapInstance);
      }
      mapRef.current = null;
    };
  }, [resolveCenter, moveTo]);

  // ---- Search ("Change") ----
  useEffect(() => {
    if (query.trim().length < 3) {
      setPredictions([]);
      setSearchError('');
      return;
    }
    const t = setTimeout(async () => {
      setSearching(true);
      setSearchError('');
      const res = await fetchPlacePredictions(query);
      if (res.success) {
        setPredictions(res.predictions || []);
        if (res.error) setSearchError(res.error);
      } else {
        setPredictions([]);
        setSearchError(res.error || 'Something went wrong');
      }
      setSearching(false);
    }, 500);
    return () => clearTimeout(t);
  }, [query]);

  const handlePickPrediction = async (placeId, description) => {
    setSearching(true);
    setSearchError('');
    const res = await fetchPlaceDetails(placeId);
    setSearching(false);

    if (!res.success || !res.data) {
      setSearchError(res.error || 'Location details nahi mile');
      return;
    }
    const d = res.data;
    const lat = Number(d.lat);
    const lng = Number(d.lng);
    moveTo(lat, lng, {
      address: d.formatted_address || description,
      lat,
      lng,
      city: d.city,
      state: d.state,
      pincode: d.pincode,
    });
    setShowSearch(false);
    setQuery('');
    setPredictions([]);
  };

  const handleMyLocation = async () => {
    try {
      const c = await getCurrentCoords();
      moveTo(Number(c.lat), Number(c.lng));
    } catch (err) {
      toast.error(err.message || 'Location nahi mili');
    }
  };

  const goBack = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate('/');
  };

  // CONFIRM: add_address -> address_id -> get_my_all_addresses -> localStorage
  const handleConfirm = async () => {
    const user = getUser();
    const userId = user?.id || user?._id;
    if (!userId) {
      toast.info('please login first');
      navigate('/auth/login');
      return;
    }
    if (!place?.address) return;

    setSaving(true);
    try {
      await saveAddressViaApi({
        userId,
        address: place.address,
        lat: place.lat,
        lng: place.lng,
        city: place.city,
        state: place.state,
        pincode: place.pincode,
      });
      toast.success('Location Saved');
      goBack();
    } catch (err) {
      toast.error(err.message || '');
    } finally {
      setSaving(false);
    }
  };

  const canConfirm = mapReady && !resolving && !saving && !!place?.address;

  return (
    <div className="relative flex flex-col bg-white" style={{ height: '100dvh' }}>
      {/* ---------- Map ---------- */}
      <div className="relative flex-1 min-h-0">
        <div ref={mapElRef} className="absolute inset-0 bg-gray-100" />

        {!mapReady && !mapError && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-100 z-10">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-700" />
          </div>
        )}

        {mapError && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-100 z-10 p-6 text-center text-sm text-red-600">
            {mapError}
          </div>
        )}

        {/* Fixed center pin */}
        {mapReady && (
          <div
            className="pointer-events-none absolute left-1/2 top-1/2 z-10"
            style={{ transform: 'translate(-50%, -100%)' }}
          >
            <div
              style={{
                transition: 'transform .15s ease',
                transform: dragging ? 'translateY(-10px)' : 'none',
              }}
            >
              <svg width="44" height="56" viewBox="0 0 44 56" style={{ display: 'block' }}>
                <path
                  d="M22 0C9.85 0 0 9.85 0 22c0 16.5 22 34 22 34s22-17.5 22-34C44 9.85 34.15 0 22 0z"
                  fill={YELLOW}
                />
                <circle cx="22" cy="22" r="8" fill="#fff" />
              </svg>
            </div>
          </div>
        )}

        {/* Back */}
        <button
          onClick={goBack}
          aria-label="Back"
          className="absolute top-4 left-4 z-20 w-10 h-10 rounded-full bg-white shadow-md flex items-center justify-center cursor-pointer"
        >
          <MdArrowBack className="w-5 h-5 text-gray-800" />
        </button>

        {/* My location */}
        {mapReady && (
          <button
            onClick={handleMyLocation}
            aria-label="Use my current location"
            className="absolute bottom-4 right-4 z-20 w-11 h-11 rounded-full bg-white shadow-md flex items-center justify-center cursor-pointer"
          >
            <MdMyLocation className="w-5 h-5 text-gray-800" />
          </button>
        )}
      </div>

      {/* ---------- Bottom sheet ---------- */}
      <div className="bg-white rounded-t-2xl shadow-[0_-4px_16px_rgba(0,0,0,0.08)] z-20 sm:max-w-xl sm:w-full sm:mx-auto">
        <h2 className="px-5 pt-5 pb-4 text-xl font-semibold text-gray-900">
          Select location
        </h2>

        <div className="border-t border-gray-200 px-5 py-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-gray-500 text-base">Your location</p>
            {/* fixed height: text badalne par sheet/map resize na ho */}
            <p className="text-gray-900 text-base font-medium mt-1 leading-6 h-12 overflow-hidden line-clamp-2">
              {resolving
                ? 'Fetching address...'
                : place?.address || 'Address nahi mila'}
            </p>
          </div>
          <button
            onClick={() => setShowSearch(true)}
            className="font-bold text-base flex-shrink-0 cursor-pointer"
            style={{ color: YELLOW }}
          >
            Change
          </button>
        </div>

        <div className="border-t border-gray-200 px-5 py-5">
          <button
            onClick={handleConfirm}
            disabled={!canConfirm}
            className="w-full py-4 rounded-full font-extrabold text-base tracking-wide shadow-lg cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            style={{ background: YELLOW, color: NAVY }}
          >
            {saving ? 'SAVING...' : 'CONFIRM LOCATION'}
          </button>
        </div>
      </div>

      {/* ---------- Search overlay (Change) ---------- */}
      {showSearch && (
        <div className="absolute inset-0 z-30 bg-white flex flex-col">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-200">
            <button
              onClick={() => {
                setShowSearch(false);
                setQuery('');
                setPredictions([]);
              }}
              aria-label="Close search"
              className="p-1 cursor-pointer"
            >
              <MdArrowBack className="w-6 h-6 text-gray-800" />
            </button>
            <div className="flex-1 flex items-center gap-2 border border-gray-300 rounded-xl px-3 py-2.5">
              <MdSearch className="w-5 h-5 text-gray-700 flex-shrink-0" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by area, street name, pin code"
                className="w-full text-[15px] focus:outline-none bg-transparent"
              />
              {searching && (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-600 flex-shrink-0" />
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4">
            {searchError && (
              <p className="text-center text-red-500 text-xs bg-red-50 rounded-lg my-3 py-2.5 px-3">
                {searchError}
              </p>
            )}

            {predictions.map((pred) => (
              <button
                key={pred.place_id}
                onClick={() => handlePickPrediction(pred.place_id, pred.description)}
                className="w-full flex items-start gap-3 py-3.5 border-b border-gray-100 text-left cursor-pointer"
              >
                <MdLocationOn className="w-5 h-5 text-gray-500 mt-0.5 flex-shrink-0" />
                <span className="min-w-0">
                  <span className="block font-semibold text-gray-900 text-sm truncate">
                    {pred.structured_formatting?.main_text || pred.description}
                  </span>
                  <span className="block text-sm text-gray-500 mt-0.5 line-clamp-2">
                    {pred.structured_formatting?.secondary_text || ''}
                  </span>
                </span>
              </button>
            ))}

            {predictions.length === 0 && !searching && !searchError && (
              <p className="text-center text-gray-400 text-sm py-10">
                {query.trim().length < 3
                  ? 'Type at least 3 characters...'
                  : 'No locations found'}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default SelectLocationMapPage;
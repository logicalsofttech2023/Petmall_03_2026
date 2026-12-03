import { useState, useEffect, useRef, useCallback } from 'react';
import {
  MdClose,
  MdOutlineHome,
  MdSearch,
  MdGpsFixed,
  MdAdd,
  MdDeleteOutline,
} from 'react-icons/md';
import { toast } from 'react-toastify';
import { useNavigate } from 'react-router-dom';
import {
  fetchPlacePredictions,
  fetchPlaceDetails,
  getCurrentLocation,
  getUserLocation,
  saveUserLocation,
} from '@/shared/utils/location';
import { get_my_all_addresses, usre_delete_address } from '@/user/api/userApi';
import { saveAddressViaApi, confirmSavedAddress } from '@/user/utils/addressFlow';
import { getUser } from '@/shared/utils/auth';

const BLUE = '#1A6FF4';
const YELLOW = '#FFC20E';
const NAVY = '#0B0B2B';

const normalize = (s = '') => s.toLowerCase().replace(/\s+/g, ' ').trim();

const LocationModal = ({ isOpen, onClose, onSelectLocation }) => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [predictions, setPredictions] = useState([]);
  const [isLoadingGeoloc, setIsLoadingGeoloc] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState('');

  const [savedAddresses, setSavedAddresses] = useState([]);
  const [isLoadingSaved, setIsLoadingSaved] = useState(false);
  const [selectedId, setSelectedId] = useState(null); // radio selection
  const [isConfirming, setIsConfirming] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const modalRef = useRef(null);
  const inputRef = useRef(null);
  const debounceRef = useRef(null);

  const user = getUser();
  const userId = user?.id || user?._id || null;

  // ---------- Saved addresses ----------
  const loadSavedAddresses = useCallback(async () => {
    if (!userId) {
      setSavedAddresses([]);
      return [];
    }
    setIsLoadingSaved(true);
    const res = await get_my_all_addresses(userId);
    const list = res?.result && Array.isArray(res.data) ? res.data : [];
    setSavedAddresses(list);

    // pehle se active address ho to wahi selected, warna pehla
    const current = getUserLocation();
    const preselect =
      list.find((a) => current?.address_id && String(a.id) === String(current.address_id)) ||
      list.find((a) => current?.address && normalize(a.address) === normalize(current.address)) ||
      list[0];
    setSelectedId(preselect ? preselect.id : null);
    setIsLoadingSaved(false);
    return list;
  }, [userId]);

  useEffect(() => {
    if (isOpen) {
      setSearchQuery('');
      setPredictions([]);
      setError('');
      setIsLoadingGeoloc(false);
      setIsSearching(false);
      setDeletingId(null);
      loadSavedAddresses();
    }
  }, [isOpen, loadSavedAddresses]);

  // Header ko updated (localStorage me save ho chuki) location batao
  const applySaved = (saved) => {
    onSelectLocation(saved.address, saved.lat, saved.lng, {
      city: saved.city,
      state: saved.state,
      pincode: saved.pincode,
      address_id: saved.address_id,
    });
    onClose();
  };

  // add_address -> address_id -> get_my_all_addresses -> localStorage
  const saveAndApply = async ({ address, lat, lng, city, state, pincode }) => {
    if (!userId) {
      // guest: API nahi chal sakti, sirf localStorage me save karo
      const saved = saveUserLocation({ address, lat, lng, city, state, pincode });
      if (!saved) throw new Error('Invalid coordinates');
      applySaved(saved);
      return;
    }
    const saved = await saveAddressViaApi({ userId, address, lat, lng, city, state, pincode });
    applySaved(saved);
  };

  // ---------- Delete address ----------
  const handleDeleteAddress = async (e, addr) => {
    e.stopPropagation(); // row select na ho

    if (deletingId) return;
    if (!window.confirm('Are you sure you want to delete this address?')) return;

    try {
      setDeletingId(addr.id);
      setError('');

      const res = await usre_delete_address({
        user_id: String(userId),
        address_id: String(addr.id),
      });

      if (res?.result === true || res?.result === 'true') {
        toast.success(res?.msg || 'Address deleted successfully');

        // list se hatao, agar deleted wala selected tha to pehla remaining select karo
        const remaining = savedAddresses.filter((a) => a.id !== addr.id);
        setSavedAddresses(remaining);
        if (selectedId === addr.id) {
          setSelectedId(remaining[0]?.id ?? null);
        }
      } else {
        const message = res?.msg || res?.message || 'Failed to delete address';
        setError(message);
        toast.error(message);
      }
    } catch (err) {
      const message =
        err?.response?.data?.msg || err?.message || 'Failed to delete address';
      setError(message);
      toast.error(message);
    } finally {
      setDeletingId(null);
    }
  };

  // ---------- Places search ----------
  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.length < 3) {
      setPredictions([]);
      setError('');
      return;
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(async () => {
      setIsSearching(true);
      setError('');

      const result = await fetchPlacePredictions(searchQuery);

      if (result.success) {
        setPredictions(result.predictions || []);
        if (result.error) setError(result.error);
      } else {
        setPredictions([]);
        setError(result.error || 'Something went wrong');
      }

      setIsSearching(false);
    }, 500);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchQuery]);

  const handleSelectPlace = async (placeId, description) => {
    setIsSearching(true);
    setError('');

    try {
      const result = await fetchPlaceDetails(placeId);
      if (!result.success || !result.data) {
        throw new Error(result.error || 'Location details nahi mile');
      }
      const { formatted_address, lat, lng, city, state, pincode } = result.data;
      await saveAndApply({
        address: formatted_address || description,
        lat,
        lng,
        city,
        state,
        pincode,
      });
    } catch (err) {
      setError(err.message || 'Address save nahi ho paya');
    } finally {
      setIsSearching(false);
    }
  };

  const handleUseCurrentLocation = async () => {
    setIsLoadingGeoloc(true);
    setError('');

    try {
      const loc = await getCurrentLocation();

if (Number(loc.accuracy) > 5000) {
  throw new Error(
    `Your device could only find an approximate location (±${Math.round(loc.accuracy / 1000)} km), which may be a different city. Please search your area above (e.g. "Vijay Nagar Indore").`,
  );
}

      await saveAndApply({
        address: loc.address,
        lat: loc.lat,
        lng: loc.lng,
        city: loc.city,
        state: loc.state,
        pincode: loc.pincode,
      });
    } catch (err) {
      console.error('❌ Geolocation Error:', err);
      setError(err.message || 'Failed to get location');
    } finally {
      setIsLoadingGeoloc(false);
    }
  };

  // Continue: selected address -> add_address API -> address_id -> localStorage
  const handleContinue = async () => {
    const addr = savedAddresses.find((a) => a.id === selectedId);
    if (!addr) return;

    setIsConfirming(true);
    setError('');
    try {
      const saved = await confirmSavedAddress({ userId, addr });
      applySaved(saved);
    } catch (err) {
      setError(err.message || 'Address save nahi ho paya');
    } finally {
      setIsConfirming(false);
    }
  };

  // "Add New" -> map page (pin se address chuno, Confirm par add_address API)
  const handleAddNew = () => {
    if (!userId) {
      toast.info('Please login to add a new address');
      return;
    }
    onClose();
    navigate('/select-location');
  };

  const handleOverlayClick = (e) => {
    if (modalRef.current && !modalRef.current.contains(e.target)) {
      onClose();
    }
  };

  if (!isOpen) return null;

  const showPredictions = searchQuery.trim().length >= 3;

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 sm:p-4"
      onClick={handleOverlayClick}
    >
      <div
        ref={modalRef}
        className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden"
      >
        {/* drag handle (mobile look) */}
        <div className="flex justify-center pt-2 sm:hidden">
          <span className="w-10 h-1 rounded-full bg-gray-200" />
        </div>

        {/* Title + close */}
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <h2 className="text-lg font-semibold text-gray-900">Select delivery address</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-gray-800 hover:text-black cursor-pointer p-1"
          >
            <MdClose className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-5">
          {/* Search */}
          <div className="flex items-center gap-3 border border-gray-300 rounded-xl px-4 py-3 shadow-sm focus-within:border-gray-500 transition-colors">
            <MdSearch className="w-5 h-5 text-gray-800 flex-shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by area, street name, pin code"
              className="w-full text-[15px] text-gray-800 placeholder-gray-400 focus:outline-none bg-transparent"
            />
            {isSearching && (
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500 flex-shrink-0" />
            )}
          </div>

          {/* Use my current location */}
          <button
            onClick={handleUseCurrentLocation}
            disabled={isLoadingGeoloc}
            className="w-full flex items-center gap-3 mt-4 text-left cursor-pointer disabled:opacity-60"
            style={{ color: BLUE }}
          >
            <span className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
              <MdGpsFixed
                className={`w-5 h-5 ${isLoadingGeoloc ? 'animate-spin' : ''}`}
                style={{ color: BLUE }}
              />
            </span>
            <span className="font-semibold text-[15px]">
              {isLoadingGeoloc ? 'Getting current location...' : 'Use my current location'}
            </span>
          </button>

          <div className="border-t border-dashed border-gray-300 my-5" />

          {error && (
            <div className="text-center py-2.5 text-red-500 text-xs bg-red-50 rounded-lg mb-3 px-3">
              {error}
            </div>
          )}

          {showPredictions ? (
            /* ---------- Search results ---------- */
            <div>
              {predictions.length > 0 ? (
                predictions.map((pred) => (
                  <button
                    key={pred.place_id}
                    onClick={() => handleSelectPlace(pred.place_id, pred.description)}
                    className="w-full text-left py-3 border-b border-gray-100 last:border-b-0 cursor-pointer hover:bg-gray-50 rounded-lg px-1"
                  >
                    <p className="font-semibold text-gray-900 text-sm truncate">
                      {pred.structured_formatting?.main_text || pred.description}
                    </p>
                    <p className="text-sm text-gray-500 mt-0.5 line-clamp-2">
                      {pred.structured_formatting?.secondary_text || ''}
                    </p>
                  </button>
                ))
              ) : (
                !isSearching &&
                !error && (
                  <p className="text-center py-6 text-gray-500 text-sm">No locations found</p>
                )
              )}
            </div>
          ) : (
            /* ---------- Saved addresses ---------- */
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-[15px] font-semibold text-gray-900">Saved addresses</h3>
                <button
                  onClick={handleAddNew}
                  className="flex items-center gap-1 font-semibold text-[15px] cursor-pointer"
                  style={{ color: BLUE }}
                >
                  <MdAdd className="w-5 h-5" />
                  Add New
                </button>
              </div>

              {isLoadingSaved ? (
                <div className="space-y-4">
                  {[0, 1].map((i) => (
                    <div key={i} className="animate-pulse">
                      <div className="h-4 w-32 bg-gray-200 rounded mb-2" />
                      <div className="h-3 w-full bg-gray-100 rounded" />
                    </div>
                  ))}
                </div>
              ) : savedAddresses.length > 0 ? (
                <div className="space-y-3">
                  {savedAddresses.map((addr) => {
                    const checked = addr.id === selectedId;
                    const isDeleting = deletingId === addr.id;
                    return (
                      // div use kiya hai kyunki andar delete button hai (button ke andar button invalid hota hai)
                      <div
                        key={addr.id}
                        role="radio"
                        aria-checked={checked}
                        tabIndex={0}
                        onClick={() => setSelectedId(addr.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedId(addr.id);
                          }
                        }}
                        className={`w-full text-left cursor-pointer flex items-start gap-3 rounded-xl border px-3 py-3 transition-colors ${
                          checked ? 'bg-blue-50/50' : 'border-gray-200 hover:bg-gray-50'
                        } ${isDeleting ? 'opacity-50 pointer-events-none' : ''}`}
                        style={checked ? { borderColor: BLUE } : undefined}
                      >
                        <span
                          className="mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0"
                          style={{ borderColor: checked ? BLUE : '#9CA3AF' }}
                        >
                          {checked && (
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ background: BLUE }}
                            />
                          )}
                        </span>

                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2 line-clamp-1">
                            <MdOutlineHome className="w-5 h-5 text-gray-800 flex-shrink-0" />
                            {addr.address}
                          </span>
                        </span>

                        <button
                          type="button"
                          aria-label="Delete address"
                          title="Delete address"
                          onClick={(e) => handleDeleteAddress(e, addr)}
                          disabled={isDeleting}
                          className="flex-shrink-0 p-1 rounded-md text-gray-400 hover:text-red-500 hover:bg-red-50 cursor-pointer disabled:cursor-not-allowed"
                        >
                          {isDeleting ? (
                            <span className="block animate-spin rounded-full h-4 w-4 border-b-2 border-red-500" />
                          ) : (
                            <MdDeleteOutline className="w-5 h-5" />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-gray-400 py-2">
                  {userId
                    ? 'No saved addresses found. Click "Add New" to add one.'
                    : 'Please login to save addresses.'}
                </p>
              )}
            </div>
          )}
        </div>

        {!showPredictions && savedAddresses.length > 0 && (
          <div className="px-5 py-4 border-t border-gray-100">
            <button
              onClick={handleContinue}
              disabled={!selectedId || isConfirming}
              className="w-full py-3.5 rounded-xl font-bold text-base cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              style={{ background: YELLOW, color: NAVY }}
            >
              {isConfirming ? 'Saving...' : 'Continue'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default LocationModal;
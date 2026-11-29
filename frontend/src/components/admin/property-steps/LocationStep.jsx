import React, { useCallback, useState, useEffect } from 'react';
import { FaMapMarkerAlt, FaTimes, FaExternalLinkAlt, FaCrosshairs } from 'react-icons/fa';
import { useJsApiLoader, GoogleMap, Marker } from '@react-google-maps/api';
import { createFieldUpdateAction } from '../../../reducers/propertyFormReducer';
import PlaceAutocompleteInput from './PlaceAutocompleteInput';
import {
  GOOGLE_MAPS_LIBRARIES,
  DEFAULT_INDIA_CENTER,
  buildGoogleMapUrl,
  geocodeAddress,
  reverseGeocode,
} from '../../../utils/googleMapsHelpers';

const GOOGLE_MAPS_API_KEY = process.env.REACT_APP_GOOGLE_MAPS_API_KEY || '';
const MAP_CONTAINER_STYLE = { width: '100%', height: '280px', borderRadius: '0.5rem' };

// State to Cities mapping
const citiesByState = {
  'Andhra Pradesh': ['Hyderabad', 'Visakhapatnam', 'Vijayawada', 'Guntur', 'Nellore'],
  'Arunachal Pradesh': ['Itanagar', 'Naharlagun', 'Pasighat', 'Tezpur'],
  'Assam': ['Guwahati', 'Silchar', 'Dibrugarh', 'Nagaon', 'Jorhat'],
  'Bihar': ['Patna', 'Gaya', 'Bhagalpur', 'Muzaffarpur', 'Darbhanga'],
  'Chhattisgarh': ['Raipur', 'Bilaspur', 'Durg', 'Rajnandgaon', 'Korba'],
  'Goa': ['Panaji', 'Margao', 'Vasco da Gama', 'Mapusa'],
  'Gujarat': ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Gandhinagar'],
  'Haryana': ['Faridabad', 'Gurgaon', 'Hisar', 'Rohtak', 'Panipat'],
  'Himachal Pradesh': ['Shimla', 'Mandi', 'Solan', 'Kangra', 'Kullu'],
  'Jharkhand': ['Ranchi', 'Dhanbad', 'Giridih', 'Bokaro', 'Jamshedpur'],
  'Karnataka': ['Bangalore', 'Mangalore', 'Mysore', 'Belgaum', 'Hubli', 'Davangere', 'Tumkur'],
  'Kerala': ['Kochi', 'Thiruvananthapuram', 'Kozhikode', 'Kottayam', 'Thrissur'],
  'Madhya Pradesh': ['Indore', 'Bhopal', 'Jabalpur', 'Gwalior', 'Ujjain'],
  'Maharashtra': ['Mumbai', 'Pune', 'Nagpur', 'Thane', 'Aurangabad', 'Nashik', 'Kolhapur'],
  'Manipur': ['Imphal', 'Senapati', 'Thoubal', 'Bishnupur'],
  'Meghalaya': ['Shillong', 'Tura', 'Jowai', 'Nongstoin'],
  'Mizoram': ['Aizawl', 'Lunglei', 'Saiha', 'Champhai'],
  'Nagaland': ['Kohima', 'Dimapur', 'Mokokchung', 'Tuensang'],
  'Odisha': ['Bhubaneswar', 'Cuttack', 'Rourkela', 'Sambalpur', 'Balasore'],
  'Punjab': ['Chandigarh', 'Amritsar', 'Ludhiana', 'Jalandhar', 'Patiala'],
  'Rajasthan': ['Jaipur', 'Jodhpur', 'Udaipur', 'Kota', 'Ajmer'],
  'Sikkim': ['Gangtok', 'Namchi', 'Gyalshing', 'Mangan'],
  'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Salem', 'Tiruppur'],
  'Telangana': ['Hyderabad', 'Warangal', 'Nizamabad', 'Khammam'],
  'Tripura': ['Agartala', 'Udaipur', 'Dharmanagar', 'Ambassa'],
  'Uttar Pradesh': ['Lucknow', 'Kanpur', 'Agra', 'Varanasi', 'Meerut', 'Noida', 'Ghaziabad'],
  'Uttarakhand': ['Dehradun', 'Haridwar', 'Nainital', 'Almora', 'Pithoragarh'],
  'West Bengal': ['Kolkata', 'Asansol', 'Siliguri', 'Durgapur', 'Darjeeling'],
  'Andaman and Nicobar Islands': [],
  'Chandigarh': [],
  'Dadra and Nagar Haveli and Daman and Diu': [],
  'Lakshadweep': [],
  'Puducherry': [],
  'Jammu and Kashmir': [],
  'Ladakh': [],
  'Delhi': ['Delhi', 'New Delhi', 'South Delhi', 'East Delhi', 'West Delhi'],
  'Union Territory of Dadra & Nagar Haveli': [],
  'Union Territory of Daman & Diu': [],
};

// Localities by city mapping
const localitiesByCity = {
  'Bhubaneswar': [
    'Patia',
    'Chandrasekharpur',
    'Infocity',
    'Sailashree Vihar',
    'Niladri Vihar',
    'Rail Vihar',
    'Nalco Nagar',
    'Damana',
    'Raghunathpur',
    'Sikharchandi',
    'Kalarahanga',
    'Nandankanan',
    'Barang',
    'KIIT Area',
    'Prasanti Vihar',
    'Gajapati Nagar',
    'Vani Vihar',
    'IRC Village',
    'Jaydev Vihar',
    'Salia Sahi',
    'Nayapalli',
    'Saheed Nagar',
    'Satya Nagar',
    'Ashok Nagar',
    'Bapuji Nagar',
    'Forest Park',
    'Kharvela Nagar',
    'Keshari Nagar',
    'Bhouma Nagar',
    'Bhoi Nagar',
    'Acharya Vihar',
    'Unit-I',
    'Unit-II',
    'Unit-III',
    'Unit-IV',
    'Unit-V',
    'Unit-VI',
    'Unit-VII',
    'Unit-VIII',
    'Unit-IX',
    'Master Canteen',
    'Ganga Nagar',
    'Madhusudan Nagar',
    'Ekamra Vihar',
    'Old Town',
    'Lingaraj Nagar',
    'Gouri Nagar',
    'Kapileswar',
    'Kapilaprasad',
    'Bhimatangi',
    'Samantarapur',
    'BJB Nagar',
    'Rajarani Colony',
    'Pandab Nagar',
    'Brahmeswar Haat',
    'Sundarpada',
    'Tankapani Road',
    'Chintamaniswar',
    'Badagada',
    'Jharpada',
    'Laxmisagar',
    'Khandagiri',
    'Jagamara',
    'Baramunda',
    'Dumduma',
    'Pokhariput',
    'Palaspalli',
    'Patrapada',
    'Kalinga Nagar',
    'Ghatikia',
    'Jagmohan Nagar',
    'Sijua',
    'Shankarpur',
    'Gopabandhu Nagar',
    'Delta Colony',
    'CRPF Square Area',
    'Soubhagya Nagar',
    'Rasulgarh',
    'Mancheswar',
    'VSS Nagar',
    'Palasuni',
    'Hanspal',
    'Prachi Vihar',
    'Canal Road',
    'Pahala',
    'Kuakhai Area',
    'Tomando',
    'Tamando',
    'Mendhasal',
    'Phulnakhara',
    'Balianta',
    'Balipatna',
    'Andharua',
    'Gothapatna',
    'Madanpur',
    'Jatani Road Area',
    'Khordha Road Area',
    'Lingipur',
    'Dhauli',
    'Pipili Road Corridor'
  ],
  'Cuttack': ['Badambadi', 'Cantonment', 'Buxi Bazar', 'Markat Nagar', 'Tarapur'],
  'Rourkela': ['Rourkela City', 'Rourkela Industrial Township', 'Panposh'],
  'Sambalpur': ['Dhankauda', 'Nala Sahi', 'Khetrajpur', 'Budharaja'],
  'Balasore': ['Balasore Town', 'Nilakantha Nagar', 'College Road'],
  'Mumbai': ['Andheri', 'Bandra', 'Worli', 'Powai', 'Borivali', 'Dadar', 'Navi Mumbai', 'Thane', 'Koramangala'],
  'Pune': ['Hinjewadi', 'Baner', 'Kalyani Nagar', 'Viman Nagar', 'Magarpatta', 'Wakad', 'Kharadi', 'Koregaon Park', 'Kondhwa'],
  'Bangalore': ['Whitefield', 'Indiranagar', 'Koramangala', 'HSR Layout', 'Marathahalli', 'Sarjapur Road', 'Electronic City', 'Banaswadi', 'Yeshwantpur'],
  'Delhi': ['Noida', 'Greater Noida', 'Gurgaon', 'Dwarka', 'South Delhi', 'East Delhi', 'West Delhi', 'North Delhi'],
  'New Delhi': ['Connaught Place', 'Central Delhi', 'New Delhi District'],
  'Noida': ['Sector 1', 'Sector 2', 'Sector 3', 'Sector 4', 'Sector 5']
};

/**
 * Wrapper that only invokes useJsApiLoader when an API key is configured,
 * preventing Google Maps script errors when running without a key.
 */
const GoogleMapsProvider = ({ children }) => {
  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: GOOGLE_MAPS_API_KEY,
    libraries: GOOGLE_MAPS_LIBRARIES,
  });

  return children({ isLoaded, loadError });
};

const LocationStepContent = ({ formData, dispatch, errors = {}, mapsLoaded = false, mapsLoadError = null }) => {
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [mapCenter, setMapCenter] = useState(DEFAULT_INDIA_CENTER);
  const [mapZoom, setMapZoom] = useState(5);
  const [cityBounds, setCityBounds] = useState(null);
  const [localitySearch, setLocalitySearch] = useState('');
  const [addressSearch, setAddressSearch] = useState('');

  const location = formData?.location || {};
  const parsedLat = location.latitude !== '' && location.latitude !== null && location.latitude !== undefined
    ? Number(location.latitude)
    : null;
  const parsedLng = location.longitude !== '' && location.longitude !== null && location.longitude !== undefined
    ? Number(location.longitude)
    : null;
  const hasMarker = parsedLat !== null && parsedLng !== null && !Number.isNaN(parsedLat) && !Number.isNaN(parsedLng);

  // Show error modal when errors change
  useEffect(() => {
    if (Object.keys(errors).length > 0) {
      setShowErrorModal(true);
    }
  }, [errors]);

  // Center map on saved coordinates when editing an existing property
  useEffect(() => {
    if (hasMarker) {
      setMapCenter({ lat: parsedLat, lng: parsedLng });
      setMapZoom((prev) => (prev < 14 ? 15 : prev));
    }
  }, [hasMarker, parsedLat, parsedLng]);

  const updateLocationField = useCallback(
    (field, value) => {
      dispatch(createFieldUpdateAction('location', field, value));
    },
    [dispatch]
  );

  const centerMapForQuery = useCallback(
    async (query, zoomLevel, saveBoundsAsCity = false) => {
      if (!mapsLoaded || !query) return;
      const geo = await geocodeAddress(query);
      if (!geo) return;
      setMapCenter({ lat: geo.lat, lng: geo.lng });
      setMapZoom(zoomLevel);
      if (saveBoundsAsCity) {
        setCityBounds(geo.bounds || null);
      }
    },
    [mapsLoaded]
  );

  // ================================
  // QUICK SEARCH (Auto-fills all 4 fields + coordinates)
  // ================================
  const handleQuickPlaceSelected = useCallback(
    (parsed) => {
      if (!parsed) return;
      if (parsed.state) updateLocationField('state', parsed.state);
      if (parsed.city) updateLocationField('city', parsed.city);
      if (parsed.locality) updateLocationField('locality', parsed.locality);
      if (parsed.address) updateLocationField('address', parsed.address);
      if (parsed.pincode) updateLocationField('pincode', parsed.pincode);
      if (parsed.latitude !== '' && parsed.longitude !== '') {
        updateLocationField('latitude', parsed.latitude);
        updateLocationField('longitude', parsed.longitude);
        updateLocationField('googleMapLocation', parsed.googleMapLocation);
        setMapCenter({ lat: parsed.latitude, lng: parsed.longitude });
        setMapZoom(16);
      }
    },
    [updateLocationField]
  );

  // ================================
  // STATE
  // ================================
  const handleStateChange = useCallback(
    (e) => {
      const state = e.target.value;
      updateLocationField('state', state);
      updateLocationField('city', '');
      updateLocationField('locality', '');
      setCityBounds(null);
      if (state) {
        centerMapForQuery(`${state}, India`, 7);
      } else {
        setMapCenter(DEFAULT_INDIA_CENTER);
        setMapZoom(5);
      }
    },
    [updateLocationField, centerMapForQuery]
  );

  // ================================
  // CITY
  // ================================
  const handleCityChange = useCallback(
    (e) => {
      const city = e.target.value;
      updateLocationField('city', city);
      updateLocationField('locality', '');
      if (city) {
        const statePart = location.state ? `, ${location.state}` : '';
        centerMapForQuery(`${city}${statePart}, India`, 12, true);
      } else {
        setCityBounds(null);
      }
    },
    [updateLocationField, location.state, centerMapForQuery]
  );

  // ================================
  // LOCALITY
  // ================================
  const handleLocalityChange = useCallback(
    (e) => {
      const locality = e.target.value;
      updateLocationField('locality', locality);
      if (locality && location.city) {
        const statePart = location.state ? `, ${location.state}` : '';
        centerMapForQuery(`${locality}, ${location.city}${statePart}, India`, 14);
      }
    },
    [updateLocationField, location.city, location.state, centerMapForQuery]
  );

  const handleLocalityPlaceSelected = useCallback(
    (parsed, place) => {
      if (!parsed) return;
      const chosenLocality = parsed.locality || place?.displayName || '';
      if (chosenLocality) {
        updateLocationField('locality', chosenLocality);
        setLocalitySearch(chosenLocality);
      }
      if (parsed.state && !location.state) updateLocationField('state', parsed.state);
      if (parsed.city && !location.city) updateLocationField('city', parsed.city);
      if (parsed.pincode) updateLocationField('pincode', parsed.pincode);
      if (parsed.latitude !== '' && parsed.longitude !== '') {
        updateLocationField('latitude', parsed.latitude);
        updateLocationField('longitude', parsed.longitude);
        updateLocationField('googleMapLocation', parsed.googleMapLocation);
        setMapCenter({ lat: parsed.latitude, lng: parsed.longitude });
        setMapZoom(15);
      }
    },
    [updateLocationField, location.state, location.city]
  );

  // ================================
  // ADDRESS & MAP PIN
  // ================================
  const handleAddressChange = useCallback(
    (e) => {
      updateLocationField('address', e.target.value);
    },
    [updateLocationField]
  );

  const handleAddressPlaceSelected = useCallback(
    (parsed) => {
      if (!parsed) return;
      if (parsed.address) {
        updateLocationField('address', parsed.address);
        setAddressSearch(parsed.address);
      }
      if (parsed.locality && !location.locality) updateLocationField('locality', parsed.locality);
      if (parsed.city && !location.city) updateLocationField('city', parsed.city);
      if (parsed.state && !location.state) updateLocationField('state', parsed.state);
      if (parsed.pincode) updateLocationField('pincode', parsed.pincode);
      if (parsed.latitude !== '' && parsed.longitude !== '') {
        updateLocationField('latitude', parsed.latitude);
        updateLocationField('longitude', parsed.longitude);
        updateLocationField('googleMapLocation', parsed.googleMapLocation);
        setMapCenter({ lat: parsed.latitude, lng: parsed.longitude });
        setMapZoom(16);
      }
    },
    [updateLocationField, location.locality, location.city, location.state]
  );

  const handleMapPinUpdate = useCallback(
    async (lat, lng) => {
      const fixedLat = Number(lat.toFixed(6));
      const fixedLng = Number(lng.toFixed(6));
      updateLocationField('latitude', fixedLat);
      updateLocationField('longitude', fixedLng);
      updateLocationField('googleMapLocation', buildGoogleMapUrl(fixedLat, fixedLng));
      setMapCenter({ lat: fixedLat, lng: fixedLng });

      const reverse = await reverseGeocode(fixedLat, fixedLng);
      if (!reverse) return;
      if (reverse.state && !location.state) updateLocationField('state', reverse.state);
      if (reverse.city && !location.city) updateLocationField('city', reverse.city);
      if (reverse.locality && !location.locality) updateLocationField('locality', reverse.locality);
      if (reverse.pincode) updateLocationField('pincode', reverse.pincode);
      if (reverse.address && !location.address) updateLocationField('address', reverse.address);
    },
    [updateLocationField, location.state, location.city, location.locality, location.address]
  );

  const handleUseCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setMapZoom(16);
        handleMapPinUpdate(pos.coords.latitude, pos.coords.longitude);
      },
      () => {}
    );
  }, [handleMapPinUpdate]);

  // Get cities for the selected state
  const getCityOptions = () => {
    return formData?.location?.state ? (citiesByState[formData.location.state] || []) : [];
  };

  // Get localities for the selected city
  const getLocalityOptions = () => {
    return formData?.location?.city ? (localitiesByCity[formData.location.city] || []) : [];
  };

  const autocompleteLocationBias = cityBounds || undefined;

  return (
    <div className="space-y-6">
      {/* Error Modal */}
      {showErrorModal && Object.keys(errors).length > 0 && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-2xl max-w-md w-full p-6 animate-in fade-in zoom-in duration-300">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-red-600 flex items-center gap-2">
                <FaTimes className="text-red-600" />
                Validation Errors
              </h2>
              <button
                onClick={() => setShowErrorModal(false)}
                className="text-gray-500 hover:text-gray-700 text-xl"
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <div className="mb-4 max-h-96 overflow-y-auto">
              <p className="text-gray-700 text-sm mb-3 font-semibold">Please fix the following errors:</p>
              <ul className="space-y-2">
                {Object.entries(errors).map(([field, error]) => (
                  <li key={field} className="text-red-600 text-sm flex gap-2">
                    <span className="text-red-500 mt-1">•</span>
                    <span>
                      <strong>{field}:</strong> {typeof error === 'string' ? error : JSON.stringify(error)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              onClick={() => setShowErrorModal(false)}
              className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors duration-200"
            >
              Got it, let me fix this
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center gap-2 mb-6 p-4 bg-green-50 rounded-lg border border-green-200">
        <FaMapMarkerAlt className="text-green-600 text-lg" />

        <p className="text-green-800 text-sm font-medium">
          Enter the location details of your property
        </p>
      </div>

      {/* ================================
          GOOGLE MAPS QUICK SEARCH (Auto-fills State, City, Locality, Address & Pin)
      ================================= */}
      {mapsLoaded && (
        <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <label className="block text-sm font-semibold text-blue-900 mb-2">
            Search on Google Maps <span className="text-blue-600 font-normal">(auto-fills State, City, Locality &amp; Address)</span>
          </label>
          <PlaceAutocompleteInput
            onPlaceSelected={handleQuickPlaceSelected}
            showSearchIcon
            placeholder="Search project, landmark, locality, or address..."
            className="w-full pl-10 pr-4 py-2.5 border border-blue-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-gray-700 text-sm"
          />
        </div>
      )}

      {mapsLoadError && (
        <p className="text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs">
          Google Maps could not be loaded. Check your API key or use the dropdowns below.
        </p>
      )}

      {/* ================================
          STATE (Required - First)
      ================================= */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-2">
          State <span className="text-red-600">*</span>
        </label>

        <select
          value={formData?.location?.state || ''}
          onChange={handleStateChange}
          className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 transition bg-white text-gray-700 ${
            errors.state ? 'border-red-500' : 'border-gray-300'
          }`}
        >
          <option value="">Select State</option>
          {formData.location?.state && !Object.keys(citiesByState).includes(formData.location.state) && (
            <option value={formData.location.state}>{formData.location.state}</option>
          )}
          {Object.keys(citiesByState).map((state) => (
            <option key={state} value={state}>
              {state}
            </option>
          ))}
        </select>

        {errors.state && (
          <p className="text-red-500 text-xs mt-1">
            {errors.state}
          </p>
        )}
      </div>

      {/* ================================
          CITY (Required - Depends on State)
      ================================= */}
      {formData?.location?.state && (
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            City <span className="text-red-600">*</span>
          </label>

          <select
            value={formData?.location?.city || ''}
            onChange={handleCityChange}
            className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 transition bg-white text-gray-700 ${
              errors.city ? 'border-red-500' : 'border-gray-300'
            }`}
          >
            <option value="">Select City</option>
            {formData.location?.city && !getCityOptions().includes(formData.location.city) && (
              <option value={formData.location.city}>{formData.location.city}</option>
            )}
            {getCityOptions().map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>

          {errors.city && (
            <p className="text-red-500 text-xs mt-1">
              {errors.city}
            </p>
          )}
        </div>
      )}

      {/* ================================
          LOCALITY / AREA (Required - Depends on City)
      ================================= */}
      {formData?.location?.city && (
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            Locality / Area <span className="text-gray-400 font-normal">(or enter a full address)</span>
          </label>

          <select
            value={formData?.location?.locality || ''}
            onChange={handleLocalityChange}
            className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 transition bg-white text-gray-700 ${
              errors.locality ? 'border-red-500' : 'border-gray-300'
            }`}
          >
            <option value="">Select Locality / Area</option>
            {formData.location?.locality && !getLocalityOptions().includes(formData.location.locality) && (
              <option value={formData.location.locality}>{formData.location.locality}</option>
            )}
            {getLocalityOptions().map((locality) => (
              <option key={locality} value={locality}>
                {locality}
              </option>
            ))}
          </select>

          {mapsLoaded && (
            <div className="mt-2">
              <PlaceAutocompleteInput
                value={localitySearch}
                onChange={(e) => setLocalitySearch(e.target.value)}
                onPlaceSelected={handleLocalityPlaceSelected}
                locationBias={autocompleteLocationBias}
                includedPrimaryTypes={['geocode']}
                placeholder="Or search any locality / area via Google Maps..."
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 bg-white text-gray-700 text-sm"
              />
            </div>
          )}

          {errors.locality && (
            <p className="text-red-500 text-xs mt-1">
              {errors.locality}
            </p>
          )}
        </div>
      )}

      {/* ================================
          ADDRESS (Full street address / building name)
      ================================= */}
      {formData?.location?.city && (
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            Address <span className="text-gray-400 font-normal">(House/Plot No., Street, Building name)</span>
          </label>

          {mapsLoaded && (
            <div className="mb-2">
              <PlaceAutocompleteInput
                value={addressSearch}
                onChange={(e) => setAddressSearch(e.target.value)}
                onPlaceSelected={handleAddressPlaceSelected}
                locationBias={autocompleteLocationBias}
                placeholder="Search street, building, or plot on Google Maps..."
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 bg-white text-gray-700 text-sm"
              />
            </div>
          )}

          <textarea
            value={formData?.location?.address || ''}
            onChange={handleAddressChange}
            rows={2}
            placeholder="e.g. Plot No. 123, Near XYZ Mall"
            className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 transition bg-white text-gray-700 ${
              errors.address ? 'border-red-500' : 'border-gray-300'
            }`}
          />

          <p className="text-gray-400 text-xs mt-1">
            Optional — if left blank, the selected Locality/Area will be used as the address.
          </p>

          {errors.address && (
            <p className="text-red-500 text-xs mt-1">
              {errors.address}
            </p>
          )}
        </div>
      )}

      {/* ================================
          INTERACTIVE GOOGLE MAP PIN
      ================================= */}
      {mapsLoaded && formData?.location?.state && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="block text-sm font-semibold text-gray-700">
              Pin Exact Location on Map <span className="text-gray-400 font-normal">(click map or drag pin)</span>
            </label>
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-green-700 hover:text-green-800 bg-green-50 hover:bg-green-100 px-3 py-1.5 rounded-md border border-green-200 transition"
            >
              <FaCrosshairs />
              Use my location
            </button>
          </div>

          <div className="border border-gray-300 rounded-lg overflow-hidden">
            <GoogleMap
              mapContainerStyle={MAP_CONTAINER_STYLE}
              center={mapCenter}
              zoom={mapZoom}
              onClick={(e) => {
                if (e.latLng) {
                  handleMapPinUpdate(e.latLng.lat(), e.latLng.lng());
                }
              }}
              options={{
                streetViewControl: false,
                mapTypeControl: false,
                fullscreenControl: true,
              }}
            >
              {hasMarker && (
                <Marker
                  position={{ lat: parsedLat, lng: parsedLng }}
                  draggable
                  onDragEnd={(e) => {
                    if (e.latLng) {
                      handleMapPinUpdate(e.latLng.lat(), e.latLng.lng());
                    }
                  }}
                />
              )}
            </GoogleMap>
          </div>

          {hasMarker && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600 bg-gray-50 px-3 py-2 rounded-md border border-gray-200">
              <span>
                Pinned coordinates: <strong>{parsedLat}, {parsedLng}</strong>
              </span>
              {location.googleMapLocation && (
                <a
                  href={location.googleMapLocation}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 hover:underline font-medium"
                >
                  Open in Google Maps <FaExternalLinkAlt className="text-[10px]" />
                </a>
              )}
            </div>
          )}
        </div>
      )}

    </div>
  );
};

const LocationStep = (props) => {
  if (!GOOGLE_MAPS_API_KEY) {
    return <LocationStepContent {...props} mapsLoaded={false} mapsLoadError={null} />;
  }

  return (
    <GoogleMapsProvider>
      {({ isLoaded, loadError }) => (
        <LocationStepContent {...props} mapsLoaded={isLoaded} mapsLoadError={loadError} />
      )}
    </GoogleMapsProvider>
  );
};

export default React.memo(LocationStep);

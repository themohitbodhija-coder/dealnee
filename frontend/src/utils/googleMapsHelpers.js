/**
 * Google Maps & Places helper utilities for property location forms.
 */

export const GOOGLE_MAPS_LIBRARIES = ['places'];

// Default map center (India) when no state/city/coordinates are selected yet.
export const DEFAULT_INDIA_CENTER = { lat: 20.5937, lng: 78.9629 };

/**
 * Build a shareable Google Maps URL from coordinates.
 * @param {number|string} lat
 * @param {number|string} lng
 * @returns {string}
 */
export function buildGoogleMapUrl(lat, lng) {
  if (lat === '' || lat === null || lat === undefined || lng === '' || lng === null || lng === undefined) {
    return '';
  }
  return `https://www.google.com/maps?q=${lat},${lng}`;
}

/**
 * Extract structured Indian location fields from a Google Places / Geocoder result.
 * @param {google.maps.places.PlaceResult | google.maps.GeocoderResult} place
 * @returns {object | null}
 */
export function parseGooglePlace(place) {
  if (!place) return null;

  const components = place.addressComponents || place.address_components || [];
  const getComponent = (...types) => {
    for (const type of types) {
      const match = components.find((c) => Array.isArray(c.types) && c.types.includes(type));
      const text = match?.longText || match?.long_name;
      if (text) return text;
    }
    return '';
  };

  let state = getComponent('administrative_area_level_1');
  if (state === 'NCT of Delhi') {
    state = 'Delhi';
  }

  const city = getComponent('locality', 'administrative_area_level_2', 'administrative_area_level_3');
  const locality = getComponent('sublocality_level_1', 'sublocality_level_2', 'neighborhood', 'sublocality');
  const pincode = getComponent('postal_code');

  const location = place.location || place.geometry?.location;
  const lat = typeof location?.lat === 'function' ? location.lat() : location?.lat;
  const lng = typeof location?.lng === 'function' ? location.lng() : location?.lng;

  const hasCoords = typeof lat === 'number' && typeof lng === 'number' && !Number.isNaN(lat) && !Number.isNaN(lng);
  const latitude = hasCoords ? Number(lat.toFixed(6)) : '';
  const longitude = hasCoords ? Number(lng.toFixed(6)) : '';

  const placeName = place.displayName || place.name || '';
  const formattedAddress = place.formattedAddress || place.formatted_address || '';
  const googleMapsUrl = place.googleMapsURI || place.url || '';

  return {
    state,
    city,
    locality: locality || (place.types?.includes('sublocality') || place.types?.includes('neighborhood') ? placeName : ''),
    address: formattedAddress,
    pincode,
    latitude,
    longitude,
    googleMapLocation: googleMapsUrl || (hasCoords ? buildGoogleMapUrl(latitude, longitude) : ''),
  };
}

/**
 * Geocode a text query (e.g. "Bhubaneswar, Odisha, India") into coordinates and viewport bounds.
 * @param {string} addressQuery
 * @returns {Promise<{ lat: number, lng: number, bounds: google.maps.LatLngBounds | null } | null>}
 */
export function geocodeAddress(addressQuery) {
  if (!addressQuery || typeof window === 'undefined' || !window.google?.maps?.Geocoder) {
    return Promise.resolve(null);
  }

  const geocoder = new window.google.maps.Geocoder();
  return new Promise((resolve) => {
    geocoder.geocode(
      { address: addressQuery, componentRestrictions: { country: 'IN' } },
      (results, status) => {
        if (status !== 'OK' || !results || results.length === 0) {
          resolve(null);
          return;
        }
        const first = results[0];
        const loc = first.geometry?.location;
        if (!loc) {
          resolve(null);
          return;
        }
        resolve({
          lat: loc.lat(),
          lng: loc.lng(),
          bounds: first.geometry?.viewport || null,
        });
      }
    );
  });
}

/**
 * Reverse-geocode coordinates into structured location fields.
 * @param {number} lat
 * @param {number} lng
 * @returns {Promise<object | null>}
 */
export function reverseGeocode(lat, lng) {
  if (typeof lat !== 'number' || typeof lng !== 'number' || typeof window === 'undefined' || !window.google?.maps?.Geocoder) {
    return Promise.resolve(null);
  }

  const geocoder = new window.google.maps.Geocoder();
  return new Promise((resolve) => {
    geocoder.geocode({ location: { lat, lng } }, (results, status) => {
      if (status !== 'OK' || !results || results.length === 0) {
        resolve(null);
        return;
      }
      resolve(parseGooglePlace(results[0]));
    });
  });
}

import { useJsApiLoader } from '@react-google-maps/api';
import { GOOGLE_MAPS_LIBRARIES } from '../utils/googleMapsHelpers';

const GOOGLE_MAPS_API_KEY = process.env.REACT_APP_GOOGLE_MAPS_API_KEY || '';

function GoogleMapsScriptLoader() {
  useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: GOOGLE_MAPS_API_KEY,
    libraries: GOOGLE_MAPS_LIBRARIES,
  });
  return null;
}

/**
 * Mounts the Google Maps Places loader only when an API key is configured,
 * preventing script injection errors when running without a key or in tests.
 */
export function GoogleMapsPlacesLoader() {
  if (!GOOGLE_MAPS_API_KEY) return null;
  return <GoogleMapsScriptLoader />;
}

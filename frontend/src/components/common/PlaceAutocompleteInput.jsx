import React, { useState, useEffect, useRef, useCallback } from 'react';
import { FaSearch } from 'react-icons/fa';
import { parseGooglePlace } from '../../utils/googleMapsHelpers';

/**
 * Autocomplete input powered by Google Maps Places API (New):
 * AutocompleteSuggestion + AutocompleteSessionToken + Place.fetchFields.
 * Gracefully falls back to a standard text input when Google Maps is unavailable.
 */
const PlaceAutocompleteInput = ({
  value,
  onChange,
  onPlaceSelected,
  placeholder = 'Search location on Google Maps...',
  className = '',
  showSearchIcon = false,
  locationBias = null,
  includedPrimaryTypes = null,
  name,
  id,
  maxLength,
  disabled = false,
  'aria-label': ariaLabel,
}) => {
  const [internalValue, setInternalValue] = useState(value || '');
  const [suggestions, setSuggestions] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isFetching, setIsFetching] = useState(false);

  const sessionTokenRef = useRef(null);
  const containerRef = useRef(null);
  const debounceRef = useRef(null);

  useEffect(() => {
    if (value !== undefined) {
      setInternalValue(value);
    }
  }, [value]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
  }, []);

  const getSessionToken = useCallback(() => {
    const places = window.google?.maps?.places;
    if (!places?.AutocompleteSessionToken) return undefined;
    if (!sessionTokenRef.current) {
      sessionTokenRef.current = new places.AutocompleteSessionToken();
    }
    return sessionTokenRef.current;
  }, []);

  const fetchSuggestions = useCallback(
    async (query) => {
      const places = window.google?.maps?.places;
      if (!places?.AutocompleteSuggestion || !query || query.trim().length < 2) {
        setSuggestions([]);
        setIsOpen(false);
        return;
      }

      setIsFetching(true);
      try {
        const request = {
          input: query.trim(),
          includedRegionCodes: ['in'],
          sessionToken: getSessionToken(),
          ...(locationBias ? { locationBias } : {}),
          ...(includedPrimaryTypes ? { includedPrimaryTypes } : {}),
        };
        const { suggestions: results } = await places.AutocompleteSuggestion.fetchAutocompleteSuggestions(request);
        const list = (results || []).filter((s) => s?.placePrediction);
        setSuggestions(list);
        setIsOpen(list.length > 0);
      } catch {
        setSuggestions([]);
        setIsOpen(false);
      } finally {
        setIsFetching(false);
      }
    },
    [getSessionToken, locationBias, includedPrimaryTypes]
  );

  const handleInputChange = (e) => {
    const next = e.target.value;
    setInternalValue(next);
    if (onChange) onChange(e);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      fetchSuggestions(next);
    }, 250);
  };

  const handleSelectSuggestion = async (suggestion) => {
    const prediction = suggestion?.placePrediction;
    if (!prediction) return;

    if (debounceRef.current) clearTimeout(debounceRef.current);
    const label = prediction.text?.text || '';
    setInternalValue(label);
    setSuggestions([]);
    setIsOpen(false);

    try {
      const place = prediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location', 'addressComponents', 'googleMapsURI', 'types'],
      });
      // Reset session token after fetchFields completes the billing session
      sessionTokenRef.current = null;

      const parsed = parseGooglePlace(place);
      if (parsed && onPlaceSelected) {
        onPlaceSelected(parsed, place);
      }
    } catch {
      sessionTokenRef.current = null;
    }
  };

  return (
    <div ref={containerRef} className="relative">
      {showSearchIcon && (
        <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm pointer-events-none" />
      )}
      <input
        type="text"
        id={id}
        name={name}
        value={internalValue}
        onChange={handleInputChange}
        onFocus={() => {
          if (suggestions.length > 0) setIsOpen(true);
        }}
        placeholder={placeholder}
        className={className}
        maxLength={maxLength}
        disabled={disabled}
        aria-label={ariaLabel}
        autoComplete="off"
      />

      {isOpen && (suggestions.length > 0 || isFetching) && (
        <ul className="absolute z-50 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto divide-y divide-gray-100">
          {suggestions.map((item, idx) => {
            const mainText = item.placePrediction?.mainText?.text || item.placePrediction?.text?.text || '';
            const secondaryText = item.placePrediction?.secondaryText?.text || '';
            return (
              <li key={item.placePrediction?.placeId || idx}>
                <button
                  type="button"
                  onClick={() => handleSelectSuggestion(item)}
                  className="w-full text-left px-3.5 py-2.5 hover:bg-green-50 transition flex flex-col"
                >
                  <span className="text-sm font-medium text-gray-800">{mainText}</span>
                  {secondaryText && (
                    <span className="text-xs text-gray-500">{secondaryText}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default PlaceAutocompleteInput;

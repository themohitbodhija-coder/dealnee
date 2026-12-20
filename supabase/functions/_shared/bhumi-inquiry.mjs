const endpoint = 'https://www.bhumicrm.com/api/v1/lead-webhook';
const companyId = 'e65730ab-1aaf-4486-a6cc-f5e496d51a7c';
const listingOrigin = 'https://www.dealinee.com';
const squareFeetPerUnit = { sq_ft: 1, sq_m: 10.7639104167, sq_yards: 9, acres: 43560 };
const propertyTypes = {
  APARTMENT: 'Apartment', FLAT: 'Apartment', VILLA: 'Villa', INDIVIDUAL_FLOOR: 'Individual Floor',
  PLOT: 'Plot', OFFICE: 'Office', SHOP: 'Shop', SHOWROOM: 'Showroom', LAND: 'Land',
  WAREHOUSE: 'Warehouse', INDUSTRIAL: 'Industrial', COWORKING: 'Coworking',
};

export async function deliverBhumiInquiry({ listing, name, phone, eventId, secret, send = fetch }) {
  const { subcategory, propertyType, location = {} } = listing;
  const subtype = subcategory.replace(/^(NEW_PROJECT_|RESALE_|RENTAL_|COMMERCIAL_)/, '').replace(/_(SALE|LEASE)$/, '');
  const units = Object.keys(listing.projectPricing?.unitConfigurations || {});
  const layouts = units.map(code => /^bhk([1-5](?:p5)?)(?:_|$)/.exec(code)?.[1]?.replace('p', '.')).filter(Boolean);
  const bedrooms = layouts.length ? [...new Set(layouts)].join(', ') : Number(listing.bedrooms) > 0 ? String(listing.bedrooms) : '';
  const area = Number(listing.area) * squareFeetPerUnit[listing.areaUnit || 'sq_ft'];
  const price = Number(listing.price);
  const isLand = subtype === 'PLOT' || subtype === 'LAND';
  const isSuperBuiltUp = ['RENTAL_FLAT', 'RENTAL_VILLA', 'NEW_PROJECT_APARTMENT', 'NEW_PROJECT_VILLA'].includes(subcategory);
  const locality = [...new Set([location.locality, location.city, location.state].filter(Boolean))].join(', ');
  const response = await send(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-webhook-secret': secret },
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({
      company_id: companyId,
      source: 'website',
      external_event_id: eventId,
      name,
      phone,
      transaction_type: propertyType === 'RENT' ? 'Rent' : subcategory.endsWith('_LEASE') ? 'Lease' : 'Buy',
      property_type: propertyTypes[subtype] || propertyType,
      ...(bedrooms && !isLand && { configuration: `${bedrooms} BHK` }),
      listing_title: listing.newProjectInfo?.projectName || listing.title,
      listing_id: listing.propertyId || listing.id || listing._id,
      listing_url: new URL(`/property/${encodeURIComponent(listing.id || listing._id)}`, listingOrigin).href,
      ...(Number.isFinite(price) && price > 0 && { price }),
      ...(Number.isFinite(area) && area > 0 && {
        area_sqft: Number(area.toFixed(2)),
        ...(!isLand && { area_type: isSuperBuiltUp ? 'super_built_up' : 'built_up' }),
      }),
      ...(locality && { locality }),
    }),
  });
  if (!response.ok) return null;
  const result = await response.json();
  return result.success === true && typeof result.id === 'string' && result.id ? result.id : null;
}

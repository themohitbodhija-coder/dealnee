import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import PropertyCard from '../../components/user/PropertyCard';
import PropertyDetailsPage from './PropertyDetailsPage';
import { inquiryService, propertyService } from '../../services/api';

jest.mock('../../services/api', () => ({ propertyService: { getById: jest.fn() }, inquiryService: {} }));

test.each(['NEW_PROJECT_APARTMENT', 'NEW_PROJECT_VILLA'])('shows half BHK and project acreage with subtype-specific land fields for %s', async subcategory => {
  const previous = global.IS_REACT_ACT_ENVIRONMENT;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');
  const root = createRoot(container);
  propertyService.getById.mockResolvedValue({ data: { property: {
    _id: 'project', title: 'Test project', propertyType: 'BUY', subcategory, price: '6000000', area: '1000', areaUnit: 'sq_ft',
    newProjectInfo: { projectName: 'Test project', totalProjectArea: '5.5', totalProjectAreaUnit: 'acres' },
    projectPricing: { unitConfigurations: { bhk2p5_first: { bedrooms: 2, bathrooms: 2, superBuildUpArea: '1000', carpetArea: '800', price: '6000000', landArea: '1500' } } },
  } } });
  try {
    await act(async () => root.render(
      <MemoryRouter initialEntries={['/property/project']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes><Route path="/property/:id" element={<PropertyDetailsPage />} /></Routes>
      </MemoryRouter>
    ));
    expect(container.textContent).toContain('Unit 1 · 2.5 BHK');
    expect(container.textContent).toContain('5.5 acres');
    const isVilla = subcategory === 'NEW_PROJECT_VILLA';
    expect(container.textContent.includes('Land Area:')).toBe(isVilla);
    const unitAreaLabel = container.textContent.match(/(?:Super )?Built-up Area: 1,000 sq ft/)?.[0];
    expect(unitAreaLabel).toBe(isVilla ? 'Built-up Area: 1,000 sq ft' : 'Super Built-up Area: 1,000 sq ft');
  } finally {
    act(() => root.unmount());
    global.IS_REACT_ACT_ENVIRONMENT = previous;
  }
});

test.each([
  ['Supabase', { propertyDetails: { roadWidth: '42.5', facing: 'NORTH' } }, '42.5 ft'],
  ['Express', { location: { roadWidth: 26 } }, '26 ft'],
  ['blank width', {}, null],
])('displays the listing road width and independent electrification for %s', async (_, details, width) => {
  const previousActEnvironment = global.IS_REACT_ACT_ENVIRONMENT;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');
  const root = createRoot(container);
  propertyService.getById.mockResolvedValue({ data: { property: {
    _id: 'plot', title: 'Resale plot', propertyType: 'BUY', subcategory: 'RESALE_PLOT', area: 1200,
    areaUnit: 'sq_ft', price: 3000000, facilities: ['electrification'], bedrooms: 3, bathrooms: 2,
    resaleInfo: { pricePerSqft: 2500, frontageWidth: 25, floorNumber: 3, furnishingStatus: 'FURNISHED' },
    furnishingItems: ['ac'], ...details,
  } } });
  try {
    await act(async () => root.render(
      <MemoryRouter initialEntries={['/property/plot']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes><Route path="/property/:id" element={<PropertyDetailsPage />} /></Routes>
      </MemoryRouter>
    ));
    expect(container.querySelector('[aria-label="Key property facts"]').textContent).toContain('1,200 sq ftPlot area');
    expect(container.textContent).toContain('₹30,00,000');
    expect(container.textContent).toContain('Frontage (ft)');
    expect(container.textContent).toContain('Electrification');
    expect(container.textContent).not.toMatch(/Floor Number|Furnishing|Bedrooms|Bathrooms/);
    if (width) expect(container.textContent).toContain(`Facing Road Width: ${width}`);
    else expect(container.textContent).not.toContain('Facing Road Width');
  } finally {
    await act(async () => root.unmount());
    global.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
  }
});

test('formats project facts, changes gallery images without opening the lightbox, and links enquiries to WhatsApp', async () => {
  const previous = global.IS_REACT_ACT_ENVIRONMENT;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const originalShow = HTMLDialogElement.prototype.showModal;
  const originalClose = HTMLDialogElement.prototype.close;
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  const container = document.createElement('div');
  const root = createRoot(container);
  propertyService.getById.mockResolvedValue({ data: { property: {
    title: 'DN Kings Land', propertyType: 'BUY', subcategory: 'NEW_PROJECT_APARTMENT',
    price: 56000000, area: '4070.9876', areaUnit: 'sq_ft', images: ['/one.jpg', '/two.jpg', '/three.jpg'],
    amenities: ['swimming_pool'], newProjectInfo: { projectStatus: 'UNDER_CONSTRUCTION' },
    projectPricing: { unitConfigurations: { bhk4p5: { bedrooms: 4, bathrooms: 4, superBuildUpArea: '4070.9876', carpetArea: '2120.5' } } },
    contact: { phone: '+91 99999 99999' },
  } } });
  try {
    await act(async () => root.render(
      <MemoryRouter initialEntries={['/property/project']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes><Route path="/property/:id" element={<PropertyDetailsPage />} /></Routes>
      </MemoryRouter>
    ));
    const facts = container.querySelector('[aria-label="Key property facts"]');
    expect(facts.textContent).toContain('4.5 BHK');
    expect(facts.textContent).toContain('4,070 sq ftSuper built-up area');
    expect(container.textContent).toContain('Super Built-up Area: 4,070 sq ft');
    expect(container.textContent).toContain('Carpet Area: 2,120.5 sq ft');
    expect(container.textContent).toContain('₹5.60 Cr');
    expect(container.textContent).toContain('Under Construction');
    expect(container.textContent).not.toMatch(/UNDER_CONSTRUCTION|swimming_pool/);
    expect(container.querySelector('.property-mobile-contact a').getAttribute('href')).toBe('tel:+919999999999');
    act(() => container.querySelector('[aria-label="Next photo"]').click());
    expect(container.querySelector('.property-gallery-main img').getAttribute('src')).toContain('/two.jpg');
    expect(container.querySelector('.property-photo-position').textContent).toBe('2 / 3');
    expect(container.querySelector('.property-page > .fixed')).toBeNull();
    const enquiries = container.querySelectorAll('a[href^="https://wa.me/"]');
    expect(enquiries).toHaveLength(3);
    enquiries.forEach(link => {
      const url = new URL(link.href);
      expect(url.pathname).toBe('/917008937155');
      expect(url.searchParams.get('text')).toBe(`Hi Dealinee Estate, I would like to enquire about DN Kings Land.\n${window.location.origin}/property/project`);
      expect(link.target).toBe('_blank');
    });
    expect(container.querySelector('dialog')).toBeNull();
    expect(container.querySelector('form[aria-label="Inquiry form"]')).toBeNull();
  } finally {
    act(() => root.unmount());
    HTMLDialogElement.prototype.showModal = originalShow;
    HTMLDialogElement.prototype.close = originalClose;
    global.IS_REACT_ACT_ENVIRONMENT = previous;
  }
});

test('Ask Inquiry sends contact and listing ID and offers WhatsApp after confirmed delivery', async () => {
  const previous = global.IS_REACT_ACT_ENVIRONMENT;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const originalShow = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  const originalCrypto = Object.getOwnPropertyDescriptor(window, 'crypto');
  const key = 'e5505427-9772-477e-a39f-1b24640bd21c';
  Object.defineProperty(window, 'crypto', { configurable: true, value: { randomUUID: () => key } });
  const container = document.createElement('div');
  const root = createRoot(container);
  inquiryService.createListing = jest.fn()
    .mockRejectedValueOnce(new Error('Temporary error'))
    .mockResolvedValueOnce({ data: { accepted: true, reference: 'crm-test-lead' } });
  propertyService.getById.mockResolvedValue({ data: { property: {
    _id: 'listing', title: '2 BHK rental', propertyType: 'RENT', subcategory: 'RENTAL_FLAT',
  } } });
  try {
    await act(async () => root.render(
      <MemoryRouter initialEntries={['/property/listing']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes><Route path="/property/:id" element={<PropertyDetailsPage />} /></Routes>
      </MemoryRouter>
    ));
    act(() => container.querySelector('.property-heading-inquiry').click());
    const dialog = container.querySelector('dialog[open]');
    expect(dialog).not.toBeNull();
    const form = dialog.querySelector('form');
    form.elements.name.value = 'Aarav';
    form.elements.phone.value = '9876543210';

    const send = () => act(async () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    await send();
    expect(dialog.querySelector('[role="alert"]').textContent).toContain('try again');
    expect(dialog.querySelector('a')).toBeNull();
    await send();
    const [first, retry] = inquiryService.createListing.mock.calls;
    expect(first[0]).toEqual({
      name: 'Aarav', phone: '9876543210', property: 'listing', website: '',
      idempotencyKey: key, startedAt: expect.any(Number),
    });
    expect(retry).toEqual(first);
    const whatsapp = dialog.querySelector('a');
    expect(whatsapp.textContent).toContain('Continue on WhatsApp');
    expect(new URL(whatsapp.href).searchParams.get('text')).toContain('2 BHK rental');
  } finally {
    act(() => root.unmount());
    delete inquiryService.createListing;
    HTMLDialogElement.prototype.showModal = originalShow;
    if (originalCrypto) Object.defineProperty(window, 'crypto', originalCrypto);
    else delete window.crypto;
    global.IS_REACT_ACT_ENVIRONMENT = previous;
  }
});

test('shows the rental title, bedroom count, zero deposit and feature choices', async () => {
  const previous = global.IS_REACT_ACT_ENVIRONMENT;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');
  const root = createRoot(container);
  const property = {
    _id: 'flat', title: 'Lake View', propertyType: 'RENT', subcategory: 'RENTAL_FLAT',
    price: 15000, bedrooms: 2, amenities: ['water_supply'],
    rentalInfo: { securityDeposit: 0, separateEntrance: true, waterSupply: false, petFriendly: false },
  };
  propertyService.getById.mockResolvedValue({ data: { property } });
  try {
    await act(async () => root.render(
      <MemoryRouter initialEntries={['/property/flat']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <PropertyCard property={property} />
        <Routes><Route path="/property/:id" element={<PropertyDetailsPage />} /></Routes>
      </MemoryRouter>
    ));
    expect(container.querySelector('h3').textContent).toBe('Lake View · 2 BHK Flat');
    expect(container.querySelector('h1').textContent).toBe('Lake View');
    for (const text of ['Security Deposit₹0', 'Separate EntranceYes', 'Water SupplyYes', 'Pet FriendlyNo']) {
      expect(container.textContent).toContain(text);
    }
  } finally {
    act(() => root.unmount());
    global.IS_REACT_ACT_ENVIRONMENT = previous;
  }
});

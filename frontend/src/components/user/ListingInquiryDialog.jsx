import React, { useEffect, useRef, useState } from 'react';
import { FaWhatsapp } from 'react-icons/fa';
import { inquiryService } from '../../services/api';

export default function ListingInquiryDialog({ propertyId, title, whatsappHref, open, onClose }) {
  const dialog = useRef(null);
  const startedAt = useRef(0);
  const requestKey = useRef(null);
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [received, setReceived] = useState(false);

  useEffect(() => {
    if (open && !dialog.current.open) {
      startedAt.current = Date.now();
      dialog.current.showModal();
    }
  }, [open]);

  async function submit(event) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      const fields = new FormData(event.currentTarget);
      requestKey.current ??= window.crypto.randomUUID();
      await inquiryService.createListing({
        name: fields.get('name'),
        phone: fields.get('phone'),
        website: fields.get('website'),
        property: propertyId,
        startedAt: startedAt.current,
        idempotencyKey: requestKey.current,
      });
      setReceived(true);
    } catch (failure) {
      setError(failure.response?.data?.message || 'Unable to confirm your inquiry. Please try again.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const inputClass = 'mt-1 w-full rounded-lg border border-gray-300 px-4 py-3';
  return (
    <dialog ref={dialog} className="property-inquiry-dialog" aria-labelledby="listing-inquiry-title" onClose={onClose}>
      <div className="property-dialog-header">
        <div>
          <h2 id="listing-inquiry-title">Ask Inquiry</h2>
          <p>{title}</p>
        </div>
        <button type="button" aria-label="Close inquiry" onClick={() => dialog.current.close()}>×</button>
      </div>
      {received ? (
        <div className="space-y-4">
          <p role="status" className="rounded-lg bg-green-100 p-4 text-green-800">
            Thank you. Your inquiry has been received.
          </p>
          <a className="property-primary" href={whatsappHref} target="_blank" rel="noopener noreferrer">
            Continue on WhatsApp <FaWhatsapp aria-hidden="true" />
          </a>
        </div>
      ) : (
        <form aria-label="Listing inquiry" onSubmit={submit} onChange={() => { requestKey.current = null; }}>
          {error && <p role="alert" className="mb-4 rounded-lg bg-red-100 p-4 text-red-800">{error}</p>}
          <fieldset disabled={busy} className="space-y-4">
            <label className="block">Name
              <input className={inputClass} name="name" autoComplete="name" maxLength={120} required />
            </label>
            <label className="block">Mobile number
              <input className={inputClass} name="phone" type="tel" autoComplete="tel" maxLength={32} required />
            </label>
            <div aria-hidden="true" className="sr-only">
              <label>Website<input name="website" autoComplete="off" tabIndex={-1} maxLength={200} /></label>
            </div>
            <button type="submit" className="property-primary w-full" disabled={busy}>
              {busy ? 'Sending…' : 'Send Inquiry'}
            </button>
          </fieldset>
        </form>
      )}
    </dialog>
  );
}

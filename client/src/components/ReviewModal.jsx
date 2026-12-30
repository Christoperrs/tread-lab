import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function ReviewModal({ open, products, user, onClose, onReviewSubmitted }) {
  const [productId, setProductId] = useState(products[0]?.id || 1);
  const [authorName, setAuthorName] = useState('');
  const [location, setLocation] = useState('');
  const [rating, setRating] = useState(5);
  const [quote, setQuote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!open) return;
    if (products.length) setProductId(products[0].id);
    setAuthorName((prev) => prev || user?.fullName || '');
    setErr('');
  }, [open, products, user]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      await api.submitReview({
        productId: Number(productId),
        authorName: authorName.trim(),
        location: location.trim(),
        rating,
        quote: quote.trim(),
      });
      setQuote('');
      onReviewSubmitted();
      onClose();
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sheet-box" role="dialog" aria-modal="true" aria-label="Write a review">
      <div className="sheet-veil" onClick={onClose} />
      <div className="sheet">
        <div className="sheet-head">
          <div>
            <h2>Write a review</h2>
            <p>Share how your pair fits and wears on the street</p>
          </div>
          <button type="button" className="sheet-close" aria-label="Close review modal" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="sheet-body">
          <form className="form-grid" onSubmit={handleSubmit}>
            {err && (
              <div className="alert-err" role="alert">
                {err}
              </div>
            )}
            <div className="field">
              <label htmlFor="rv-prod">Which pair did you buy?</label>
              <select
                id="rv-prod"
                value={productId}
                onChange={(e) => setProductId(Number(e.target.value))}
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-row-2">
              <div className="field">
                <label htmlFor="rv-name">Your name</label>
                <input
                  id="rv-name"
                  required
                  minLength={2}
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="rv-loc">City</label>
                <input
                  id="rv-loc"
                  required
                  minLength={2}
                  placeholder="Jakarta, London, Tokyo..."
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label>Rating</label>
              <div className="star-picker">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={`${n} stars`}
                    className={n <= rating ? 'on' : undefined}
                    onClick={() => setRating(n)}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label htmlFor="rv-quote">Your review</label>
              <textarea
                id="rv-quote"
                required
                minLength={10}
                placeholder="How's the sizing, materials, and all-day comfort?"
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
              />
            </div>

            <button type="submit" className="btn" disabled={busy}>
              {busy ? 'Publishing…' : 'Publish review'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

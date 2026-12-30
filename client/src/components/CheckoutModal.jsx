import React, { useEffect, useState } from 'react';
import { api, formatMoney } from '../api.js';

const PAYMENT_OPTIONS = [
  { id: 'card', label: 'Credit / Debit Card' },
  { id: 'ewallet', label: 'E-Wallet (QRIS / GoPay)' },
  { id: 'bank_transfer', label: 'Bank Transfer' },
  { id: 'cod', label: 'Cash on Delivery' },
];

export default function CheckoutModal({
  open,
  cart,
  user,
  appliedPromo,
  onClose,
  onOrderSuccess,
}) {
  const [form, setForm] = useState({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    shippingAddress: '',
    city: '',
    postalCode: '',
    paymentMethod: 'ewallet',
  });
  const [promoCode, setPromoCode] = useState('');
  const [promoState, setPromoState] = useState(appliedPromo || null);
  const [promoError, setPromoError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    if (!open) {
      setReceipt(null);
      setError('');
      return;
    }
    setPromoState(appliedPromo || null);
    setPromoCode(appliedPromo?.code || '');
    setForm((prev) => ({
      ...prev,
      customerName: prev.customerName || user?.fullName || '',
      customerEmail: prev.customerEmail || user?.email || '',
      customerPhone: prev.customerPhone || user?.phone || '',
      shippingAddress: prev.shippingAddress || user?.defaultAddress || '',
    }));
  }, [open, user, appliedPromo]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const subtotal = Number(cart?.subtotal || 0);
  const discount = promoState ? Math.min(subtotal, Number(promoState.discount || 0)) : 0;
  const shipping = subtotal === 0 || subtotal >= Number(cart?.freeShippingThreshold || 200) ? 0 : 12;
  const total = Math.max(0, Number((subtotal - discount + shipping).toFixed(2)));

  const handleValidatePromo = async () => {
    setPromoError('');
    if (!promoCode.trim()) {
      setPromoState(null);
      return;
    }
    try {
      const res = await api.validatePromo(promoCode.trim(), subtotal);
      setPromoState(res);
    } catch (err) {
      setPromoState(null);
      setPromoError(err.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!e.currentTarget.checkValidity()) {
      e.currentTarget.reportValidity();
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.createOrder({
        ...form,
        promoCode: promoState?.code || promoCode.trim(),
      });
      setReceipt(res.order);
      onOrderSuccess(res.order);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="sheet-box" role="dialog" aria-modal="true" aria-label="Checkout">
      <div className="sheet-veil" onClick={onClose} />
      <div className="sheet wide">
        <div className="sheet-head">
          <div>
            <h2>{receipt ? 'Order confirmed' : 'Checkout'}</h2>
            <p>{receipt ? 'Receipt saved to database & stock reserved' : 'Fast local demo checkout — no real charge'}</p>
          </div>
          <button type="button" className="sheet-close" aria-label="Close checkout" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="sheet-body">
          {receipt ? (
            <div className="receipt-box">
              <span className="receipt-badge">Processing</span>
              <p className="receipt-num">{receipt.orderNumber}</p>
              <p style={{ margin: 0, color: '#55514c', maxWidth: '46ch' }}>
                Thank you, <b>{receipt.customerName}</b>! We reserved your pairs and sent confirmation details for{' '}
                <b>{receipt.customerEmail}</b>. You can track this order anytime under Account → Track order.
              </p>

              <div className="summary-card" style={{ width: '100%', maxWidth: '440px', textAlign: 'left' }}>
                {receipt.items.map((it) => (
                  <div key={it.id} className="order-item-row">
                    <img src={it.imageUrl} alt={it.productName} />
                    <div>
                      <b>{it.productName}</b>
                      <div style={{ color: '#6b6863', fontSize: '12.5px' }}>
                        {it.colorName} · EU {it.sizeLabel} × {it.quantity}
                      </div>
                    </div>
                    <b>{formatMoney(it.lineTotal)}</b>
                  </div>
                ))}
                <div className="summary-row total">
                  <span>Total paid ({receipt.paymentMethod.replace('_', ' ')})</span>
                  <b>{formatMoney(receipt.total)}</b>
                </div>
              </div>

              <button type="button" className="btn" onClick={onClose}>
                Continue browsing
              </button>
            </div>
          ) : (
            <form className="form-grid" onSubmit={handleSubmit} noValidate>
              {error && (
                <div className="alert-err" role="alert">
                  {error}
                </div>
              )}

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="co-name">Full name</label>
                  <input
                    id="co-name"
                    name="customerName"
                    type="text"
                    required
                    minLength={2}
                    autoComplete="name"
                    enterKeyHint="next"
                    value={form.customerName}
                    onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                  />
                  <span className="field-error">Please enter your full name.</span>
                </div>

                <div className="field">
                  <label htmlFor="co-email">Email</label>
                  <input
                    id="co-email"
                    name="customerEmail"
                    type="email"
                    required
                    autoComplete="email"
                    spellCheck="false"
                    enterKeyHint="next"
                    value={form.customerEmail}
                    onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
                  />
                  <span className="field-error">Enter a valid email address.</span>
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="co-phone">Phone number</label>
                  <input
                    id="co-phone"
                    name="customerPhone"
                    type="tel"
                    required
                    minLength={6}
                    autoComplete="tel"
                    enterKeyHint="next"
                    value={form.customerPhone}
                    onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                  />
                  <span className="field-error">Please enter a reachable phone number.</span>
                </div>

                <div className="field">
                  <label htmlFor="co-city">City</label>
                  <input
                    id="co-city"
                    name="city"
                    type="text"
                    required
                    minLength={2}
                    autoComplete="address-level2"
                    enterKeyHint="next"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                  />
                  <span className="field-error">Please enter your city.</span>
                </div>
              </div>

              <div className="field">
                <label htmlFor="co-address">Shipping address</label>
                <textarea
                  id="co-address"
                  name="shippingAddress"
                  required
                  minLength={6}
                  autoComplete="street-address"
                  placeholder="Street, house number, apartment or landmark"
                  value={form.shippingAddress}
                  onChange={(e) => setForm({ ...form, shippingAddress: e.target.value })}
                />
                <span className="field-error">Please enter your full shipping address.</span>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label htmlFor="co-postal">Postal code (optional)</label>
                  <input
                    id="co-postal"
                    name="postalCode"
                    type="text"
                    autoComplete="postal-code"
                    inputMode="numeric"
                    value={form.postalCode}
                    onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                  />
                </div>

                <div className="field">
                  <label htmlFor="co-promo">Promo code</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      id="co-promo"
                      name="promoCode"
                      type="text"
                      placeholder="OFFDAY20 or FIRSTDROP"
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value)}
                    />
                    <button type="button" className="btn btn-outline" onClick={handleValidatePromo}>
                      Apply
                    </button>
                  </div>
                  {promoError && <span style={{ color: '#c9302c', fontSize: '12.5px' }}>{promoError}</span>}
                  {promoState && (
                    <span style={{ color: '#1c7c3e', fontSize: '12.5px' }}>
                      {promoState.code} applied (−{formatMoney(discount)})
                    </span>
                  )}
                </div>
              </div>

              <fieldset className="radio-fieldset">
                <legend>Payment method</legend>
                <div className="radio-pills">
                  {PAYMENT_OPTIONS.map((opt) => (
                    <label
                      key={opt.id}
                      className={`radio-pill${form.paymentMethod === opt.id ? ' active' : ''}`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value={opt.id}
                        checked={form.paymentMethod === opt.id}
                        onChange={() => setForm({ ...form, paymentMethod: opt.id })}
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="summary-card">
                <div className="summary-row">
                  <span>Items ({cart?.itemCount || 0})</span>
                  <b>{formatMoney(subtotal)}</b>
                </div>
                {discount > 0 && (
                  <div className="summary-row" style={{ color: '#1c7c3e' }}>
                    <span>Discount ({promoState?.code})</span>
                    <b>−{formatMoney(discount)}</b>
                  </div>
                )}
                <div className="summary-row">
                  <span>Shipping</span>
                  <b>{shipping === 0 ? 'Free' : formatMoney(shipping)}</b>
                </div>
                <div className="summary-row total">
                  <span>Total</span>
                  <b>{formatMoney(total)}</b>
                </div>
              </div>

              <button type="submit" className="btn" disabled={submitting} style={{ padding: '16px', fontSize: '15px' }}>
                {submitting ? 'Placing order…' : `Place order · ${formatMoney(total)}`}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

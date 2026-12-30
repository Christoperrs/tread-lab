import React, { useEffect, useState } from 'react';
import { api, formatMoney } from '../api.js';

export default function BagDrawer({
  open,
  cart,
  activePromos = [],
  appliedPromo,
  onApplyPromo,
  onClearPromo,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
}) {
  const [promoInput, setPromoInput] = useState(appliedPromo?.code || '');
  const [promoMsg, setPromoMsg] = useState('');
  const [promoErr, setPromoErr] = useState('');
  const [validating, setValidating] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const items = cart?.items || [];
  const subtotal = Number(cart?.subtotal || 0);
  const flashSavings = Number(cart?.flashSavings || 0);
  const threshold = Number(cart?.freeShippingThreshold || 200);
  const remaining = Number(cart?.remainingForFreeShipping ?? threshold);
  const pct = Number(cart?.freeShippingProgress || 0);
  const shipping = subtotal === 0 || subtotal >= threshold ? 0 : 12;
  const discount = appliedPromo && subtotal >= 0 ? Math.min(subtotal, Number(appliedPromo.discount || 0)) : 0;
  const grandTotal = Math.max(0, Number((subtotal - discount + shipping).toFixed(2)));

  const runValidate = async (codeRaw) => {
    const code = String(codeRaw || '').trim();
    if (!code) return;
    setPromoInput(code);
    setPromoErr('');
    setPromoMsg('');
    setValidating(true);
    try {
      const res = await api.validatePromo(code, subtotal);
      onApplyPromo(res);
      setPromoMsg(`${res.code} applied — ${res.description}`);
    } catch (err) {
      onClearPromo();
      setPromoErr(err.message);
    } finally {
      setValidating(false);
    }
  };

  const handlePromo = async (e) => {
    e.preventDefault();
    await runValidate(promoInput);
  };

  return (
    <div className={`bagbox${open ? ' open' : ''}`} aria-hidden={!open}>
      <div className="bag-veil" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Your bag">
        <header>
          <h2>
            Your bag <span>({cart?.itemCount || 0})</span>
          </h2>
          <button type="button" aria-label="Close bag" onClick={onClose}>
            ×
          </button>
        </header>

        <div className="ship">
          {remaining > 0 ? (
            <p>
              You're <b>{formatMoney(remaining)}</b> away from free shipping
            </p>
          ) : (
            <p>
              <b>Free shipping unlocked</b>
            </p>
          )}
          <span>
            <i style={{ width: `${Math.min(100, pct)}%` }} />
          </span>
        </div>

        <ul>
          {items.length === 0 ? (
            <li className="empty">Your bag is empty. Add a pair from the drop to get started.</li>
          ) : (
            items.map((item) => (
              <li key={item.id}>
                <img src={item.imageUrl} alt={item.productName} style={{ background: item.tint }} />
                <div>
                  <p className="ln">
                    {item.productName}
                    {item.flashDiscountPercent > 0 && (
                      <span className="bag-flash-tag">−{item.flashDiscountPercent}%</span>
                    )}
                  </p>
                  <p className="lsub">
                    {item.colorName} · EU {item.sizeLabel}
                  </p>
                  <div className="qty">
                    <button
                      type="button"
                      aria-label="One less"
                      onClick={() => onUpdateQty(item.id, item.quantity - 1)}
                    >
                      −
                    </button>
                    <span>{item.quantity}</span>
                    <button
                      type="button"
                      aria-label="One more"
                      disabled={item.quantity >= item.stock}
                      onClick={() => onUpdateQty(item.id, item.quantity + 1)}
                    >
                      +
                    </button>
                  </div>
                  <button
                    type="button"
                    className="remove-item"
                    onClick={() => onRemoveItem(item.id)}
                  >
                    Remove
                  </button>
                </div>
                <div className="line-right">
                  {item.originalUnitPrice > item.unitPrice && (
                    <s className="old-price">{formatMoney(item.originalUnitPrice * item.quantity)}</s>
                  )}
                  <b>{formatMoney(item.lineTotal)}</b>
                </div>
              </li>
            ))
          )}
        </ul>

        <div>
          {items.length > 0 && (
            <>
              <form className="promo-bar" onSubmit={handlePromo}>
                <label htmlFor="bag-promo" className="sr">
                  Promo code
                </label>
                <input
                  id="bag-promo"
                  type="text"
                  placeholder="Promo code"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                />
                <button type="submit" disabled={validating}>
                  {validating ? '…' : 'Apply'}
                </button>
              </form>
              {activePromos.length > 0 && (
                <div className="promo-chips" aria-label="Available promo codes">
                  {activePromos.slice(0, 4).map((p) => (
                    <button
                      key={p.code}
                      type="button"
                      className={appliedPromo?.code === p.code ? 'on' : undefined}
                      onClick={() => runValidate(p.code)}
                      title={p.description}
                    >
                      {p.code} · {p.discountType === 'percent' ? `−${p.discountValue}%` : `−$${p.discountValue}`}
                    </button>
                  ))}
                </div>
              )}
              {promoMsg && <p className="promo-msg ok">{promoMsg}</p>}
              {promoErr && <p className="promo-msg err">{promoErr}</p>}
            </>
          )}

          <footer>
            <p>
              <span>Subtotal</span>
              <b>{formatMoney(subtotal)}</b>
            </p>
            {flashSavings > 0 && (
              <p className="disc">
                <span>Flash savings</span>
                <b>−{formatMoney(flashSavings)}</b>
              </p>
            )}
            {discount > 0 && (
              <p className="disc">
                <span>Promo ({appliedPromo?.code})</span>
                <b>−{formatMoney(discount)}</b>
              </p>
            )}
            <p>
              <span>Shipping</span>
              <b>{shipping === 0 ? 'Free' : formatMoney(shipping)}</b>
            </p>
            <p className="grand">
              <span>Total</span>
              <b>{formatMoney(grandTotal)}</b>
            </p>
            <button
              type="button"
              className="btn"
              disabled={items.length === 0}
              onClick={onCheckout}
            >
              Checkout
            </button>
          </footer>
        </div>
      </aside>
    </div>
  );
}

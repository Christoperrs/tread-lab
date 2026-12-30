import React, { useEffect, useMemo, useState } from 'react';
import { formatMoney } from '../api.js';

function getClock(endsAt) {
  if (!endsAt) return { hr: '00', min: '00', sec: '00' };
  const diff = Math.max(0, new Date(endsAt).getTime() - Date.now());
  const hr = Math.floor(diff / 3600_000);
  const min = Math.floor((diff % 3600_000) / 60_000);
  const sec = Math.floor((diff % 60_000) / 1000);
  return {
    hr: String(hr).padStart(2, '0'),
    min: String(min).padStart(2, '0'),
    sec: String(sec).padStart(2, '0'),
  };
}

export default function FlashSale({
  flashSales,
  products,
  onOpenProduct,
  onAddToCart,
  addingKey,
}) {
  const soonestEnd = useMemo(() => {
    if (!flashSales?.length) return null;
    return flashSales.reduce(
      (min, f) => (new Date(f.endsAt).getTime() < new Date(min).getTime() ? f.endsAt : min),
      flashSales[0].endsAt
    );
  }, [flashSales]);

  const [clock, setClock] = useState(() => getClock(soonestEnd));

  useEffect(() => {
    if (!soonestEnd) return;
    setClock(getClock(soonestEnd));
    const timer = setInterval(() => setClock(getClock(soonestEnd)), 1000);
    return () => clearInterval(timer);
  }, [soonestEnd]);

  if (!flashSales || flashSales.length === 0) return null;

  const onTilt = (e) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--ry', `${(px * 8).toFixed(2)}deg`);
    el.style.setProperty('--rx', `${(-py * 8).toFixed(2)}deg`);
  };

  const resetTilt = (e) => {
    const el = e.currentTarget;
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--rx', '0deg');
  };

  return (
    <section className="flash" id="flash-sale" aria-label="Flash Sale">
      <div className="shop-head flash-head">
        <div>
          <p className="kick">Live Flash Drop · Limited Quota</p>
          <h2>
            <span className="small">
              <span className="w">
                <span>Limited</span>
              </span>
              <span className="w">
                <span>hours,</span>
              </span>
            </span>
            <span className="big">
              <span className="w">
                <span>FLASH</span>
              </span>
              <span className="w">
                <span>SALE</span>
              </span>
            </span>
          </h2>
        </div>

        <div className="count flash-count" role="timer" aria-live="off" aria-label="Flash sale ends in">
          <div>
            <b>{clock.hr}</b>
            <span>hr</span>
          </div>
          <div>
            <b>{clock.min}</b>
            <span>min</span>
          </div>
          <div>
            <b>{clock.sec}</b>
            <span>sec</span>
          </div>
        </div>
      </div>

      <ul className="flash-grid">
        {flashSales.map((sale) => {
          const prod = products.find((p) => p.id === sale.productId);
          const primaryVariant = prod?.variants?.[0] || {
            id: sale.primaryVariantId,
            productId: sale.productId,
            colorName: sale.primaryColorName,
            imageUrl: sale.primaryImageUrl,
            sizes: sale.sizes || [],
          };
          const defaultSize =
            primaryVariant.sizes?.find((s) => s.sizeLabel === '42' && s.stock > 0) ||
            primaryVariant.sizes?.find((s) => s.stock > 0) ||
            primaryVariant.sizes?.[0];
          const busy = Boolean(
            addingKey && defaultSize && addingKey === `${primaryVariant.id}-${defaultSize.sizeLabel}`
          );
          const soldOut = sale.remaining <= 0 || !defaultSize || defaultSize.stock <= 0;
          const pct = Math.min(100, Math.round((sale.claimed / Math.max(1, sale.quota)) * 100));

          return (
            <li key={sale.id} className="item">
              <article style={{ '--tint': sale.tint }}>
                <div
                  className="pic"
                  data-cursor="View"
                  onMouseMove={onTilt}
                  onMouseLeave={resetTilt}
                  onClick={() => prod && onOpenProduct(prod, 0)}
                >
                  <span className="flash-badge">
                    <i aria-hidden="true" />−{sale.discountPercent}%
                  </span>
                  <img
                    src={primaryVariant.imageUrl}
                    alt={`${sale.productName} flash sale`}
                    loading="lazy"
                    draggable="false"
                  />
                  <button
                    type="button"
                    className="quick"
                    disabled={soldOut || busy}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!soldOut) onAddToCart(primaryVariant, defaultSize.sizeLabel);
                    }}
                  >
                    {soldOut ? (
                      'Sold out'
                    ) : busy ? (
                      'Adding…'
                    ) : (
                      <>
                        Claim {defaultSize.sizeLabel} · {formatMoney(sale.flashPrice)} <span>+</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="meta">
                  <b>{sale.productName}</b>
                  <span className="price-pair">
                    <s className="old-price">{formatMoney(sale.originalPrice)}</s>
                    <b>{formatMoney(sale.flashPrice)}</b>
                  </span>
                </p>
                <p className="sub">
                  {primaryVariant.colorName} · {sale.title}
                </p>

                <div className="flash-meter">
                  <span>
                    <i style={{ width: `${pct}%` }} />
                  </span>
                  <small>
                    {sale.claimed}/{sale.quota} claimed · <b>{sale.remaining} left</b>
                  </small>
                </div>
              </article>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

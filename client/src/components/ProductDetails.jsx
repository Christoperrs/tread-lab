import React from 'react';
import { formatMoney } from '../api.js';

export default function ProductDetails({
  product,
  totalProducts,
  variantIndex,
  selectedSize,
  onSelectVariant,
  onSelectSize,
  onAdd,
  busy = false,
}) {
  if (!product) return null;
  const variant = product.variants[variantIndex] || product.variants[0];
  if (!variant) return null;

  const sizes = variant.sizes || [];
  const activeSizeObj = sizes.find((s) => s.sizeLabel === selectedSize) || sizes[0];
  const stock = activeSizeObj?.stock ?? 0;
  const words = product.name.split(' ');
  const key = `${product.id}-${variant.id}`;

  return (
    <div key={key} className="details">
      <p className="crumb">
        <b>{product.dropIndex}</b> / {String(totalProducts).padStart(2, '0')} · {product.category} ·{' '}
        {product.badge}
      </p>
      <h2 className="roll">
        {words.map((word, idx) => (
          <span key={idx} className="w">
            <span style={{ '--i': idx }}>{word}</span>
          </span>
        ))}
      </h2>
      <p className="cost roll">
        <span className="w">
          <span style={{ '--i': 2 }}>${product.price.toFixed(2)}</span>
        </span>
        {product.flashSale && (
          <>
            <s className="old-price old-price-lg">
              ${Number(product.originalPrice).toFixed(2)}
            </s>
            <span className="flash-inline-pill">
              FLASH −{product.flashSale.discountPercent}% · {product.flashSale.remaining} left
            </span>
          </>
        )}
        <small>
          {' '}
          <i>★</i> {product.rating.toFixed(1)} · {product.reviewCount} reviews
        </small>
      </p>
      <p className="blurb">{product.blurb}</p>

      <p className="pick">
        Size <span>· EU</span>
      </p>
      <div className="sizes" role="radiogroup" aria-label="EU Size">
        {sizes.map((s) => (
          <button
            key={s.sizeLabel}
            type="button"
            role="radio"
            aria-checked={selectedSize === s.sizeLabel}
            disabled={s.stock <= 0}
            title={s.stock <= 0 ? 'Sold out' : `${s.stock} left`}
            onClick={() => onSelectSize(s.sizeLabel)}
          >
            {s.sizeLabel}
          </button>
        ))}
      </div>
      <p className={`stock-note${stock > 0 && stock <= 3 ? ' low' : ''}`}>
        {stock <= 0
          ? `EU ${selectedSize} is currently sold out`
          : stock <= 3
            ? `Low stock — only ${stock} pair${stock === 1 ? '' : 's'} left in EU ${selectedSize}`
            : `${stock} pairs ready to ship in EU ${selectedSize}`}
      </p>

      <p className="pick">
        Colour · <span>{variant.colorName}</span>
      </p>
      <div className="swatches" role="radiogroup" aria-label="Colour">
        {product.variants.map((v, idx) => (
          <button
            key={v.id}
            type="button"
            role="radio"
            aria-checked={idx === variantIndex}
            aria-label={v.colorName}
            style={{ '--sw': v.colorHex }}
            onClick={() => onSelectVariant(idx)}
          />
        ))}
      </div>

      <button
        type="button"
        className="btn add"
        disabled={stock <= 0 || busy}
        onClick={() => onAdd(variant, activeSizeObj?.sizeLabel || '42')}
      >
        {stock <= 0 ? 'Sold out' : busy ? 'Adding…' : `Add to bag · ${formatMoney(product.price)}`}
        {stock > 0 && (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 8h14l-1 12H6L5 8Z" />
            <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
          </svg>
        )}
      </button>
    </div>
  );
}

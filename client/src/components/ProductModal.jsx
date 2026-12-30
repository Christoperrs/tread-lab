import React, { useEffect, useState } from 'react';
import ProductDetails from './ProductDetails.jsx';

export default function ProductModal({
  open,
  products,
  productIndex,
  initialVariantIndex = 0,
  onChangeProduct,
  onClose,
  onAddToCart,
  addingKey,
}) {
  const [variantIdx, setVariantIdx] = useState(initialVariantIndex);
  const [selectedSize, setSelectedSize] = useState('42');

  const product = products[productIndex];
  const variant = product?.variants?.[variantIdx] || product?.variants?.[0];

  useEffect(() => {
    setVariantIdx(initialVariantIndex);
  }, [productIndex, initialVariantIndex, open]);

  useEffect(() => {
    const sizes = variant?.sizes || [];
    if (!sizes.length) return;
    const ok = sizes.find((s) => s.sizeLabel === selectedSize && s.stock > 0);
    if (!ok) {
      const avail = sizes.find((s) => s.stock > 0) || sizes[0];
      if (avail) setSelectedSize(avail.sizeLabel);
    }
  }, [variant?.id]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') onChangeProduct((productIndex - 1 + products.length) % products.length);
      else if (e.key === 'ArrowRight') onChangeProduct((productIndex + 1) % products.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, productIndex, products.length, onClose, onChangeProduct]);

  if (!open || !product || !variant) return null;

  return (
    <div
      className="pv open"
      role="dialog"
      aria-modal="true"
      aria-label={`${product.name} quick view`}
      style={{ '--tint': product.tint, '--veil': 1 }}
    >
      <div className="pv-veil" onClick={onClose} />
      <button type="button" className="pv-close" aria-label="Close" onClick={onClose}>
        ×
      </button>

      <div className="pv-body">
        <div className="pv-frame">
          <div className="pv-photo" style={{ background: product.tint }}>
            <img className="tone on" src={variant.imageUrl} alt={`${product.name} in ${variant.colorName}`} />
          </div>
        </div>

        <ProductDetails
          product={product}
          totalProducts={products.length}
          variantIndex={variantIdx}
          selectedSize={selectedSize}
          onSelectVariant={(vi) => setVariantIdx(vi)}
          onSelectSize={(sz) => setSelectedSize(sz)}
          onAdd={onAddToCart}
          busy={Boolean(addingKey && addingKey === `${variant.id}-${selectedSize}`)}
        />
      </div>

      <div className="nav">
        <button
          type="button"
          aria-label="Previous pair"
          onClick={() => onChangeProduct((productIndex - 1 + products.length) % products.length)}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14.5 5.5 8 12l6.5 6.5" />
          </svg>
        </button>
        <button
          type="button"
          aria-label="Next pair"
          onClick={() => onChangeProduct((productIndex + 1) % products.length)}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9.5 5.5 16 12l-6.5 6.5" />
          </svg>
        </button>
      </div>

      <div className="thumbs" role="tablist" aria-label="All pairs">
        {products.map((p, idx) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={idx === productIndex}
            aria-label={p.name}
            style={{ '--tint': p.tint }}
            onClick={() => onChangeProduct(idx)}
          >
            <img src={p.variants[0]?.imageUrl} alt="" />
          </button>
        ))}
      </div>
    </div>
  );
}

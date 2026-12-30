import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import { formatMoney } from '../api.js';

gsap.registerPlugin(Flip);

const CATEGORIES = ['All', 'Flash Sale', 'Runners', 'Court', 'Trail', 'Slides'];

export default function ShopGrid({
  products,
  activeCategory,
  onSelectCategory,
  onOpenProduct,
  onAddToCart,
  addingKey,
}) {
  const gridRef = useRef(null);
  const flipStateRef = useRef(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('featured');

  const items = useMemo(() => {
    const all = [];
    const q = searchQuery.trim().toLowerCase();

    for (const prod of products) {
      if (activeCategory === 'Flash Sale' && !prod.flashSale) continue;
      if (activeCategory !== 'All' && activeCategory !== 'Flash Sale' && prod.category !== activeCategory) {
        continue;
      }
      prod.variants.forEach((v, vIdx) => {
        if (!v.showInGrid) return;
        if (q) {
          const hay = `${prod.name} ${prod.category} ${v.colorName} ${prod.blurb}`.toLowerCase();
          if (!hay.includes(q)) return;
        }
        all.push({
          flipId: v.slug,
          product: prod,
          variant: v,
          variantIndex: vIdx,
        });
      });
    }

    if (sortBy === 'price_asc') all.sort((a, b) => a.product.price - b.product.price);
    else if (sortBy === 'price_desc') all.sort((a, b) => b.product.price - a.product.price);
    else if (sortBy === 'rating') all.sort((a, b) => b.product.rating - a.product.rating);

    return all;
  }, [products, activeCategory, searchQuery, sortBy]);

  const handleFilterClick = (cat) => {
    if (cat === activeCategory) return;
    if (gridRef.current) {
      flipStateRef.current = Flip.getState(gridRef.current.querySelectorAll('.item'));
    }
    onSelectCategory(cat);
  };

  useLayoutEffect(() => {
    if (!flipStateRef.current || !gridRef.current) return;
    const state = flipStateRef.current;
    flipStateRef.current = null;
    Flip.from(state, {
      duration: 0.55,
      ease: 'power3.inOut',
      absolute: true,
      scale: true,
      onEnter: (els) =>
        gsap.fromTo(els, { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.4 }),
      onLeave: (els) =>
        gsap.to(els, { opacity: 0, scale: 0.9, duration: 0.25 }),
    });
  }, [activeCategory, items.length]);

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
    <section className="shop" id="shop" aria-label="Shop">
      <div className="shop-head">
        <h2>
          <span className="small">
            <span className="w">
              <span>Everything</span>
            </span>
            <span className="w">
              <span>in</span>
            </span>
          </span>
          <span className="big">
            <span className="w">
              <span>THE</span>
            </span>
            <span className="w">
              <span>DROP</span>
            </span>
          </span>
        </h2>

        <div className="shop-controls">
          <div className="filters" role="tablist" aria-label="Filter by category">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={activeCategory === cat}
                onClick={() => handleFilterClick(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <search className="shop-tools">
            <label htmlFor="shop-search" className="sr">
              Search shoes
            </label>
            <input
              id="shop-search"
              type="search"
              placeholder="Search model or color…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <label htmlFor="shop-sort" className="sr">
              Sort products
            </label>
            <select
              id="shop-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="featured">Featured</option>
              <option value="price_asc">Price: Low–High</option>
              <option value="price_desc">Price: High–Low</option>
              <option value="rating">Top Rated</option>
            </select>
          </search>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="empty-shop">
          <p>No shoes match “{searchQuery || activeCategory}”.</p>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              setSearchQuery('');
              onSelectCategory('All');
            }}
          >
            Reset filters
          </button>
        </div>
      ) : (
        <ul ref={gridRef} className="grid">
          {items.map(({ flipId, product, variant, variantIndex }) => {
            const defaultSize =
              variant.sizes?.find((s) => s.sizeLabel === '42' && s.stock > 0) ||
              variant.sizes?.find((s) => s.stock > 0) ||
              variant.sizes?.[0];
            const busy = Boolean(
              addingKey && defaultSize && addingKey === `${variant.id}-${defaultSize.sizeLabel}`
            );
            const allOut = !defaultSize || defaultSize.stock <= 0;

            return (
              <li key={flipId} className="item" data-flip-id={flipId}>
                <article style={{ '--tint': product.tint }}>
                  <div
                    className="pic"
                    data-cursor="View"
                    onMouseMove={onTilt}
                    onMouseLeave={resetTilt}
                    onClick={() => onOpenProduct(product, variantIndex)}
                  >
                    {product.flashSale && (
                      <span className="flash-badge">
                        <i aria-hidden="true" />−{product.flashSale.discountPercent}%
                      </span>
                    )}
                    <img
                      src={variant.imageUrl}
                      alt={`${product.name} in ${variant.colorName}`}
                      loading="lazy"
                      draggable="false"
                    />
                    <button
                      type="button"
                      className="quick"
                      disabled={allOut || busy}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!allOut) onAddToCart(variant, defaultSize.sizeLabel);
                      }}
                    >
                      {allOut ? (
                        'Sold out'
                      ) : busy ? (
                        'Adding…'
                      ) : (
                        <>
                          Add {defaultSize.sizeLabel} <span>+</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="meta">
                    <b>{product.name}</b>
                    <span className="price-pair">
                      {product.flashSale && (
                        <s className="old-price">{formatMoney(product.originalPrice)}</s>
                      )}
                      <span>{formatMoney(product.price)}</span>
                    </span>
                  </p>
                  <p className="sub">
                    {variant.colorName} · {product.category}
                  </p>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

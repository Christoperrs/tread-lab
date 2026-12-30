import React, { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { formatMoney } from '../api.js';

gsap.registerPlugin(ScrollTrigger);

export default function Lookbook({ spots, products, onOpenProduct }) {
  const sectionRef = useRef(null);
  const [openSpotId, setOpenSpotId] = useState(null);

  useLayoutEffect(() => {
    if (!sectionRef.current || !spots.length) return;
    const ctx = gsap.context(() => {
      const items = gsap.utils.toArray('.lb-item', sectionRef.current);
      items.forEach((item) => {
        const frame = item.querySelector('.lb-frame');
        const img = frame?.querySelector('img');
        if (!frame || !img) return;

        gsap.fromTo(
          frame,
          { clipPath: 'inset(10% 0% 10% 0% round 26px)' },
          {
            clipPath: 'inset(0% 0% 0% 0% round 26px)',
            ease: 'none',
            scrollTrigger: {
              trigger: item,
              start: 'top 88%',
              end: 'top 35%',
              scrub: 0.6,
            },
          }
        );

        gsap.fromTo(
          img,
          { scale: 1.24, yPercent: -5 },
          {
            scale: 1.05,
            yPercent: 5,
            ease: 'none',
            scrollTrigger: {
              trigger: item,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.5,
            },
          }
        );
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [spots.length]);

  const openFromSpot = (spot) => {
    const product = products.find((p) => p.id === spot.productId);
    if (!product) return;
    const vIdx = Math.max(
      0,
      product.variants.findIndex((v) => v.id === spot.variantId)
    );
    onOpenProduct(product, vIdx);
  };

  return (
    <section ref={sectionRef} className="lookbook" id="lookbook" aria-label="Lookbook">
      <div className="lb-head">
        <h2>
          <span className="small">
            <span className="w">
              <span>A</span>
            </span>
            <span className="w">
              <span>day</span>
            </span>
            <span className="w">
              <span>off,</span>
            </span>
          </span>
          <span className="big">
            <span className="w">
              <span>IN</span>
            </span>
            <span className="w">
              <span>SIX</span>
            </span>
            <span className="w">
              <span>PLACES</span>
            </span>
          </span>
        </h2>
        <p>One day, every pair in the drop, styled the way it's meant to be worn. Tap the dots to shop.</p>
      </div>

      <div className="lb-grid">
        {spots.map((spot) => {
          const isOpen = openSpotId === spot.id;
          return (
            <figure key={spot.id} className={`lb-item ${spot.layoutClass} ${spot.code}`}>
              <span className="lb-time" aria-hidden="true">
                {spot.timeLabel}
              </span>
              <div className="lb-frame">
                <img
                  src={spot.imageUrl}
                  alt={`${spot.title}: ${spot.caption}`}
                  loading="lazy"
                />
                <button
                  type="button"
                  className={`lb-dot${isOpen ? ' on' : ''}`}
                  style={{ left: `${spot.dotLeft}%`, top: `${spot.dotTop}%` }}
                  aria-label={`${spot.productName}, ${formatMoney(spot.price)}`}
                  aria-expanded={isOpen}
                  onClick={() => setOpenSpotId((prev) => (prev === spot.id ? null : spot.id))}
                >
                  <i />
                </button>
                <button
                  type="button"
                  className={`lb-tag${isOpen ? ' on' : ''}`}
                  style={{ left: `${spot.dotLeft}%`, top: `${spot.dotTop}%` }}
                  tabIndex={isOpen ? 0 : -1}
                  onClick={() => openFromSpot(spot)}
                >
                  <img src={spot.variantImage} alt="" loading="lazy" />
                  <span>
                    <b>{spot.productName}</b>
                    <small>
                      {spot.colorName} · {formatMoney(spot.price)}
                    </small>
                  </span>
                  <em>View →</em>
                </button>
              </div>
              <figcaption className="lb-cap">
                <span>{spot.timeLabel}</span>
                <b>{spot.title}</b>
                <small>{spot.caption}</small>
              </figcaption>
            </figure>
          );
        })}
      </div>
    </section>
  );
}

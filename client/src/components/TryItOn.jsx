import React, { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { formatMoney } from '../api.js';

gsap.registerPlugin(ScrollTrigger);

export default function TryItOn({ product, onAddToCart, addingKey }) {
  const sectionRef = useRef(null);
  const [activeIdx, setActiveIdx] = useState(0);

  const variants = product?.variants?.slice(0, 3) || [];

  useLayoutEffect(() => {
    if (!sectionRef.current || variants.length < 3) return;
    const ctx = gsap.context(() => {
      const section = sectionRef.current;
      const words = section.querySelector('.try-words');
      const frame = section.querySelector('.try-frame');
      const layers = gsap.utils.toArray('.try-layer', section);

      const bgStart = variants[0].tryBgHex || '#f1eee8';
      const bgMid = variants[1].tryBgHex || '#f2e5e1';
      const bgEnd = variants[2].tryBgHex || '#e6eff5';

      gsap.set(section, { backgroundColor: bgStart });
      gsap.set(words, { yPercent: 0 });
      if (layers[1]) {
        gsap.set(layers[1], { clipPath: 'polygon(115% 0%, 140% 0%, 140% 100%, 100% 100%)' });
      }
      if (layers[2]) {
        gsap.set(layers[2], { clipPath: 'polygon(115% 0%, 140% 0%, 140% 100%, 100% 100%)' });
      }

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.6,
          onUpdate: (self) => {
            const p = self.progress;
            const nextIdx = p < 0.34 ? 0 : p < 0.68 ? 1 : 2;
            setActiveIdx((prev) => (prev === nextIdx ? prev : nextIdx));
          },
        },
      });

      // Scroll giant colorway words upward & subtly tilt frame
      tl.to(words, { yPercent: -66.6667, ease: 'none', duration: 1 }, 0)
        .fromTo(
          frame,
          { rotate: -2.2 },
          { rotate: 2.2, ease: 'none', duration: 1 },
          0
        )
        // First wipe: Chalk -> Tomato (0.18 -> 0.48)
        .to(
          layers[1],
          {
            clipPath: 'polygon(-25% 0%, 140% 0%, 140% 100%, -40% 100%)',
            ease: 'power1.inOut',
            duration: 0.30,
          },
          0.18
        )
        .to(section, { backgroundColor: bgMid, duration: 0.25 }, 0.22)
        // Second wipe: Tomato -> Sky (0.56 -> 0.86)
        .to(
          layers[2],
          {
            clipPath: 'polygon(-25% 0%, 140% 0%, 140% 100%, -40% 100%)',
            ease: 'power1.inOut',
            duration: 0.30,
          },
          0.56
        )
        .to(section, { backgroundColor: bgEnd, duration: 0.25 }, 0.60);
    }, sectionRef);

    return () => ctx.revert();
  }, [variants.length]);

  if (!product || variants.length === 0) return null;
  const active = variants[activeIdx] || variants[0];
  const size42 = active.sizes?.find((s) => s.sizeLabel === '42') || active.sizes?.[0];
  const busy = Boolean(addingKey && size42 && addingKey === `${active.id}-${size42.sizeLabel}`);

  return (
    <section
      ref={sectionRef}
      className="try"
      aria-label={`Try the ${product.name} in every colour`}
      style={{ backgroundColor: variants[0]?.tryBgHex || '#f1eee8' }}
    >
      <div className="try-stage">
        <div className="try-back" aria-hidden="true">
          <div className="try-words">
            {variants.map((v) => (
              <p key={v.id}>{v.colorName.toUpperCase()}</p>
            ))}
          </div>
        </div>

        <div className="try-frame" style={{ background: product.tint }}>
          {variants.map((v) => (
            <img
              key={v.id}
              className="try-layer"
              src={v.imageUrl}
              alt={`${product.name} in ${v.colorName}`}
            />
          ))}
        </div>

        <div className="try-side try-left">
          <p className="kick">Try it on</p>
          <h2>One runner, three moods</h2>
          <p>Scroll to change the colourway. Small-batch suede panels dyed for depth and character.</p>
        </div>

        <div className="try-side try-right">
          <p className="try-name">{product.name}</p>
          <p className="try-colour">
            <i style={{ background: active.colorHex }} />
            {active.colorName}
          </p>
          <p className="try-price">{formatMoney(product.price)}</p>
          <button
            type="button"
            className="btn"
            disabled={!size42 || size42.stock <= 0 || busy}
            onClick={() => onAddToCart(active, size42?.sizeLabel || '42')}
          >
            {!size42 || size42.stock <= 0
              ? 'Sold out'
              : busy
                ? 'Adding…'
                : `Add ${active.colorName} · ${size42.sizeLabel}`}
          </button>
          <ol className="try-dots" aria-hidden="true">
            {variants.map((v, i) => (
              <li key={v.id} className={i === activeIdx ? 'on' : undefined} />
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

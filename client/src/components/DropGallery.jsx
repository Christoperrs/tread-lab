import React, { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { formatMoney } from '../api.js';

gsap.registerPlugin(ScrollTrigger);

export default function DropGallery({ products, onOpenProduct }) {
  const sectionRef = useRef(null);
  const trackRef = useRef(null);

  useLayoutEffect(() => {
    if (!sectionRef.current || !trackRef.current || !products.length) return;

    const ctx = gsap.context(() => {
      const section = sectionRef.current;
      const track = trackRef.current;

      const getScrollAmount = () => Math.max(0, track.scrollWidth - window.innerWidth);

      const tween = gsap.to(track, {
        x: () => -getScrollAmount(),
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: () => `+=${getScrollAmount()}`,
          pin: true,
          scrub: 0.7,
          invalidateOnRefresh: true,
        },
      });

      const cards = gsap.utils.toArray('.g-card', track);
      cards.forEach((card, i) => {
        const pic = card.querySelector('.g-pic');
        const no = card.querySelector('.g-no');
        const dir = i % 2 === 0 ? 1 : -1;
        if (pic) {
          gsap.fromTo(
            pic,
            { rotate: dir * 2.2, y: dir * 10, scale: 0.96 },
            {
              rotate: -dir * 2.2,
              y: -dir * 10,
              scale: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: card,
                containerAnimation: tween,
                start: 'left right',
                end: 'right left',
                scrub: true,
              },
            }
          );
        }
        if (no) {
          gsap.fromTo(
            no,
            { x: -16 },
            {
              x: 16,
              ease: 'none',
              scrollTrigger: {
                trigger: card,
                containerAnimation: tween,
                start: 'left right',
                end: 'right left',
                scrub: true,
              },
            }
          );
        }
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [products.length]);

  return (
    <section ref={sectionRef} className="gallery" id="gallery" aria-label="This week's drop">
      <div ref={trackRef} className="g-track">
        <div className="g-intro">
          <p className="kick">Drop 42 · This Friday</p>
          <h2>Seven pairs. Made once.</h2>
          <p>When they're gone, they're gone. Scroll through, tap any pair to inspect it up close.</p>
        </div>

        {products.map((prod) => (
          <article
            key={prod.id}
            className="g-card"
            data-cursor="View"
            onClick={() => onOpenProduct(prod, 0)}
          >
            <span className="g-no" aria-hidden="true">
              {prod.dropIndex}
            </span>
            <div className="g-pic" style={{ background: prod.tint }}>
              <img src={prod.variants[0]?.imageUrl} alt={prod.name} loading="lazy" />
            </div>
            <p className="g-meta">
              <b>{prod.name}</b>
              <span>{formatMoney(prod.price)}</span>
            </p>
            <p className="g-sub">
              {prod.variants.length} colour{prod.variants.length === 1 ? '' : 's'} · ★{' '}
              {prod.rating.toFixed(1)}
            </p>
          </article>
        ))}

        <div className="g-end">
          <a className="btn" href="#shop">
            Shop everything
          </a>
        </div>
      </div>
    </section>
  );
}

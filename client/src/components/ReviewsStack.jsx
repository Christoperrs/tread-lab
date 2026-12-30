import React, { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export default function ReviewsStack({ reviews, stats, onOpenReviewModal }) {
  const stackRef = useRef(null);

  const displayReviews = reviews.slice(0, 6);

  useLayoutEffect(() => {
    if (!stackRef.current || displayReviews.length < 2) return;
    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray('.r-card', stackRef.current);
      cards.forEach((card, i) => {
        if (i === cards.length - 1) return;
        const rot = i % 2 === 0 ? -2 : 2;
        gsap.to(card, {
          scale: 0.86,
          rotation: rot,
          ease: 'none',
          scrollTrigger: {
            trigger: cards[i + 1],
            start: 'top 75%',
            end: 'top 25%',
            scrub: 0.6,
          },
        });
      });
    }, stackRef);

    return () => ctx.revert();
  }, [displayReviews.length]);

  return (
    <section className="reviews" id="reviews" aria-label="Reviews">
      <div className="r-head">
        <p className="kick">
          ★ {stats?.averageRating?.toFixed?.(1) || '4.8'} from {stats?.totalReviews || 924} reviews
        </p>
        <h2>Worn to death, loved anyway</h2>
      </div>

      <div ref={stackRef} className="r-stack">
        {displayReviews.map((rev, i) => {
          const filled = '★'.repeat(Math.max(0, Math.min(5, rev.rating)));
          const empty = '★'.repeat(Math.max(0, 5 - rev.rating));
          return (
            <article
              key={rev.id}
              className="r-card"
              style={{
                '--tint': rev.tint || '#e8642a',
                top: `calc(14vh + ${Math.min(i, 4) * 22}px)`,
              }}
            >
              <img src={rev.productImage} alt={rev.productName} loading="lazy" />
              <div>
                <p className="r-stars" aria-label={`${rev.rating} stars`}>
                  {filled}
                  <span>{empty}</span>
                </p>
                <blockquote>{rev.quote}</blockquote>
                <p className="r-who">
                  <b>{rev.authorName}</b> · {rev.location} · bought the {rev.productName}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      <div className="r-cta">
        <button type="button" className="btn btn-outline" onClick={onOpenReviewModal}>
          Write a review
        </button>
      </div>
    </section>
  );
}

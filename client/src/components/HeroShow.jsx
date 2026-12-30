import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import ProductDetails from './ProductDetails.jsx';

gsap.registerPlugin(ScrollTrigger);

const LETTERS_LEFT = ['T', 'R', 'E', 'A', 'D'];
const LETTERS_RIGHT = ['L', 'A', 'B'];

const ARC_POSITIONS = [
  { x: -420, y: 151, rot: -11.5, z: 8, vis: 1 },
  { x: -252, y: 115, rot: -6.9, z: 20, vis: 1 },
  { x: -84, y: 97, rot: -2.3, z: 14, vis: 1 },
  { x: 84, y: 97, rot: 2.3, z: 13, vis: 1 },
  { x: 252, y: 115, rot: 6.9, z: 12, vis: 1 },
  { x: 420, y: 151, rot: 11.5, z: 11, vis: 1 },
  { x: 960, y: 195, rot: 14, z: 9, vis: 0 },
  { x: 1160, y: 215, rot: 16, z: 8, vis: 0 },
];

export default function HeroShow({ products, onAddToCart, onOpenProduct, addingKey }) {
  const showRef = useRef(null);
  const lettersRef = useRef(null);
  const [heroIdx, setHeroIdx] = useState(1);
  const [variantIdx, setVariantIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState('42');
  const [inPhase3, setInPhase3] = useState(false);

  // Sync default index to Court Low 88 (index 1)
  useEffect(() => {
    const featured = products.findIndex((p) => p.isFeaturedHero);
    if (featured >= 0) setHeroIdx(featured);
  }, [products.length]);

  const activeProduct = products[heroIdx] || products[0];
  const activeVariant = activeProduct?.variants?.[variantIdx] || activeProduct?.variants?.[0];

  // Ensure selected size stays valid/in-stock when switching product or variant
  useEffect(() => {
    const sizes = activeVariant?.sizes || [];
    if (!sizes.length) return;
    const match = sizes.find((s) => s.sizeLabel === selectedSize && s.stock > 0);
    if (!match) {
      const firstAvail = sizes.find((s) => s.stock > 0) || sizes[0];
      if (firstAvail) setSelectedSize(firstAvail.sizeLabel);
    }
  }, [activeVariant?.id]);

  // 8 fanned rail items derived from real catalog variants (exact fieldday arc feel)
  const railCards = useMemo(() => {
    if (!products.length) return [];
    const list = [];
    // Order matching the vibrant editorial color rhythm: yellow, peach(hero), orange, sky, coral, lilac, sky2, tangerine
    const orderSlugs = [
      'cloud-slide',
      'court-low-88',
      'apex-runner',
      'ridge-trail',
      'tempo-trainer',
      'varsity-high',
      'court-low-88',
      'knit-slip',
    ];
    orderSlugs.forEach((slug, i) => {
      const pIdx = products.findIndex((p) => p.slug === slug);
      const prod = products[pIdx >= 0 ? pIdx : i % products.length];
      const vIdx = i === 6 && prod.variants.length > 1 ? 1 : 0;
      const v = prod.variants[vIdx] || prod.variants[0];
      list.push({
        key: `${prod.slug}-${i}`,
        product: prod,
        productIndex: pIdx >= 0 ? pIdx : i % products.length,
        variantIndex: vIdx,
        imageUrl: v.imageUrl,
        colorName: v.colorName,
        tint: prod.tint,
        isHero: i === 1,
      });
    });
    return list;
  }, [products]);

  const letterImages = useMemo(() => {
    if (railCards.length >= 8) return railCards.map((c) => c.imageUrl);
    return [
      '/images/shoes/slide-bone.jpg',
      '/images/shoes/court-cobalt.jpg',
      '/images/shoes/runner-chalk.jpg',
      '/images/shoes/trail-cream.jpg',
      '/images/shoes/trainer-ink.jpg',
      '/images/shoes/high-sand.jpg',
      '/images/shoes/court-sky.jpg',
      '/images/shoes/knit-ink.jpg',
    ];
  }, [railCards]);

  // Subtle mouse tilt on Phase 1 photo-masked letters
  useEffect(() => {
    const el = lettersRef.current;
    if (!el || window.matchMedia?.('(pointer: coarse)').matches) return;
    const onMove = (e) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      el.style.setProperty('--lean', `rotateY(${(nx * 5).toFixed(2)}deg) rotateX(${(-ny * 4).toFixed(2)}deg)`);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  // Multi-phase GSAP ScrollTrigger choreography (480vh sticky stage)
  useLayoutEffect(() => {
    if (!showRef.current || !railCards.length) return;
    const isMobile = window.innerWidth <= 760;
    const scaleX = isMobile ? 0.42 : Math.min(1.05, window.innerWidth / 1400);
    const scaleY = isMobile ? 0.72 : 1;

    const cardW = isMobile ? 128 : 200;
    const cardH = isMobile ? 160 : 250;
    const heroEndW = isMobile ? Math.min(220, window.innerWidth * 0.56) : Math.min(504, window.innerWidth * 0.35);
    const heroEndH = heroEndW * 1.25;
    const heroEndX = isMobile ? 0 : -Math.min(310, window.innerWidth * 0.215);
    const heroEndY = isMobile ? -window.innerHeight * 0.23 : 22;

    const ctx = gsap.context(() => {
      const stage = showRef.current;
      const letters = stage.querySelector('.letters');
      const heroUi = stage.querySelector('.hero-ui');
      const scrollHint = stage.querySelector('.scroll-hint');
      const headWords = stage.querySelectorAll('.head-a .w > span');
      const tagA = stage.querySelector('.tag-a');
      const tagB = stage.querySelector('.tag-b');
      const copyItems = stage.querySelectorAll('.copy-a > *');
      const wash = stage.querySelector('.wash');
      const productPanel = stage.querySelector('.product');
      const switchBar = stage.querySelector('.switch');
      const cards = gsap.utils.toArray('.rail .card', stage);
      const heroCard = stage.querySelector('.rail .hero-card');
      const otherCards = cards.filter((c) => !c.classList.contains('hero-card'));
      const chips = stage.querySelectorAll('.rail .chip');

      // Initial hidden/entry states
      gsap.set(headWords, { y: '115%' });
      gsap.set([tagA, tagB], { scale: 0, opacity: 0 });
      gsap.set(copyItems, { opacity: 0, y: 20 });
      gsap.set([wash, productPanel, switchBar], { opacity: 0 });
      gsap.set([productPanel, switchBar], { pointerEvents: 'none' });
      gsap.set(chips, { opacity: 0 });

      cards.forEach((card, i) => {
        const pos = ARC_POSITIONS[i] || ARC_POSITIONS[5];
        gsap.set(card, {
          width: cardW,
          height: cardH,
          xPercent: -50,
          yPercent: -50,
          x: pos.x * scaleX * 1.15,
          y: window.innerHeight * 0.72,
          rotation: pos.rot * 1.5,
          opacity: 0,
          zIndex: pos.z,
        });
      });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: stage,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.7,
          onUpdate: (self) => {
            setInPhase3(self.progress >= 0.74);
          },
        },
      });

      // Phase 1 -> 2 (0.0 -> 0.40)
      tl.to(letters, { opacity: 0, scale: 1.18, yPercent: -12, duration: 0.2, ease: 'power2.in' }, 0.04)
        .to([heroUi, scrollHint], { opacity: 0, y: 20, duration: 0.14 }, 0.03)
        .to(
          headWords,
          { y: '0%', stagger: 0.025, duration: 0.18, ease: 'power3.out' },
          0.18
        )
        .to(
          cards,
          {
            opacity: 1,
            x: (i) => (ARC_POSITIONS[i]?.x || 0) * scaleX,
            y: (i) => (ARC_POSITIONS[i]?.y || 120) * scaleY,
            rotation: (i) => ARC_POSITIONS[i]?.rot || 0,
            stagger: 0.015,
            duration: 0.24,
            ease: 'power3.out',
          },
          0.18
        )
        .to(chips, { opacity: 1, duration: 0.1 }, 0.34)
        .to(tagA, { opacity: 1, scale: 1, rotation: -12, duration: 0.14, ease: 'back.out(1.7)' }, 0.28)
        .to(tagB, { opacity: 1, scale: 1, rotation: 12, duration: 0.14, ease: 'back.out(1.7)' }, 0.30)
        .to(copyItems, { opacity: 1, y: 0, stagger: 0.04, duration: 0.16, ease: 'power2.out' }, 0.31);

      // Phase 2 hold (0.40 -> 0.56)
      tl.to({}, { duration: 0.14 }, 0.42);

      // Phase 2 -> 3 (0.56 -> 0.88)
      tl.to(headWords, { y: '-115%', stagger: 0.015, duration: 0.14, ease: 'power2.in' }, 0.56)
        .to([tagA, tagB], { scale: 0, opacity: 0, duration: 0.12 }, 0.56)
        .to(copyItems, { opacity: 0, y: 20, duration: 0.12 }, 0.56)
        .to(chips, { opacity: 0, duration: 0.08 }, 0.56)
        .to(
          otherCards,
          {
            opacity: 0,
            y: window.innerHeight * 0.65,
            scale: 0.78,
            stagger: 0.012,
            duration: 0.2,
            ease: 'power2.in',
          },
          0.56
        )
        .to(wash, { opacity: 1, duration: 0.22 }, 0.64)
        .to(
          heroCard,
          {
            x: heroEndX,
            y: heroEndY,
            width: heroEndW,
            height: heroEndH,
            rotation: 0,
            zIndex: 20,
            duration: 0.26,
            ease: 'power3.inOut',
          },
          0.60
        )
        .to(
          productPanel,
          { opacity: 1, pointerEvents: 'auto', duration: 0.18, ease: 'power2.out' },
          0.76
        )
        .to(
          switchBar,
          { opacity: 1, pointerEvents: 'auto', duration: 0.16, ease: 'power2.out' },
          0.78
        )
        .to({}, { duration: 0.16 }, 0.90);
    }, showRef);

    return () => ctx.revert();
  }, [railCards.length]);

  const handleSelectHeroProduct = (idx) => {
    setHeroIdx((idx + products.length) % products.length);
    setVariantIdx(0);
  };

  return (
    <section
      id="top"
      ref={showRef}
      className="show"
      aria-label="The collection"
      style={{ '--tint': activeProduct?.tint || '#f2a17e' }}
    >
      <div className="stage">
        <div className="wash" aria-hidden="true" />

        {/* PHASE 1: Photo-masked Ken Burns letters */}
        <p ref={lettersRef} className="letters" aria-label="Tread Lab" style={{ '--zw': 1 }}>
          <span className="lt-word">
            {LETTERS_LEFT.map((ch, i) => (
              <span key={`l-${i}`} className="lt-mask" aria-hidden="true">
                <span className="lt" data-i={i}>
                  <span
                    className="lt-layer on"
                    style={{
                      backgroundImage: `url('${letterImages[i]}')`,
                      animationDelay: `${-i * 1.7}s`,
                    }}
                  >
                    {ch}
                  </span>
                </span>
              </span>
            ))}
          </span>
          <span className="gap" aria-hidden="true" />
          <span className="lt-word">
            {LETTERS_RIGHT.map((ch, i) => {
              const idx = i + 5;
              return (
                <span key={`r-${i}`} className="lt-mask" aria-hidden="true">
                  <span className="lt" data-i={idx}>
                    <span
                      className="lt-layer on"
                      style={{
                        backgroundImage: `url('${letterImages[idx]}')`,
                        animationDelay: `${-idx * 1.7}s`,
                      }}
                    >
                      {ch}
                    </span>
                  </span>
                </span>
              );
            })}
          </span>
        </p>

        <div className="hero-ui">
          <p className="hu-l">Drop 42 · Out this Friday</p>
          <p className="hu-m">Small-run footwear for days off</p>
          <p className="hu-r">{products.length || 7} silhouettes · Small runs</p>
        </div>
        <p className="scroll-hint">Scroll</p>

        {/* PHASE 2: Headline + Speech Tags + Arc Rail + Copy */}
        <h1 className="head head-a">
          <span className="small">
            <span className="w">
              <span>Made</span>
            </span>
            <span className="w">
              <span>for</span>
            </span>
          </span>
          <span className="big">
            <span className="w">
              <span>OFF</span>
            </span>
            <span className="w">
              <span>DAYS</span>
            </span>
          </span>
        </h1>
        <span className="tag tag-a">Up to 20% off · OFFDAY20</span>
        <span className="tag tag-b">New runners</span>

        <div className="rail">
          {railCards.map((item, idx) => {
            const showHeroActive = item.isHero && inPhase3 && activeVariant;
            const imgSrc = showHeroActive ? activeVariant.imageUrl : item.imageUrl;
            const bgTint = showHeroActive ? activeProduct.tint : item.tint;
            return (
              <article
                key={item.key}
                className={`card${item.isHero ? ' hero-card' : ''}${showHeroActive ? ' in-phase3' : ''}`}
                data-cursor="View"
                onClick={() => onOpenProduct(item.product, item.variantIndex)}
              >
                <div className="card-in" style={{ background: bgTint }}>
                  <img
                    className={item.isHero ? 'tone on' : undefined}
                    src={imgSrc}
                    alt={`${showHeroActive ? activeProduct.name : item.product.name} in ${
                      showHeroActive ? activeVariant.colorName : item.colorName
                    }`}
                    draggable="false"
                    fetchPriority={idx < 2 ? 'high' : undefined}
                  />
                  <span className="chip">Buy now</span>
                </div>
              </article>
            );
          })}
        </div>

        <div className="copy copy-a">
          <p>No seasons. New pairs every Friday, in small runs, until they're gone.</p>
          <a className="btn" href="#shop">
            Explore the drop
          </a>
        </div>

        {/* PHASE 3: Product details + Switcher */}
        <div className="product">
          <ProductDetails
            product={activeProduct}
            totalProducts={products.length}
            variantIndex={variantIdx}
            selectedSize={selectedSize}
            onSelectVariant={(vi) => setVariantIdx(vi)}
            onSelectSize={(sz) => setSelectedSize(sz)}
            onAdd={onAddToCart}
            busy={Boolean(addingKey && activeVariant && addingKey === `${activeVariant.id}-${selectedSize}`)}
          />
        </div>

        <div className="switch">
          <button
            type="button"
            className="arrow"
            aria-label="Previous pair"
            onClick={() => handleSelectHeroProduct(heroIdx - 1)}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14.5 5.5 8 12l6.5 6.5" />
            </svg>
          </button>

          <div className="thumbs" role="tablist" aria-label="All pairs">
            {products.map((prod, idx) => (
              <button
                key={prod.id}
                type="button"
                role="tab"
                aria-selected={idx === heroIdx}
                aria-label={prod.name}
                style={{ '--tint': prod.tint }}
                onClick={() => handleSelectHeroProduct(idx)}
              >
                <img src={prod.variants[0]?.imageUrl} alt="" />
              </button>
            ))}
          </div>

          <button
            type="button"
            className="arrow"
            aria-label="Next pair"
            onClick={() => handleSelectHeroProduct(heroIdx + 1)}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9.5 5.5 16 12l-6.5 6.5" />
            </svg>
          </button>
        </div>
      </div>
    </section>
  );
}

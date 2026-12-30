import React from 'react';

export default function Footer({ onFilterShop, onOpenInfo, onOpenAccount }) {
  const goCategory = (cat) => {
    onFilterShop(cat);
    const el = document.getElementById('shop');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <footer className="foot">
      <div className="foot-cols">
        <div>
          <p className="foot-brand">
            TREAD LAB<i>.</i>
          </p>
          <p>Small-run footwear for pavement &amp; days off. Made in limited numbers, every Friday.</p>
        </div>

        <nav aria-label="Shop">
          <b>Shop</b>
          <button type="button" onClick={() => goCategory('Runners')}>
            Runners
          </button>
          <button type="button" onClick={() => goCategory('Court')}>
            Court
          </button>
          <button type="button" onClick={() => goCategory('Trail')}>
            Trail
          </button>
          <button type="button" onClick={() => goCategory('Slides')}>
            Slides
          </button>
        </nav>

        <nav aria-label="Help">
          <b>Help</b>
          <button type="button" onClick={() => onOpenInfo('shipping')}>
            Shipping
          </button>
          <button type="button" onClick={() => onOpenInfo('returns')}>
            Returns
          </button>
          <button type="button" onClick={() => onOpenInfo('size')}>
            Size guide
          </button>
          <button type="button" onClick={() => onOpenAccount('track')}>
            Track order
          </button>
        </nav>

        <nav aria-label="Follow">
          <b>Follow</b>
          <button type="button" onClick={() => onOpenInfo('contact')}>
            Contact studio
          </button>
          <a href="#lookbook">Lookbook</a>
          <a href="#reviews">Reviews</a>
        </nav>
      </div>

      <p className="foot-mark" aria-hidden="true">
        TREAD LAB
      </p>
      <p className="foot-small">© 2026 Tread Lab · Made in small runs</p>
    </footer>
  );
}

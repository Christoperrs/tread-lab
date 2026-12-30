import React, { useEffect } from 'react';

const CONTENT = {
  shipping: {
    title: 'Shipping & Delivery',
    body: (
      <div className="info-copy">
        <h3>Free express shipping over $200</h3>
        <p>
          Orders below $200 ship flat-rate for $12. Every small-run pair is packed double-boxed from our studio within 24 hours of drop day.
        </p>
        <h3>Estimated transit</h3>
        <p>Domestic &amp; metro couriers: 1–3 business days. International express: 4–7 business days with tracking.</p>
      </div>
    ),
  },
  returns: {
    title: 'Returns & Exchanges',
    body: (
      <div className="info-copy">
        <h3>14-day unworn exchange window</h3>
        <p>
          Try your pair indoors on a clean surface. If the size isn't right, swap for another available EU size or cancel any processing order directly inside your Account modal to restore stock immediately.
        </p>
      </div>
    ),
  },
  size: {
    title: 'EU Footwear Size Guide',
    body: (
      <table className="size-guide-table">
        <thead>
          <tr>
            <th>EU</th>
            <th>US Men</th>
            <th>UK</th>
            <th>Foot length (cm)</th>
          </tr>
        </thead>
        <tbody>
          <tr><td>40</td><td>7</td><td>6</td><td>25.0 cm</td></tr>
          <tr><td>41</td><td>8</td><td>7</td><td>25.8 cm</td></tr>
          <tr><td>42</td><td>8.5–9</td><td>7.5–8</td><td>26.5 cm</td></tr>
          <tr><td>43</td><td>9.5</td><td>8.5</td><td>27.3 cm</td></tr>
          <tr><td>44</td><td>10.5</td><td>9.5</td><td>28.0 cm</td></tr>
        </tbody>
      </table>
    ),
  },
  contact: {
    title: 'Contact Studio',
    body: (
      <div className="info-copy">
        <h3>Tread Lab Studio</h3>
        <p>Email: studio@treadlab.store</p>
        <p>Hours: Mon–Fri, 10:00–18:00 (Drop launches every Friday at 18:00)</p>
        <p>Promo codes active for Drop 42: <b>OFFDAY20</b> (20% off $100+) and <b>FIRSTDROP</b> ($15 off $75+).</p>
      </div>
    ),
  },
};

export default function InfoModal({ topic, onClose }) {
  useEffect(() => {
    if (!topic) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [topic, onClose]);

  if (!topic || !CONTENT[topic]) return null;
  const info = CONTENT[topic];

  return (
    <div className="sheet-box" role="dialog" aria-modal="true" aria-label={info.title}>
      <div className="sheet-veil" onClick={onClose} />
      <div className="sheet">
        <div className="sheet-head">
          <h2>{info.title}</h2>
          <button type="button" className="sheet-close" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="sheet-body">{info.body}</div>
      </div>
    </div>
  );
}

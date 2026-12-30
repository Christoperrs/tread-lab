import { hashPassword } from './auth.js';
import { withTransaction } from './db.js';

export const EU_SIZES = ['40', '41', '42', '43', '44'];

const PRODUCTS_SEED = [
  {
    slug: 'apex-runner',
    drop_index: '01',
    name: 'Apex Runner',
    category: 'Runners',
    price: 128,
    tint: '#e8642a',
    badge: 'New this week',
    blurb:
      'Brushed suede overlays over open-weave breathable mesh with dual-density EVA cushioning. Garment-toned panels and a gum-tipped outsole built to eat concrete all day.',
    rating: 4.9,
    review_count: 214,
    is_featured_hero: 0,
    is_featured_try: 1,
    sort_order: 1,
    variants: [
      {
        slug: 'runner-chalk',
        color_name: 'Chalk',
        color_hex: '#f3f1ec',
        try_bg_hex: '#f1eee8',
        image_url: '/images/shoes/runner-chalk.jpg',
        stock: { '40': 8, '41': 12, '42': 14, '43': 9, '44': 6 },
      },
      {
        slug: 'runner-tomato',
        color_name: 'Tomato',
        color_hex: '#c9302c',
        try_bg_hex: '#f2e5e1',
        image_url: '/images/shoes/runner-tomato.jpg',
        stock: { '40': 5, '41': 7, '42': 10, '43': 6, '44': 2 },
      },
      {
        slug: 'runner-sky',
        color_name: 'Sky',
        color_hex: '#8fc1e8',
        try_bg_hex: '#e6eff5',
        image_url: '/images/shoes/runner-sky.jpg',
        stock: { '40': 6, '41': 9, '42': 11, '43': 7, '44': 4 },
      },
    ],
  },
  {
    slug: 'court-low-88',
    drop_index: '02',
    name: 'Court Low 88',
    category: 'Court',
    price: 148,
    tint: '#f2a17e',
    badge: 'New this week',
    blurb:
      'Full-grain tumbled leather stitched to a vintage cream rubber cupsole. Low profile, padded collar, and zero break-in time — our cleanest everyday court silhouette.',
    rating: 4.8,
    review_count: 187,
    is_featured_hero: 1,
    is_featured_try: 0,
    sort_order: 2,
    variants: [
      {
        slug: 'court-cobalt',
        color_name: 'Cobalt',
        color_hex: '#1d3fae',
        try_bg_hex: '#eef0f6',
        image_url: '/images/shoes/court-cobalt.jpg',
        stock: { '40': 7, '41': 10, '42': 13, '43': 8, '44': 5 },
      },
      {
        slug: 'court-sky',
        color_name: 'Sky',
        color_hex: '#7db7ea',
        try_bg_hex: '#e6eff5',
        image_url: '/images/shoes/court-sky.jpg',
        stock: { '40': 6, '41': 8, '42': 9, '43': 3, '44': 4 },
      },
    ],
  },
  {
    slug: 'cloud-slide',
    drop_index: '03',
    name: 'Cloud Slide',
    category: 'Slides',
    price: 78,
    tint: '#efa82a',
    badge: 'Small run',
    blurb:
      'Single-pour bio-EVA recovery mule with a contoured footbed and sculpted heel rocker. Slip into it post-run, on errands, or straight out the door.',
    rating: 4.6,
    review_count: 142,
    is_featured_hero: 0,
    is_featured_try: 0,
    sort_order: 3,
    variants: [
      {
        slug: 'slide-bone',
        color_name: 'Bone',
        color_hex: '#e6dfd1',
        try_bg_hex: '#f3f0e9',
        image_url: '/images/shoes/slide-bone.jpg',
        stock: { '40': 10, '41': 14, '42': 15, '43': 11, '44': 8 },
      },
    ],
  },
  {
    slug: 'ridge-trail',
    drop_index: '04',
    name: 'Ridge Trail',
    category: 'Trail',
    price: 168,
    tint: '#7cb9e2',
    badge: 'Limited run',
    blurb:
      'Water-repellent ripstop nylon reinforced with oat suede mudguards and a high-grip lugged outsole. Built for gravel trails, wet sidewalks, and weekend escapes.',
    rating: 4.7,
    review_count: 119,
    is_featured_hero: 0,
    is_featured_try: 0,
    sort_order: 4,
    variants: [
      {
        slug: 'trail-cream',
        color_name: 'Cream',
        color_hex: '#ede7db',
        try_bg_hex: '#e8eff4',
        image_url: '/images/shoes/trail-cream.jpg',
        stock: { '40': 4, '41': 8, '42': 10, '43': 6, '44': 3 },
      },
    ],
  },
  {
    slug: 'tempo-trainer',
    drop_index: '05',
    name: 'Tempo Trainer',
    category: 'Runners',
    price: 136,
    tint: '#f19a68',
    badge: 'New this week',
    blurb:
      'Featherweight engineered knit upper paired with a responsive sculpted foam midsole. Sock-like collar locks the heel while keeping long city walks effortless.',
    rating: 4.5,
    review_count: 98,
    is_featured_hero: 0,
    is_featured_try: 0,
    sort_order: 5,
    variants: [
      {
        slug: 'trainer-ink',
        color_name: 'Ink',
        color_hex: '#1a1a1d',
        try_bg_hex: '#f2ece8',
        image_url: '/images/shoes/trainer-ink.jpg',
        stock: { '40': 6, '41': 9, '42': 12, '43': 8, '44': 5 },
      },
    ],
  },
  {
    slug: 'varsity-high',
    drop_index: '06',
    name: 'Varsity High',
    category: 'Court',
    price: 190,
    tint: '#bb93d8',
    badge: 'Collector pair',
    blurb:
      'An 80s hardwood high-top cut from brushed sand suede and cream calfskin with perforated toe box and high-traction herringbone tread. Numbered inside the tongue.',
    rating: 4.8,
    review_count: 104,
    is_featured_hero: 0,
    is_featured_try: 0,
    sort_order: 6,
    variants: [
      {
        slug: 'high-sand',
        color_name: 'Sand',
        color_hex: '#cdb99c',
        try_bg_hex: '#f0ebf4',
        image_url: '/images/shoes/high-sand.jpg',
        stock: { '40': 3, '41': 6, '42': 7, '43': 5, '44': 2 },
      },
    ],
  },
  {
    slug: 'knit-slip',
    drop_index: '07',
    name: 'Knit Slip',
    category: 'Slides',
    price: 118,
    tint: '#ef8a4a',
    badge: 'Small run',
    blurb:
      'Ribbed stretch-knit upper with zero laces, reinforced heel pull tab, and low-profile bone rubber cupsole. Packs flat for travel and breathes like a sandal.',
    rating: 4.7,
    review_count: 60,
    is_featured_hero: 0,
    is_featured_try: 0,
    sort_order: 7,
    variants: [
      {
        slug: 'knit-ink',
        color_name: 'Ink',
        color_hex: '#232428',
        try_bg_hex: '#f4ede7',
        image_url: '/images/shoes/knit-ink.jpg',
        stock: { '40': 5, '41': 9, '42': 10, '43': 7, '44': 4 },
      },
    ],
  },
];

const LOOKBOOK_SEED = [
  {
    code: 'n1',
    layout_class: 'portrait',
    time_label: '09:00',
    title: 'Coffee run',
    caption: 'Apex Runner, Chalk',
    image_url: '/images/lookbook/lb-coffee.jpg',
    dot_left: 44,
    dot_top: 68,
    variant_slug: 'runner-chalk',
    sort_order: 1,
  },
  {
    code: 'n2',
    layout_class: 'tall',
    time_label: '11:30',
    title: 'Up on the roof',
    caption: 'Court Low 88, Cobalt',
    image_url: '/images/lookbook/lb-rooftop.jpg',
    dot_left: 50,
    dot_top: 56,
    variant_slug: 'court-cobalt',
    sort_order: 2,
  },
  {
    code: 'n3',
    layout_class: 'wide',
    time_label: '14:00',
    title: 'Pick-up game',
    caption: 'Tempo Trainer, Ink',
    image_url: '/images/lookbook/lb-court.jpg',
    dot_left: 50,
    dot_top: 54,
    variant_slug: 'trainer-ink',
    sort_order: 3,
  },
  {
    code: 'n4',
    layout_class: 'portrait',
    time_label: '16:30',
    title: 'The bowl',
    caption: 'Ridge Trail, Cream',
    image_url: '/images/lookbook/lb-skate.jpg',
    dot_left: 50,
    dot_top: 56,
    variant_slug: 'trail-cream',
    sort_order: 4,
  },
  {
    code: 'n5',
    layout_class: 'portrait',
    time_label: '18:00',
    title: 'Snack run',
    caption: 'Varsity High, Sand',
    image_url: '/images/lookbook/lb-bodega.jpg',
    dot_left: 50,
    dot_top: 54,
    variant_slug: 'high-sand',
    sort_order: 5,
  },
  {
    code: 'n6',
    layout_class: 'wide',
    time_label: '20:15',
    title: 'Last light',
    caption: 'Cloud Slide, Bone',
    image_url: '/images/lookbook/lb-pier.jpg',
    dot_left: 50,
    dot_top: 54,
    variant_slug: 'slide-bone',
    sort_order: 6,
  },
];

const REVIEWS_SEED = [
  {
    product_slug: 'apex-runner',
    author_name: 'Maya R.',
    location: 'London',
    rating: 5,
    quote:
      '“The suede on the Apex Runner is unreal. Logged 40 km across pavements and they still look crisp, just better broken in.”',
  },
  {
    product_slug: 'court-low-88',
    author_name: 'Theo K.',
    location: 'Berlin',
    rating: 5,
    quote:
      '“Finally a court shoe that needs zero break-in. I bought the cobalt pair, then came straight back for the sky.”',
  },
  {
    product_slug: 'varsity-high',
    author_name: 'Jun P.',
    location: 'Seoul',
    rating: 5,
    quote:
      '“Got stopped three times the first day I wore the Varsity High. The sand suede hits different in person.”',
  },
  {
    product_slug: 'ridge-trail',
    author_name: 'Sam O.',
    location: 'Lagos',
    rating: 4,
    quote:
      '“Like walking on clouds with serious grip. Go true to size if you like thick crew socks.”',
  },
];

const PROMOS_SEED = [
  {
    code: 'OFFDAY20',
    discount_type: 'percent',
    discount_value: 20,
    min_subtotal: 100,
    max_uses: 100,
    used_count: 1,
    description: '20% off orders over $100',
  },
  {
    code: 'FIRSTDROP',
    discount_type: 'fixed',
    discount_value: 15,
    min_subtotal: 75,
    max_uses: 100,
    used_count: 0,
    description: '$15 off your first drop order over $75',
  },
];

const FLASH_SALES_SEED = [
  {
    product_slug: 'apex-runner',
    title: 'Weekend Heat Flash',
    discount_percent: 25,
    quota: 20,
    claimed: 13,
    duration_hours: 18,
  },
  {
    product_slug: 'court-low-88',
    title: 'Court Vault Flash',
    discount_percent: 20,
    quota: 15,
    claimed: 9,
    duration_hours: 18,
  },
  {
    product_slug: 'varsity-high',
    title: 'Collector Pair Flash',
    discount_percent: 25,
    quota: 10,
    claimed: 7,
    duration_hours: 18,
  },
];

export function seedFlashSalesIfEmpty(db) {
  const existingFlash = db.prepare('SELECT COUNT(*) AS cnt FROM flash_sales').get().cnt;
  if (existingFlash > 0) return false;

  const now = Date.now();
  const startsAt = new Date(now - 60 * 60 * 1000).toISOString();
  const findProd = db.prepare('SELECT id, price FROM products WHERE slug = ?');
  const insertFlash = db.prepare(`
    INSERT INTO flash_sales (product_id, title, discount_percent, flash_price, quota, claimed, starts_at, ends_at, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  for (const fs of FLASH_SALES_SEED) {
    const prod = findProd.get(fs.product_slug);
    if (!prod) continue;
    const flashPrice = Number((Number(prod.price) * (1 - fs.discount_percent / 100)).toFixed(2));
    const endsAt = new Date(now + fs.duration_hours * 60 * 60 * 1000).toISOString();
    insertFlash.run(prod.id, fs.title, fs.discount_percent, flashPrice, fs.quota, fs.claimed, startsAt, endsAt);
  }
  return true;
}

export function seedDatabase(db) {
  const existingProducts = db.prepare('SELECT COUNT(*) AS cnt FROM products').get().cnt;
  if (existingProducts > 0) {
    // Ensure existing upgraded DBs get default flash sales & promo max_uses
    const flashSeeded = seedFlashSalesIfEmpty(db);
    db.prepare('UPDATE promo_codes SET max_uses = 100 WHERE max_uses IS NULL').run();
    db.prepare("UPDATE promo_codes SET used_count = 1 WHERE UPPER(code) = 'OFFDAY20' AND used_count = 0").run();
    return { seeded: false, flashSeeded };
  }

  withTransaction(db, () => {
    const insertProduct = db.prepare(`
      INSERT INTO products (slug, drop_index, name, category, price, tint, badge, blurb, rating, review_count, is_featured_hero, is_featured_try, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertVariant = db.prepare(`
      INSERT INTO product_variants (product_id, slug, color_name, color_hex, try_bg_hex, image_url, show_in_grid, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?)
    `);
    const insertSize = db.prepare(`
      INSERT INTO variant_sizes (variant_id, size_label, stock)
      VALUES (?, ?, ?)
    `);

    const productIdBySlug = new Map();
    const variantIdBySlug = new Map();

    for (const prod of PRODUCTS_SEED) {
      const pRes = insertProduct.run(
        prod.slug,
        prod.drop_index,
        prod.name,
        prod.category,
        prod.price,
        prod.tint,
        prod.badge,
        prod.blurb,
        prod.rating,
        prod.review_count,
        prod.is_featured_hero,
        prod.is_featured_try,
        prod.sort_order
      );
      const productId = Number(pRes.lastInsertRowid);
      productIdBySlug.set(prod.slug, productId);

      prod.variants.forEach((variant, vIdx) => {
        const vRes = insertVariant.run(
          productId,
          variant.slug,
          variant.color_name,
          variant.color_hex,
          variant.try_bg_hex,
          variant.image_url,
          vIdx + 1
        );
        const variantId = Number(vRes.lastInsertRowid);
        variantIdBySlug.set(variant.slug, variantId);

        for (const sz of EU_SIZES) {
          insertSize.run(variantId, sz, variant.stock[sz] ?? 8);
        }
      });
    }

    const insertLookbook = db.prepare(`
      INSERT INTO lookbook_spots (code, layout_class, time_label, title, caption, image_url, dot_left, dot_top, variant_id, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const spot of LOOKBOOK_SEED) {
      insertLookbook.run(
        spot.code,
        spot.layout_class,
        spot.time_label,
        spot.title,
        spot.caption,
        spot.image_url,
        spot.dot_left,
        spot.dot_top,
        variantIdBySlug.get(spot.variant_slug),
        spot.sort_order
      );
    }

    const insertPromo = db.prepare(`
      INSERT INTO promo_codes (code, discount_type, discount_value, min_subtotal, max_uses, used_count, description, active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1, datetime('now'))
    `);
    for (const promo of PROMOS_SEED) {
      insertPromo.run(
        promo.code,
        promo.discount_type,
        promo.discount_value,
        promo.min_subtotal,
        promo.max_uses ?? null,
        promo.used_count ?? 0,
        promo.description
      );
    }

    const insertUser = db.prepare(`
      INSERT INTO users (full_name, email, password_hash, role, phone, default_address)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    insertUser.run(
      'Tread Lab Admin',
      'admin@treadlab.store',
      hashPassword('Admin123!'),
      'admin',
      '+62 811 2233 4455',
      'Jl. Senopati No. 42, Jakarta Selatan'
    );
    const customerRes = insertUser.run(
      'Maya Rahman',
      'maya@treadlab.store',
      hashPassword('Customer123!'),
      'customer',
      '+44 7700 900123',
      '14 Redchurch Street, Shoreditch, London'
    );
    const mayaId = Number(customerRes.lastInsertRowid);

    const insertReview = db.prepare(`
      INSERT INTO reviews (product_id, user_id, author_name, location, rating, quote)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const rev of REVIEWS_SEED) {
      insertReview.run(
        productIdBySlug.get(rev.product_slug),
        rev.author_name === 'Maya R.' ? mayaId : null,
        rev.author_name,
        rev.location,
        rev.rating,
        rev.quote
      );
    }

    // Seed one completed order for Maya so Order History & Admin dashboard start populated
    const courtVariantId = variantIdBySlug.get('court-cobalt');
    const courtProdId = productIdBySlug.get('court-low-88');
    const runnerVariantId = variantIdBySlug.get('runner-chalk');
    const runnerProdId = productIdBySlug.get('apex-runner');

    const orderRes = db
      .prepare(
        `INSERT INTO orders (
          order_number, user_id, customer_name, customer_email, customer_phone,
          shipping_address, city, postal_code, payment_method, promo_code,
          subtotal, discount, shipping_cost, total, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', '-3 days'))`
      )
      .run(
        'TL-2026-1001',
        mayaId,
        'Maya Rahman',
        'maya@treadlab.store',
        '+44 7700 900123',
        '14 Redchurch Street, Shoreditch',
        'London',
        'E2 7DP',
        'card',
        'OFFDAY20',
        276,
        55.2,
        0,
        220.8,
        'delivered'
      );
    const orderId = Number(orderRes.lastInsertRowid);

    const insertOrderItem = db.prepare(`
      INSERT INTO order_items (order_id, product_id, variant_id, product_name, color_name, size_label, image_url, unit_price, quantity, line_total)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertOrderItem.run(
      orderId,
      runnerProdId,
      runnerVariantId,
      'Apex Runner',
      'Chalk',
      '41',
      '/images/shoes/runner-chalk.jpg',
      128,
      1,
      128
    );
    insertOrderItem.run(
      orderId,
      courtProdId,
      courtVariantId,
      'Court Low 88',
      'Cobalt',
      '41',
      '/images/shoes/court-cobalt.jpg',
      148,
      1,
      148
    );

    db.prepare(`INSERT INTO waitlist_subscribers (email) VALUES (?)`).run('early@treadlab.store');
    seedFlashSalesIfEmpty(db);
  });

  return { seeded: true };
}

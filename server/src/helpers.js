export const FREE_SHIPPING_THRESHOLD = 200;
export const STANDARD_SHIPPING_COST = 12;

export function getNextFriday6pmIso() {
  const now = new Date();
  const target = new Date(now);
  const day = now.getDay(); // 0=Sun..5=Fri..6=Sat
  let diff = (5 - day + 7) % 7;
  target.setHours(18, 0, 0, 0);
  if (diff === 0 && target.getTime() <= now.getTime()) {
    diff = 7;
  }
  target.setDate(now.getDate() + diff);
  return target.toISOString();
}

export function isFlashSaleCurrentlyActive(row, nowMs = Date.now()) {
  if (!row || !row.active) return false;
  const starts = new Date(row.starts_at).getTime();
  const ends = new Date(row.ends_at).getTime();
  if (Number.isFinite(starts) && nowMs < starts) return false;
  if (Number.isFinite(ends) && nowMs >= ends) return false;
  if (row.claimed >= row.quota) return false;
  return true;
}

export function getActiveFlashSalesMap(db) {
  const nowMs = Date.now();
  const rows = db
    .prepare('SELECT * FROM flash_sales WHERE active = 1 ORDER BY id DESC')
    .all();
  const map = new Map();
  for (const r of rows) {
    if (!isFlashSaleCurrentlyActive(r, nowMs)) continue;
    if (!map.has(r.product_id)) {
      map.set(r.product_id, {
        id: r.id,
        productId: r.product_id,
        title: r.title,
        discountPercent: r.discount_percent,
        flashPrice: Number(r.flash_price),
        quota: r.quota,
        claimed: r.claimed,
        remaining: Math.max(0, r.quota - r.claimed),
        startsAt: r.starts_at,
        endsAt: r.ends_at,
        active: Boolean(r.active),
      });
    }
  }
  return map;
}

export function hydrateFlashSales(db, { includeInactive = false } = {}) {
  const nowMs = Date.now();
  const where = includeInactive ? '' : 'WHERE fs.active = 1';
  const rows = db
    .prepare(
      `SELECT fs.*, p.name AS product_name, p.slug AS product_slug, p.category,
              p.price AS original_price, p.tint,
              (SELECT id FROM product_variants pv WHERE pv.product_id = p.id ORDER BY pv.sort_order ASC LIMIT 1) AS primary_variant_id,
              (SELECT color_name FROM product_variants pv WHERE pv.product_id = p.id ORDER BY pv.sort_order ASC LIMIT 1) AS primary_color_name,
              (SELECT image_url FROM product_variants pv WHERE pv.product_id = p.id ORDER BY pv.sort_order ASC LIMIT 1) AS primary_image_url
       FROM flash_sales fs
       JOIN products p ON p.id = fs.product_id
       ${where}
       ORDER BY fs.id DESC`
    )
    .all();

  const getSizes = db.prepare('SELECT id, size_label, stock FROM variant_sizes WHERE variant_id = ? ORDER BY size_label ASC');

  const mapped = rows.map((r) => {
    const isLive = isFlashSaleCurrentlyActive(r, nowMs);
    const isExpired = new Date(r.ends_at).getTime() <= nowMs;
    return {
      id: r.id,
      productId: r.product_id,
      productName: r.product_name,
      productSlug: r.product_slug,
      category: r.category,
      tint: r.tint,
      title: r.title,
      discountPercent: r.discount_percent,
      originalPrice: Number(r.original_price),
      flashPrice: Number(r.flash_price),
      quota: r.quota,
      claimed: r.claimed,
      remaining: Math.max(0, r.quota - r.claimed),
      startsAt: r.starts_at,
      endsAt: r.ends_at,
      active: Boolean(r.active),
      isLive,
      isExpired,
      primaryVariantId: r.primary_variant_id,
      primaryColorName: r.primary_color_name,
      primaryImageUrl: r.primary_image_url,
      sizes: r.primary_variant_id
        ? getSizes.all(r.primary_variant_id).map((s) => ({
            id: s.id,
            sizeLabel: s.size_label,
            stock: s.stock,
          }))
        : [],
    };
  });

  return includeInactive ? mapped : mapped.filter((x) => x.isLive);
}

export function hydrateActivePromos(db) {
  const nowMs = Date.now();
  return db
    .prepare('SELECT * FROM promo_codes WHERE active = 1 ORDER BY id ASC')
    .all()
    .filter((p) => {
      if (p.expires_at && new Date(p.expires_at).getTime() <= nowMs) return false;
      if (p.max_uses != null && p.used_count >= p.max_uses) return false;
      return true;
    })
    .map((p) => ({
      code: p.code,
      discountType: p.discount_type,
      discountValue: Number(p.discount_value),
      minSubtotal: Number(p.min_subtotal),
      description: p.description,
    }));
}

export function hydrateProducts(db, filter = {}) {
  const conditions = [];
  const params = [];

  if (filter.category && filter.category !== 'All') {
    conditions.push('category = ?');
    params.push(filter.category);
  }
  if (filter.q && filter.q.trim()) {
    const q = `%${filter.q.trim()}%`;
    conditions.push('(name LIKE ? OR blurb LIKE ? OR category LIKE ?)');
    params.push(q, q, q);
  }
  if (filter.slug) {
    conditions.push('slug = ?');
    params.push(filter.slug);
  }

  let orderBy = 'ORDER BY sort_order ASC, id ASC';
  if (filter.sort === 'price_asc') orderBy = 'ORDER BY price ASC, sort_order ASC';
  else if (filter.sort === 'price_desc') orderBy = 'ORDER BY price DESC, sort_order ASC';
  else if (filter.sort === 'rating') orderBy = 'ORDER BY rating DESC, review_count DESC';

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const products = db.prepare(`SELECT * FROM products ${where} ${orderBy}`).all(...params);
  if (products.length === 0) return [];

  const variants = db
    .prepare('SELECT * FROM product_variants ORDER BY sort_order ASC, id ASC')
    .all();
  const sizes = db.prepare('SELECT * FROM variant_sizes ORDER BY size_label ASC').all();
  const flashMap = getActiveFlashSalesMap(db);

  const sizesByVariant = new Map();
  for (const s of sizes) {
    if (!sizesByVariant.has(s.variant_id)) sizesByVariant.set(s.variant_id, []);
    sizesByVariant.get(s.variant_id).push({
      id: s.id,
      sizeLabel: s.size_label,
      stock: s.stock,
    });
  }

  const variantsByProduct = new Map();
  for (const v of variants) {
    if (!variantsByProduct.has(v.product_id)) variantsByProduct.set(v.product_id, []);
    variantsByProduct.get(v.product_id).push({
      id: v.id,
      productId: v.product_id,
      slug: v.slug,
      colorName: v.color_name,
      colorHex: v.color_hex,
      tryBgHex: v.try_bg_hex,
      imageUrl: v.image_url,
      showInGrid: Boolean(v.show_in_grid),
      sortOrder: v.sort_order,
      sizes: sizesByVariant.get(v.id) || [],
    });
  }

  return products.map((p) => {
    const flash = flashMap.get(p.id) || null;
    const originalPrice = Number(p.price);
    const effectivePrice = flash ? flash.flashPrice : originalPrice;
    return {
      id: p.id,
      slug: p.slug,
      dropIndex: p.drop_index,
      name: p.name,
      category: p.category,
      originalPrice,
      price: effectivePrice,
      flashSale: flash,
      tint: p.tint,
      badge: p.badge,
      blurb: p.blurb,
      rating: Number(Number(p.rating).toFixed(1)),
      reviewCount: p.review_count,
      isFeaturedHero: Boolean(p.is_featured_hero),
      isFeaturedTry: Boolean(p.is_featured_try),
      sortOrder: p.sort_order,
      variants: variantsByProduct.get(p.id) || [],
    };
  });
}

export function hydrateLookbook(db) {
  const flashMap = getActiveFlashSalesMap(db);
  return db
    .prepare(
      `SELECT l.*, v.slug AS variant_slug, v.color_name, v.image_url AS variant_image,
              p.id AS product_id, p.slug AS product_slug, p.name AS product_name, p.price, p.tint
       FROM lookbook_spots l
       JOIN product_variants v ON v.id = l.variant_id
       JOIN products p ON p.id = v.product_id
       ORDER BY l.sort_order ASC, l.id ASC`
    )
    .all()
    .map((row) => {
      const flash = flashMap.get(row.product_id) || null;
      return {
        id: row.id,
        code: row.code,
        layoutClass: row.layout_class,
        timeLabel: row.time_label,
        title: row.title,
        caption: row.caption,
        imageUrl: row.image_url,
        dotLeft: row.dot_left,
        dotTop: row.dot_top,
        variantId: row.variant_id,
        variantSlug: row.variant_slug,
        colorName: row.color_name,
        variantImage: row.variant_image,
        productId: row.product_id,
        productSlug: row.product_slug,
        productName: row.product_name,
        originalPrice: Number(row.price),
        price: flash ? flash.flashPrice : Number(row.price),
        tint: row.tint,
      };
    });
}

export function hydrateReviews(db, productId = null) {
  const query = productId
    ? `SELECT r.*, p.name AS product_name, p.slug AS product_slug, p.tint,
              (SELECT image_url FROM product_variants pv WHERE pv.product_id = p.id ORDER BY pv.sort_order ASC LIMIT 1) AS product_image
       FROM reviews r
       JOIN products p ON p.id = r.product_id
       WHERE r.product_id = ?
       ORDER BY r.id DESC`
    : `SELECT r.*, p.name AS product_name, p.slug AS product_slug, p.tint,
              (SELECT image_url FROM product_variants pv WHERE pv.product_id = p.id ORDER BY pv.sort_order ASC LIMIT 1) AS product_image
       FROM reviews r
       JOIN products p ON p.id = r.product_id
       ORDER BY r.id DESC`;

  const rows = productId ? db.prepare(query).all(productId) : db.prepare(query).all();
  return rows.map((r) => ({
    id: r.id,
    productId: r.product_id,
    productName: r.product_name,
    productSlug: r.product_slug,
    productImage: r.product_image,
    tint: r.tint,
    authorName: r.author_name,
    location: r.location,
    rating: r.rating,
    quote: r.quote,
    createdAt: r.created_at,
  }));
}

export function getOrCreateCart(db, { userId, sessionId }) {
  if (userId) {
    let cart = db.prepare('SELECT * FROM carts WHERE user_id = ?').get(userId);
    if (!cart) {
      const res = db.prepare('INSERT INTO carts (user_id) VALUES (?)').run(userId);
      cart = db.prepare('SELECT * FROM carts WHERE id = ?').get(Number(res.lastInsertRowid));
    }
    return cart;
  }
  let cart = db.prepare('SELECT * FROM carts WHERE session_id = ?').get(sessionId);
  if (!cart) {
    const res = db.prepare('INSERT INTO carts (session_id) VALUES (?)').run(sessionId);
    cart = db.prepare('SELECT * FROM carts WHERE id = ?').get(Number(res.lastInsertRowid));
  }
  return cart;
}

export function hydrateCart(db, cartId) {
  const flashMap = getActiveFlashSalesMap(db);
  const rows = db
    .prepare(
      `SELECT ci.id, ci.variant_id, ci.size_label, ci.quantity,
              v.color_name, v.image_url, v.slug AS variant_slug,
              p.id AS product_id, p.slug AS product_slug, p.name AS product_name,
              p.price, p.tint, p.category,
              COALESCE(vs.stock, 0) AS stock
       FROM cart_items ci
       JOIN product_variants v ON v.id = ci.variant_id
       JOIN products p ON p.id = v.product_id
       LEFT JOIN variant_sizes vs ON vs.variant_id = ci.variant_id AND vs.size_label = ci.size_label
       WHERE ci.cart_id = ?
       ORDER BY ci.id ASC`
    )
    .all(cartId);

  let subtotal = 0;
  let flashSavings = 0;
  let itemCount = 0;
  const items = rows.map((r) => {
    const flash = flashMap.get(r.product_id) || null;
    const originalUnitPrice = Number(r.price);
    const unitPrice = flash ? flash.flashPrice : originalUnitPrice;
    const lineTotal = Number((unitPrice * r.quantity).toFixed(2));
    const lineSavings = Number(((originalUnitPrice - unitPrice) * r.quantity).toFixed(2));
    subtotal += lineTotal;
    flashSavings += lineSavings;
    itemCount += r.quantity;
    return {
      id: r.id,
      variantId: r.variant_id,
      variantSlug: r.variant_slug,
      productId: r.product_id,
      productSlug: r.product_slug,
      productName: r.product_name,
      category: r.category,
      colorName: r.color_name,
      sizeLabel: r.size_label,
      imageUrl: r.image_url,
      tint: r.tint,
      originalUnitPrice,
      unitPrice,
      flashSaleId: flash ? flash.id : null,
      flashDiscountPercent: flash ? flash.discountPercent : 0,
      flashRemaining: flash ? flash.remaining : null,
      quantity: r.quantity,
      stock: r.stock,
      lineTotal,
    };
  });

  subtotal = Number(subtotal.toFixed(2));
  flashSavings = Number(flashSavings.toFixed(2));
  const remainingForFreeShipping = Number(
    Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal).toFixed(2)
  );
  const shippingCost = subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_COST;

  return {
    items,
    itemCount,
    subtotal,
    flashSavings,
    shippingCost,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    remainingForFreeShipping,
    freeShippingProgress: Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100)),
  };
}

export function mergeGuestCartIntoUserCart(db, sessionId, userId) {
  if (!sessionId || !userId) return;
  const guestCart = db.prepare('SELECT * FROM carts WHERE session_id = ?').get(sessionId);
  if (!guestCart) return;

  const userCart = getOrCreateCart(db, { userId, sessionId: null });
  const guestItems = db.prepare('SELECT * FROM cart_items WHERE cart_id = ?').all(guestCart.id);

  for (const item of guestItems) {
    const sizeRow = db
      .prepare('SELECT stock FROM variant_sizes WHERE variant_id = ? AND size_label = ?')
      .get(item.variant_id, item.size_label);
    const maxStock = sizeRow ? sizeRow.stock : 0;
    if (maxStock <= 0) continue;

    const existing = db
      .prepare('SELECT * FROM cart_items WHERE cart_id = ? AND variant_id = ? AND size_label = ?')
      .get(userCart.id, item.variant_id, item.size_label);

    if (existing) {
      const mergedQty = Math.min(maxStock, existing.quantity + item.quantity);
      db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(mergedQty, existing.id);
    } else {
      db.prepare(
        'INSERT INTO cart_items (cart_id, variant_id, size_label, quantity) VALUES (?, ?, ?, ?)'
      ).run(userCart.id, item.variant_id, item.size_label, Math.min(maxStock, item.quantity));
    }
  }

  db.prepare('DELETE FROM carts WHERE id = ?').run(guestCart.id);
}

export function evaluatePromo(db, rawCode, subtotal) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return { valid: false, error: 'Please enter a promo code.' };

  const promo = db
    .prepare('SELECT * FROM promo_codes WHERE UPPER(code) = ? AND active = 1')
    .get(code);

  if (!promo) {
    return { valid: false, error: `Promo code "${code}" is invalid or inactive.`, status: 404 };
  }

  if (promo.expires_at && new Date(promo.expires_at).getTime() <= Date.now()) {
    return { valid: false, error: `Promo code "${promo.code}" has expired.`, status: 400 };
  }

  if (promo.max_uses != null && promo.used_count >= promo.max_uses) {
    return { valid: false, error: `Promo code "${promo.code}" has reached its usage limit.`, status: 400 };
  }

  if (subtotal < Number(promo.min_subtotal)) {
    return {
      valid: false,
      error: `Promo code ${promo.code} requires a minimum subtotal of $${promo.min_subtotal}.`,
      status: 400,
    };
  }

  let discount = 0;
  if (promo.discount_type === 'percent') {
    discount = subtotal * (Number(promo.discount_value) / 100);
  } else {
    discount = Number(promo.discount_value);
  }
  discount = Number(Math.min(subtotal, discount).toFixed(2));

  return {
    valid: true,
    code: promo.code,
    discountType: promo.discount_type,
    discountValue: Number(promo.discount_value),
    description: promo.description,
    discount,
  };
}

export function hydrateOrders(db, whereClause = '', params = []) {
  const orders = db
    .prepare(`SELECT * FROM orders ${whereClause} ORDER BY id DESC`)
    .all(...params);
  if (orders.length === 0) return [];

  const getItems = db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC');
  return orders.map((o) => ({
    id: o.id,
    orderNumber: o.order_number,
    userId: o.user_id,
    customerName: o.customer_name,
    customerEmail: o.customer_email,
    customerPhone: o.customer_phone,
    shippingAddress: o.shipping_address,
    city: o.city,
    postalCode: o.postal_code,
    paymentMethod: o.payment_method,
    promoCode: o.promo_code,
    subtotal: Number(o.subtotal),
    discount: Number(o.discount),
    shippingCost: Number(o.shipping_cost),
    total: Number(o.total),
    status: o.status,
    createdAt: o.created_at,
    items: getItems.all(o.id).map((it) => ({
      id: it.id,
      productId: it.product_id,
      variantId: it.variant_id,
      flashSaleId: it.flash_sale_id || null,
      productName: it.product_name,
      colorName: it.color_name,
      sizeLabel: it.size_label,
      imageUrl: it.image_url,
      unitPrice: Number(it.unit_price),
      quantity: it.quantity,
      lineTotal: Number(it.line_total),
    })),
  }));
}

export function restoreOrderStock(db, orderId) {
  const order = db.prepare('SELECT promo_code FROM orders WHERE id = ?').get(orderId);
  const items = db
    .prepare('SELECT variant_id, size_label, quantity, flash_sale_id FROM order_items WHERE order_id = ?')
    .all(orderId);
  const incStock = db.prepare(
    'UPDATE variant_sizes SET stock = stock + ? WHERE variant_id = ? AND size_label = ?'
  );
  const decFlash = db.prepare(
    'UPDATE flash_sales SET claimed = MAX(0, claimed - ?) WHERE id = ?'
  );

  for (const it of items) {
    if (it.variant_id) {
      incStock.run(it.quantity, it.variant_id, it.size_label);
    }
    if (it.flash_sale_id) {
      decFlash.run(it.quantity, it.flash_sale_id);
    }
  }

  if (order?.promo_code) {
    db.prepare('UPDATE promo_codes SET used_count = MAX(0, used_count - 1) WHERE UPPER(code) = ?').run(
      String(order.promo_code).toUpperCase()
    );
  }
}

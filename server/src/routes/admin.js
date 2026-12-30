import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin } from '../auth.js';
import { withTransaction } from '../db.js';
import {
  hydrateFlashSales,
  hydrateOrders,
  hydrateProducts,
  hydrateReviews,
  restoreOrderStock,
} from '../helpers.js';
import { EU_SIZES } from '../seed.js';

const statusSchema = z.object({
  status: z.enum(['processing', 'shipped', 'delivered', 'cancelled']),
});

const inventorySchema = z.object({
  stock: z.number().int().min(0).max(999),
});

const createProductSchema = z.object({
  name: z.string().trim().min(2).max(80),
  category: z.enum(['Runners', 'Court', 'Trail', 'Slides']),
  price: z.number().positive().max(2000),
  tint: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#e8642a'),
  badge: z.string().trim().min(1).max(32).optional().default('New drop'),
  colorName: z.string().trim().min(2).max(30).default('Chalk'),
  colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#f3f1ec'),
  blurb: z.string().trim().min(10).max(400),
  imageUrl: z.string().trim().min(1).default('/images/shoes/runner-chalk.jpg'),
  initialStock: z.number().int().min(0).max(200).optional().default(8),
});

const updateProductSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  category: z.enum(['Runners', 'Court', 'Trail', 'Slides']).optional(),
  price: z.number().positive().max(2000).optional(),
  tint: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  badge: z.string().trim().min(1).max(32).optional(),
  blurb: z.string().trim().min(10).max(400).optional(),
});

const createVariantSchema = z.object({
  colorName: z.string().trim().min(2).max(30),
  colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#121212'),
  imageUrl: z.string().trim().min(1).default('/images/shoes/runner-chalk.jpg'),
  initialStock: z.number().int().min(0).max(200).optional().default(8),
});

const promoCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, 'Code must be at least 3 characters.')
    .max(30)
    .regex(/^[A-Za-z0-9_-]+$/, 'Code may only contain letters, numbers, - and _.'),
  discountType: z.enum(['percent', 'fixed']),
  discountValue: z.number().positive().max(1000),
  minSubtotal: z.number().min(0).max(10000).optional().default(0),
  maxUses: z.number().int().positive().max(100000).nullable().optional().default(null),
  expiresAt: z.string().trim().nullable().optional().default(null),
  description: z.string().trim().max(160).optional().default(''),
  active: z.boolean().optional().default(true),
});

const promoUpdateSchema = promoCreateSchema.partial();

const flashCreateSchema = z.object({
  productId: z.number().int().positive(),
  title: z.string().trim().min(2).max(60),
  discountPercent: z.number().int().min(5).max(80),
  quota: z.number().int().min(1).max(1000),
  durationHours: z.number().positive().max(720).optional().default(18),
  active: z.boolean().optional().default(true),
});

const flashUpdateSchema = z.object({
  title: z.string().trim().min(2).max(60).optional(),
  discountPercent: z.number().int().min(5).max(80).optional(),
  quota: z.number().int().min(1).max(1000).optional(),
  extendHours: z.number().positive().max(720).optional(),
  endsAt: z.string().trim().optional(),
  active: z.boolean().optional(),
});

function formatPromo(row) {
  return {
    id: row.id,
    code: row.code,
    discountType: row.discount_type,
    discountValue: Number(row.discount_value),
    minSubtotal: Number(row.min_subtotal),
    maxUses: row.max_uses,
    usedCount: row.used_count || 0,
    expiresAt: row.expires_at,
    description: row.description,
    active: Boolean(row.active),
  };
}

export function createAdminRouter(db) {
  const router = Router();
  router.use('/admin', requireAdmin);

  router.get('/admin/overview', (_req, res) => {
    const revenueRow = db
      .prepare("SELECT COALESCE(SUM(total), 0) AS revenue, COUNT(*) AS orders FROM orders WHERE status != 'cancelled'")
      .get();
    const allOrdersCount = db.prepare('SELECT COUNT(*) AS cnt FROM orders').get().cnt;
    const customerCount = db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'customer'").get().cnt;
    const waitlistCount = db.prepare('SELECT COUNT(*) AS cnt FROM waitlist_subscribers').get().cnt;
    const reviewCount = db.prepare('SELECT COUNT(*) AS cnt FROM reviews').get().cnt;
    const activePromosCount = db.prepare('SELECT COUNT(*) AS cnt FROM promo_codes WHERE active = 1').get().cnt;
    const activeFlashSalesCount = hydrateFlashSales(db).length;

    const lowStock = db
      .prepare(
        `SELECT vs.id, vs.size_label, vs.stock, pv.color_name, p.name AS product_name, p.category
         FROM variant_sizes vs
         JOIN product_variants pv ON pv.id = vs.variant_id
         JOIN products p ON p.id = pv.product_id
         WHERE vs.stock <= 3
         ORDER BY vs.stock ASC, p.name ASC`
      )
      .all()
      .map((r) => ({
        sizeId: r.id,
        sizeLabel: r.size_label,
        stock: r.stock,
        colorName: r.color_name,
        productName: r.product_name,
        category: r.category,
      }));

    res.json({
      revenue: Number(Number(revenueRow.revenue).toFixed(2)),
      activeOrders: revenueRow.orders,
      totalOrders: allOrdersCount,
      customers: customerCount,
      waitlistCount,
      reviewCount,
      activePromosCount,
      activeFlashSalesCount,
      lowStock,
      inventory: hydrateProducts(db),
    });
  });

  // ---- Orders ----
  router.get('/admin/orders', (_req, res) => {
    res.json({ orders: hydrateOrders(db) });
  });

  router.patch('/admin/orders/:id/status', (req, res) => {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ error: 'Invalid order id.' });
    }
    const parsed = statusSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid order status.' });
    }

    const updated = withTransaction(db, () => {
      const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
      if (!existing) return null;

      if (existing.status !== 'cancelled' && parsed.data.status === 'cancelled') {
        restoreOrderStock(db, orderId);
      }
      db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(parsed.data.status, orderId);
      return hydrateOrders(db, 'WHERE id = ?', [orderId])[0];
    });

    if (!updated) return res.status(404).json({ error: 'Order not found.' });
    res.json({ order: updated });
  });

  // ---- Inventory ----
  router.patch('/admin/inventory/:sizeId', (req, res) => {
    const sizeId = Number(req.params.sizeId);
    if (!Number.isInteger(sizeId) || sizeId <= 0) {
      return res.status(400).json({ error: 'Invalid size id.' });
    }
    const parsed = inventorySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Stock must be a non-negative integer.' });
    }
    const info = db
      .prepare('UPDATE variant_sizes SET stock = ? WHERE id = ?')
      .run(parsed.data.stock, sizeId);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Inventory size record not found.' });
    }
    res.json({ ok: true, sizeId, stock: parsed.data.stock });
  });

  // ---- Products & Variants CRUD ----
  router.post('/admin/products', (req, res) => {
    const parsed = createProductSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid product details.',
      });
    }
    const d = parsed.data;
    const baseSlug = d.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
    const count = db.prepare('SELECT COUNT(*) AS cnt FROM products').get().cnt;
    const dropIndex = String(count + 1).padStart(2, '0');

    const product = withTransaction(db, () => {
      const pRes = db
        .prepare(
          `INSERT INTO products (slug, drop_index, name, category, price, tint, badge, blurb, rating, review_count, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 5.0, 0, ?)`
        )
        .run(slug, dropIndex, d.name, d.category, d.price, d.tint, d.badge, d.blurb, count + 1);
      const productId = Number(pRes.lastInsertRowid);

      const vRes = db
        .prepare(
          `INSERT INTO product_variants (product_id, slug, color_name, color_hex, try_bg_hex, image_url, show_in_grid, sort_order)
           VALUES (?, ?, ?, ?, '#f4f3f1', ?, 1, 1)`
        )
        .run(
          productId,
          `${slug}-${d.colorName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          d.colorName,
          d.colorHex,
          d.imageUrl
        );
      const variantId = Number(vRes.lastInsertRowid);

      const insertSize = db.prepare(
        'INSERT INTO variant_sizes (variant_id, size_label, stock) VALUES (?, ?, ?)'
      );
      for (const sz of EU_SIZES) {
        insertSize.run(variantId, sz, d.initialStock);
      }

      return hydrateProducts(db, { slug })[0];
    });

    res.status(201).json({ product });
  });

  router.patch('/admin/products/:id', (req, res) => {
    const productId = Number(req.params.id);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: 'Invalid product id.' });
    }
    const parsed = updateProductSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid product update details.',
      });
    }

    const updated = withTransaction(db, () => {
      const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
      if (!existing) return null;

      const d = parsed.data;
      const nextPrice = d.price ?? Number(existing.price);
      db.prepare(
        `UPDATE products
         SET name = ?, category = ?, price = ?, tint = ?, badge = ?, blurb = ?
         WHERE id = ?`
      ).run(
        d.name ?? existing.name,
        d.category ?? existing.category,
        nextPrice,
        d.tint ?? existing.tint,
        d.badge ?? existing.badge,
        d.blurb ?? existing.blurb,
        productId
      );

      // Keep linked flash sale prices in sync when base price changes
      if (d.price !== undefined) {
        const sales = db.prepare('SELECT id, discount_percent FROM flash_sales WHERE product_id = ?').all(productId);
        const updFlash = db.prepare('UPDATE flash_sales SET flash_price = ? WHERE id = ?');
        for (const s of sales) {
          const fp = Number((nextPrice * (1 - s.discount_percent / 100)).toFixed(2));
          updFlash.run(fp, s.id);
        }
      }

      return hydrateProducts(db, { slug: existing.slug })[0];
    });

    if (!updated) return res.status(404).json({ error: 'Product not found.' });
    res.json({ product: updated });
  });

  router.delete('/admin/products/:id', (req, res) => {
    const productId = Number(req.params.id);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: 'Invalid product id.' });
    }
    const total = db.prepare('SELECT COUNT(*) AS cnt FROM products').get().cnt;
    if (total <= 1) {
      return res.status(400).json({ error: 'Cannot delete the last remaining product in the store.' });
    }
    const info = db.prepare('DELETE FROM products WHERE id = ?').run(productId);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    res.json({ ok: true, id: productId });
  });

  router.post('/admin/products/:id/variants', (req, res) => {
    const productId = Number(req.params.id);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: 'Invalid product id.' });
    }
    const parsed = createVariantSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid colorway details.',
      });
    }
    const prod = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
    if (!prod) return res.status(404).json({ error: 'Product not found.' });

    const d = parsed.data;
    const colorSlug = d.colorName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const vSlug = `${prod.slug}-${colorSlug}-${Date.now().toString().slice(-4)}`;

    const product = withTransaction(db, () => {
      const sortOrder = db
        .prepare('SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM product_variants WHERE product_id = ?')
        .get(productId).next;
      const vRes = db
        .prepare(
          `INSERT INTO product_variants (product_id, slug, color_name, color_hex, try_bg_hex, image_url, show_in_grid, sort_order)
           VALUES (?, ?, ?, ?, '#f4f3f1', ?, 1, ?)`
        )
        .run(productId, vSlug, d.colorName, d.colorHex, d.imageUrl, sortOrder);
      const variantId = Number(vRes.lastInsertRowid);

      const insertSize = db.prepare(
        'INSERT INTO variant_sizes (variant_id, size_label, stock) VALUES (?, ?, ?)'
      );
      for (const sz of EU_SIZES) {
        insertSize.run(variantId, sz, d.initialStock);
      }

      return hydrateProducts(db, { slug: prod.slug })[0];
    });

    res.status(201).json({ product });
  });

  router.delete('/admin/variants/:variantId', (req, res) => {
    const variantId = Number(req.params.variantId);
    if (!Number.isInteger(variantId) || variantId <= 0) {
      return res.status(400).json({ error: 'Invalid variant id.' });
    }
    const variant = db.prepare('SELECT product_id FROM product_variants WHERE id = ?').get(variantId);
    if (!variant) return res.status(404).json({ error: 'Variant not found.' });

    const siblingCount = db
      .prepare('SELECT COUNT(*) AS cnt FROM product_variants WHERE product_id = ?')
      .get(variant.product_id).cnt;
    if (siblingCount <= 1) {
      return res.status(400).json({ error: 'Each product must keep at least one colorway variant.' });
    }
    db.prepare('DELETE FROM product_variants WHERE id = ?').run(variantId);
    res.json({ ok: true, id: variantId });
  });

  // ---- Promo Codes CRUD ----
  router.get('/admin/promos', (_req, res) => {
    const promos = db.prepare('SELECT * FROM promo_codes ORDER BY id DESC').all().map(formatPromo);
    res.json({ promos });
  });

  router.post('/admin/promos', (req, res) => {
    const parsed = promoCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid promo code details.',
      });
    }
    const d = parsed.data;
    if (d.discountType === 'percent' && d.discountValue > 90) {
      return res.status(400).json({ error: 'Percent discount cannot exceed 90%.' });
    }
    const code = d.code.toUpperCase();
    const exists = db.prepare('SELECT id FROM promo_codes WHERE UPPER(code) = ?').get(code);
    if (exists) {
      return res.status(409).json({ error: `Promo code "${code}" already exists.` });
    }

    const desc =
      d.description ||
      (d.discountType === 'percent'
        ? `${d.discountValue}% off orders over $${d.minSubtotal}`
        : `$${d.discountValue} off orders over $${d.minSubtotal}`);

    const info = db
      .prepare(
        `INSERT INTO promo_codes (code, discount_type, discount_value, min_subtotal, max_uses, used_count, expires_at, description, active, created_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, datetime('now'))`
      )
      .run(
        code,
        d.discountType,
        d.discountValue,
        d.minSubtotal,
        d.maxUses ?? null,
        d.expiresAt || null,
        desc,
        d.active ? 1 : 0
      );

    const row = db.prepare('SELECT * FROM promo_codes WHERE id = ?').get(Number(info.lastInsertRowid));
    res.status(201).json({ promo: formatPromo(row) });
  });

  router.patch('/admin/promos/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid promo id.' });
    }
    const parsed = promoUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid promo update.',
      });
    }
    const existing = db.prepare('SELECT * FROM promo_codes WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Promo code not found.' });

    const d = parsed.data;
    const nextCode = d.code ? d.code.toUpperCase() : existing.code;
    if (nextCode !== existing.code) {
      const clash = db.prepare('SELECT id FROM promo_codes WHERE UPPER(code) = ? AND id != ?').get(nextCode, id);
      if (clash) return res.status(409).json({ error: `Promo code "${nextCode}" already exists.` });
    }
    const nextType = d.discountType ?? existing.discount_type;
    const nextVal = d.discountValue ?? Number(existing.discount_value);
    if (nextType === 'percent' && nextVal > 90) {
      return res.status(400).json({ error: 'Percent discount cannot exceed 90%.' });
    }

    db.prepare(
      `UPDATE promo_codes
       SET code = ?, discount_type = ?, discount_value = ?, min_subtotal = ?,
           max_uses = ?, expires_at = ?, description = ?, active = ?
       WHERE id = ?`
    ).run(
      nextCode,
      nextType,
      nextVal,
      d.minSubtotal ?? Number(existing.min_subtotal),
      d.maxUses !== undefined ? d.maxUses : existing.max_uses,
      d.expiresAt !== undefined ? d.expiresAt || null : existing.expires_at,
      d.description ?? existing.description,
      d.active !== undefined ? (d.active ? 1 : 0) : existing.active,
      id
    );

    const row = db.prepare('SELECT * FROM promo_codes WHERE id = ?').get(id);
    res.json({ promo: formatPromo(row) });
  });

  router.delete('/admin/promos/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid promo id.' });
    }
    const info = db.prepare('DELETE FROM promo_codes WHERE id = ?').run(id);
    if (info.changes === 0) return res.status(404).json({ error: 'Promo code not found.' });
    res.json({ ok: true, id });
  });

  // ---- Flash Sales CRUD ----
  router.get('/admin/flash-sales', (_req, res) => {
    res.json({ flashSales: hydrateFlashSales(db, { includeInactive: true }) });
  });

  router.post('/admin/flash-sales', (req, res) => {
    const parsed = flashCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid flash sale details.',
      });
    }
    const d = parsed.data;
    const prod = db.prepare('SELECT id, price FROM products WHERE id = ?').get(d.productId);
    if (!prod) return res.status(404).json({ error: 'Product not found.' });

    const flashPrice = Number((Number(prod.price) * (1 - d.discountPercent / 100)).toFixed(2));
    const now = Date.now();
    const startsAt = new Date(now - 60_000).toISOString();
    const endsAt = new Date(now + d.durationHours * 3600_000).toISOString();

    const info = db
      .prepare(
        `INSERT INTO flash_sales (product_id, title, discount_percent, flash_price, quota, claimed, starts_at, ends_at, active)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`
      )
      .run(d.productId, d.title, d.discountPercent, flashPrice, d.quota, startsAt, endsAt, d.active ? 1 : 0);

    const flashSale = hydrateFlashSales(db, { includeInactive: true }).find(
      (f) => f.id === Number(info.lastInsertRowid)
    );
    res.status(201).json({ flashSale });
  });

  router.patch('/admin/flash-sales/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid flash sale id.' });
    }
    const parsed = flashUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid flash sale update.',
      });
    }
    const existing = db.prepare('SELECT * FROM flash_sales WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Flash sale not found.' });

    const prod = db.prepare('SELECT price FROM products WHERE id = ?').get(existing.product_id);
    const d = parsed.data;
    const nextPct = d.discountPercent ?? existing.discount_percent;
    const nextPrice = Number((Number(prod.price) * (1 - nextPct / 100)).toFixed(2));
    const nextQuota = d.quota !== undefined ? Math.max(existing.claimed, d.quota) : existing.quota;

    let nextEndsAt = existing.ends_at;
    if (d.endsAt) {
      nextEndsAt = new Date(d.endsAt).toISOString();
    } else if (d.extendHours) {
      const base = Math.max(Date.now(), new Date(existing.ends_at).getTime());
      nextEndsAt = new Date(base + d.extendHours * 3600_000).toISOString();
    }

    db.prepare(
      `UPDATE flash_sales
       SET title = ?, discount_percent = ?, flash_price = ?, quota = ?, ends_at = ?, active = ?
       WHERE id = ?`
    ).run(
      d.title ?? existing.title,
      nextPct,
      nextPrice,
      nextQuota,
      nextEndsAt,
      d.active !== undefined ? (d.active ? 1 : 0) : existing.active,
      id
    );

    const flashSale = hydrateFlashSales(db, { includeInactive: true }).find((f) => f.id === id);
    res.json({ flashSale });
  });

  router.delete('/admin/flash-sales/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid flash sale id.' });
    }
    const info = db.prepare('DELETE FROM flash_sales WHERE id = ?').run(id);
    if (info.changes === 0) return res.status(404).json({ error: 'Flash sale not found.' });
    res.json({ ok: true, id });
  });

  // ---- Customers, Reviews & Waitlist ----
  router.get('/admin/customers', (_req, res) => {
    const customers = db
      .prepare(
        `SELECT u.id, u.full_name, u.email, u.role, u.phone, u.created_at,
                COUNT(o.id) AS order_count,
                COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN o.total ELSE 0 END), 0) AS total_spent
         FROM users u
         LEFT JOIN orders o ON o.user_id = u.id
         GROUP BY u.id
         ORDER BY total_spent DESC, u.id DESC`
      )
      .all()
      .map((u) => ({
        id: u.id,
        fullName: u.full_name,
        email: u.email,
        role: u.role,
        phone: u.phone || '',
        createdAt: u.created_at,
        orderCount: u.order_count,
        totalSpent: Number(Number(u.total_spent).toFixed(2)),
      }));
    res.json({ customers });
  });

  router.get('/admin/reviews', (_req, res) => {
    res.json({ reviews: hydrateReviews(db) });
  });

  router.delete('/admin/reviews/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid review id.' });
    }
    const deleted = withTransaction(db, () => {
      const rev = db.prepare('SELECT id, product_id, rating FROM reviews WHERE id = ?').get(id);
      if (!rev) return false;
      const prod = db.prepare('SELECT rating, review_count FROM products WHERE id = ?').get(rev.product_id);
      db.prepare('DELETE FROM reviews WHERE id = ?').run(id);
      if (prod && prod.review_count > 1) {
        const nextCount = prod.review_count - 1;
        const nextAvg = Math.max(
          1,
          Math.min(5, Number(((Number(prod.rating) * prod.review_count - rev.rating) / nextCount).toFixed(1)))
        );
        db.prepare('UPDATE products SET rating = ?, review_count = ? WHERE id = ?').run(
          nextAvg,
          nextCount,
          rev.product_id
        );
      } else if (prod) {
        db.prepare('UPDATE products SET review_count = 0 WHERE id = ?').run(rev.product_id);
      }
      return true;
    });
    if (!deleted) return res.status(404).json({ error: 'Review not found.' });
    res.json({ ok: true, id });
  });

  router.get('/admin/waitlist', (_req, res) => {
    const subscribers = db
      .prepare('SELECT id, email, created_at FROM waitlist_subscribers ORDER BY id DESC')
      .all()
      .map((s) => ({ id: s.id, email: s.email, createdAt: s.created_at }));
    res.json({ subscribers });
  });

  router.delete('/admin/waitlist/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid subscriber id.' });
    }
    const info = db.prepare('DELETE FROM waitlist_subscribers WHERE id = ?').run(id);
    if (info.changes === 0) return res.status(404).json({ error: 'Subscriber not found.' });
    res.json({ ok: true, id });
  });

  return router;
}

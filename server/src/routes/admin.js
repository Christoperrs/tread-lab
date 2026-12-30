import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin } from '../auth.js';
import { withTransaction } from '../db.js';
import { hydrateOrders, hydrateProducts, restoreOrderStock } from '../helpers.js';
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
  colorName: z.string().trim().min(2).max(30).default('Chalk'),
  colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#f3f1ec'),
  blurb: z.string().trim().min(10).max(400),
  imageUrl: z.string().trim().min(1).default('/images/shoes/runner-chalk.jpg'),
  initialStock: z.number().int().min(0).max(200).optional().default(8),
});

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
      lowStock,
      inventory: hydrateProducts(db),
    });
  });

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
           VALUES (?, ?, ?, ?, ?, ?, 'New drop', ?, 5.0, 0, ?)`
        )
        .run(slug, dropIndex, d.name, d.category, d.price, d.tint, d.blurb, count + 1);
      const productId = Number(pRes.lastInsertRowid);

      const vRes = db
        .prepare(
          `INSERT INTO product_variants (product_id, slug, color_name, color_hex, try_bg_hex, image_url, show_in_grid, sort_order)
           VALUES (?, ?, ?, ?, '#f4f3f1', ?, 1, 1)`
        )
        .run(productId, `${slug}-${d.colorName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, d.colorName, d.colorHex, d.imageUrl);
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

  router.get('/admin/waitlist', (_req, res) => {
    const subscribers = db
      .prepare('SELECT id, email, created_at FROM waitlist_subscribers ORDER BY id DESC')
      .all()
      .map((s) => ({ id: s.id, email: s.email, createdAt: s.created_at }));
    res.json({ subscribers });
  });

  return router;
}

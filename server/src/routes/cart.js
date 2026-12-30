import { Router } from 'express';
import { z } from 'zod';
import { getOrCreateSessionId } from '../auth.js';
import { getOrCreateCart, hydrateCart } from '../helpers.js';

const addItemSchema = z.object({
  variantId: z.number().int().positive(),
  sizeLabel: z.string().trim().min(1).max(10),
  quantity: z.number().int().min(1).max(20).optional().default(1),
});

const updateItemSchema = z.object({
  quantity: z.number().int().min(0).max(20),
});

export function createCartRouter(db) {
  const router = Router();

  function resolveCart(req, res) {
    if (req.user) {
      return getOrCreateCart(db, { userId: req.user.id, sessionId: null });
    }
    const sid = getOrCreateSessionId(req, res);
    return getOrCreateCart(db, { userId: null, sessionId: sid });
  }

  router.get('/cart', (req, res) => {
    const cart = resolveCart(req, res);
    res.json(hydrateCart(db, cart.id));
  });

  router.post('/cart/items', (req, res) => {
    const parsed = addItemSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid cart item payload.', details: parsed.error.flatten() });
    }
    const { variantId, sizeLabel, quantity } = parsed.data;

    const variant = db.prepare('SELECT id, product_id FROM product_variants WHERE id = ?').get(variantId);
    if (!variant) {
      return res.status(404).json({ error: 'Shoe variant not found.' });
    }

    const sizeRow = db
      .prepare('SELECT id, stock FROM variant_sizes WHERE variant_id = ? AND size_label = ?')
      .get(variantId, sizeLabel);
    if (!sizeRow) {
      return res.status(404).json({ error: `Size EU ${sizeLabel} is not available for this pair.` });
    }

    const cart = resolveCart(req, res);
    const existing = db
      .prepare('SELECT id, quantity FROM cart_items WHERE cart_id = ? AND variant_id = ? AND size_label = ?')
      .get(cart.id, variantId, sizeLabel);

    const nextQty = (existing ? existing.quantity : 0) + quantity;
    if (nextQty > sizeRow.stock) {
      return res.status(409).json({
        error:
          sizeRow.stock === 0
            ? `EU ${sizeLabel} is sold out.`
            : `Only ${sizeRow.stock} pair${sizeRow.stock === 1 ? '' : 's'} left in EU ${sizeLabel}.`,
        availableStock: sizeRow.stock,
      });
    }

    if (existing) {
      db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(nextQty, existing.id);
    } else {
      db.prepare(
        'INSERT INTO cart_items (cart_id, variant_id, size_label, quantity) VALUES (?, ?, ?, ?)'
      ).run(cart.id, variantId, sizeLabel, nextQty);
    }
    db.prepare("UPDATE carts SET updated_at = datetime('now') WHERE id = ?").run(cart.id);

    res.status(201).json(hydrateCart(db, cart.id));
  });

  router.patch('/cart/items/:id', (req, res) => {
    const itemId = Number(req.params.id);
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return res.status(400).json({ error: 'Invalid cart item id.' });
    }
    const parsed = updateItemSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid quantity value.' });
    }
    const { quantity } = parsed.data;
    const cart = resolveCart(req, res);

    const existing = db
      .prepare('SELECT * FROM cart_items WHERE id = ? AND cart_id = ?')
      .get(itemId, cart.id);
    if (!existing) {
      return res.status(404).json({ error: 'Cart item not found.' });
    }

    if (quantity <= 0) {
      db.prepare('DELETE FROM cart_items WHERE id = ?').run(itemId);
    } else {
      const sizeRow = db
        .prepare('SELECT stock FROM variant_sizes WHERE variant_id = ? AND size_label = ?')
        .get(existing.variant_id, existing.size_label);
      const maxStock = sizeRow ? sizeRow.stock : 0;
      if (quantity > maxStock) {
        return res.status(409).json({
          error: `Only ${maxStock} pair${maxStock === 1 ? '' : 's'} left in EU ${existing.size_label}.`,
          availableStock: maxStock,
        });
      }
      db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(quantity, itemId);
    }

    db.prepare("UPDATE carts SET updated_at = datetime('now') WHERE id = ?").run(cart.id);
    res.json(hydrateCart(db, cart.id));
  });

  router.delete('/cart/items/:id', (req, res) => {
    const itemId = Number(req.params.id);
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return res.status(400).json({ error: 'Invalid cart item id.' });
    }
    const cart = resolveCart(req, res);
    db.prepare('DELETE FROM cart_items WHERE id = ? AND cart_id = ?').run(itemId, cart.id);
    db.prepare("UPDATE carts SET updated_at = datetime('now') WHERE id = ?").run(cart.id);
    res.json(hydrateCart(db, cart.id));
  });

  return router;
}

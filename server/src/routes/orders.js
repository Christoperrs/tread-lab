import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { SESSION_COOKIE } from '../auth.js';
import { withTransaction } from '../db.js';
import {
  FREE_SHIPPING_THRESHOLD,
  STANDARD_SHIPPING_COST,
  evaluatePromo,
  hydrateCart,
  hydrateOrders,
  restoreOrderStock,
} from '../helpers.js';

const promoSchema = z.object({
  code: z.string().trim().min(1).max(40),
  subtotal: z.number().min(0),
});

const checkoutSchema = z.object({
  customerName: z.string().trim().min(2, 'Please enter your full name.').max(100),
  customerEmail: z.string().trim().email('Please enter a valid email address.').max(160),
  customerPhone: z.string().trim().min(6, 'Please enter a valid phone number.').max(40),
  shippingAddress: z.string().trim().min(6, 'Please enter your shipping address.').max(300),
  city: z.string().trim().min(2, 'Please enter your city.').max(80),
  postalCode: z.string().trim().max(24).optional().default(''),
  paymentMethod: z.enum(['card', 'bank_transfer', 'ewallet', 'cod']),
  promoCode: z.string().trim().max(40).optional().default(''),
});

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function createOrdersRouter(db) {
  const router = Router();

  router.post('/promos/validate', (req, res) => {
    const parsed = promoSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ valid: false, error: 'Please enter a valid promo code.' });
    }
    const result = evaluatePromo(db, parsed.data.code, parsed.data.subtotal);
    if (!result.valid) {
      return res.status(result.status || 400).json({ valid: false, error: result.error });
    }
    res.json(result);
  });

  router.post('/orders', (req, res) => {
    const parsed = checkoutSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Please check your checkout details.',
      });
    }
    const data = parsed.data;
    const guestSid = req.cookies?.[SESSION_COOKIE];

    try {
      const order = withTransaction(db, () => {
        const cart = req.user
          ? db.prepare('SELECT * FROM carts WHERE user_id = ?').get(req.user.id)
          : guestSid
            ? db.prepare('SELECT * FROM carts WHERE session_id = ?').get(guestSid)
            : null;

        if (!cart) throw new HttpError(400, 'Your bag is empty.');

        const hydrated = hydrateCart(db, cart.id);
        if (hydrated.items.length === 0) {
          throw new HttpError(400, 'Your bag is empty.');
        }

        // Re-verify and atomically decrement stock for every line item
        const checkStock = db.prepare(
          'SELECT stock FROM variant_sizes WHERE variant_id = ? AND size_label = ?'
        );
        const decrementStock = db.prepare(
          'UPDATE variant_sizes SET stock = stock - ? WHERE variant_id = ? AND size_label = ? AND stock >= ?'
        );
        const claimFlash = db.prepare(
          'UPDATE flash_sales SET claimed = claimed + ? WHERE id = ? AND active = 1 AND claimed + ? <= quota'
        );

        for (const item of hydrated.items) {
          const current = checkStock.get(item.variantId, item.sizeLabel);
          if (!current || current.stock < item.quantity) {
            throw new HttpError(
              409,
              `${item.productName} (${item.colorName}, EU ${item.sizeLabel}) only has ${current?.stock ?? 0} left in stock.`
            );
          }
          const updated = decrementStock.run(
            item.quantity,
            item.variantId,
            item.sizeLabel,
            item.quantity
          );
          if (updated.changes !== 1) {
            throw new HttpError(
              409,
              `Unable to reserve stock for ${item.productName} (EU ${item.sizeLabel}).`
            );
          }
          if (item.flashSaleId) {
            const claimedRes = claimFlash.run(item.quantity, item.flashSaleId, item.quantity);
            if (claimedRes.changes !== 1) {
              throw new HttpError(
                409,
                `Flash sale quota for ${item.productName} just sold out.`
              );
            }
          }
        }

        const subtotal = hydrated.subtotal;
        let discount = 0;
        let appliedPromo = null;

        if (data.promoCode) {
          const promoRes = evaluatePromo(db, data.promoCode, subtotal);
          if (!promoRes.valid) {
            throw new HttpError(promoRes.status || 400, promoRes.error);
          }
          const useRes = db
            .prepare(
              'UPDATE promo_codes SET used_count = used_count + 1 WHERE UPPER(code) = ? AND active = 1 AND (max_uses IS NULL OR used_count < max_uses)'
            )
            .run(promoRes.code.toUpperCase());
          if (useRes.changes !== 1) {
            throw new HttpError(409, `Promo code "${promoRes.code}" has reached its usage limit.`);
          }
          discount = promoRes.discount;
          appliedPromo = promoRes.code;
        }

        const discountedSubtotal = Math.max(0, subtotal - discount);
        const shippingCost = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_COST;
        const total = Number((discountedSubtotal + shippingCost).toFixed(2));
        const suffix = crypto.randomInt(1000, 9999);
        const year = new Date().getFullYear();
        const orderNumber = `TL-${year}-${suffix}${Date.now().toString().slice(-2)}`;

        const orderRes = db
          .prepare(
            `INSERT INTO orders (
              order_number, user_id, customer_name, customer_email, customer_phone,
              shipping_address, city, postal_code, payment_method, promo_code,
              subtotal, discount, shipping_cost, total, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'processing')`
          )
          .run(
            orderNumber,
            req.user?.id || null,
            data.customerName,
            data.customerEmail.toLowerCase(),
            data.customerPhone,
            data.shippingAddress,
            data.city,
            data.postalCode,
            data.paymentMethod,
            appliedPromo,
            subtotal,
            discount,
            shippingCost,
            total
          );

        const orderId = Number(orderRes.lastInsertRowid);
        const insertItem = db.prepare(`
          INSERT INTO order_items (
            order_id, product_id, variant_id, flash_sale_id, product_name, color_name,
            size_label, image_url, unit_price, quantity, line_total
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        for (const item of hydrated.items) {
          insertItem.run(
            orderId,
            item.productId,
            item.variantId,
            item.flashSaleId || null,
            item.productName,
            item.colorName,
            item.sizeLabel,
            item.imageUrl,
            item.unitPrice,
            item.quantity,
            item.lineTotal
          );
        }

        db.prepare('DELETE FROM cart_items WHERE cart_id = ?').run(cart.id);

        return hydrateOrders(db, 'WHERE id = ?', [orderId])[0];
      });

      res.status(201).json({ order });
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      throw err;
    }
  });

  router.get('/orders', (req, res) => {
    const orderNumber = typeof req.query.orderNumber === 'string' ? req.query.orderNumber.trim().toUpperCase() : '';
    const email = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';

    if (orderNumber && email) {
      const orders = hydrateOrders(
        db,
        'WHERE UPPER(order_number) = ? AND LOWER(customer_email) = ?',
        [orderNumber, email]
      );
      if (orders.length === 0) {
        return res.status(404).json({ error: 'No matching order found for that order number and email.' });
      }
      return res.json({ orders });
    }

    if (!req.user) {
      return res.status(401).json({ error: 'Sign in or provide both order number and email to view orders.' });
    }

    const orders = hydrateOrders(db, 'WHERE user_id = ?', [req.user.id]);
    res.json({ orders });
  });

  router.patch('/orders/:id/cancel', (req, res) => {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ error: 'Invalid order id.' });
    }

    if (!req.user) {
      return res.status(401).json({ error: 'Please sign in to cancel an order.' });
    }

    try {
      const updated = withTransaction(db, () => {
        const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
        if (!existing) throw new HttpError(404, 'Order not found.');

        const isOwner = existing.user_id && existing.user_id === req.user.id;
        const isAdmin = req.user.role === 'admin';
        if (!isOwner && !isAdmin) {
          throw new HttpError(403, 'You do not have permission to cancel this order.');
        }

        if (existing.status === 'cancelled') {
          throw new HttpError(400, 'This order is already cancelled.');
        }
        if (!isAdmin && existing.status !== 'processing') {
          throw new HttpError(400, 'Only processing orders can be cancelled.');
        }

        db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(orderId);
        restoreOrderStock(db, orderId);
        return hydrateOrders(db, 'WHERE id = ?', [orderId])[0];
      });

      res.json({ order: updated });
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      throw err;
    }
  });

  return router;
}

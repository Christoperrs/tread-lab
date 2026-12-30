import { Router } from 'express';
import { z } from 'zod';
import { withTransaction } from '../db.js';
import { hydrateReviews } from '../helpers.js';

const reviewSchema = z.object({
  productId: z.number().int().positive(),
  authorName: z.string().trim().min(2, 'Please enter your name.').max(60),
  location: z.string().trim().min(2, 'Please enter your city.').max(60),
  rating: z.number().int().min(1).max(5),
  quote: z.string().trim().min(10, 'Please share a few more words about your pair.').max(400),
});

const waitlistSchema = z.object({
  email: z.string().trim().email('Enter a valid email address (e.g. you@example.com).').max(160),
});

export function createEngagementRouter(db) {
  const router = Router();

  router.get('/reviews', (req, res) => {
    const productId = req.query.productId ? Number(req.query.productId) : null;
    res.json({ reviews: hydrateReviews(db, productId || null) });
  });

  router.post('/reviews', (req, res) => {
    const parsed = reviewSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Please check your review details.',
      });
    }
    const { productId, authorName, location, rating } = parsed.data;
    const rawQuote = parsed.data.quote;
    const quote = rawQuote.startsWith('“') ? rawQuote : `“${rawQuote.replace(/^["']|["']$/g, '')}”`;

    const product = db.prepare('SELECT id, rating, review_count FROM products WHERE id = ?').get(productId);
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const result = withTransaction(db, () => {
      const insert = db
        .prepare(
          'INSERT INTO reviews (product_id, user_id, author_name, location, rating, quote) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run(productId, req.user?.id || null, authorName, location, rating, quote);

      // Blend new rating cleanly into historical count & weighted average
      const newCount = product.review_count + 1;
      const newAvg = Number(
        ((Number(product.rating) * product.review_count + rating) / newCount).toFixed(1)
      );
      db.prepare('UPDATE products SET rating = ?, review_count = ? WHERE id = ?').run(
        newAvg,
        newCount,
        productId
      );

      const newReview = hydrateReviews(db, productId).find((r) => r.id === Number(insert.lastInsertRowid));
      return { review: newReview, productRating: newAvg, productReviewCount: newCount };
    });

    res.status(201).json(result);
  });

  router.post('/waitlist', (req, res) => {
    const parsed = waitlistSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Please enter a valid email address.',
      });
    }
    const email = parsed.data.email.toLowerCase();
    const existing = db.prepare('SELECT id FROM waitlist_subscribers WHERE LOWER(email) = ?').get(email);
    if (existing) {
      return res.json({ ok: true, alreadySubscribed: true, email });
    }
    db.prepare('INSERT INTO waitlist_subscribers (email) VALUES (?)').run(email);
    res.status(201).json({ ok: true, alreadySubscribed: false, email });
  });

  return router;
}

import { Router } from 'express';
import {
  FREE_SHIPPING_THRESHOLD,
  STANDARD_SHIPPING_COST,
  getNextFriday6pmIso,
  hydrateActivePromos,
  hydrateFlashSales,
  hydrateLookbook,
  hydrateProducts,
  hydrateReviews,
} from '../helpers.js';

export function createStorefrontRouter(db) {
  const router = Router();

  router.get('/storefront', (_req, res) => {
    const products = hydrateProducts(db);
    const lookbook = hydrateLookbook(db);
    const reviews = hydrateReviews(db);
    const flashSales = hydrateFlashSales(db);
    const activePromos = hydrateActivePromos(db);

    const totalProductReviews = products.reduce((sum, p) => sum + p.reviewCount, 0);
    const weightedRatingSum = products.reduce((sum, p) => sum + p.rating * p.reviewCount, 0);
    const avgRating =
      totalProductReviews > 0
        ? Number((weightedRatingSum / totalProductReviews).toFixed(1))
        : 4.8;

    res.json({
      drop: {
        number: 42,
        title: 'Friday, 6 pm',
        targetDate: getNextFriday6pmIso(),
        freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
        standardShippingCost: STANDARD_SHIPPING_COST,
        pieceCount: products.length,
        tagline: 'Small-run footwear for days off',
      },
      stats: {
        averageRating: avgRating,
        totalReviews: totalProductReviews,
      },
      categories: ['All', 'Flash Sale', 'Runners', 'Court', 'Trail', 'Slides'],
      products,
      flashSales,
      activePromos,
      lookbook,
      reviews,
    });
  });

  router.get('/flash-sales', (_req, res) => {
    res.json({ flashSales: hydrateFlashSales(db) });
  });

  router.get('/products', (req, res) => {
    const { category, q, sort } = req.query;
    const products = hydrateProducts(db, {
      category: typeof category === 'string' ? category : undefined,
      q: typeof q === 'string' ? q : undefined,
      sort: typeof sort === 'string' ? sort : undefined,
    });
    res.json({ products });
  });

  router.get('/products/:slug', (req, res) => {
    const matches = hydrateProducts(db, { slug: req.params.slug });
    if (matches.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    const product = matches[0];
    const reviews = hydrateReviews(db, product.id);
    res.json({ product, reviews });
  });

  return router;
}

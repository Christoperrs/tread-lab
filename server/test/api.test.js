import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/index.js';

function cookieHeader(map) {
  return [...map.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

function captureCookies(res, jar) {
  const list = res.headers.getSetCookie?.() || [];
  for (const raw of list) {
    const pair = raw.split(';')[0];
    const eq = pair.indexOf('=');
    if (eq > 0) {
      const k = pair.slice(0, eq).trim();
      const v = pair.slice(eq + 1).trim();
      if (v) jar.set(k, v);
      else jar.delete(k);
    }
  }
}

describe('TREAD LAB API End-to-End', () => {
  let server;
  let baseUrl;
  let dbPath;
  let db;

  before(async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'treadlab-test-'));
    dbPath = path.join(tmpDir, 'test.db');
    const created = createApp({ dbPath });
    db = created.db;
    await new Promise((resolve) => {
      server = created.app.listen(0, '127.0.0.1', resolve);
    });
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
    fs.rmSync(path.dirname(dbPath), { recursive: true, force: true });
  });

  it('serves storefront with 7 shoes, 10 variants, 6 lookbook spots, and reviews', async () => {
    const res = await fetch(`${baseUrl}/api/storefront`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.products.length, 7);
    const totalVariants = data.products.reduce((n, p) => n + p.variants.length, 0);
    assert.equal(totalVariants, 10);
    assert.equal(data.lookbook.length, 6);
    assert.equal(data.reviews.length, 4);
    assert.equal(data.drop.freeShippingThreshold, 200);
  });

  it('filters and searches products', async () => {
    const byCat = await fetch(`${baseUrl}/api/products?category=Court`).then((r) => r.json());
    assert.equal(byCat.products.length, 2);

    const bySearch = await fetch(`${baseUrl}/api/products?q=ridge`).then((r) => r.json());
    assert.equal(bySearch.products.length, 1);
    assert.equal(bySearch.products[0].slug, 'ridge-trail');
  });

  it('handles guest cart CRUD, stock cap, login merge, promo, checkout, track, and cancel with stock restore', async () => {
    const jar = new Map();
    const sf = await fetch(`${baseUrl}/api/storefront`).then((r) => r.json());
    const apex = sf.products.find((p) => p.slug === 'apex-runner');
    const tomato = apex.variants.find((v) => v.colorName === 'Tomato');
    const size44 = tomato.sizes.find((s) => s.sizeLabel === '44');
    assert.equal(size44.stock, 2);

    // Try adding more than stock -> 409
    const overRes = await fetch(`${baseUrl}/api/cart/items`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ variantId: tomato.id, sizeLabel: '44', quantity: 5 }),
    });
    captureCookies(overRes, jar);
    assert.equal(overRes.status, 409);

    // Add 1 valid pair to guest cart
    const addRes = await fetch(`${baseUrl}/api/cart/items`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookieHeader(jar) },
      body: JSON.stringify({ variantId: tomato.id, sizeLabel: '44', quantity: 1 }),
    });
    captureCookies(addRes, jar);
    assert.equal(addRes.status, 201);
    const cart1 = await addRes.json();
    assert.equal(cart1.itemCount, 1);
    assert.equal(cart1.subtotal, 128);

    // Register a fresh customer account -> merges guest cart into user cart
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookieHeader(jar) },
      body: JSON.stringify({
        fullName: 'Raka Pratama',
        email: 'raka@example.com',
        password: 'Password123!',
      }),
    });
    captureCookies(regRes, jar);
    assert.equal(regRes.status, 201);
    const regData = await regRes.json();
    assert.equal(regData.user.role, 'customer');

    // Cart should still contain the merged item
    const mergedCart = await fetch(`${baseUrl}/api/cart`, {
      headers: { cookie: cookieHeader(jar) },
    }).then((r) => r.json());
    assert.equal(mergedCart.itemCount, 1);

    // Validate promo OFFDAY20 and invalid promo
    const badPromo = await fetch(`${baseUrl}/api/promos/validate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: 'FAKE99', subtotal: 128 }),
    });
    assert.equal(badPromo.status, 404);

    const okPromo = await fetch(`${baseUrl}/api/promos/validate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: 'OFFDAY20', subtotal: 128 }),
    }).then((r) => r.json());
    assert.equal(okPromo.valid, true);
    assert.equal(okPromo.discount, 25.6);

    // Place order -> atomic stock decrement (2 -> 1)
    const orderRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookieHeader(jar) },
      body: JSON.stringify({
        customerName: 'Raka Pratama',
        customerEmail: 'raka@example.com',
        customerPhone: '08123456789',
        shippingAddress: 'Jl. Kemang Raya No. 12',
        city: 'Jakarta',
        postalCode: '12730',
        paymentMethod: 'ewallet',
        promoCode: 'OFFDAY20',
      }),
    });
    assert.equal(orderRes.status, 201);
    const { order } = await orderRes.json();
    assert.equal(order.subtotal, 128);
    assert.equal(order.discount, 25.6);
    assert.equal(order.shippingCost, 12);
    assert.equal(order.total, 114.4);

    // Verify stock decremented
    const afterProd = await fetch(`${baseUrl}/api/products/apex-runner`).then((r) => r.json());
    const afterStock = afterProd.product.variants
      .find((v) => v.colorName === 'Tomato')
      .sizes.find((s) => s.sizeLabel === '44').stock;
    assert.equal(afterStock, 1);

    // Guest tracking works by orderNumber + email
    const tracked = await fetch(
      `${baseUrl}/api/orders?orderNumber=${encodeURIComponent(order.orderNumber)}&email=raka@example.com`
    ).then((r) => r.json());
    assert.equal(tracked.orders.length, 1);

    // Cancel order restores stock (1 -> 2)
    const cancelRes = await fetch(`${baseUrl}/api/orders/${order.id}/cancel`, {
      method: 'PATCH',
      headers: { cookie: cookieHeader(jar) },
    });
    assert.equal(cancelRes.status, 200);
    const restoredProd = await fetch(`${baseUrl}/api/products/apex-runner`).then((r) => r.json());
    const restoredStock = restoredProd.product.variants
      .find((v) => v.colorName === 'Tomato')
      .sizes.find((s) => s.sizeLabel === '44').stock;
    assert.equal(restoredStock, 2);

    // Non-admin blocked from admin endpoints
    const forbid = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { cookie: cookieHeader(jar) },
    });
    assert.equal(forbid.status, 403);
  });

  it('supports reviews, waitlist duplicate handling, and admin manager operations', async () => {
    const sf = await fetch(`${baseUrl}/api/storefront`).then((r) => r.json());
    const court = sf.products.find((p) => p.slug === 'court-low-88');

    // Review creation updates product reviewCount
    const revRes = await fetch(`${baseUrl}/api/reviews`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        productId: court.id,
        authorName: 'Dina S.',
        location: 'Bandung',
        rating: 5,
        quote: 'Super clean leather and comfortable right out of the box.',
      }),
    });
    assert.equal(revRes.status, 201);
    const revData = await revRes.json();
    assert.equal(revData.productReviewCount, court.reviewCount + 1);

    // Waitlist signup & duplicate check
    const w1 = await fetch(`${baseUrl}/api/waitlist`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'dropfan@example.com' }),
    });
    assert.equal(w1.status, 201);
    const w2 = await fetch(`${baseUrl}/api/waitlist`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'dropfan@example.com' }),
    }).then((r) => r.json());
    assert.equal(w2.alreadySubscribed, true);

    // Admin login & operations
    const adminJar = new Map();
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'admin@treadlab.store', password: 'Admin123!' }),
    });
    captureCookies(loginRes, adminJar);
    assert.equal(loginRes.status, 200);

    const overview = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { cookie: cookieHeader(adminJar) },
    }).then((r) => r.json());
    assert.ok(overview.revenue >= 200);
    assert.ok(overview.waitlistCount >= 2);
    assert.ok(overview.lowStock.length >= 1);

    // Update stock via admin endpoint
    const firstSize = overview.inventory[0].variants[0].sizes[0];
    const patchStock = await fetch(`${baseUrl}/api/admin/inventory/${firstSize.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: cookieHeader(adminJar) },
      body: JSON.stringify({ stock: 19 }),
    });
    assert.equal(patchStock.status, 200);

    // Create new shoe drop
    const newDrop = await fetch(`${baseUrl}/api/admin/products`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookieHeader(adminJar) },
      body: JSON.stringify({
        name: 'Orbit Low',
        category: 'Runners',
        price: 155,
        tint: '#4ba3c7',
        colorName: 'Slate',
        colorHex: '#637081',
        blurb: 'Limited studio runner engineered for fast city commutes.',
        initialStock: 10,
      }),
    });
    assert.equal(newDrop.status, 201);
  });
});

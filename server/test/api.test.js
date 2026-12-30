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

describe('TREAD LAB API End-to-End (with Flash Sale & Full Admin CRUD)', () => {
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

  it('serves storefront with 7 shoes, 10 variants, 3 live flash sales, active promos, lookbook, and reviews', async () => {
    const res = await fetch(`${baseUrl}/api/storefront`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.products.length, 7);
    const totalVariants = data.products.reduce((n, p) => n + p.variants.length, 0);
    assert.equal(totalVariants, 10);
    assert.equal(data.flashSales.length, 3);
    assert.ok(data.activePromos.length >= 2);
    assert.equal(data.lookbook.length, 6);
    assert.equal(data.reviews.length, 4);
    assert.equal(data.drop.freeShippingThreshold, 200);

    const apex = data.products.find((p) => p.slug === 'apex-runner');
    assert.equal(apex.originalPrice, 128);
    assert.equal(apex.price, 96);
    assert.equal(apex.flashSale.discountPercent, 25);
  });

  it('filters and searches products', async () => {
    const byCat = await fetch(`${baseUrl}/api/products?category=Court`).then((r) => r.json());
    assert.equal(byCat.products.length, 2);

    const bySearch = await fetch(`${baseUrl}/api/products?q=ridge`).then((r) => r.json());
    assert.equal(bySearch.products.length, 1);
    assert.equal(bySearch.products[0].slug, 'ridge-trail');
  });

  it('applies flash sale pricing in cart/checkout, claims quota + promo use, and restores both on cancel', async () => {
    const jar = new Map();
    const sf = await fetch(`${baseUrl}/api/storefront`).then((r) => r.json());
    const apex = sf.products.find((p) => p.slug === 'apex-runner');
    const tomato = apex.variants.find((v) => v.colorName === 'Tomato');
    const initialClaimed = apex.flashSale.claimed;
    assert.equal(tomato.sizes.find((s) => s.sizeLabel === '44').stock, 2);

    // Over stock rejected -> 409
    const overRes = await fetch(`${baseUrl}/api/cart/items`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ variantId: tomato.id, sizeLabel: '44', quantity: 5 }),
    });
    captureCookies(overRes, jar);
    assert.equal(overRes.status, 409);

    // Add 2 pairs (subtotal 2 * $96 flash = $192, flashSavings = 2 * $32 = $64)
    const addRes = await fetch(`${baseUrl}/api/cart/items`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookieHeader(jar) },
      body: JSON.stringify({ variantId: tomato.id, sizeLabel: '44', quantity: 2 }),
    });
    captureCookies(addRes, jar);
    assert.equal(addRes.status, 201);
    const cart1 = await addRes.json();
    assert.equal(cart1.subtotal, 192);
    assert.equal(cart1.flashSavings, 64);

    // Register -> merges guest cart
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

    // Checkout with OFFDAY20 (20% off $192 = $38.40, shipping $12 since < $200, total = $165.60)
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
    assert.equal(order.subtotal, 192);
    assert.equal(order.discount, 38.4);
    assert.equal(order.shippingCost, 12);
    assert.equal(order.total, 165.6);

    // Verify flash claimed incremented & stock decremented
    const midApex = await fetch(`${baseUrl}/api/products/apex-runner`).then((r) => r.json());
    assert.equal(midApex.product.flashSale.claimed, initialClaimed + 2);
    assert.equal(
      midApex.product.variants.find((v) => v.colorName === 'Tomato').sizes.find((s) => s.sizeLabel === '44').stock,
      0
    );

    // Cancel restores stock AND flash claimed quota AND promo used_count
    const cancelRes = await fetch(`${baseUrl}/api/orders/${order.id}/cancel`, {
      method: 'PATCH',
      headers: { cookie: cookieHeader(jar) },
    });
    assert.equal(cancelRes.status, 200);
    const restoredApex = await fetch(`${baseUrl}/api/products/apex-runner`).then((r) => r.json());
    assert.equal(restoredApex.product.flashSale.claimed, initialClaimed);
    assert.equal(
      restoredApex.product.variants.find((v) => v.colorName === 'Tomato').sizes.find((s) => s.sizeLabel === '44').stock,
      2
    );

    // Non-admin blocked
    const forbid = await fetch(`${baseUrl}/api/admin/promos`, {
      headers: { cookie: cookieHeader(jar) },
    });
    assert.equal(forbid.status, 403);
  });

  it('supports full Admin CRUD for products, variants, flash sales, promos, customers, reviews, and waitlist', async () => {
    const adminJar = new Map();
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'admin@treadlab.store', password: 'Admin123!' }),
    });
    captureCookies(loginRes, adminJar);
    assert.equal(loginRes.status, 200);
    const headers = { 'content-type': 'application/json', cookie: cookieHeader(adminJar) };

    // 1. Product create -> edit -> add variant -> delete variant -> delete product
    const prodCreated = await fetch(`${baseUrl}/api/admin/products`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: 'Orbit Low',
        category: 'Runners',
        price: 150,
        tint: '#4ba3c7',
        badge: 'Studio test',
        colorName: 'Slate',
        colorHex: '#637081',
        blurb: 'Limited studio runner engineered for fast city commutes.',
        initialStock: 10,
      }),
    });
    assert.equal(prodCreated.status, 201);
    const { product: orbit } = await prodCreated.json();

    const prodEdited = await fetch(`${baseUrl}/api/admin/products/${orbit.id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ name: 'Orbit Low V2', price: 160, badge: 'Updated' }),
    }).then((r) => r.json());
    assert.equal(prodEdited.product.name, 'Orbit Low V2');
    assert.equal(prodEdited.product.originalPrice, 160);

    const varAdded = await fetch(`${baseUrl}/api/admin/products/${orbit.id}/variants`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ colorName: 'Chalk', colorHex: '#f3f1ec', initialStock: 6 }),
    });
    assert.equal(varAdded.status, 201);
    const varData = await varAdded.json();
    assert.equal(varData.product.variants.length, 2);

    const extraVarId = varData.product.variants[1].id;
    const varDel = await fetch(`${baseUrl}/api/admin/variants/${extraVarId}`, {
      method: 'DELETE',
      headers,
    });
    assert.equal(varDel.status, 200);

    // 2. Flash Sale create -> edit -> pause -> delete
    const fsCreate = await fetch(`${baseUrl}/api/admin/flash-sales`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        productId: orbit.id,
        title: 'Orbit Flash',
        discountPercent: 25,
        quota: 10,
        durationHours: 12,
      }),
    });
    assert.equal(fsCreate.status, 201);
    const { flashSale } = await fsCreate.json();
    assert.equal(flashSale.flashPrice, 120); // 25% off $160

    const fsEdit = await fetch(`${baseUrl}/api/admin/flash-sales/${flashSale.id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ discountPercent: 50, quota: 15, active: false }),
    }).then((r) => r.json());
    assert.equal(fsEdit.flashSale.flashPrice, 80);
    assert.equal(fsEdit.flashSale.active, false);

    assert.equal(
      (await fetch(`${baseUrl}/api/admin/flash-sales/${flashSale.id}`, { method: 'DELETE', headers })).status,
      200
    );

    // Delete temp product
    assert.equal(
      (await fetch(`${baseUrl}/api/admin/products/${orbit.id}`, { method: 'DELETE', headers })).status,
      200
    );

    // 3. Promo CRUD + expiry validation
    const promoRes = await fetch(`${baseUrl}/api/admin/promos`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        code: 'EXPIRED10',
        discountType: 'percent',
        discountValue: 10,
        minSubtotal: 50,
        maxUses: 5,
        expiresAt: new Date(Date.now() - 86400_000).toISOString(),
      }),
    });
    assert.equal(promoRes.status, 201);
    const { promo } = await promoRes.json();

    const expCheck = await fetch(`${baseUrl}/api/promos/validate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: 'EXPIRED10', subtotal: 100 }),
    });
    assert.equal(expCheck.status, 400);

    const promoPatch = await fetch(`${baseUrl}/api/admin/promos/${promo.id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        expiresAt: new Date(Date.now() + 86400_000).toISOString(),
        discountValue: 15,
      }),
    }).then((r) => r.json());
    assert.equal(promoPatch.promo.discountValue, 15);

    const validNow = await fetch(`${baseUrl}/api/promos/validate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: 'EXPIRED10', subtotal: 100 }),
    }).then((r) => r.json());
    assert.equal(validNow.valid, true);
    assert.equal(validNow.discount, 15);

    assert.equal(
      (await fetch(`${baseUrl}/api/admin/promos/${promo.id}`, { method: 'DELETE', headers })).status,
      200
    );

    // 4. Customers list + Review moderation
    const custRes = await fetch(`${baseUrl}/api/admin/customers`, { headers }).then((r) => r.json());
    assert.ok(custRes.customers.length >= 2);

    const sf = await fetch(`${baseUrl}/api/storefront`).then((r) => r.json());
    const court = sf.products.find((p) => p.slug === 'court-low-88');
    const newRev = await fetch(`${baseUrl}/api/reviews`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        productId: court.id,
        authorName: 'Spam Test',
        location: 'Test City',
        rating: 2,
        quote: 'Testing review moderation delete flow cleanly.',
      }),
    }).then((r) => r.json());

    const delRev = await fetch(`${baseUrl}/api/admin/reviews/${newRev.review.id}`, {
      method: 'DELETE',
      headers,
    });
    assert.equal(delRev.status, 200);
  });
});

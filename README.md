# TREAD LAB. — Full-Stack Sneaker Drop E-Commerce

Rekonstruksi penuh desain editorial **Field Day** (`smartduke.studio/demo/fieldday`) yang di-retheme menjadi brand sepatu *limited drop* (**TREAD LAB.**) lengkap dengan frontend **React.js (Vite + React 19 + GSAP/ScrollTrigger/Flip + Lenis + custom semantic CSS)** dan backend **Node.js (Express + SQLite bawaan `node:sqlite`)** siap pakai untuk operasional e-commerce.

## Mengapa Node.js (Express) + SQLite? (Node vs Go)
- **Node.js + Express** dipilih karena satu bahasa (JavaScript/TypeScript) dengan React.js frontend, validasi skema cepat (`zod`), ekosistem e-commerce/payment SDK matang (Midtrans, Xendit, Stripe), dan pengembangan iteratif jauh lebih cepat untuk toko skala UMKM–menengah.
- **Kapan memilih Go?** Gunakan Go jika suatu saat trafik flash-sale *drop* sangat masif (puluhan ribu request checkout per detik) atau ingin binary deployment super kecil dengan efisiensi CPU/RAM ekstrem. Untuk kebutuhan lokal hingga produksi normal, **Node.js + SQLite (atau PostgreSQL saat scale)** sudah sangat optimal dan mudah di-maintain.

## Arsitektur & Fitur
- **Frontend (`client/`)**:
  - `Preloader` counter `000 → 100` dengan `clip-path` wipe & custom cursor `View` desktop
  - Fixed glass header + full-screen mobile curtain menu
  - **Sticky Hero 3-Fase (`480vh`)**: teks raksasa bermask foto *Ken Burns* (`TREAD LAB`), headline reveal + 2 speech tags + 8 kartu sepatu melengkung, serta showcase produk unggulan dengan switcher thumbnail
  - **Try-It-On Showcase (`340vh`)**: 3 *colorway* **Apex Runner** (`Chalk`, `Tomato`, `Sky`) dengan transisi diagonal `clip-path` & warna latar dinamis
  - **Editorial Lookbook**: grid asimetris 12 kolom (`09:00`–`20:15`) dengan *parallax reveal* & *hotspot dots* yang bisa diklik langsung ke quick-view
  - **Horizontal Pinned Drop Gallery**: 7 siluet (`01`–`07`) bergeser horizontal via GSAP ScrollTrigger pin
  - **Filterable Product Grid (`#shop`)**: 10 SKU sepatu (`Runners`, `Court`, `Trail`, `Slides`) dengan transisi **GSAP Flip**, efek 3D tilt, dan quick-add
  - **Sticky Stacking Reviews** + modal *Write a review* terhubung ke DB
  - **Marquee Ticker** (dengan tombol Pause/Play), countdown drop Jumat 18:00, dan form **Waitlist**
  - **Bag Drawer** (progress bar gratis ongkir `$200`, kode promo, stepper jumlah, hapus item), **Checkout Modal** dengan tanda terima order, **Account/Orders/Track Order/Store Manager (Admin)**, dan **Size Guide/Shipping/Returns** modal
- **Backend (`server/`)**:
  - `node:sqlite` (WAL mode + Foreign Keys + transaksi atomik `BEGIN IMMEDIATE`)
  - Auth `scrypt` + `timingSafeEqual` + HMAC-SHA256 JWT `httpOnly` cookie + penggabungan keranjang guest ke akun saat login/register
  - Validasi stok per ukuran EU (`40–44`) saat tambah keranjang & checkout; pembatalan order otomatis mengembalikan stok

## Akun Demo & Kode Promo
- **Customer**: `maya@treadlab.store` / `Customer123!` (riwayat order `TL-2026-1001`)
- **Admin (Store Manager)**: `admin@treadlab.store` / `Admin123!`
- **Kode Promo Aktif**:
  - `OFFDAY20` — diskon 20% (min. subtotal `$100`)
  - `FIRSTDROP` — potongan `$15` (min. subtotal `$75`)

## Menjalankan di Lokal
Membutuhkan **Node.js >= 22** (untuk `node:sqlite` bawaan tanpa kompilasi native).

```bash
# 1. Install dependencies server & client
npm run install:all

# 2. (Opsional) Jalankan integration test API
npm run test:api

# 3. Mode pengembangan (API :4000 + Vite :5173)
npm run dev

# 4. Build produksi & jalankan single-server (:4000)
npm run build
npm start
```

## Ringkasan API Endpoints
- `GET /api/storefront`, `GET /api/products`, `GET /api/products/:slug`
- `GET /api/cart`, `POST /api/cart/items`, `PATCH /api/cart/items/:id`, `DELETE /api/cart/items/:id`
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/me`
- `POST /api/promos/validate`, `POST /api/orders`, `GET /api/orders`, `PATCH /api/orders/:id/cancel`
- `GET /api/reviews`, `POST /api/reviews`, `POST /api/waitlist`
- Admin (`role === 'admin'`): `GET /api/admin/overview`, `GET /api/admin/orders`, `PATCH /api/admin/orders/:id/status`, `PATCH /api/admin/inventory/:sizeId`, `POST /api/admin/products`, `GET /api/admin/waitlist`

## Skema Database SQLite (`server/data/treadlab.db`)
`users`, `products`, `product_variants`, `variant_sizes`, `carts`, `cart_items`, `promo_codes`, `orders`, `order_items`, `reviews`, `lookbook_spots`, `waitlist_subscribers`.

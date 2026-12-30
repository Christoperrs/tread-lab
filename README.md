# TREAD LAB. — Full-Stack Sneaker Drop E-Commerce

Rekonstruksi penuh desain editorial **Field Day** (`smartduke.studio/demo/fieldday`) yang di-retheme menjadi brand sepatu *limited drop* (**TREAD LAB.**) lengkap dengan frontend **React.js (Vite + React 19 + GSAP/ScrollTrigger/Flip + Lenis + custom semantic CSS)**, backend **Node.js (Express.js + Zod + `node:sqlite`)**, fitur **Flash Sale**, **Promo Codes**, **CRUD penuh**, dan **Admin Studio** full-page yang seragam secara visual.

## Mengapa Node.js (Express.js) + SQLite?
- **Node.js + Express.js** dipilih karena satu bahasa (JavaScript) dengan React.js, validasi input cepat (`zod`), ekosistem payment/shipping SDK lengkap (Midtrans, Xendit, Stripe), dan pengembangan iteratif yang cepat untuk fitur CRUD e-commerce.
- Untuk skala produksi tinggi (mis. *flash sale* puluhan ribu checkout bersamaan), arsitektur ini mudah ditingkatkan ke **PostgreSQL + Redis queue** (atau dipindah ke **Go / Fastify / NestJS**).

## Fitur Lengkap
- **Storefront Editorial (`client/`)**:
  - Preloader counter `000 → 100`, custom cursor `View` desktop, fixed glass header (`Home`, `Flash Sale`, `Shop`, `Lookbook`, `Drops`, `Reviews`, shortcut `Admin`, Account, Bag) + mobile curtain menu
  - **Sticky Hero 3-Fase (`480vh`)**: masked photo letters *Ken Burns* (`TREAD LAB`), `Made for OFF DAYS` + kipas 6 kartu sepatu, dan showcase produk unggulan
  - **Try-It-On Showcase (`340vh`)**: 3 *colorway* **Apex Runner** (`Chalk`, `Tomato`, `Sky`) dengan transisi diagonal `clip-path`
  - **Editorial Lookbook** (`09:00`–`20:15`) dengan *hotspot dots* interaktif + **Horizontal Pinned Drop Gallery** (`01`–`07`)
  - **Flash Sale (`#flash-sale`)**: countdown live (`HR`, `MIN`, `SEC`), badge diskon `−20% / −25%`, harga coret, kuota & progress bar *claimed*, serta klaim langsung ke keranjang
  - **Shop Grid (`#shop`)**: filter (`All`, `Flash Sale`, `Runners`, `Court`, `Trail`, `Slides`) dengan transisi **GSAP Flip**, pencarian model/warna, sort harga/rating, 3D tilt, dan quick-add
  - **Bag Drawer & Checkout**: progress bar gratis ongkir `\$200`, tampilan *Flash savings*, chip kode promo sekali klik (`OFFDAY20`, `FIRSTDROP`), validasi batas pemakaian & tanggal kedaluwarsa, checkout transaksi atomik, dan struk order
  - **Sticky Reviews Stack** (+ tulis ulasan), **Marquee** (dengan kontrol *Pause/Play*), countdown *Next Drop*, waitlist, dan footer membulat ber-wordmark outline
- **Admin Studio (`#admin`) — Full-Page & Seragam**:
  - Menggunakan palet, font (`Outfit`), radius (`22–26px`), dan pill (`999px`) yang identik dengan storefront
  - **Overview**: Omzet, jumlah pesanan, Flash Sale aktif, waitlist, alert stok menipis (`+5 restock` cepat), dan pesanan terbaru
  - **Products CRUD**: Tambah rilis baru, **Edit** model/harga/badge/deskripsi, **Hapus** produk, tambah/hapus varian warna (*colorway*), dan edit stok per ukuran EU (`40–44`)
  - **Flash Sales CRUD**: Luncurkan flash sale baru, edit diskon/kuota, perpanjang `+6h`, Pause/Activate, dan hapus
  - **Promos CRUD**: Buat kode promo (`%` atau `\$`), minimum belanja, batas pemakaian, tanggal kedaluwarsa, Disable/Enable, edit, dan hapus
  - **Orders**: Filter status, ubah status (`processing`, `shipped`, `delivered`, `cancelled`) — pembatalan otomatis mengembalikan stok, kuota flash sale, & kuota promo
  - **Customers, Waitlist & Reviews**: Ringkasan belanja customer, kelola waitlist, serta moderasi/hapus ulasan (otomatis hitung ulang rating)

## Akun Demo & Kode Promo
- **Admin (Admin Studio)**: `admin@treadlab.store` / `Admin123!`
- **Customer**: `maya@treadlab.store` / `Customer123!` (riwayat order `TL-2026-1001`)
- **Kode Promo**: `OFFDAY20` (`20%` min. `\$100`) & `FIRSTDROP` (`\$15` min. `\$75`)

## Menjalankan di Lokal
Membutuhkan **Node.js ≥ 22** (untuk `node:sqlite` bawaan tanpa kompilasi native).

```bash
npm run install:all
npm run test:api     # Jalankan integration test API
npm run dev          # Mode pengembangan (API :4000 + Vite :5173)
# atau build produksi dalam satu server:
npm run build && npm start
```

## Ringkasan API Endpoints
- **Publik**: `GET /api/storefront`, `GET /api/flash-sales`, `GET /api/products`, `GET /api/products/:slug`, `GET /api/reviews`, `POST /api/reviews`, `POST /api/waitlist`
- **Cart & Orders**: `GET/POST /api/cart`, `PATCH/DELETE /api/cart/items/:id`, `POST /api/promos/validate`, `POST/GET /api/orders`, `PATCH /api/orders/:id/cancel`
- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET/PATCH /api/auth/me`
- **Admin CRUD (`role === 'admin'`)**:
  - `GET /api/admin/overview`
  - `POST /api/admin/products`, `PATCH/DELETE /api/admin/products/:id`, `POST /api/admin/products/:id/variants`, `DELETE /api/admin/variants/:variantId`, `PATCH /api/admin/inventory/:sizeId`
  - `GET/POST /api/admin/flash-sales`, `PATCH/DELETE /api/admin/flash-sales/:id`
  - `GET/POST /api/admin/promos`, `PATCH/DELETE /api/admin/promos/:id`
  - `GET /api/admin/orders`, `PATCH /api/admin/orders/:id/status`
  - `GET /api/admin/customers`, `GET /api/admin/reviews`, `DELETE /api/admin/reviews/:id`, `GET /api/admin/waitlist`, `DELETE /api/admin/waitlist/:id`

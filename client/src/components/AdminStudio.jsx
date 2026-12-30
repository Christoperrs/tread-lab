import React, { useEffect, useState } from 'react';
import { api, formatMoney } from '../api.js';

const SIDEBAR_ITEMS = [
  { id: 'overview', label: 'Overview' },
  { id: 'products', label: 'Products' },
  { id: 'flash', label: 'Flash Sales' },
  { id: 'promos', label: 'Promos' },
  { id: 'orders', label: 'Orders' },
  { id: 'customers', label: 'Customers & Waitlist' },
  { id: 'reviews', label: 'Reviews' },
];

const IMAGE_PRESETS = [
  { value: '/images/shoes/runner-chalk.jpg', label: 'Apex Runner — Chalk' },
  { value: '/images/shoes/runner-tomato.jpg', label: 'Apex Runner — Tomato' },
  { value: '/images/shoes/runner-sky.jpg', label: 'Apex Runner — Sky' },
  { value: '/images/shoes/court-cobalt.jpg', label: 'Court Low — Cobalt' },
  { value: '/images/shoes/court-sky.jpg', label: 'Court Low — Sky' },
  { value: '/images/shoes/slide-bone.jpg', label: 'Cloud Slide — Bone' },
  { value: '/images/shoes/trail-cream.jpg', label: 'Ridge Trail — Cream' },
  { value: '/images/shoes/trainer-ink.jpg', label: 'Tempo Trainer — Ink' },
  { value: '/images/shoes/high-sand.jpg', label: 'Varsity High — Sand' },
  { value: '/images/shoes/knit-ink.jpg', label: 'Knit Slip — Ink' },
];

const TINT_PRESETS = ['#e8642a', '#f2a17e', '#efa82a', '#7cb9e2', '#f19a68', '#bb93d8', '#ef8a4a', '#4ba3c7'];

export default function AdminStudio({ user, onBackToStore, onLogout, onCatalogMutated, onNotify }) {
  const [section, setSection] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  // Server data
  const [overview, setOverview] = useState(null);
  const [orders, setOrders] = useState([]);
  const [flashSales, setFlashSales] = useState([]);
  const [promos, setPromos] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [reviews, setReviews] = useState([]);

  // Filters & drafts
  const [prodSearch, setProdSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('All');
  const [stockDrafts, setStockDrafts] = useState({});
  const [showNewProduct, setShowNewProduct] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  const [productEdit, setProductEdit] = useState({});
  const [variantFormProdId, setVariantFormProdId] = useState(null);
  const [variantDraft, setVariantDraft] = useState({
    colorName: '',
    colorHex: '#121212',
    imageUrl: '/images/shoes/runner-chalk.jpg',
    initialStock: '8',
  });
  const [newProduct, setNewProduct] = useState({
    name: '',
    category: 'Runners',
    price: '142',
    tint: '#e8642a',
    badge: 'New drop',
    colorName: 'Chalk',
    colorHex: '#f3f1ec',
    imageUrl: '/images/shoes/runner-chalk.jpg',
    blurb: '',
    initialStock: '8',
  });

  // Flash sale form
  const [newFlash, setNewFlash] = useState({
    productId: '',
    title: 'Weekend Drop Flash',
    discountPercent: '20',
    quota: '15',
    durationHours: '18',
  });
  const [editingFlashId, setEditingFlashId] = useState(null);
  const [flashEdit, setFlashEdit] = useState({});

  // Promo form
  const [newPromo, setNewPromo] = useState({
    code: '',
    discountType: 'percent',
    discountValue: '15',
    minSubtotal: '80',
    maxUses: '100',
    expiresAt: '',
    description: '',
  });
  const [editingPromoId, setEditingPromoId] = useState(null);
  const [promoEdit, setPromoEdit] = useState({});

  const flashAlert = (msg, isError = false) => {
    if (isError) {
      setErr(msg);
      setOk('');
    } else {
      setOk(msg);
      setErr('');
      onNotify?.(msg);
    }
  };

  const loadAll = async () => {
    setLoading(true);
    setErr('');
    try {
      const [ov, ord, fs, pr, cu, wl, rv] = await Promise.all([
        api.adminOverview(),
        api.adminOrders(),
        api.adminFlashSales(),
        api.adminPromos(),
        api.adminCustomers(),
        api.adminWaitlist(),
        api.adminReviews(),
      ]);
      setOverview(ov);
      setOrders(ord.orders || []);
      setFlashSales(fs.flashSales || []);
      setPromos(pr.promos || []);
      setCustomers(cu.customers || []);
      setWaitlist(wl.subscribers || []);
      setReviews(rv.reviews || []);

      const drafts = {};
      for (const p of ov.inventory || []) {
        for (const v of p.variants || []) {
          for (const s of v.sizes || []) drafts[s.id] = s.stock;
        }
      }
      setStockDrafts(drafts);
      if (!newFlash.productId && ov.inventory?.length) {
        setNewFlash((prev) => ({ ...prev, productId: String(ov.inventory[0].id) }));
      }
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    loadAll();
  }, []);

  const syncAfterMutation = async (msg) => {
    await loadAll();
    await onCatalogMutated?.();
    if (msg) flashAlert(msg);
  };

  // ---- Handlers: Products & Variants ----
  const handleCreateProduct = async (e) => {
    e.preventDefault();
    try {
      await api.adminCreateProduct({
        ...newProduct,
        price: Number(newProduct.price),
        initialStock: Number(newProduct.initialStock),
      });
      setNewProduct({
        name: '',
        category: 'Runners',
        price: '142',
        tint: '#e8642a',
        badge: 'New drop',
        colorName: 'Chalk',
        colorHex: '#f3f1ec',
        imageUrl: '/images/shoes/runner-chalk.jpg',
        blurb: '',
        initialStock: '8',
      });
      setShowNewProduct(false);
      await syncAfterMutation('New shoe drop published to store');
    } catch (ex) {
      flashAlert(ex.message, true);
    }
  };

  const startEditProduct = (prod) => {
    setEditingProductId(prod.id);
    setProductEdit({
      name: prod.name,
      category: prod.category,
      price: String(prod.originalPrice ?? prod.price),
      tint: prod.tint,
      badge: prod.badge,
      blurb: prod.blurb,
    });
  };

  const handleSaveProduct = async (e, id) => {
    e.preventDefault();
    try {
      await api.adminUpdateProduct(id, {
        ...productEdit,
        price: Number(productEdit.price),
      });
      setEditingProductId(null);
      await syncAfterMutation('Product updated');
    } catch (ex) {
      flashAlert(ex.message, true);
    }
  };

  const handleDeleteProduct = async (prod) => {
    if (!window.confirm(`Delete "${prod.name}" and all its colorways?`)) return;
    try {
      await api.adminDeleteProduct(prod.id);
      await syncAfterMutation(`Deleted "${prod.name}"`);
    } catch (ex) {
      flashAlert(ex.message, true);
    }
  };

  const handleAddVariant = async (e, productId) => {
    e.preventDefault();
    try {
      await api.adminAddVariant(productId, {
        ...variantDraft,
        initialStock: Number(variantDraft.initialStock),
      });
      setVariantFormProdId(null);
      setVariantDraft({
        colorName: '',
        colorHex: '#121212',
        imageUrl: '/images/shoes/runner-chalk.jpg',
        initialStock: '8',
      });
      await syncAfterMutation('Colorway added');
    } catch (ex) {
      flashAlert(ex.message, true);
    }
  };

  const handleDeleteVariant = async (variant) => {
    if (!window.confirm(`Remove colorway "${variant.colorName}"?`)) return;
    try {
      await api.adminDeleteVariant(variant.id);
      await syncAfterMutation(`Removed colorway "${variant.colorName}"`);
    } catch (ex) {
      flashAlert(ex.message, true);
    }
  };

  const handleSaveStock = async (sizeId, overrideVal) => {
    const val = overrideVal !== undefined ? overrideVal : Number(stockDrafts[sizeId]);
    if (!Number.isInteger(val) || val < 0) return;
    try {
      await api.adminUpdateStock(sizeId, val);
      await syncAfterMutation(`Stock updated to ${val}`);
    } catch (ex) {
      flashAlert(ex.message, true);
    }
  };

  // ---- Handlers: Flash Sales ----
  const handleCreateFlash = async (e) => {
    e.preventDefault();
    try {
      await api.adminCreateFlashSale({
        productId: Number(newFlash.productId),
        title: newFlash.title.trim(),
        discountPercent: Number(newFlash.discountPercent),
        quota: Number(newFlash.quota),
        durationHours: Number(newFlash.durationHours),
        active: true,
      });
      await syncAfterMutation('Flash sale launched');
    } catch (ex) {
      flashAlert(ex.message, true);
    }
  };

  const startEditFlash = (fs) => {
    setEditingFlashId(fs.id);
    setFlashEdit({
      title: fs.title,
      discountPercent: String(fs.discountPercent),
      quota: String(fs.quota),
    });
  };

  const handleSaveFlash = async (e, id) => {
    e.preventDefault();
    try {
      await api.adminUpdateFlashSale(id, {
        title: flashEdit.title,
        discountPercent: Number(flashEdit.discountPercent),
        quota: Number(flashEdit.quota),
      });
      setEditingFlashId(null);
      await syncAfterMutation('Flash sale updated');
    } catch (ex) {
      flashAlert(ex.message, true);
    }
  };

  const handleToggleFlash = async (fs) => {
    try {
      await api.adminUpdateFlashSale(fs.id, { active: !fs.active });
      await syncAfterMutation(fs.active ? 'Flash sale paused' : 'Flash sale activated');
    } catch (ex) {
      flashAlert(ex.message, true);
    }
  };

  const handleExtendFlash = async (fs, hours = 6) => {
    try {
      await api.adminUpdateFlashSale(fs.id, { extendHours: hours, active: true });
      await syncAfterMutation(`Extended "${fs.title}" by +${hours}h`);
    } catch (ex) {
      flashAlert(ex.message, true);
    }
  };

  const handleDeleteFlash = async (fs) => {
    if (!window.confirm(`Delete flash sale "${fs.title}"?`)) return;
    try {
      await api.adminDeleteFlashSale(fs.id);
      await syncAfterMutation('Flash sale deleted');
    } catch (ex) {
      flashAlert(ex.message, true);
    }
  };

  // ---- Handlers: Promos ----
  const handleCreatePromo = async (e) => {
    e.preventDefault();
    try {
      await api.adminCreatePromo({
        code: newPromo.code.trim().toUpperCase(),
        discountType: newPromo.discountType,
        discountValue: Number(newPromo.discountValue),
        minSubtotal: Number(newPromo.minSubtotal || 0),
        maxUses: newPromo.maxUses ? Number(newPromo.maxUses) : null,
        expiresAt: newPromo.expiresAt ? new Date(newPromo.expiresAt).toISOString() : null,
        description: newPromo.description.trim(),
        active: true,
      });
      setNewPromo({
        code: '',
        discountType: 'percent',
        discountValue: '15',
        minSubtotal: '80',
        maxUses: '100',
        expiresAt: '',
        description: '',
      });
      await syncAfterMutation('Promo code created');
    } catch (ex) {
      flashAlert(ex.message, true);
    }
  };

  const startEditPromo = (p) => {
    setEditingPromoId(p.id);
    setPromoEdit({
      code: p.code,
      discountType: p.discountType,
      discountValue: String(p.discountValue),
      minSubtotal: String(p.minSubtotal),
      maxUses: p.maxUses ?? '',
      description: p.description || '',
    });
  };

  const handleSavePromo = async (e, id) => {
    e.preventDefault();
    try {
      await api.adminUpdatePromo(id, {
        code: promoEdit.code,
        discountType: promoEdit.discountType,
        discountValue: Number(promoEdit.discountValue),
        minSubtotal: Number(promoEdit.minSubtotal || 0),
        maxUses: promoEdit.maxUses !== '' ? Number(promoEdit.maxUses) : null,
        description: promoEdit.description,
      });
      setEditingPromoId(null);
      await syncAfterMutation('Promo code updated');
    } catch (ex) {
      flashAlert(ex.message, true);
    }
  };

  const handleTogglePromo = async (p) => {
    try {
      await api.adminUpdatePromo(p.id, { active: !p.active });
      await syncAfterMutation(p.active ? `${p.code} deactivated` : `${p.code} activated`);
    } catch (ex) {
      flashAlert(ex.message, true);
    }
  };

  const handleDeletePromo = async (p) => {
    if (!window.confirm(`Delete promo code "${p.code}"?`)) return;
    try {
      await api.adminDeletePromo(p.id);
      await syncAfterMutation(`Deleted promo ${p.code}`);
    } catch (ex) {
      flashAlert(ex.message, true);
    }
  };

  // ---- Handlers: Orders, Reviews, Waitlist ----
  const handleStatusChange = async (orderId, status) => {
    try {
      await api.adminUpdateOrderStatus(orderId, status);
      await syncAfterMutation(`Order status updated to ${status}`);
    } catch (ex) {
      flashAlert(ex.message, true);
    }
  };

  const handleDeleteReview = async (rev) => {
    if (!window.confirm(`Delete review by ${rev.authorName}?`)) return;
    try {
      await api.adminDeleteReview(rev.id);
      await syncAfterMutation('Review removed');
    } catch (ex) {
      flashAlert(ex.message, true);
    }
  };

  const handleDeleteWaitlist = async (sub) => {
    try {
      await api.adminDeleteWaitlist(sub.id);
      await syncAfterMutation(`Removed ${sub.email}`);
    } catch (ex) {
      flashAlert(ex.message, true);
    }
  };

  const products = overview?.inventory || [];
  const filteredProducts = products.filter((p) => {
    const q = prodSearch.trim().toLowerCase();
    if (!q) return true;
    return `${p.name} ${p.category} ${p.badge}`.toLowerCase().includes(q);
  });
  const filteredOrders =
    orderStatusFilter === 'All'
      ? orders
      : orders.filter((o) => o.status === orderStatusFilter);

  return (
    <div className="admin-shell">
      <header className="admin-top">
        <div className="admin-top-left">
          <a
            href="#top"
            className="brand"
            onClick={(e) => {
              e.preventDefault();
              onBackToStore();
            }}
          >
            TREAD LAB<i>.</i>
          </a>
          <span className="admin-kicker">Admin Studio</span>
        </div>

        <div className="admin-top-right">
          <span className="admin-user-label">{user?.email}</span>
          <button type="button" className="btn btn-outline" onClick={onBackToStore}>
            ← Back to store
          </button>
          <button type="button" className="btn" onClick={onLogout}>
            Sign out
          </button>
        </div>
      </header>

      <div className="admin-layout">
        <aside className="admin-side" aria-label="Admin navigation">
          <p className="kick" style={{ marginBottom: '12px' }}>
            Manage
          </p>
          <nav className="admin-nav">
            {SIDEBAR_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={section === item.id ? 'page' : undefined}
                onClick={() => {
                  setSection(item.id);
                  setErr('');
                  setOk('');
                }}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </aside>

        <main className="admin-main">
          {err && (
            <div className="alert-err" role="alert">
              {err}
            </div>
          )}
          {ok && (
            <div className="alert-ok" role="status">
              {ok}
            </div>
          )}

          {loading && !overview ? (
            <div className="admin-card">Loading studio data…</div>
          ) : (
            <>
              {/* ---- OVERVIEW ---- */}
              {section === 'overview' && overview && (
                <div className="admin-stack">
                  <div className="admin-title-row">
                    <div>
                      <p className="kick">Snapshot</p>
                      <h1>Store overview</h1>
                    </div>
                  </div>

                  <div className="metrics-grid">
                    <div className="metric-card accent-orange">
                      <small>Revenue</small>
                      <b>{formatMoney(overview.revenue)}</b>
                    </div>
                    <div className="metric-card">
                      <small>Orders</small>
                      <b>{overview.totalOrders}</b>
                    </div>
                    <div className="metric-card accent-blue">
                      <small>Live Flash</small>
                      <b>{overview.activeFlashSalesCount}</b>
                    </div>
                    <div className="metric-card">
                      <small>Waitlist</small>
                      <b>{overview.waitlistCount}</b>
                    </div>
                  </div>

                  <div className="admin-card">
                    <div className="admin-card-head">
                      <h2>Low stock alerts</h2>
                      <span className="admin-pill-soft">{overview.lowStock.length} size SKUs ≤ 3</span>
                    </div>
                    {overview.lowStock.length === 0 ? (
                      <p style={{ color: 'var(--soft)', margin: 0 }}>All sizes are well stocked.</p>
                    ) : (
                      <div className="low-stock-list">
                        {overview.lowStock.map((ls) => (
                          <div key={ls.sizeId} className="low-stock-row">
                            <span>
                              <b>{ls.productName}</b> · {ls.colorName} · EU {ls.sizeLabel}
                            </span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                              <span className="status-pill cancelled">{ls.stock} left</span>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => handleSaveStock(ls.sizeId, ls.stock + 5)}
                              >
                                +5 restock
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="admin-card">
                    <div className="admin-card-head">
                      <h2>Recent orders</h2>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setSection('orders')}
                      >
                        View all →
                      </button>
                    </div>
                    <div className="order-list">
                      {orders.slice(0, 4).map((o) => (
                        <div key={o.id} className="order-row-flat">
                          <div>
                            <b>{o.orderNumber}</b> · {o.customerName}
                            <div className="admin-muted">
                              {o.items.length} item{o.items.length === 1 ? '' : 's'} ·{' '}
                              {formatMoney(o.total)}
                            </div>
                          </div>
                          <span className={`status-pill ${o.status}`}>{o.status}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ---- PRODUCTS CRUD ---- */}
              {section === 'products' && (
                <div className="admin-stack">
                  <div className="admin-title-row">
                    <div>
                      <p className="kick">Catalog</p>
                      <h1>Products &amp; Stock</h1>
                    </div>
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                      <input
                        type="search"
                        className="admin-search"
                        placeholder="Search products…"
                        value={prodSearch}
                        onChange={(e) => setProdSearch(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn"
                        onClick={() => setShowNewProduct((v) => !v)}
                      >
                        {showNewProduct ? 'Close form' : '+ New shoe drop'}
                      </button>
                    </div>
                  </div>

                  {showNewProduct && (
                    <form className="admin-card form-grid" onSubmit={handleCreateProduct}>
                      <h2>Add new shoe model</h2>
                      <div className="form-row-2">
                        <div className="field">
                          <label htmlFor="np-name">Model name</label>
                          <input
                            id="np-name"
                            required
                            value={newProduct.name}
                            onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label htmlFor="np-cat">Category</label>
                          <select
                            id="np-cat"
                            value={newProduct.category}
                            onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
                          >
                            <option value="Runners">Runners</option>
                            <option value="Court">Court</option>
                            <option value="Trail">Trail</option>
                            <option value="Slides">Slides</option>
                          </select>
                        </div>
                      </div>
                      <div className="form-row-2">
                        <div className="field">
                          <label htmlFor="np-price">Base price ($)</label>
                          <input
                            id="np-price"
                            type="number"
                            min="1"
                            step="0.01"
                            required
                            value={newProduct.price}
                            onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label htmlFor="np-badge">Badge label</label>
                          <input
                            id="np-badge"
                            value={newProduct.badge}
                            onChange={(e) => setNewProduct({ ...newProduct, badge: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="form-row-2">
                        <div className="field">
                          <label htmlFor="np-color">First colorway name</label>
                          <input
                            id="np-color"
                            required
                            value={newProduct.colorName}
                            onChange={(e) => setNewProduct({ ...newProduct, colorName: e.target.value })}
                          />
                        </div>
                        <div className="field">
                          <label htmlFor="np-stock">Initial stock / EU size</label>
                          <input
                            id="np-stock"
                            type="number"
                            min="0"
                            required
                            value={newProduct.initialStock}
                            onChange={(e) =>
                              setNewProduct({ ...newProduct, initialStock: e.target.value })
                            }
                          />
                        </div>
                      </div>
                      <div className="form-row-2">
                        <div className="field">
                          <label htmlFor="np-img">Studio photo preset</label>
                          <select
                            id="np-img"
                            value={newProduct.imageUrl}
                            onChange={(e) => setNewProduct({ ...newProduct, imageUrl: e.target.value })}
                          >
                            {IMAGE_PRESETS.map((p) => (
                              <option key={p.value} value={p.value}>
                                {p.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="field">
                          <label>Backdrop tint</label>
                          <div className="tint-row">
                            {TINT_PRESETS.map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                aria-label={`Tint ${hex}`}
                                className={`tint-swatch${newProduct.tint === hex ? ' on' : ''}`}
                                style={{ background: hex }}
                                onClick={() => setNewProduct({ ...newProduct, tint: hex })}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="field">
                        <label htmlFor="np-blurb">Description</label>
                        <textarea
                          id="np-blurb"
                          required
                          minLength={10}
                          value={newProduct.blurb}
                          onChange={(e) => setNewProduct({ ...newProduct, blurb: e.target.value })}
                        />
                      </div>
                      <div>
                        <button type="submit" className="btn">
                          Publish shoe drop
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="admin-stack">
                    {filteredProducts.map((prod) => (
                      <div key={prod.id} className="admin-card">
                        <div className="admin-prod-head">
                          <div className="admin-prod-info">
                            <img
                              src={prod.variants[0]?.imageUrl}
                              alt={prod.name}
                              className="admin-prod-thumb"
                              style={{ background: prod.tint }}
                            />
                            <div>
                              <h3>
                                {prod.name}{' '}
                                <span className="admin-pill-soft">{prod.category}</span>
                                {prod.flashSale && (
                                  <span className="flash-inline-pill" style={{ marginLeft: '8px' }}>
                                    FLASH −{prod.flashSale.discountPercent}%
                                  </span>
                                )}
                              </h3>
                              <p className="admin-muted">
                                {prod.flashSale ? (
                                  <>
                                    <s className="old-price">{formatMoney(prod.originalPrice)}</s>{' '}
                                    <b>{formatMoney(prod.price)}</b>
                                  </>
                                ) : (
                                  <b>{formatMoney(prod.originalPrice ?? prod.price)}</b>
                                )}{' '}
                                · {prod.badge} · {prod.variants.length} colorway
                                {prod.variants.length === 1 ? '' : 's'}
                              </p>
                            </div>
                          </div>

                          <div className="admin-actions">
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() =>
                                editingProductId === prod.id
                                  ? setEditingProductId(null)
                                  : startEditProduct(prod)
                              }
                            >
                              {editingProductId === prod.id ? 'Cancel' : 'Edit'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() =>
                                setVariantFormProdId((cur) => (cur === prod.id ? null : prod.id))
                              }
                            >
                              + Colorway
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDeleteProduct(prod)}
                            >
                              Delete
                            </button>
                          </div>
                        </div>

                        {editingProductId === prod.id && (
                          <form
                            className="admin-subform form-grid"
                            onSubmit={(e) => handleSaveProduct(e, prod.id)}
                          >
                            <div className="form-row-2">
                              <div className="field">
                                <label>Name</label>
                                <input
                                  required
                                  value={productEdit.name}
                                  onChange={(e) =>
                                    setProductEdit({ ...productEdit, name: e.target.value })
                                  }
                                />
                              </div>
                              <div className="field">
                                <label>Category</label>
                                <select
                                  value={productEdit.category}
                                  onChange={(e) =>
                                    setProductEdit({ ...productEdit, category: e.target.value })
                                  }
                                >
                                  <option value="Runners">Runners</option>
                                  <option value="Court">Court</option>
                                  <option value="Trail">Trail</option>
                                  <option value="Slides">Slides</option>
                                </select>
                              </div>
                            </div>
                            <div className="form-row-2">
                              <div className="field">
                                <label>Base price ($)</label>
                                <input
                                  type="number"
                                  min="1"
                                  step="0.01"
                                  required
                                  value={productEdit.price}
                                  onChange={(e) =>
                                    setProductEdit({ ...productEdit, price: e.target.value })
                                  }
                                />
                              </div>
                              <div className="field">
                                <label>Badge</label>
                                <input
                                  value={productEdit.badge}
                                  onChange={(e) =>
                                    setProductEdit({ ...productEdit, badge: e.target.value })
                                  }
                                />
                              </div>
                            </div>
                            <div className="field">
                              <label>Description</label>
                              <textarea
                                required
                                minLength={10}
                                value={productEdit.blurb}
                                onChange={(e) =>
                                  setProductEdit({ ...productEdit, blurb: e.target.value })
                                }
                              />
                            </div>
                            <div>
                              <button type="submit" className="btn btn-sm">
                                Save changes
                              </button>
                            </div>
                          </form>
                        )}

                        {variantFormProdId === prod.id && (
                          <form
                            className="admin-subform form-grid"
                            onSubmit={(e) => handleAddVariant(e, prod.id)}
                          >
                            <div className="form-row-2">
                              <div className="field">
                                <label>Color name</label>
                                <input
                                  required
                                  placeholder="Olive, Slate, Chalk…"
                                  value={variantDraft.colorName}
                                  onChange={(e) =>
                                    setVariantDraft({ ...variantDraft, colorName: e.target.value })
                                  }
                                />
                              </div>
                              <div className="field">
                                <label>Color swatch hex</label>
                                <input
                                  type="color"
                                  value={variantDraft.colorHex}
                                  onChange={(e) =>
                                    setVariantDraft({ ...variantDraft, colorHex: e.target.value })
                                  }
                                />
                              </div>
                            </div>
                            <div className="form-row-2">
                              <div className="field">
                                <label>Image preset</label>
                                <select
                                  value={variantDraft.imageUrl}
                                  onChange={(e) =>
                                    setVariantDraft({ ...variantDraft, imageUrl: e.target.value })
                                  }
                                >
                                  {IMAGE_PRESETS.map((p) => (
                                    <option key={p.value} value={p.value}>
                                      {p.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="field">
                                <label>Stock per EU size</label>
                                <input
                                  type="number"
                                  min="0"
                                  required
                                  value={variantDraft.initialStock}
                                  onChange={(e) =>
                                    setVariantDraft({ ...variantDraft, initialStock: e.target.value })
                                  }
                                />
                              </div>
                            </div>
                            <div>
                              <button type="submit" className="btn btn-sm">
                                Add colorway
                              </button>
                            </div>
                          </form>
                        )}

                        <div className="admin-variants">
                          {prod.variants.map((v) => (
                            <div key={v.id} className="admin-variant-row">
                              <div className="admin-variant-head">
                                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <i
                                    className="admin-color-dot"
                                    style={{ background: v.colorHex }}
                                  />
                                  <b>{v.colorName}</b>
                                </span>
                                {prod.variants.length > 1 && (
                                  <button
                                    type="button"
                                    className="remove-item"
                                    onClick={() => handleDeleteVariant(v)}
                                  >
                                    Remove colorway
                                  </button>
                                )}
                              </div>
                              <div className="inv-sizes">
                                {v.sizes.map((s) => (
                                  <div key={s.id} className="inv-size-chip">
                                    <span>EU {s.sizeLabel}</span>
                                    <input
                                      type="number"
                                      min="0"
                                      value={stockDrafts[s.id] ?? s.stock}
                                      onChange={(e) =>
                                        setStockDrafts((prev) => ({
                                          ...prev,
                                          [s.id]: e.target.value,
                                        }))
                                      }
                                    />
                                    <button
                                      type="button"
                                      className="inv-save-btn"
                                      onClick={() => handleSaveStock(s.id)}
                                    >
                                      Save
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ---- FLASH SALES CRUD ---- */}
              {section === 'flash' && (
                <div className="admin-stack">
                  <div className="admin-title-row">
                    <div>
                      <p className="kick">Urgency &amp; Quota</p>
                      <h1>Flash Sales</h1>
                    </div>
                  </div>

                  <form className="admin-card form-grid" onSubmit={handleCreateFlash}>
                    <h2>Launch new flash sale</h2>
                    <div className="form-row-2">
                      <div className="field">
                        <label htmlFor="fl-prod">Product</label>
                        <select
                          id="fl-prod"
                          required
                          value={newFlash.productId}
                          onChange={(e) => setNewFlash({ ...newFlash, productId: e.target.value })}
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({formatMoney(p.originalPrice ?? p.price)})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="field">
                        <label htmlFor="fl-title">Campaign label</label>
                        <input
                          id="fl-title"
                          required
                          value={newFlash.title}
                          onChange={(e) => setNewFlash({ ...newFlash, title: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="form-row-3">
                      <div className="field">
                        <label htmlFor="fl-pct">Discount (%)</label>
                        <input
                          id="fl-pct"
                          type="number"
                          min="5"
                          max="80"
                          required
                          value={newFlash.discountPercent}
                          onChange={(e) =>
                            setNewFlash({ ...newFlash, discountPercent: e.target.value })
                          }
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="fl-quota">Flash quota (pairs)</label>
                        <input
                          id="fl-quota"
                          type="number"
                          min="1"
                          required
                          value={newFlash.quota}
                          onChange={(e) => setNewFlash({ ...newFlash, quota: e.target.value })}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="fl-dur">Duration (hours)</label>
                        <input
                          id="fl-dur"
                          type="number"
                          min="1"
                          required
                          value={newFlash.durationHours}
                          onChange={(e) =>
                            setNewFlash({ ...newFlash, durationHours: e.target.value })
                          }
                        />
                      </div>
                    </div>
                    <div>
                      <button type="submit" className="btn">
                        Launch flash sale
                      </button>
                    </div>
                  </form>

                  <div className="admin-stack">
                    {flashSales.map((fs) => {
                      const pct = Math.min(100, Math.round((fs.claimed / Math.max(1, fs.quota)) * 100));
                      return (
                        <div key={fs.id} className="admin-card">
                          <div className="admin-prod-head">
                            <div className="admin-prod-info">
                              <img
                                src={fs.primaryImageUrl}
                                alt={fs.productName}
                                className="admin-prod-thumb"
                                style={{ background: fs.tint }}
                              />
                              <div>
                                <h3>
                                  {fs.productName}{' '}
                                  <span className={`status-pill ${fs.isLive ? 'delivered' : fs.isExpired ? 'cancelled' : 'processing'}`}>
                                    {fs.isLive ? 'Live' : fs.isExpired ? 'Expired' : 'Paused'}
                                  </span>
                                </h3>
                                <p className="admin-muted">
                                  {fs.title} · <s className="old-price">{formatMoney(fs.originalPrice)}</s>{' '}
                                  <b>{formatMoney(fs.flashPrice)}</b> (−{fs.discountPercent}%)
                                </p>
                                <div className="flash-meter" style={{ maxWidth: '280px', marginTop: '8px' }}>
                                  <span>
                                    <i style={{ width: `${pct}%` }} />
                                  </span>
                                  <small>
                                    {fs.claimed}/{fs.quota} claimed · Ends{' '}
                                    {new Date(fs.endsAt).toLocaleString()}
                                  </small>
                                </div>
                              </div>
                            </div>

                            <div className="admin-actions">
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => handleToggleFlash(fs)}
                              >
                                {fs.active ? 'Pause' : 'Activate'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => handleExtendFlash(fs, 6)}
                              >
                                +6h
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() =>
                                  editingFlashId === fs.id
                                    ? setEditingFlashId(null)
                                    : startEditFlash(fs)
                                }
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => handleDeleteFlash(fs)}
                              >
                                Delete
                              </button>
                            </div>
                          </div>

                          {editingFlashId === fs.id && (
                            <form
                              className="admin-subform form-grid"
                              onSubmit={(e) => handleSaveFlash(e, fs.id)}
                            >
                              <div className="form-row-3">
                                <div className="field">
                                  <label>Title</label>
                                  <input
                                    required
                                    value={flashEdit.title}
                                    onChange={(e) =>
                                      setFlashEdit({ ...flashEdit, title: e.target.value })
                                    }
                                  />
                                </div>
                                <div className="field">
                                  <label>Discount %</label>
                                  <input
                                    type="number"
                                    min="5"
                                    max="80"
                                    required
                                    value={flashEdit.discountPercent}
                                    onChange={(e) =>
                                      setFlashEdit({ ...flashEdit, discountPercent: e.target.value })
                                    }
                                  />
                                </div>
                                <div className="field">
                                  <label>Quota</label>
                                  <input
                                    type="number"
                                    min={fs.claimed}
                                    required
                                    value={flashEdit.quota}
                                    onChange={(e) =>
                                      setFlashEdit({ ...flashEdit, quota: e.target.value })
                                    }
                                  />
                                </div>
                              </div>
                              <div>
                                <button type="submit" className="btn btn-sm">
                                  Save flash sale
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ---- PROMOS CRUD ---- */}
              {section === 'promos' && (
                <div className="admin-stack">
                  <div className="admin-title-row">
                    <div>
                      <p className="kick">Discounts</p>
                      <h1>Promo Codes</h1>
                    </div>
                  </div>

                  <form className="admin-card form-grid" onSubmit={handleCreatePromo}>
                    <h2>Create promo code</h2>
                    <div className="form-row-3">
                      <div className="field">
                        <label htmlFor="pm-code">Code</label>
                        <input
                          id="pm-code"
                          required
                          placeholder="SNEAK15"
                          value={newPromo.code}
                          onChange={(e) =>
                            setNewPromo({ ...newPromo, code: e.target.value.toUpperCase() })
                          }
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="pm-type">Type</label>
                        <select
                          id="pm-type"
                          value={newPromo.discountType}
                          onChange={(e) =>
                            setNewPromo({ ...newPromo, discountType: e.target.value })
                          }
                        >
                          <option value="percent">Percent (%)</option>
                          <option value="fixed">Fixed ($)</option>
                        </select>
                      </div>
                      <div className="field">
                        <label htmlFor="pm-val">Value</label>
                        <input
                          id="pm-val"
                          type="number"
                          min="1"
                          required
                          value={newPromo.discountValue}
                          onChange={(e) =>
                            setNewPromo({ ...newPromo, discountValue: e.target.value })
                          }
                        />
                      </div>
                    </div>
                    <div className="form-row-3">
                      <div className="field">
                        <label htmlFor="pm-min">Min. subtotal ($)</label>
                        <input
                          id="pm-min"
                          type="number"
                          min="0"
                          value={newPromo.minSubtotal}
                          onChange={(e) =>
                            setNewPromo({ ...newPromo, minSubtotal: e.target.value })
                          }
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="pm-max">Max uses (blank = unlimited)</label>
                        <input
                          id="pm-max"
                          type="number"
                          min="1"
                          value={newPromo.maxUses}
                          onChange={(e) => setNewPromo({ ...newPromo, maxUses: e.target.value })}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="pm-exp">Expiry date (optional)</label>
                        <input
                          id="pm-exp"
                          type="date"
                          value={newPromo.expiresAt}
                          onChange={(e) => setNewPromo({ ...newPromo, expiresAt: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="field">
                      <label htmlFor="pm-desc">Description</label>
                      <input
                        id="pm-desc"
                        placeholder="Short note shown inside bag drawer"
                        value={newPromo.description}
                        onChange={(e) => setNewPromo({ ...newPromo, description: e.target.value })}
                      />
                    </div>
                    <div>
                      <button type="submit" className="btn">
                        Create promo code
                      </button>
                    </div>
                  </form>

                  <div className="admin-stack">
                    {promos.map((p) => (
                      <div key={p.id} className="admin-card">
                        <div className="admin-prod-head">
                          <div>
                            <h3>
                              {p.code}{' '}
                              <span className={`status-pill ${p.active ? 'delivered' : 'cancelled'}`}>
                                {p.active ? 'Active' : 'Off'}
                              </span>
                            </h3>
                            <p className="admin-muted">
                              {p.discountType === 'percent'
                                ? `${p.discountValue}% off`
                                : `$${p.discountValue} off`}{' '}
                              · min {formatMoney(p.minSubtotal)} · used {p.usedCount}
                              {p.maxUses != null ? ` / ${p.maxUses}` : ''}
                              {p.expiresAt ? ` · exp ${new Date(p.expiresAt).toLocaleDateString()}` : ''}
                            </p>
                            {p.description && (
                              <p className="admin-muted" style={{ marginTop: '4px' }}>
                                {p.description}
                              </p>
                            )}
                          </div>
                          <div className="admin-actions">
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => handleTogglePromo(p)}
                            >
                              {p.active ? 'Disable' : 'Enable'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() =>
                                editingPromoId === p.id ? setEditingPromoId(null) : startEditPromo(p)
                              }
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDeletePromo(p)}
                            >
                              Delete
                            </button>
                          </div>
                        </div>

                        {editingPromoId === p.id && (
                          <form
                            className="admin-subform form-grid"
                            onSubmit={(e) => handleSavePromo(e, p.id)}
                          >
                            <div className="form-row-3">
                              <div className="field">
                                <label>Code</label>
                                <input
                                  required
                                  value={promoEdit.code}
                                  onChange={(e) =>
                                    setPromoEdit({ ...promoEdit, code: e.target.value.toUpperCase() })
                                  }
                                />
                              </div>
                              <div className="field">
                                <label>Value ({promoEdit.discountType})</label>
                                <input
                                  type="number"
                                  min="1"
                                  required
                                  value={promoEdit.discountValue}
                                  onChange={(e) =>
                                    setPromoEdit({ ...promoEdit, discountValue: e.target.value })
                                  }
                                />
                              </div>
                              <div className="field">
                                <label>Min subtotal ($)</label>
                                <input
                                  type="number"
                                  min="0"
                                  value={promoEdit.minSubtotal}
                                  onChange={(e) =>
                                    setPromoEdit({ ...promoEdit, minSubtotal: e.target.value })
                                  }
                                />
                              </div>
                            </div>
                            <div className="form-row-2">
                              <div className="field">
                                <label>Max uses</label>
                                <input
                                  type="number"
                                  min="1"
                                  value={promoEdit.maxUses}
                                  onChange={(e) =>
                                    setPromoEdit({ ...promoEdit, maxUses: e.target.value })
                                  }
                                />
                              </div>
                              <div className="field">
                                <label>Description</label>
                                <input
                                  value={promoEdit.description}
                                  onChange={(e) =>
                                    setPromoEdit({ ...promoEdit, description: e.target.value })
                                  }
                                />
                              </div>
                            </div>
                            <div>
                              <button type="submit" className="btn btn-sm">
                                Save promo
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ---- ORDERS ---- */}
              {section === 'orders' && (
                <div className="admin-stack">
                  <div className="admin-title-row">
                    <div>
                      <p className="kick">Fulfillment</p>
                      <h1>Orders ({filteredOrders.length})</h1>
                    </div>
                    <div className="filters">
                      {['All', 'processing', 'shipped', 'delivered', 'cancelled'].map((st) => (
                        <button
                          key={st}
                          type="button"
                          aria-selected={orderStatusFilter === st}
                          onClick={() => setOrderStatusFilter(st)}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="order-list">
                    {filteredOrders.map((o) => (
                      <div key={o.id} className="admin-card">
                        <div className="order-top">
                          <div>
                            <b>{o.orderNumber}</b> · {o.customerName}{' '}
                            <span className="admin-muted">({o.customerEmail})</span>
                          </div>
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <span className={`status-pill ${o.status}`}>{o.status}</span>
                            <select
                              aria-label={`Status for ${o.orderNumber}`}
                              value={o.status}
                              onChange={(e) => handleStatusChange(o.id, e.target.value)}
                              className="admin-select"
                            >
                              <option value="processing">processing</option>
                              <option value="shipped">shipped</option>
                              <option value="delivered">delivered</option>
                              <option value="cancelled">cancelled</option>
                            </select>
                          </div>
                        </div>
                        <p className="admin-muted" style={{ margin: '6px 0 10px' }}>
                          {o.shippingAddress}, {o.city} {o.postalCode} · {o.customerPhone} ·{' '}
                          {o.paymentMethod.replace('_', ' ')}
                          {o.promoCode ? ` · Promo: ${o.promoCode}` : ''}
                        </p>
                        <div className="order-items-mini">
                          {o.items.map((it) => (
                            <div key={it.id} className="order-item-row">
                              <img src={it.imageUrl} alt={it.productName} />
                              <span>
                                {it.productName} ({it.colorName}, EU {it.sizeLabel}) × {it.quantity}
                                {it.flashSaleId ? ' · Flash' : ''}
                              </span>
                              <b>{formatMoney(it.lineTotal)}</b>
                            </div>
                          ))}
                        </div>
                        <div className="order-top" style={{ borderTop: '1px solid #efece7', paddingTop: '10px', marginTop: '10px' }}>
                          <span className="admin-muted">
                            Subtotal {formatMoney(o.subtotal)} · Discount −{formatMoney(o.discount)} · Shipping{' '}
                            {o.shippingCost === 0 ? 'Free' : formatMoney(o.shippingCost)}
                          </span>
                          <b>Total {formatMoney(o.total)}</b>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ---- CUSTOMERS & WAITLIST ---- */}
              {section === 'customers' && (
                <div className="admin-stack">
                  <div className="admin-title-row">
                    <div>
                      <p className="kick">Community</p>
                      <h1>Customers &amp; Waitlist</h1>
                    </div>
                  </div>

                  <div className="admin-card">
                    <h2>Accounts ({customers.length})</h2>
                    <div className="order-list" style={{ marginTop: '12px' }}>
                      {customers.map((c) => (
                        <div key={c.id} className="order-row-flat">
                          <div>
                            <b>{c.fullName}</b>{' '}
                            <span className="admin-pill-soft">{c.role}</span>
                            <div className="admin-muted">
                              {c.email}
                              {c.phone ? ` · ${c.phone}` : ''}
                            </div>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <b>{formatMoney(c.totalSpent)}</b>
                            <div className="admin-muted">
                              {c.orderCount} order{c.orderCount === 1 ? '' : 's'}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="admin-card">
                    <h2>Friday drop waitlist ({waitlist.length})</h2>
                    <div className="order-list" style={{ marginTop: '12px' }}>
                      {waitlist.map((w) => (
                        <div key={w.id} className="order-row-flat">
                          <div>
                            <b>{w.email}</b>
                            <div className="admin-muted">
                              Joined {new Date(w.createdAt).toLocaleDateString()}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="remove-item"
                            onClick={() => handleDeleteWaitlist(w)}
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ---- REVIEWS ---- */}
              {section === 'reviews' && (
                <div className="admin-stack">
                  <div className="admin-title-row">
                    <div>
                      <p className="kick">Moderation</p>
                      <h1>Reviews ({reviews.length})</h1>
                    </div>
                  </div>

                  <div className="admin-stack">
                    {reviews.map((rev) => (
                      <div key={rev.id} className="admin-card">
                        <div className="admin-prod-head">
                          <div className="admin-prod-info">
                            <img
                              src={rev.productImage}
                              alt={rev.productName}
                              className="admin-prod-thumb"
                              style={{ background: rev.tint }}
                            />
                            <div>
                              <p className="r-stars" style={{ marginBottom: '4px', fontSize: '14px' }}>
                                {'★'.repeat(rev.rating)}
                                <span>{'★'.repeat(Math.max(0, 5 - rev.rating))}</span>
                              </p>
                              <p style={{ margin: '0 0 6px', fontSize: '15px' }}>{rev.quote}</p>
                              <p className="admin-muted">
                                <b>{rev.authorName}</b> · {rev.location} · {rev.productName}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDeleteReview(rev)}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

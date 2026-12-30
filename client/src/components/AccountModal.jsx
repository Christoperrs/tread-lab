import React, { useEffect, useState } from 'react';
import { api, formatMoney } from '../api.js';

export default function AccountModal({
  open,
  initialTab = 'signin',
  user,
  onClose,
  onAuthChange,
  onCatalogMutated,
  onNotify,
}) {
  const [tab, setTab] = useState(initialTab);
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);

  // Auth forms
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');

  // Track order form
  const [trackNumber, setTrackNumber] = useState('TL-2026-1001');
  const [trackEmail, setTrackEmail] = useState('maya@treadlab.store');
  const [trackedOrders, setTrackedOrders] = useState([]);

  // Signed-in orders & profile
  const [myOrders, setMyOrders] = useState([]);
  const [profile, setProfile] = useState({ fullName: '', phone: '', defaultAddress: '' });

  // Admin state
  const [adminData, setAdminData] = useState(null);
  const [adminOrders, setAdminOrders] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [adminSubTab, setAdminSubTab] = useState('orders');
  const [stockDrafts, setStockDrafts] = useState({});
  const [newDrop, setNewDrop] = useState({
    name: '',
    category: 'Runners',
    price: '142',
    tint: '#4ba3c7',
    colorName: 'Chalk',
    colorHex: '#f3f1ec',
    imageUrl: '/images/shoes/runner-chalk.jpg',
    blurb: '',
    initialStock: '8',
  });

  useEffect(() => {
    if (!open) return;
    setErr('');
    setOk('');
    if (user) {
      setProfile({
        fullName: user.fullName || '',
        phone: user.phone || '',
        defaultAddress: user.defaultAddress || '',
      });
      if (initialTab === 'admin' && user.role === 'admin') setTab('admin');
      else if (initialTab === 'track') setTab('track');
      else setTab('orders');
    } else {
      setTab(initialTab === 'track' ? 'track' : initialTab === 'signup' ? 'signup' : 'signin');
    }
  }, [open, user, initialTab]);

  useEffect(() => {
    if (!open || !user) return;
    if (tab === 'orders') {
      api
        .getOrders()
        .then((r) => setMyOrders(r.orders || []))
        .catch(() => setMyOrders([]));
    } else if (tab === 'admin' && user.role === 'admin') {
      loadAdmin();
    }
  }, [open, user, tab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const loadAdmin = async () => {
    try {
      const [ov, ord, wl] = await Promise.all([
        api.adminOverview(),
        api.adminOrders(),
        api.adminWaitlist(),
      ]);
      setAdminData(ov);
      setAdminOrders(ord.orders || []);
      setWaitlist(wl.subscribers || []);
      const drafts = {};
      for (const p of ov.inventory || []) {
        for (const v of p.variants || []) {
          for (const s of v.sizes || []) {
            drafts[s.id] = s.stock;
          }
        }
      }
      setStockDrafts(drafts);
    } catch (e) {
      setErr(e.message);
    }
  };

  if (!open) return null;

  const handleLogin = async (e) => {
    e.preventDefault();
    setErr('');
    setOk('');
    setBusy(true);
    try {
      const res = await api.login(loginEmail.trim(), loginPassword);
      await onAuthChange(res.user);
      onNotify?.(`Welcome back, ${res.user.fullName}`);
      setTab(res.user.role === 'admin' ? 'admin' : 'orders');
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setErr('');
    setOk('');
    setBusy(true);
    try {
      const res = await api.register(regName.trim(), regEmail.trim(), regPassword);
      await onAuthChange(res.user);
      onNotify?.(`Account created — welcome, ${res.user.fullName}`);
      setTab('orders');
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await api.logout();
    await onAuthChange(null);
    setMyOrders([]);
    setAdminData(null);
    setTab('signin');
    onNotify?.('Signed out');
  };

  const handleTrack = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const res = await api.trackOrder(trackNumber.trim(), trackEmail.trim());
      setTrackedOrders(res.orders || []);
    } catch (ex) {
      setTrackedOrders([]);
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setErr('');
    setOk('');
    setBusy(true);
    try {
      const res = await api.updateProfile(profile);
      await onAuthChange(res.user);
      setOk('Profile saved.');
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCancelOrder = async (orderId) => {
    setErr('');
    try {
      await api.cancelOrder(orderId);
      const res = await api.getOrders();
      setMyOrders(res.orders || []);
      onCatalogMutated?.();
      onNotify?.('Order cancelled & stock restored');
    } catch (ex) {
      setErr(ex.message);
    }
  };

  const handleStatusChange = async (orderId, status) => {
    setErr('');
    try {
      await api.adminUpdateOrderStatus(orderId, status);
      await loadAdmin();
      onCatalogMutated?.();
      onNotify?.(`Order status updated to ${status}`);
    } catch (ex) {
      setErr(ex.message);
    }
  };

  const handleSaveStock = async (sizeId) => {
    const val = Number(stockDrafts[sizeId]);
    if (!Number.isInteger(val) || val < 0) return;
    try {
      await api.adminUpdateStock(sizeId, val);
      await loadAdmin();
      onCatalogMutated?.();
      onNotify?.('Stock count updated');
    } catch (ex) {
      setErr(ex.message);
    }
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    setErr('');
    setOk('');
    try {
      await api.adminCreateProduct({
        ...newDrop,
        price: Number(newDrop.price),
        initialStock: Number(newDrop.initialStock),
      });
      setOk(`Created "${newDrop.name}" and added to the live shop!`);
      setNewDrop({
        ...newDrop,
        name: '',
        blurb: '',
      });
      await loadAdmin();
      onCatalogMutated?.();
    } catch (ex) {
      setErr(ex.message);
    }
  };

  return (
    <div className="sheet-box" role="dialog" aria-modal="true" aria-label="Account and store manager">
      <div className="sheet-veil" onClick={onClose} />
      <div className={`sheet${tab === 'admin' ? ' wide' : ''}`}>
        <div className="sheet-head">
          <div>
            <h2>{user ? user.fullName : 'Account'}</h2>
            <p>{user ? `${user.email} · ${user.role}` : 'Sign in, create an account, or track a guest order'}</p>
          </div>
          <button type="button" className="sheet-close" aria-label="Close account modal" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="sheet-body">
          <div className="sheet-tabs" role="tablist">
            {!user ? (
              <>
                <button type="button" role="tab" aria-selected={tab === 'signin'} onClick={() => { setTab('signin'); setErr(''); }}>
                  Sign in
                </button>
                <button type="button" role="tab" aria-selected={tab === 'signup'} onClick={() => { setTab('signup'); setErr(''); }}>
                  Create account
                </button>
                <button type="button" role="tab" aria-selected={tab === 'track'} onClick={() => { setTab('track'); setErr(''); }}>
                  Track order
                </button>
              </>
            ) : (
              <>
                <button type="button" role="tab" aria-selected={tab === 'orders'} onClick={() => { setTab('orders'); setErr(''); }}>
                  My orders
                </button>
                <button type="button" role="tab" aria-selected={tab === 'profile'} onClick={() => { setTab('profile'); setErr(''); }}>
                  Profile
                </button>
                <button type="button" role="tab" aria-selected={tab === 'track'} onClick={() => { setTab('track'); setErr(''); }}>
                  Track order
                </button>
                {user.role === 'admin' && (
                  <button type="button" role="tab" aria-selected={tab === 'admin'} onClick={() => { setTab('admin'); setErr(''); }}>
                    Store Manager
                  </button>
                )}
                <button type="button" onClick={handleLogout} style={{ marginLeft: 'auto' }}>
                  Sign out
                </button>
              </>
            )}
          </div>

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

          {tab === 'signin' && (
            <>
              <form className="form-grid" onSubmit={handleLogin}>
                <div className="field">
                  <label htmlFor="li-email">Email</label>
                  <input
                    id="li-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="username"
                    spellCheck="false"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="li-pw">Password</label>
                  <div className="pw-wrap">
                    <input
                      id="li-pw"
                      name="password"
                      type={showPw ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="pw-toggle"
                      aria-pressed={showPw}
                      onClick={() => setShowPw((v) => !v)}
                    >
                      {showPw ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>
                <button type="submit" className="btn" disabled={busy}>
                  {busy ? 'Signing in…' : 'Sign in'}
                </button>
              </form>

              <div className="demo-box">
                <span>Local demo accounts (click to auto-fill):</span>
                <div className="demo-btns">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginEmail('maya@treadlab.store');
                      setLoginPassword('Customer123!');
                    }}
                  >
                    Fill Customer (maya@treadlab.store)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginEmail('admin@treadlab.store');
                      setLoginPassword('Admin123!');
                    }}
                  >
                    Fill Admin (admin@treadlab.store)
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === 'signup' && (
            <form className="form-grid" onSubmit={handleRegister}>
              <div className="field">
                <label htmlFor="su-name">Full name</label>
                <input
                  id="su-name"
                  name="fullName"
                  type="text"
                  required
                  minLength={2}
                  autoComplete="name"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="su-email">Email</label>
                <input
                  id="su-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="username"
                  spellCheck="false"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="su-pw">New password</label>
                <span className="hint">Minimum 8 characters.</span>
                <div className="pw-wrap">
                  <input
                    id="su-pw"
                    name="new-password"
                    type={showPw ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="pw-toggle"
                    aria-pressed={showPw}
                    onClick={() => setShowPw((v) => !v)}
                  >
                    {showPw ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>
              <button type="submit" className="btn" disabled={busy}>
                {busy ? 'Creating…' : 'Create account'}
              </button>
            </form>
          )}

          {tab === 'track' && (
            <div className="form-grid">
              <form className="form-grid" onSubmit={handleTrack}>
                <div className="form-row-2">
                  <div className="field">
                    <label htmlFor="tr-num">Order number</label>
                    <input
                      id="tr-num"
                      type="text"
                      required
                      placeholder="TL-2026-1001"
                      value={trackNumber}
                      onChange={(e) => setTrackNumber(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="tr-email">Email used at checkout</label>
                    <input
                      id="tr-email"
                      type="email"
                      required
                      value={trackEmail}
                      onChange={(e) => setTrackEmail(e.target.value)}
                    />
                  </div>
                </div>
                <button type="submit" className="btn" disabled={busy}>
                  {busy ? 'Searching…' : 'Track order'}
                </button>
              </form>

              {trackedOrders.length > 0 && (
                <div className="order-list">
                  {trackedOrders.map((o) => (
                    <div key={o.id} className="order-card">
                      <div className="order-top">
                        <b>{o.orderNumber}</b>
                        <span className={`status-pill ${o.status}`}>{o.status}</span>
                      </div>
                      <div style={{ fontSize: '13px', color: '#6b6863' }}>
                        {o.shippingAddress}, {o.city} · Total: <b>{formatMoney(o.total)}</b>
                      </div>
                      <div className="order-items-mini">
                        {o.items.map((it) => (
                          <div key={it.id} className="order-item-row">
                            <img src={it.imageUrl} alt={it.productName} />
                            <span>
                              {it.productName} ({it.colorName}, EU {it.sizeLabel}) × {it.quantity}
                            </span>
                            <b>{formatMoney(it.lineTotal)}</b>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'profile' && user && (
            <form className="form-grid" onSubmit={handleSaveProfile}>
              <div className="field">
                <label htmlFor="pf-name">Full name</label>
                <input
                  id="pf-name"
                  type="text"
                  required
                  value={profile.fullName}
                  onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="pf-phone">Phone number</label>
                <input
                  id="pf-phone"
                  type="tel"
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="pf-addr">Default shipping address</label>
                <textarea
                  id="pf-addr"
                  value={profile.defaultAddress}
                  onChange={(e) => setProfile({ ...profile, defaultAddress: e.target.value })}
                />
              </div>
              <button type="submit" className="btn" disabled={busy}>
                Save profile
              </button>
            </form>
          )}

          {tab === 'orders' && user && (
            <div className="order-list">
              {myOrders.length === 0 ? (
                <p style={{ color: '#6b6863' }}>No orders placed yet. Add a pair to your bag to checkout.</p>
              ) : (
                myOrders.map((o) => (
                  <div key={o.id} className="order-card">
                    <div className="order-top">
                      <div>
                        <b>{o.orderNumber}</b>{' '}
                        <span style={{ color: '#6b6863', fontSize: '12.5px' }}>
                          · {new Date(o.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <span className={`status-pill ${o.status}`}>{o.status}</span>
                    </div>
                    <div className="order-items-mini">
                      {o.items.map((it) => (
                        <div key={it.id} className="order-item-row">
                          <img src={it.imageUrl} alt={it.productName} />
                          <span>
                            {it.productName} ({it.colorName}, EU {it.sizeLabel}) × {it.quantity}
                          </span>
                          <b>{formatMoney(it.lineTotal)}</b>
                        </div>
                      ))}
                    </div>
                    <div className="order-top" style={{ borderTop: '1px solid #efece7', paddingTop: '10px' }}>
                      <span style={{ fontSize: '14px' }}>
                        Total: <b>{formatMoney(o.total)}</b>
                      </span>
                      {o.status === 'processing' && (
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ padding: '7px 14px', fontSize: '12.5px' }}
                          onClick={() => handleCancelOrder(o.id)}
                        >
                          Cancel order
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'admin' && user?.role === 'admin' && adminData && (
            <div>
              <div className="metrics-grid">
                <div className="metric-card">
                  <small>Revenue</small>
                  <b>{formatMoney(adminData.revenue)}</b>
                </div>
                <div className="metric-card">
                  <small>Orders</small>
                  <b>{adminData.totalOrders}</b>
                </div>
                <div className="metric-card">
                  <small>Customers</small>
                  <b>{adminData.customers}</b>
                </div>
                <div className="metric-card">
                  <small>Waitlist</small>
                  <b>{adminData.waitlistCount}</b>
                </div>
              </div>

              <div className="sheet-tabs">
                <button type="button" aria-selected={adminSubTab === 'orders'} onClick={() => setAdminSubTab('orders')}>
                  Orders ({adminOrders.length})
                </button>
                <button type="button" aria-selected={adminSubTab === 'inventory'} onClick={() => setAdminSubTab('inventory')}>
                  Inventory ({adminData.lowStock.length} low)
                </button>
                <button type="button" aria-selected={adminSubTab === 'new'} onClick={() => setAdminSubTab('new')}>
                  + New shoe drop
                </button>
                <button type="button" aria-selected={adminSubTab === 'waitlist'} onClick={() => setAdminSubTab('waitlist')}>
                  Waitlist ({waitlist.length})
                </button>
              </div>

              {adminSubTab === 'orders' && (
                <div className="order-list">
                  {adminOrders.map((o) => (
                    <div key={o.id} className="order-card">
                      <div className="order-top">
                        <div>
                          <b>{o.orderNumber}</b> · {o.customerName}{' '}
                          <span style={{ color: '#6b6863', fontSize: '12.5px' }}>({o.customerEmail})</span>
                        </div>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <span className={`status-pill ${o.status}`}>{o.status}</span>
                          <select
                            aria-label={`Change status for ${o.orderNumber}`}
                            value={o.status}
                            onChange={(e) => handleStatusChange(o.id, e.target.value)}
                            style={{ padding: '5px 8px', borderRadius: '8px', border: '1px solid #cfccc6' }}
                          >
                            <option value="processing">processing</option>
                            <option value="shipped">shipped</option>
                            <option value="delivered">delivered</option>
                            <option value="cancelled">cancelled</option>
                          </select>
                        </div>
                      </div>
                      <div style={{ fontSize: '13px', color: '#55514c' }}>
                        {o.items.map((it) => `${it.productName} ${it.colorName} EU ${it.sizeLabel} ×${it.quantity}`).join(' · ')} — <b>{formatMoney(o.total)}</b>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {adminSubTab === 'inventory' && (
                <div className="inv-table">
                  {(adminData.inventory || []).map((prod) =>
                    prod.variants.map((v) => (
                      <div key={v.id} className="inv-row">
                        <div className="inv-head">
                          <span>
                            <b>{prod.name}</b> · {v.colorName} ({prod.category})
                          </span>
                          <span>{formatMoney(prod.price)}</span>
                        </div>
                        <div className="inv-sizes">
                          {v.sizes.map((s) => (
                            <div key={s.id} className="inv-size-chip">
                              <span>EU {s.sizeLabel}</span>
                              <input
                                type="number"
                                min="0"
                                aria-label={`${prod.name} ${v.colorName} EU ${s.sizeLabel} stock`}
                                value={stockDrafts[s.id] ?? s.stock}
                                onChange={(e) =>
                                  setStockDrafts((prev) => ({ ...prev, [s.id]: e.target.value }))
                                }
                              />
                              <button
                                type="button"
                                style={{
                                  border: 0,
                                  background: '#121212',
                                  color: '#fff',
                                  borderRadius: '6px',
                                  padding: '4px 8px',
                                  cursor: 'pointer',
                                  fontSize: '11px',
                                }}
                                onClick={() => handleSaveStock(s.id)}
                              >
                                Save
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {adminSubTab === 'new' && (
                <form className="form-grid" onSubmit={handleCreateProduct}>
                  <div className="form-row-2">
                    <div className="field">
                      <label htmlFor="nd-name">Model name</label>
                      <input
                        id="nd-name"
                        required
                        value={newDrop.name}
                        onChange={(e) => setNewDrop({ ...newDrop, name: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="nd-cat">Category</label>
                      <select
                        id="nd-cat"
                        value={newDrop.category}
                        onChange={(e) => setNewDrop({ ...newDrop, category: e.target.value })}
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
                      <label htmlFor="nd-price">Price ($)</label>
                      <input
                        id="nd-price"
                        type="number"
                        min="1"
                        required
                        value={newDrop.price}
                        onChange={(e) => setNewDrop({ ...newDrop, price: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="nd-stock">Initial stock per EU size</label>
                      <input
                        id="nd-stock"
                        type="number"
                        min="0"
                        required
                        value={newDrop.initialStock}
                        onChange={(e) => setNewDrop({ ...newDrop, initialStock: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="form-row-2">
                    <div className="field">
                      <label htmlFor="nd-color">Colorway name</label>
                      <input
                        id="nd-color"
                        required
                        value={newDrop.colorName}
                        onChange={(e) => setNewDrop({ ...newDrop, colorName: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="nd-img">Studio photo preset</label>
                      <select
                        id="nd-img"
                        value={newDrop.imageUrl}
                        onChange={(e) => setNewDrop({ ...newDrop, imageUrl: e.target.value })}
                      >
                        <option value="/images/shoes/runner-chalk.jpg">Apex Runner Chalk</option>
                        <option value="/images/shoes/runner-tomato.jpg">Apex Runner Tomato</option>
                        <option value="/images/shoes/court-cobalt.jpg">Court Low Cobalt</option>
                        <option value="/images/shoes/trail-cream.jpg">Ridge Trail Cream</option>
                        <option value="/images/shoes/high-sand.jpg">Varsity High Sand</option>
                        <option value="/images/shoes/slide-bone.jpg">Cloud Slide Bone</option>
                      </select>
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="nd-blurb">Description</label>
                    <textarea
                      id="nd-blurb"
                      required
                      minLength={10}
                      value={newDrop.blurb}
                      onChange={(e) => setNewDrop({ ...newDrop, blurb: e.target.value })}
                    />
                  </div>
                  <button type="submit" className="btn">
                    Publish shoe drop
                  </button>
                </form>
              )}

              {adminSubTab === 'waitlist' && (
                <div className="summary-card">
                  {waitlist.map((w) => (
                    <div key={w.id} className="summary-row">
                      <span>{w.email}</span>
                      <span>{new Date(w.createdAt).toLocaleDateString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

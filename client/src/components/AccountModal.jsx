import React, { useEffect, useState } from 'react';
import { api, formatMoney } from '../api.js';

export default function AccountModal({
  open,
  initialTab = 'signin',
  user,
  onClose,
  onAuthChange,
  onOpenAdminStudio,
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
      if (initialTab === 'track') setTab('track');
      else setTab('orders');
    } else {
      setTab(initialTab === 'track' ? 'track' : initialTab === 'signup' ? 'signup' : 'signin');
    }
  }, [open, user, initialTab]);

  useEffect(() => {
    if (!open || !user || tab !== 'orders') return;
    api
      .getOrders()
      .then((r) => setMyOrders(r.orders || []))
      .catch(() => setMyOrders([]));
  }, [open, user, tab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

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
      if (res.user.role === 'admin') {
        onClose();
        onOpenAdminStudio?.();
      } else {
        setTab('orders');
      }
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

  return (
    <div className="sheet-box" role="dialog" aria-modal="true" aria-label="Account">
      <div className="sheet-veil" onClick={onClose} />
      <div className="sheet">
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
          {user?.role === 'admin' && (
            <div className="admin-cta-banner">
              <div>
                <b>Admin Studio</b>
                <span>Manage products, flash sales, promos, orders, and reviews.</span>
              </div>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  onClose();
                  onOpenAdminStudio?.();
                }}
              >
                Open Studio →
              </button>
            </div>
          )}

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
        </div>
      </div>
    </div>
  );
}

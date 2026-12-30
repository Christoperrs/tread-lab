async function request(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    credentials: 'include',
    headers: {
      ...(options.body ? { 'content-type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
    ...options,
    body: options.body && typeof options.body !== 'string' ? JSON.stringify(options.body) : options.body,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  getStorefront: () => request('/storefront'),
  getProducts: (params = '') => request(`/products${params ? `?${params}` : ''}`),
  getProduct: (slug) => request(`/products/${encodeURIComponent(slug)}`),

  getCart: () => request('/cart'),
  addToCart: (variantId, sizeLabel, quantity = 1) =>
    request('/cart/items', { method: 'POST', body: { variantId, sizeLabel, quantity } }),
  updateCartItem: (itemId, quantity) =>
    request(`/cart/items/${itemId}`, { method: 'PATCH', body: { quantity } }),
  removeCartItem: (itemId) => request(`/cart/items/${itemId}`, { method: 'DELETE' }),

  getMe: () => request('/auth/me'),
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
  register: (fullName, email, password) =>
    request('/auth/register', { method: 'POST', body: { fullName, email, password } }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  updateProfile: (payload) => request('/auth/me', { method: 'PATCH', body: payload }),

  validatePromo: (code, subtotal) =>
    request('/promos/validate', { method: 'POST', body: { code, subtotal } }),
  createOrder: (payload) => request('/orders', { method: 'POST', body: payload }),
  getOrders: () => request('/orders'),
  trackOrder: (orderNumber, email) =>
    request(
      `/orders?orderNumber=${encodeURIComponent(orderNumber)}&email=${encodeURIComponent(email)}`
    ),
  cancelOrder: (orderId) => request(`/orders/${orderId}/cancel`, { method: 'PATCH' }),

  submitReview: (payload) => request('/reviews', { method: 'POST', body: payload }),
  joinWaitlist: (email) => request('/waitlist', { method: 'POST', body: { email } }),

  adminOverview: () => request('/admin/overview'),
  adminOrders: () => request('/admin/orders'),
  adminUpdateOrderStatus: (orderId, status) =>
    request(`/admin/orders/${orderId}/status`, { method: 'PATCH', body: { status } }),
  adminUpdateStock: (sizeId, stock) =>
    request(`/admin/inventory/${sizeId}`, { method: 'PATCH', body: { stock } }),
  adminCreateProduct: (payload) =>
    request('/admin/products', { method: 'POST', body: payload }),
  adminWaitlist: () => request('/admin/waitlist'),
};

export function formatMoney(n) {
  const num = Number(n || 0);
  return Number.isInteger(num) ? `$${num}` : `$${num.toFixed(2)}`;
}

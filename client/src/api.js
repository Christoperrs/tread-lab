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
  getFlashSales: () => request('/flash-sales'),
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

  // Admin overview & orders
  adminOverview: () => request('/admin/overview'),
  adminOrders: () => request('/admin/orders'),
  adminUpdateOrderStatus: (orderId, status) =>
    request(`/admin/orders/${orderId}/status`, { method: 'PATCH', body: { status } }),
  adminUpdateStock: (sizeId, stock) =>
    request(`/admin/inventory/${sizeId}`, { method: 'PATCH', body: { stock } }),

  // Admin products & variants CRUD
  adminCreateProduct: (payload) =>
    request('/admin/products', { method: 'POST', body: payload }),
  adminUpdateProduct: (id, payload) =>
    request(`/admin/products/${id}`, { method: 'PATCH', body: payload }),
  adminDeleteProduct: (id) =>
    request(`/admin/products/${id}`, { method: 'DELETE' }),
  adminAddVariant: (productId, payload) =>
    request(`/admin/products/${productId}/variants`, { method: 'POST', body: payload }),
  adminDeleteVariant: (variantId) =>
    request(`/admin/variants/${variantId}`, { method: 'DELETE' }),

  // Admin promos CRUD
  adminPromos: () => request('/admin/promos'),
  adminCreatePromo: (payload) =>
    request('/admin/promos', { method: 'POST', body: payload }),
  adminUpdatePromo: (id, payload) =>
    request(`/admin/promos/${id}`, { method: 'PATCH', body: payload }),
  adminDeletePromo: (id) =>
    request(`/admin/promos/${id}`, { method: 'DELETE' }),

  // Admin flash sales CRUD
  adminFlashSales: () => request('/admin/flash-sales'),
  adminCreateFlashSale: (payload) =>
    request('/admin/flash-sales', { method: 'POST', body: payload }),
  adminUpdateFlashSale: (id, payload) =>
    request(`/admin/flash-sales/${id}`, { method: 'PATCH', body: payload }),
  adminDeleteFlashSale: (id) =>
    request(`/admin/flash-sales/${id}`, { method: 'DELETE' }),

  // Admin customers, reviews, waitlist
  adminCustomers: () => request('/admin/customers'),
  adminReviews: () => request('/admin/reviews'),
  adminDeleteReview: (id) =>
    request(`/admin/reviews/${id}`, { method: 'DELETE' }),
  adminWaitlist: () => request('/admin/waitlist'),
  adminDeleteWaitlist: (id) =>
    request(`/admin/waitlist/${id}`, { method: 'DELETE' }),
};

export function formatMoney(n) {
  const num = Number(n || 0);
  return Number.isInteger(num) ? `$${num}` : `$${num.toFixed(2)}`;
}

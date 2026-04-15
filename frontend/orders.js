const ordersList = document.querySelector('#orders-list');
const ordersCount = document.querySelector('#orders-count');
const ordersMessage = document.querySelector('#orders-message');

const token = localStorage.getItem('skillswap_token') || '';
const cachedUser = localStorage.getItem('skillswap_user');
const user = cachedUser ? JSON.parse(cachedUser) : null;
const orderPlacedMessageKey = 'skillswap_order_placed_message';

let orders = [];

const formatPrice = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(Number(value) || 0);

const consumeOrderPlacedMessage = () => {
  const message = localStorage.getItem(orderPlacedMessageKey);
  if (!message) {
    return '';
  }

  localStorage.removeItem(orderPlacedMessageKey);
  return message;
};

const setMessage = (message, tone = 'info') => {
  if (!ordersMessage) {
    return;
  }

  ordersMessage.textContent = message;
  ordersMessage.style.background =
    tone === 'error' ? 'rgba(139, 30, 30, 0.08)' : 'rgba(44, 122, 123, 0.08)';
  ordersMessage.style.borderColor =
    tone === 'error' ? 'rgba(139, 30, 30, 0.16)' : 'rgba(44, 122, 123, 0.16)';
};

const apiRequest = async (path, options = {}) => {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(path, { ...options, headers });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || 'Request failed.');
  }

  return data;
};

const renderOrders = () => {
  if (!ordersList || !ordersCount) {
    return;
  }

  const orderCount = orders.length;
  ordersCount.textContent = `${orderCount} order${orderCount === 1 ? '' : 's'}`;

  if (!orderCount) {
    ordersList.innerHTML = '<div class="empty-state">You have not placed any orders yet.</div>';
    return;
  }

  ordersList.innerHTML = orders
    .map(
      (order) => `
        <article class="order-card">
          <div class="order-card-header">
            <div>
              <h3>Order placed on ${new Date(order.createdAt).toLocaleDateString()}</h3>
              <p class="helper-text">Status: ${order.status}</p>
            </div>
            <span class="price-tag">${formatPrice(order.total)}</span>
          </div>
          <p class="order-notes">${order.skillThoughts}</p>
          <div class="order-meta">
            <div class="meta-chip">Contact: ${order.providerContactName || 'Unknown user'}</div>
            <div class="meta-chip">Email: ${order.providerContactEmail || 'Not shared'}</div>
            ${order.providerContactPhone ? `<div class="meta-chip">Phone: ${order.providerContactPhone}</div>` : ''}
          </div>
          <div class="order-items">
            ${order.items
              .map(
                (item) => `
                  <div class="order-item-row">
                    <span>${item.title}</span>
                    <span>${item.providerName} - ${formatPrice(item.price)}</span>
                  </div>
                `
              )
              .join('')}
          </div>
          <div class="order-card-actions">
            <button type="button" class="mini-button danger" data-action="delete-order" data-id="${order._id}">
              Delete Order
            </button>
          </div>
        </article>
      `
    )
    .join('');
};

const validateAccess = async () => {
  if (!token || !user) {
    window.location.href = './login.html';
    return false;
  }

  if (user.role !== 'customer') {
    window.location.href = './index.html';
    return false;
  }

  try {
    const response = await fetch('/api/users/me', {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    if (!response.ok) {
      throw new Error('Session expired.');
    }

    return true;
  } catch (_error) {
    localStorage.removeItem('skillswap_token');
    localStorage.removeItem('skillswap_user');
    localStorage.removeItem('skillswap_cart');
    window.location.href = './login.html';
    return false;
  }
};

const loadOrders = async () => {
  try {
    orders = await apiRequest('/api/orders/my', { method: 'GET' });
    renderOrders();
  } catch (error) {
    orders = [];
    renderOrders();
    setMessage(error.message || 'Unable to load your orders right now.', 'error');
  }
};

const handleOrderActions = async (event) => {
  const button = event.target.closest('button[data-action="delete-order"]');
  if (!button) {
    return;
  }

  const order = orders.find((item) => item._id === button.dataset.id);
  if (!order) {
    return;
  }

  if (!window.confirm(`Delete the order placed on ${new Date(order.createdAt).toLocaleDateString()}?`)) {
    return;
  }

  button.disabled = true;

  try {
    const response = await apiRequest(`/api/orders/${order._id}`, { method: 'DELETE' });
    orders = orders.filter((item) => item._id !== order._id);
    renderOrders();
    setMessage(response.message || 'Order deleted successfully.');
  } catch (error) {
    button.disabled = false;
    setMessage(error.message || 'Unable to delete this order right now.', 'error');
  }
};

const init = async () => {
  const allowed = await validateAccess();
  if (!allowed) {
    return;
  }

  const orderPlacedMessage = consumeOrderPlacedMessage();
  await loadOrders();

  if (orderPlacedMessage) {
    setMessage(orderPlacedMessage);
    return;
  }

  setMessage('Your order panel is ready.');
};

ordersList?.addEventListener('click', handleOrderActions);

init();

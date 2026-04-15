const cartList = document.querySelector('#cart-list');
const cartCount = document.querySelector('#cart-count');
const cartTotal = document.querySelector('#cart-total');
const buyButton = document.querySelector('#buy-button');
const cartMessage = document.querySelector('#cart-message');
const contactForm = document.querySelector('#cart-contact-form');

const token = localStorage.getItem('skillswap_token') || '';
const cachedUser = localStorage.getItem('skillswap_user');
const user = cachedUser ? JSON.parse(cachedUser) : null;
let cart = JSON.parse(localStorage.getItem('skillswap_cart') || '[]');
const orderPlacedMessageKey = 'skillswap_order_placed_message';

const formatPrice = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(Number(value) || 0);

const setMessage = (message, tone = 'info') => {
  if (!cartMessage) {
    return;
  }

  cartMessage.textContent = message;
  cartMessage.style.background =
    tone === 'error' ? 'rgba(139, 30, 30, 0.08)' : 'rgba(44, 122, 123, 0.08)';
  cartMessage.style.borderColor =
    tone === 'error' ? 'rgba(139, 30, 30, 0.16)' : 'rgba(44, 122, 123, 0.16)';
};

const persistCart = () => {
  localStorage.setItem('skillswap_cart', JSON.stringify(cart));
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

const getCartTotal = () => cart.reduce((sum, item) => sum + Number(item.price || 0), 0);

const renderCart = () => {
  if (!cartList || !cartCount || !cartTotal || !buyButton) {
    return;
  }

  const itemCount = cart.length;
  cartCount.textContent = `${itemCount} item${itemCount === 1 ? '' : 's'}`;
  cartTotal.textContent = formatPrice(getCartTotal());
  buyButton.disabled = itemCount === 0;

  if (!itemCount) {
    cartList.innerHTML = '<div class="empty-state">Your cart is empty.</div>';
    return;
  }

  cartList.innerHTML = cart
    .map(
      (item) => `
        <article class="cart-item">
          <div>
            <h3>${item.title}</h3>
            <p>${item.providerName || 'Unknown user'}</p>
          </div>
          <div class="cart-item-actions">
            <strong>${formatPrice(item.price)}</strong>
            <button type="button" class="mini-button danger" data-action="remove-cart" data-id="${item._id}">Remove</button>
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

const handleCartActions = (event) => {
  const button = event.target.closest('button[data-action="remove-cart"]');
  if (!button) {
    return;
  }

  cart = cart.filter((item) => item._id !== button.dataset.id);
  persistCart();
  renderCart();
  setMessage('Item removed from cart.');
};

const handleBuy = async () => {
  if (!cart.length) {
    setMessage('Your cart is empty.', 'error');
    return;
  }

  if (!contactForm) {
    setMessage('Contact form is not available.', 'error');
    return;
  }

  const formData = new FormData(contactForm);
  const contactName = (formData.get('contactName') || '').toString().trim();
  const contactEmail = (formData.get('contactEmail') || '').toString().trim();
  const contactPhone = (formData.get('contactPhone') || '').toString().trim();
  const skillThoughts = (formData.get('skillThoughts') || '').toString().trim();

  if (!contactName || !contactEmail || !skillThoughts) {
    setMessage('Please complete your contact info and explain the skill request before submitting.', 'error');
    return;
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(contactEmail)) {
    setMessage('Please enter a valid email address.', 'error');
    return;
  }

  buyButton.disabled = true;

  try {
    const order = await apiRequest('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        itemIds: cart.map((item) => item._id),
        contactName,
        contactEmail,
        contactPhone,
        skillThoughts
      })
    });

    const total = formatPrice(order.order?.total || getCartTotal());
    cart = [];
    persistCart();
    renderCart();
    contactForm.reset();
    localStorage.setItem(
      orderPlacedMessageKey,
      `${order.message} Total is ${total}. Payment will be collected only after the task is complete.`
    );
    window.location.href = './orders.html';
  } catch (error) {
    setMessage(error.message || 'Unable to submit your request right now.', 'error');
  } finally {
    buyButton.disabled = cart.length === 0;
  }
};

const init = async () => {
  const allowed = await validateAccess();
  if (!allowed) {
    return;
  }

  renderCart();
  setMessage('Your cart is ready.');
};

cartList?.addEventListener('click', handleCartActions);
buyButton?.addEventListener('click', handleBuy);

init();

const state = {
  skills: [],
  orders: [],
  user: null,
  token: localStorage.getItem('skillswap_token') || '',
  editingSkillId: null,
  search: '',
  cart: JSON.parse(localStorage.getItem('skillswap_cart') || '[]')
};
const orderPlacedMessageKey = 'skillswap_order_placed_message';

const sessionPill = document.querySelector('#session-pill');
const statusBanner = document.querySelector('#status-banner');
const skillList = document.querySelector('#skill-list');
const searchInput = document.querySelector('#search-input');
const skillForm = document.querySelector('#skill-form');
const skillSubmit = document.querySelector('#skill-submit');
const cancelEditButton = document.querySelector('#cancel-edit');
const composerCard = document.querySelector('#composer-card');
const marketplaceCard = document.querySelector('#marketplace-card');
const contentGrid = document.querySelector('#content-grid');
const logoutButton = document.querySelector('#logout-button');
const showLoginButton = document.querySelector('#show-login-button');
const showRegisterButton = document.querySelector('#show-register-button');
const showCartButton = document.querySelector('#show-cart-button');
const showOrdersButton = document.querySelector('#show-orders-button');
const showProviderOrdersButton = document.querySelector('#show-provider-orders-button');
const formMode = document.querySelector('#form-mode');
const statTotal = document.querySelector('#stat-total');
const statAverage = document.querySelector('#stat-average');
const statMine = document.querySelector('#stat-mine');
const statMineCard = document.querySelector('#stat-mine-card');

const formatPrice = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(Number(value) || 0);

const getUserRoleLabel = (role) => (role === 'customer' ? 'Customer' : 'Skill Provider');

const persistCart = () => {
  localStorage.setItem('skillswap_cart', JSON.stringify(state.cart));
};

const consumeOrderPlacedMessage = () => {
  const message = localStorage.getItem(orderPlacedMessageKey);
  if (!message) {
    return '';
  }

  localStorage.removeItem(orderPlacedMessageKey);
  return message;
};

const setSessionInfo = (message) => {
  if (!statusBanner) {
    return;
  }

  if (message) {
    statusBanner.textContent = message;
  } else if (state.user && state.token) {
    statusBanner.textContent = `Logged in as ${state.user.name} (${getUserRoleLabel(state.user.role)}) - ${state.user.email}`;
  } else {
    statusBanner.textContent = 'Choose Log In or Sign Up to access your account.';
  }

  statusBanner.style.background = 'rgba(44, 122, 123, 0.08)';
  statusBanner.style.borderColor = 'rgba(44, 122, 123, 0.16)';
};

const clearSession = () => {
  state.token = '';
  state.user = null;
  state.editingSkillId = null;
  state.cart = [];
  state.orders = [];
  localStorage.removeItem('skillswap_token');
  localStorage.removeItem('skillswap_user');
  localStorage.removeItem('skillswap_cart');
  if (skillForm) {
    skillForm.reset();
  }
};

const renderStats = () => {
  if (!statTotal || !statAverage || !statMine) {
    return;
  }

  const visibleSkills = state.skills.filter((skill) =>
    [skill.title, skill.description, skill.userId?.name, skill.userId?.email, skill.contactEmail, skill.contactPhone]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(state.search.toLowerCase())
  );

  const total = visibleSkills.length;
  const average = total
    ? visibleSkills.reduce((sum, skill) => sum + Number(skill.price || 0), 0) / total
    : 0;
  const mine = visibleSkills.filter((skill) => skill.userId?._id === state.user?.id).length;

  statTotal.textContent = String(total);
  statAverage.textContent = formatPrice(average);
  statMine.textContent = String(mine);
};

const addToCart = (skill) => {
  if (state.user?.role !== 'customer') {
    return;
  }

  const alreadyInCart = state.cart.some((item) => item._id === skill._id);
  if (alreadyInCart) {
    setSessionInfo('This skill is already in your cart.');
    return;
  }

  state.cart.push({
    _id: skill._id,
    title: skill.title,
    price: skill.price,
    providerName: skill.userId?.name || 'Unknown user'
  });
  persistCart();
  setSessionInfo(`Added "${skill.title}" to your cart.`);
};

const renderSkills = () => {
  if (!skillList) {
    return;
  }

  skillList.classList.toggle('customer-skill-grid', state.user?.role === 'customer');

  const filteredSkills = state.skills.filter((skill) =>
    [skill.title, skill.description, skill.userId?.name, skill.userId?.email, skill.contactEmail, skill.contactPhone]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(state.search.toLowerCase())
  );

  if (!filteredSkills.length) {
    skillList.innerHTML = '<div class="empty-state">No skills match your search yet.</div>';
    renderStats();
    return;
  }

  skillList.innerHTML = filteredSkills
    .map((skill) => {
      const isOwner = skill.userId?._id === state.user?.id;
      const canAddToCart = state.user?.role === 'customer' && !isOwner;

      return `
        <article class="skill-card">
          <div class="skill-card-header">
            <h3>${skill.title}</h3>
            <span class="price-tag">${formatPrice(skill.price)}</span>
          </div>
          <p>${skill.description}</p>
          <div class="skill-meta">
            <div class="meta-chip">By ${skill.userId?.name || 'Unknown user'}</div>
            <div class="meta-chip">Email: ${skill.contactEmail || skill.userId?.email || 'Not shared'}</div>
            <div class="meta-chip">Phone: ${skill.contactPhone || 'Not shared'}</div>
          </div>
          <div class="skill-card-footer">
            <span class="helper-text">Created ${new Date(skill.createdAt).toLocaleDateString()}</span>
            ${
              isOwner
                ? `<div class="card-actions">
                    <button class="mini-button" data-action="edit" data-id="${skill._id}">Edit</button>
                    <button class="mini-button danger" data-action="delete" data-id="${skill._id}">Delete</button>
                  </div>`
                : canAddToCart
                  ? `<div class="card-actions">
                      <button class="mini-button cart-button" data-action="add-cart" data-id="${skill._id}">Add to Cart</button>
                    </div>`
                  : ''
            }
          </div>
        </article>
      `;
    })
    .join('');

  renderStats();
};

const syncAuthUI = () => {
  const loggedIn = Boolean(state.user && state.token);
  const isSkillProvider = state.user?.role !== 'customer';
  const showComposer = loggedIn && isSkillProvider;
  const showCartLink = loggedIn && state.user?.role === 'customer';
  const showOrdersLink = loggedIn && state.user?.role === 'customer';
  const showProviderOrdersLink = loggedIn && isSkillProvider;
  const showMineStat = state.user?.role !== 'customer';

  if (sessionPill) {
    sessionPill.textContent = loggedIn
      ? `Signed in as ${state.user.name} (${getUserRoleLabel(state.user.role)})`
      : '';
    sessionPill.classList.toggle('hidden', !loggedIn);
  }

  showLoginButton?.classList.toggle('hidden', loggedIn);
  showRegisterButton?.classList.toggle('hidden', loggedIn);
  showCartButton?.classList.toggle('hidden', !showCartLink);
  showOrdersButton?.classList.toggle('hidden', !showOrdersLink);
  showProviderOrdersButton?.classList.toggle('hidden', !showProviderOrdersLink);
  logoutButton?.classList.toggle('hidden', !loggedIn);
  composerCard?.classList.toggle('hidden', !showComposer);
  contentGrid?.classList.remove('customer-dashboard');
  marketplaceCard?.classList.toggle('full-width-marketplace', !showComposer);
  statMineCard?.classList.toggle('hidden', !showMineStat);

  if (skillSubmit) {
    skillSubmit.disabled = !loggedIn || !isSkillProvider;
  }

  if (formMode) {
    formMode.textContent = loggedIn
      ? isSkillProvider
        ? state.editingSkillId
          ? 'Editing your listing'
          : 'Ready to publish'
        : 'Customer accounts can browse skills, add them to cart, and buy them'
      : 'Login to create a listing';
  }

  if (!loggedIn) {
    cancelEditButton?.classList.add('hidden');
  }

  setSessionInfo();
  renderStats();
  renderSkills();
};

const apiRequest = async (path, options = {}) => {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  const response = await fetch(path, { ...options, headers });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || 'Request failed.');
  }

  return data;
};

const loadSession = async () => {
  const cachedUser = localStorage.getItem('skillswap_user');
  if (cachedUser && state.token) {
    state.user = JSON.parse(cachedUser);
  }

  if (!state.token) {
    syncAuthUI();
    return;
  }

  try {
    const { user } = await apiRequest('/api/users/me');
    state.user = user;
  } catch (_error) {
    clearSession();
  }

  syncAuthUI();
};

const startEdit = (skill) => {
  if (!skillForm || !skillSubmit || !cancelEditButton || !formMode) {
    return;
  }

  state.editingSkillId = skill._id;
  skillForm.elements.namedItem('title').value = skill.title;
  skillForm.elements.namedItem('description').value = skill.description;
  skillForm.elements.namedItem('price').value = skill.price;
  skillForm.elements.namedItem('contactEmail').value = skill.contactEmail || skill.userId?.email || '';
  skillForm.elements.namedItem('contactPhone').value = skill.contactPhone || '';
  skillSubmit.textContent = 'Save Changes';
  cancelEditButton.classList.remove('hidden');
  formMode.textContent = 'Editing your listing';
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

const stopEdit = () => {
  state.editingSkillId = null;
  if (skillForm) {
    skillForm.reset();
  }
  if (skillSubmit) {
    skillSubmit.textContent = 'Publish Skill';
  }
  cancelEditButton?.classList.add('hidden');
  if (formMode) {
    formMode.textContent = state.user ? 'Ready to publish' : 'Login to create a listing';
  }
};

const fetchSkills = async () => {
  try {
    state.skills = await apiRequest('/api/skills', { method: 'GET' });
    renderSkills();
  } catch (_error) {
    setSessionInfo();
  }
};

const fetchOrders = async () => {
  if (state.user?.role !== 'customer') {
    state.orders = [];
    return;
  }

  try {
    state.orders = await apiRequest('/api/orders/my', { method: 'GET' });
  } catch (_error) {
    state.orders = [];
  }
};

const handleSkillSubmit = async (event) => {
  event.preventDefault();

  if (!state.user) {
    setSessionInfo('Please log in first.');
    return;
  }

  if (state.user.role === 'customer') {
    setSessionInfo('Customer accounts can browse skills but cannot publish them.');
    return;
  }

  const payload = {
    title: skillForm.elements.namedItem('title').value.trim(),
    description: skillForm.elements.namedItem('description').value.trim(),
    price: Number(skillForm.elements.namedItem('price').value),
    contactEmail: skillForm.elements.namedItem('contactEmail').value.trim(),
    contactPhone: skillForm.elements.namedItem('contactPhone').value.trim()
  };

  if (!payload.title || !payload.description || Number.isNaN(payload.price) || !payload.contactEmail || !payload.contactPhone) {
    setSessionInfo('Please complete all listing fields.');
    return;
  }

  const method = state.editingSkillId ? 'PUT' : 'POST';
  const endpoint = state.editingSkillId ? `/api/skills/${state.editingSkillId}` : '/api/skills';

  try {
    await apiRequest(endpoint, {
      method,
      body: JSON.stringify(payload)
    });

    stopEdit();
    await fetchSkills();
  } catch (_error) {
    setSessionInfo('Unable to save the listing right now.');
  }
};

const handleSkillActions = async (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) {
    return;
  }

  const skill = state.skills.find((item) => item._id === button.dataset.id);
  if (!skill) {
    return;
  }

  if (button.dataset.action === 'edit') {
    startEdit(skill);
    return;
  }

  if (button.dataset.action === 'add-cart') {
    addToCart(skill);
    return;
  }

  if (!window.confirm(`Delete "${skill.title}"?`)) {
    return;
  }

  try {
    await apiRequest(`/api/skills/${skill._id}`, { method: 'DELETE' });
    if (state.editingSkillId === skill._id) {
      stopEdit();
    }
    await fetchSkills();
  } catch (_error) {
    setSessionInfo('Unable to delete the listing right now.');
  }
};

const init = async () => {
  const orderPlacedMessage = consumeOrderPlacedMessage();

  try {
    await apiRequest('/api/health', { method: 'GET' });
  } catch (_error) {
    setSessionInfo('Backend unavailable right now.');
  }

  await loadSession();
  await fetchSkills();
  await fetchOrders();

  if (orderPlacedMessage) {
    setSessionInfo(orderPlacedMessage);
  }
};

skillForm?.addEventListener('submit', handleSkillSubmit);
cancelEditButton?.addEventListener('click', stopEdit);
searchInput?.addEventListener('input', (event) => {
  state.search = event.target.value.trim();
  renderSkills();
});
skillList?.addEventListener('click', handleSkillActions);

init();

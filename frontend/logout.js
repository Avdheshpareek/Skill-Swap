localStorage.removeItem('skillswap_token');
localStorage.removeItem('skillswap_user');

window.setTimeout(() => {
  window.location.href = './login.html';
}, 600);

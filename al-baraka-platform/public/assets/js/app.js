/**
 * Al-Baraka Platform — Vanilla ES6+ Core UI Interactions
 */
document.addEventListener('DOMContentLoaded', () => {
  // Mobile public navigation toggle
  const navBtn = document.getElementById('mobile-nav-toggle');
  const navLinks = document.getElementById('primary-nav-links');
  if (navBtn && navLinks) {
    navBtn.addEventListener('click', () => {
      navLinks.classList.toggle('open');
    });
  }

  // Mobile dashboard sidebar drawer toggle
  const sideBtn = document.getElementById('dash-sidebar-toggle');
  const sidebar = document.getElementById('dash-sidebar');
  if (sideBtn && sidebar) {
    sideBtn.addEventListener('click', () => {
      sidebar.classList.toggle('open');
    });
  }

  // Notification dropdown toggle
  const notifBtn = document.getElementById('notif-toggle-btn');
  const notifBox = document.getElementById('notif-dropdown');
  if (notifBtn && notifBox) {
    notifBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      notifBox.classList.toggle('hidden');
    });
    document.addEventListener('click', (e) => {
      if (!notifBox.contains(e.target) && e.target !== notifBtn) {
        notifBox.classList.add('hidden');
      }
    });
  }

  // Confirm prompts on sensitive actions
  document.querySelectorAll('[data-confirm]').forEach((el) => {
    el.addEventListener('click', (e) => {
      const msg = el.getAttribute('data-confirm') || 'Are you sure?';
      if (!window.confirm(msg)) {
        e.preventDefault();
      }
    });
  });
});

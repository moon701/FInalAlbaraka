/**
 * Al-Baraka Platform — Admin Dashboard Table Filter & Print Helper
 */
document.addEventListener('DOMContentLoaded', () => {
  // Instant client-side search filter for any table marked with data-filter-table
  document.querySelectorAll('[data-table-search]').forEach((input) => {
    const targetId = input.getAttribute('data-table-search');
    const table = document.getElementById(targetId);
    if (!table) return;
    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      table.querySelectorAll('tbody tr').forEach((tr) => {
        const text = tr.textContent.toLowerCase();
        tr.style.display = text.includes(q) ? '' : 'none';
      });
    });
  });

  // Toggle inline edit forms in management tables
  document.querySelectorAll('[data-toggle-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.getAttribute('data-toggle-target'));
      if (target) {
        target.classList.toggle('hidden');
      }
    });
  });

  // Print report button
  document.querySelectorAll('[data-print-report]').forEach((btn) => {
    btn.addEventListener('click', () => window.print());
  });
});

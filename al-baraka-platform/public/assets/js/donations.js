/**
 * Al-Baraka Platform — Donation Checkout & Receipt Upload Helper (Vanilla ES6+)
 */
document.addEventListener('DOMContentLoaded', () => {
  const fileInput = document.getElementById('receipt_file');
  const previewBox = document.getElementById('receipt-preview-info');
  const methodSelect = document.getElementById('payment_method_select');
  const methodInstructions = document.getElementById('payment-method-instructions');

  if (fileInput && previewBox) {
    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) {
        previewBox.textContent = '';
        return;
      }
      const allowed = ['image/jpeg', 'image/png', 'application/pdf'];
      const maxBytes = 8 * 1024 * 1024;
      const kb = (file.size / 1024).toFixed(1);
      const showFileError = (message) => {
        previewBox.textContent = '';
        const span = document.createElement('span');
        span.style.color = '#a51d2a';
        span.style.fontWeight = '700';
        span.textContent = message;
        previewBox.appendChild(span);
      };

      if (file.size > maxBytes) {
        showFileError(`File too large (${kb} KB). Maximum 8 MB.`);
        fileInput.value = '';
        return;
      }
      if (file.type && !allowed.includes(file.type)) {
        showFileError('Unsupported file type. Use JPG, PNG, or PDF.');
        fileInput.value = '';
        return;
      }
      previewBox.textContent = `${file.name} (${kb} KB)`;
    });
  }

  if (methodSelect && methodInstructions) {
    const updateInstructions = () => {
      const opt = methodSelect.options[methodSelect.selectedIndex];
      if (!opt) return;
      const inst = opt.getAttribute('data-instructions') || '';
      const acct = opt.getAttribute('data-account') || '';
      methodInstructions.textContent = '';
      const strong = document.createElement('strong');
      strong.textContent = acct;
      const br = document.createElement('br');
      const span = document.createElement('span');
      span.textContent = inst;
      methodInstructions.appendChild(strong);
      methodInstructions.appendChild(br);
      methodInstructions.appendChild(span);
    };
    methodSelect.addEventListener('change', updateInstructions);
    updateInstructions();
  }
});

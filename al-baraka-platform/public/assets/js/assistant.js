/**
 * Al-Baraka Platform — Smart Bilingual Assistant Widget (Pure Vanilla ES6+)
 */
document.addEventListener('DOMContentLoaded', () => {
  const fab = document.getElementById('assistant-fab');
  const panel = document.getElementById('assistant-panel');
  const closeBtn = document.getElementById('assistant-close');
  const form = document.getElementById('assistant-form');
  const input = document.getElementById('assistant-input');
  const submitBtn = document.getElementById('assistant-submit');
  const messages = document.getElementById('assistant-messages');
  const promptButtons = document.querySelectorAll('.assistant-prompt-btn');

  if (!fab || !panel || !form || !input || !messages) return;

  const endpoint = form.getAttribute('data-endpoint') || '/api/public/assistant';
  const uiLang = document.documentElement.lang === 'en' ? 'en' : 'ar';
  let isSending = false;

  const detectDirection = (text) => (/[\u0600-\u06FF]/.test(text) ? 'rtl' : /[A-Za-z]{2,}/.test(text) ? 'ltr' : (uiLang === 'en' ? 'ltr' : 'rtl'));

  const appendMessage = (role, text, options = {}) => {
    const msg = document.createElement('div');
    msg.className = `assistant-msg ${role}${options.isError ? ' error' : ''}${options.isLoading ? ' loading' : ''}`;
    msg.setAttribute('dir', options.dir || detectDirection(text));

    const body = document.createElement('div');
    body.className = 'assistant-msg-text';
    body.textContent = text;
    msg.appendChild(body);

    if (options.suggestedUrl) {
      const link = document.createElement('a');
      link.href = options.suggestedUrl;
      link.className = 'assistant-link';
      const msgLang = options.lang || (detectDirection(text) === 'rtl' ? 'ar' : 'en');
      link.textContent = msgLang === 'en' ? 'Open related page →' : '← الانتقال للصفحة المختصة';
      msg.appendChild(link);
    }

    messages.appendChild(msg);
    messages.scrollTop = messages.scrollHeight;
    return msg;
  };

  const setOpen = (open) => {
    panel.classList.toggle('open', open);
    fab.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      input.focus();
    }
  };

  fab.addEventListener('click', () => {
    setOpen(!panel.classList.contains('open'));
  });

  if (closeBtn) {
    closeBtn.addEventListener('click', () => setOpen(false));
  }

  const sendQuestion = async (rawText) => {
    const text = rawText.trim();
    if (!text || isSending) return;

    isSending = true;
    input.value = '';
    input.disabled = true;
    if (submitBtn) submitBtn.disabled = true;

    const msgDir = detectDirection(text);
    const msgLang = msgDir === 'rtl' ? 'ar' : 'en';

    appendMessage('user', text, { dir: msgDir, lang: msgLang });
    const loadingEl = appendMessage(
      'bot',
      msgLang === 'en' ? 'Preparing answer...' : 'جاري إعداد الإجابة...',
      { dir: msgDir, isLoading: true }
    );

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ message: text, lang: uiLang }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('non_json_response');
      }

      const data = await res.json();
      loadingEl.remove();

      if (!res.ok || data.ok === false || !data.reply) {
        const errText = (data && typeof data.error === 'string' && data.error.trim() !== '')
          ? data.error
          : (msgLang === 'en'
            ? 'Unable to connect to the server. Please try again.'
            : 'حدث خطأ في الاتصال بالخادم، يرجى المحاولة مرة أخرى.');
        appendMessage('bot', errText, { dir: detectDirection(errText), isError: true });
        return;
      }

      const replyDir = data.dir === 'ltr' || data.dir === 'rtl' ? data.dir : detectDirection(data.reply);
      const replyLang = data.lang === 'en' || data.lang === 'ar' ? data.lang : (replyDir === 'rtl' ? 'ar' : 'en');
      appendMessage('bot', data.reply, {
        dir: replyDir,
        lang: replyLang,
        suggestedUrl: typeof data.suggested_url === 'string' ? data.suggested_url : '',
      });
    } catch {
      loadingEl.remove();
      const fallbackErr = msgLang === 'en'
        ? 'Unable to connect to the server. Please check your connection and try again.'
        : 'حدث خطأ في الاتصال بالخادم، يرجى التأكد من تشغيل الخادم والمحاولة مرة أخرى.';
      appendMessage('bot', fallbackErr, { dir: msgDir, isError: true });
    } finally {
      isSending = false;
      input.disabled = false;
      if (submitBtn) submitBtn.disabled = false;
      input.focus();
    }
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    sendQuestion(input.value);
  });

  promptButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const prompt = btn.getAttribute('data-prompt') || btn.textContent || '';
      sendQuestion(prompt);
    });
  });
});

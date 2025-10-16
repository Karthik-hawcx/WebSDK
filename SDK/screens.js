// screens.js — fully functional, accessible, framework-free auth screens
// Standardized naming conventions applied:
// - Module-scoped DOM root: rootEl
// - Helpers: createEl, createButton, copyToClipboard, renderCard, getScreenRegistry
// - Screen renderers: renderLoadingScreen, renderErrorScreen, renderCompletedScreen,
//   renderMfaMethodSelectScreen, renderOtpEntryScreen, renderZkpRequestScreen, renderZkpSubmitScreen
// - Model props: sessionId, purpose, method, maskedDestination, codeLength, onSelect, onSubmit, onResend

// ===== Public API =====

// ====== Internals ======
let rootEl = null;

export function setRoot(elOrSelector) {
  rootEl = resolveMount(elOrSelector);
  ensureGlobalStyles();
}

export function show(screenName, model = {}) {
  if (!rootEl) setRoot(null); // fallback mount if user didn't call setRoot
  const registry = getScreenRegistry();
  const renderFn = registry[screenName];
  if (!renderFn) throw new Error(`Unknown screen: ${screenName}`);
  // clear then render
  rootEl.replaceChildren();
  renderFn(model);
}

function resolveMount(elOrSelector) {
  if (elOrSelector instanceof Element) return elOrSelector;
  if (typeof elOrSelector === 'string') {
    const queried = document.querySelector(elOrSelector);
    if (queried) return queried;
  }
  // default: create a floating panel
  const mount = document.createElement('div');
  Object.assign(mount.style, { position: 'fixed', bottom: '16px', right: '16px', zIndex: '9999' });
  document.body.appendChild(mount);
  return mount;
}

function ensureGlobalStyles() {
  if (document.getElementById('auth-screens-styles')) return;
  const css = `
  :root { --auth-bg: #fff; --auth-fg: #0f172a; --auth-muted:#64748b; --auth-border:#e2e8f0; --auth-brand:#2563eb; --auth-danger:#dc2626; --auth-ok:#16a34a; }
  .auth-card{ font: 14px/1.4 system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif; background:var(--auth-bg); color:var(--auth-fg);
    width: min(420px, 92vw); border:1px solid var(--auth-border); border-radius:12px; box-shadow:0 10px 30px rgba(2,6,23,.15); overflow:hidden; }
  .auth-hdr{ padding:14px 16px; border-bottom:1px solid var(--auth-border); display:flex; gap:8px; align-items:center; }
  .auth-title{ font-weight:600; font-size:15px; margin:0; }
  .auth-body{ padding:16px; }
  .auth-row{ display:flex; flex-direction:column; gap:6px; margin-bottom:12px; }
  .auth-label{ font-weight:600; font-size:12px; color:var(--auth-muted); text-transform:uppercase; letter-spacing:.04em; }
  .auth-input{ border:1px solid var(--auth-border); border-radius:10px; padding:10px 12px; font-size:14px; outline:none; width:100%; }
  .auth-input:focus{ border-color:var(--auth-brand); box-shadow:0 0 0 3px rgba(37,99,235,.15); }
  .auth-actions{ display:flex; gap:8px; }
  .auth-btn{ appearance:none; border:1px solid var(--auth-border); background:#f8fafc; color:#0f172a; padding:10px 12px; border-radius:10px; cursor:pointer; font-weight:600; }
  .auth-btn:hover{ background:#eef2f7; }
  .auth-btn--primary{ background:var(--auth-brand); color:white; border-color:var(--auth-brand); }
  .auth-btn--primary:hover{ filter:brightness(.96); }
  .auth-btn--ghost{ background:transparent; }
  .auth-kbd{ font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; }
  .auth-hint{ color:var(--auth-muted); font-size:13px; }
  .auth-err{ color:var(--auth-danger); font-size:13px; margin:6px 0 0; }
  .auth-ok{ color:var(--auth-ok); font-size:13px; }
  .auth-list{ display:flex; flex-direction:column; gap:8px; margin:8px 0 4px; }
  .auth-item{ display:flex; justify-content:space-between; align-items:center; border:1px solid var(--auth-border); border-radius:10px; padding:10px 12px; }
  .auth-badge{ font-size:12px; padding:2px 8px; border-radius:999px; background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe; }
  .auth-spinner{ width:18px; height:18px; border:3px solid #e2e8f0; border-top-color:var(--auth-brand); border-radius:50%; animation:spin .9s linear infinite; }
  @keyframes spin{ to{ transform:rotate(360deg) } }
  `;
  const styleEl = document.createElement('style');
  styleEl.id = 'auth-screens-styles';
  styleEl.textContent = css;
  document.head.appendChild(styleEl);
}

function renderCard({ title, icon = '🔐', bodyNodes }) {
  const cardEl = createEl('div', { class: 'auth-card', role: 'dialog', 'aria-modal': 'true' }, [
    createEl('div', { class: 'auth-hdr' }, [
      createEl('div', { 'aria-hidden': 'true' }, icon),
      createEl('h3', { class: 'auth-title' }, title),
      createEl('div', { style: 'margin-left:auto' })
    ]),
    createEl('div', { class: 'auth-body' }, bodyNodes)
  ]);
  rootEl.appendChild(cardEl);
  return cardEl;
}

function createEl(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value);
  }
  (Array.isArray(children) ? children : [children]).forEach(child => {
    if (child == null) return;
    if (typeof child === 'string') node.appendChild(document.createTextNode(child));
    else node.appendChild(child);
  });
  return node;
}

function createButton(text, opts = {}) {
  const btn = createEl('button', { class: `auth-btn ${opts.primary ? 'auth-btn--primary' : ''} ${opts.ghost ? 'auth-btn--ghost' : ''}`, type: opts.type || 'button' }, text);
  if (opts.onClick) btn.addEventListener('click', opts.onClick);
  if (opts.id) btn.id = opts.id;
  return btn;
}

function copyToClipboard(text) {
  return navigator.clipboard?.writeText(text).catch(() => {});
}

function getScreenRegistry() {
  return {
    Loading: renderLoadingScreen,
    Error: renderErrorScreen,
    Completed: renderCompletedScreen,
    MfaMethodSelect: renderMfaMethodSelectScreen,
    PhoneNumberEntry: renderPhoneNumberEntryScreen,
    OtpEntry: renderOtpEntryScreen,
    ZkpRequest: renderZkpRequestScreen,
    ZkpSubmit: renderZkpSubmitScreen,
  };
}

// ===== Screens =====

function renderLoadingScreen({ message = 'Loading…' } = {}) {
  const cardEl = renderCard({ title: 'Please wait', icon: '⏳', bodyNodes: [] });
  const rowEl = createEl('div', { class: 'auth-row' }, [
    createEl('div', { style: 'display:flex; align-items:center; gap:10px' }, [
      createEl('div', { class: 'auth-spinner', 'aria-hidden': 'true' }),
      createEl('div', { class: 'auth-hint', text: message })
    ])
  ]);
  cardEl.querySelector('.auth-body').append(rowEl);
}

function renderErrorScreen({ detail = 'Something went wrong.', retry } = {}) {
  const cardEl = renderCard({ title: 'Error', icon: '⚠️', bodyNodes: [] });
  const bodyEl = cardEl.querySelector('.auth-body');
  bodyEl.append(
    createEl('div', { class: 'auth-row' }, [
      createEl('div', { class: 'auth-err' }, detail)
    ]),
    createEl('div', { class: 'auth-actions' }, [
      retry ? createButton('Try again', { primary: true, onClick: retry }) : null,
      createButton('Close', { ghost: true, onClick: () => rootEl.replaceChildren() })
    ])
  );
}

function renderCompletedScreen({ userid, session_token: sessionToken, method } = {}) {
  const cardEl = renderCard({ title: 'Signed in', icon: '✅', bodyNodes: [] });
  const bodyEl = cardEl.querySelector('.auth-body');
  bodyEl.append(
    createEl('p', { class: 'auth-ok' }, 'You\'re all set!'),
    userid ? createEl('p', { class: 'auth-hint' }, `User: ${userid}`) : null,
    method ? createEl('p', { class: 'auth-hint' }, `Method: ${method}`) : null,
    sessionToken ? createEl('div', { class: 'auth-row' }, [
      createEl('label', { class: 'auth-label', text: 'Session Token' }),
      createEl('code', { class: 'auth-kbd', text: sessionToken }),
      createButton('Copy token', { onClick: () => copyToClipboard(sessionToken) })
    ]) : null,
    createEl('div', { class: 'auth-actions' }, [
      createButton('Close', { primary: true, onClick: () => rootEl.replaceChildren() })
    ])
  );
}

function renderMfaMethodSelectScreen({ session_id: sessionId, purpose = 'mfa', methods = [], onSelect } = {}) {
  const cardEl = renderCard({ title: 'Additional verification', icon: '🛡️', bodyNodes: [] });
  const bodyEl = cardEl.querySelector('.auth-body');

  if (!Array.isArray(methods) || methods.length === 0) {
    bodyEl.append(createEl('p', { class: 'auth-err' }, 'No verification methods available.'));
    return;
  }

  bodyEl.append(
    createEl('p', { class: 'auth-hint' }, 'Choose a method to continue.'),
    createEl('div', { class: 'auth-list' }, methods.map(methodDesc => {
      const itemEl = createEl('div', { class: 'auth-item' }, [
        createEl('div', {}, [
          createEl('div', { style: 'font-weight:600' }, getPrettyLabel(methodDesc.name)),
          createEl('div', { class: 'auth-hint' }, getMethodHint(methodDesc))
        ]),
        createButton('Use', { primary: true, onClick: () => onSelect && onSelect(methodDesc.name) })
      ]);
      return itemEl;
    }))
  );

  // focus first button for accessibility
  queueMicrotask(() => bodyEl.querySelector('.auth-item .auth-btn')?.focus());
}

function renderPhoneNumberEntryScreen({ session_id: sessionId, purpose, method, error, onSubmit } = {}) {
  const cardEl = renderCard({ title: 'Enter phone number', icon: '📱', bodyNodes: [] });
  const bodyEl = cardEl.querySelector('.auth-body');

  const formEl = createEl('form', { novalidate: 'true' });
  const inputEl = createEl('input', {
    class: 'auth-input',
    id: 'phone',
    name: 'phone',
    type: 'tel',
    inputmode: 'tel',
    placeholder: '+1234567890',
    autocomplete: 'tel',
    'aria-describedby': 'phone-hint'
  });

  const errorEl = createEl('div', { class: 'auth-err', id: 'phone-error' }, error || '');
  if (!error) errorEl.style.display = 'none';

  formEl.addEventListener('submit', (evt) => {
    evt.preventDefault();
    let phone = inputEl.value.trim();
    console.log('Phone number form submitted (raw):', phone);
    console.log('onSubmit handler:', onSubmit);
    
    // Add + prefix if missing
    if (phone && !phone.startsWith('+')) {
      phone = '+' + phone;
      console.log('Added + prefix to phone:', phone);
    }
    
    if (!phone || phone.length < 11) { // +1234567890 minimum
      errorEl.textContent = 'Please enter a valid phone number with country code';
      errorEl.style.display = '';
      inputEl.focus();
      return;
    }
    errorEl.style.display = 'none';
    console.log('Calling onSubmit with:', { phone_number: phone });
    if (onSubmit) {
      onSubmit({ phone_number: phone });
    } else {
      console.error('onSubmit handler is not defined!');
    }
  });

  // Append form content to form element
  formEl.append(
    createEl('div', { class: 'auth-row' }, [
      createEl('div', { class: 'auth-hint', id: 'phone-hint' }, 'Enter your phone number to receive a verification code via SMS.')
    ]),
    createEl('div', { class: 'auth-row' }, [
      createEl('label', { class: 'auth-label', for: 'phone', text: 'Phone Number' }),
      inputEl,
      errorEl
    ]),
    createEl('div', { class: 'auth-actions' }, [
      createButton('Send Code', { primary: true, type: 'submit' })
    ])
  );

  // Append form to body
  bodyEl.append(formEl);

  queueMicrotask(() => inputEl.focus());
}

function renderOtpEntryScreen({ session_id: sessionId, purpose, method, masked_destination: maskedDestination = '', codeLength = 6, error, onSubmit, onResend } = {}) {
  const isEmail = method === 'email_otp';
  const channel = isEmail ? 'email' : 'SMS';
  const title = `Enter ${codeLength}-digit code`;

  const cardEl = renderCard({ title, icon: '🔑', bodyNodes: [] });
  const bodyEl = cardEl.querySelector('.auth-body');

  const formEl = createEl('form', { novalidate: 'true' });
  const inputEl = createEl('input', {
    class: 'auth-input',
    id: 'otp',
    name: 'otp',
    inputmode: 'numeric',
    pattern: '[0-9]*',
    maxlength: String(codeLength),
    autocomplete: 'one-time-code',
    'aria-describedby': 'otp-hint'
  });
  inputEl.addEventListener('input', () => {
    inputEl.value = inputEl.value.replace(/\D/g, '').slice(0, codeLength);
  });

  const errorEl = createEl('div', { class: 'auth-err', id: 'otp-error' }, error || '');
  if (!error) errorEl.style.display = 'none';

  const resendBtn = createButton(`Resend ${channel}`, { class: 'auth-btn auth-btn--ghost', type: 'button' });
  resendBtn.id = 'resend';
  let cooldownSec = 20;
  const cooldownEl = createEl('span', { class: 'auth-hint', id: 'resend-cd', text: ` (${cooldownSec}s)` });
  const cooldownTimer = setInterval(() => {
    cooldownSec--;
    cooldownEl.textContent = ` (${cooldownSec}s)`;
    if (cooldownSec <= 0) {
      clearInterval(cooldownTimer);
      cooldownEl.remove();
      resendBtn.disabled = false;
    }
  }, 1000);
  resendBtn.disabled = true;
  resendBtn.addEventListener('click', () => { if (onResend) onResend(); });

  formEl.addEventListener('submit', (evt) => {
    evt.preventDefault();
    const code = inputEl.value.trim();
    if (code.length !== Number(codeLength)) {
      errorEl.textContent = `Please enter the ${codeLength}-digit code.`;
      errorEl.style.display = '';
      inputEl.focus();
      return;
    }
    errorEl.style.display = 'none';
    onSubmit && onSubmit({ code });
  });

  // Append form content to form element
  formEl.append(
    createEl('div', { class: 'auth-row' }, [
      createEl('div', { class: 'auth-hint', id: 'otp-hint' }, `We sent a code to ${maskedDestination || 'your device'} via ${channel}.`)
    ]),
    createEl('div', { class: 'auth-row' }, [
      createEl('label', { class: 'auth-label', for: 'otp', text: 'Verification Code' }),
      inputEl,
      errorEl
    ]),
    createEl('div', { class: 'auth-actions' }, [
      createButton('Verify', { primary: true, type: 'submit' }),
      resendBtn,
      cooldownEl
    ])
  );

  // Append form to body
  bodyEl.append(formEl);

  queueMicrotask(() => inputEl.focus());
}

function renderZkpRequestScreen({ session_id: sessionId, purpose, onRequest } = {}) {
  const cardEl = renderCard({ title: 'Trusted device setup', icon: '📱', bodyNodes: [] });
  const bodyEl = cardEl.querySelector('.auth-body');

  bodyEl.append(
    createEl('p', { class: 'auth-hint' }, 'Request a cryptographic challenge from the server to prove device trust.'),
    createEl('div', { class: 'auth-actions' }, [
      createButton('Request challenge', { primary: true, onClick: () => onRequest && onRequest() })
    ])
  );
}

function renderZkpSubmitScreen({ session_id: sessionId, purpose, challenge, r2, onSubmit } = {}) {
  const cardEl = renderCard({ title: 'Sign the challenge', icon: '🧩', bodyNodes: [] });
  const bodyEl = cardEl.querySelector('.auth-body');

  const signatureEl = createEl('textarea', { class: 'auth-input', rows: '4', id: 'signature', placeholder: 'Paste signature here' });
  const errorEl = createEl('div', { class: 'auth-err', id: 'sig-error' }, '');
  errorEl.style.display = 'none';

  const detailsEl = createEl('details', {}, [
    createEl('summary', {}, 'Show challenge details'),
    createEl('div', { class: 'auth-row' }, [
      createEl('label', { class: 'auth-label', text: 'Challenge (hex)' }),
      createEl('code', { class: 'auth-kbd', text: challenge || '(not provided)' }),
      challenge ? createButton('Copy', { onClick: () => copyToClipboard(challenge) }) : null
    ]),
    createEl('div', { class: 'auth-row' }, [
      createEl('label', { class: 'auth-label', text: 'r2 (base64)' }),
      createEl('code', { class: 'auth-kbd', text: r2 || '(not provided)' }),
      r2 ? createButton('Copy', { onClick: () => copyToClipboard(r2) }) : null
    ])
  ]);

  const handleSubmit = () => {
    const signature = signatureEl.value.trim();
    if (!signature) {
      errorEl.textContent = 'Signature is required.';
      errorEl.style.display = '';
      signatureEl.focus();
      return;
    }
    errorEl.style.display = 'none';
    onSubmit && onSubmit({ signature });
  };

  bodyEl.append(
    createEl('p', { class: 'auth-hint' }, 'Use your secure module/wallet to sign the challenge, then paste the signature.'),
    detailsEl,
    createEl('div', { class: 'auth-row' }, [
      createEl('label', { class: 'auth-label', for: 'signature', text: 'Signature' }),
      signatureEl,
      errorEl
    ]),
    createEl('div', { class: 'auth-actions' }, [
      createButton('Submit signature', { primary: true, onClick: handleSubmit })
    ])
  );

  queueMicrotask(() => signatureEl.focus());
}

// ===== Helpers =====
function getPrettyLabel(name) {
  if (!name) return 'Unknown';
  return name.replace(/_/g, ' ').replace(/\b\w/g, m => m.toUpperCase());
}

function getMethodHint(methodDesc) {
  const channel = methodDesc?.metadata?.channel;
  if (methodDesc.name === 'sms_otp') return 'Text message to your phone';
  if (methodDesc.name === 'email_otp') return 'Email with a one-time code';
  if (methodDesc.name === 'zkp') return 'Prove trust from this device';
  if (channel) return `Via ${channel}`;
  return 'Continue with this method';
}
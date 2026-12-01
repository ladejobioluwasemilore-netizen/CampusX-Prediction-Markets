// Show/hide password eye button and "Forgot password?" link for the sign-in form.
(function () {
  const css = document.createElement('style');
  css.textContent = '.cx-pass-wrap{position:relative;display:block;margin-top:6px}.cx-pass-wrap input{width:100%;padding-right:46px!important;margin-top:0!important}.cx-eye{position:absolute;right:8px;top:50%;transform:translateY(-50%);z-index:2;background:none;border:0;cursor:pointer;padding:6px;color:#5c7263;opacity:.85;display:grid;place-items:center;border-radius:8px;width:34px;height:34px}.cx-eye:hover{opacity:1;color:#193c27;background:#edf4ed}.cx-eye svg{width:19px;height:19px;pointer-events:none}.cx-forgot{display:block;text-align:right;margin:-4px 0 10px;font-size:.9rem;background:none;border:0;cursor:pointer;color:inherit;text-decoration:underline;width:100%}';
  document.head.appendChild(css);
  const eyeOpen = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const eyeOff = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M1 1l22 22"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/></svg>';
  window.CampusXAddEye = function (input) {
    if (!input || input.dataset.cxEye) return;
    input.dataset.cxEye = '1';
    const wrap = document.createElement('span');
    wrap.className = 'cx-pass-wrap';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'cx-eye'; b.innerHTML = eyeOpen; b.setAttribute('aria-label', 'Show password'); b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation();
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      input.setAttribute('type', show ? 'text' : 'password');
      b.innerHTML = show ? eyeOff : eyeOpen;
      b.setAttribute('aria-pressed', String(show));
      b.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    });
    wrap.appendChild(b);
  };
  const form = document.getElementById('authForm');
  if (!form) return;
  // If the password field doesn't already have a toggle, add it
  const pass = form.querySelector('[name=password]');
  if (pass && !document.getElementById('togglePasswordBtn')) {
    window.CampusXAddEye(pass);
  }
})();

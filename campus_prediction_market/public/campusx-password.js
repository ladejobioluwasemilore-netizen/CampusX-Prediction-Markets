// Show/hide password eye button and "Forgot password?" link for the sign-in form.
(function () {
  const css = document.createElement('style');
  css.textContent = '.cx-pass-wrap{position:relative;display:block}.cx-pass-wrap input{width:100%;padding-right:46px!important}.cx-eye{position:absolute;right:8px;top:50%;transform:translateY(-50%);background:none;border:0;cursor:pointer;padding:6px;color:inherit;opacity:.7;display:flex}.cx-eye:hover{opacity:1}.cx-eye svg{width:20px;height:20px}.cx-forgot{display:block;text-align:right;margin:-4px 0 10px;font-size:.9rem;background:none;border:0;cursor:pointer;color:inherit;text-decoration:underline;width:100%}';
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
    b.type = 'button'; b.className = 'cx-eye'; b.innerHTML = eyeOpen; b.setAttribute('aria-label', 'Show password');
    b.onclick = () => { const show = input.type === 'password'; input.type = show ? 'text' : 'password'; b.innerHTML = show ? eyeOff : eyeOpen; b.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); };
    wrap.appendChild(b);
  };
  const form = document.getElementById('authForm');
  if (!form) return;
  const pass = form.querySelector('[name=password]');
  window.CampusXAddEye(pass);
  const forgot = document.createElement('button');
  forgot.type = 'button'; forgot.className = 'cx-forgot'; forgot.textContent = 'Forgot password?';
  pass.closest('label').after(forgot);
  const isLogin = () => document.querySelector('[data-auth].selected')?.dataset.auth === 'login';
  const sync = () => { forgot.style.display = isLogin() ? '' : 'none'; };
  document.querySelectorAll('[data-auth]').forEach(b => b.addEventListener('click', () => setTimeout(sync)));
  new MutationObserver(sync).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
  sync();
  const say = m => (window.toast ? window.toast(m) : alert(m));
  forgot.onclick = async () => {
    let email = String(form.querySelector('[name=email]').value || '').trim().toLowerCase();
    if (!email) email = String(prompt('Enter your account email address:') || '').trim().toLowerCase();
    if (!email) return say('Enter your email address first.');
    forgot.disabled = true; forgot.textContent = 'Sending reset link…';
    try {
      const api = await window.CampusXBackendReady;
      if (typeof api?.requestPasswordReset === 'function') await api.requestPasswordReset(email);
      else {
        // Works even if an older cached accounts file is loaded.
        const client = api?.client || (window.CAMPUSX_SUPABASE && window.supabase.createClient(window.CAMPUSX_SUPABASE.url, window.CAMPUSX_SUPABASE.key));
        if (!client) throw new Error('Accounts are not connected yet. Please refresh and try again.');
        const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname.replace(/[^/]*$/, '') + 'reset-password.html' });
        if (error) throw error;
      }
      say('If an account exists for ' + email + ', a password reset link has been sent. Check your inbox and spam folder.');
    } catch (err) { say(err?.message || 'Could not send the reset link. Please try again.'); }
    finally { forgot.disabled = false; forgot.textContent = 'Forgot password?'; }
  };
})();

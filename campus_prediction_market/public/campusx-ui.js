// CampusX 2.0 Shared UI Utilities: Theme, Formatting, Charts, Welcome Animation, Toast
(() => {
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const formatNgn = (kobo) =>
    '₦' + (Number(kobo || 0) / 100).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const formatNgnRaw = (ngn) =>
    '₦' + Number(ngn || 0).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function getTheme() {
    return localStorage.getItem('campusx_theme') === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(theme) {
    const t = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
    document.body?.classList.toggle('cx-dark', t === 'dark');
    document.body?.classList.toggle('light', t !== 'dark');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = t === 'dark' ? '#101713' : '#075B3B';
    localStorage.setItem('campusx_theme', t);
    window.dispatchEvent(new CustomEvent('campusx:theme', { detail: { theme: t } }));
    return t;
  }

  function toggleTheme() {
    const next = applyTheme(getTheme() === 'dark' ? 'light' : 'dark');
    window.CampusXApi?.updatePreferences?.({ displayPreferences: { theme: next } }).catch(() => {});
    return next;
  }

  function toast(message, duration = 3200) {
    let el = document.getElementById('cxGlobalToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'cxGlobalToast';
      el.className = 'cx-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove('show'), duration);
  }

  function showWelcomeOverlay(name, redirectUrl, delayMs = 2700) {
    const safeName = esc(name || 'Trader');
    const existing = document.getElementById('cxWelcomeOverlay');
    if (existing) existing.remove();
    const overlay = document.createElement('div');
    overlay.id = 'cxWelcomeOverlay';
    overlay.className = 'cx-welcome-overlay';
    overlay.innerHTML = `
      <div class="cx-welcome-card">
        <div class="cx-welcome-mark">CX</div>
        <h1>Welcome, ${safeName}</h1>
        <p>Syncing your CampusX 2.0 exchange workspace…</p>
        <div class="cx-welcome-bar"><span></span></div>
      </div>
    `;
    document.body.appendChild(overlay);
    setTimeout(() => {
      if (redirectUrl) location.href = redirectUrl;
      else overlay.remove();
    }, delayMs);
  }

  /**
   * Render an interactive SVG price/value chart with green upward / red downward styling & hover tooltip.
   * `points` is an array of `{ value: number, label?: string }`.
   */
  function renderPriceChart(container, points, opts = {}) {
    if (!container) return;
    const data = Array.isArray(points) && points.length ? points : [{ value: 0.5, label: 'Opening' }];
    const normalized = data.length === 1 ? [data[0], data[0]] : data;
    const vals = normalized.map((p) => Number(p.value));
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = max - min || 0.05;
    const padMin = min - span * 0.12;
    const padMax = max + span * 0.12;
    const w = opts.width || 640;
    const h = opts.height || 200;
    const isUp = vals[vals.length - 1] >= vals[0];
    const stroke = isUp ? '#16A34A' : '#DC2626';
    const gradId = 'cxGrad_' + Math.random().toString(36).slice(2, 8);

    const coords = normalized.map((p, i) => {
      const x = (i / Math.max(1, normalized.length - 1)) * w;
      const y = h - 16 - ((Number(p.value) - padMin) / (padMax - padMin || 1)) * (h - 32);
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), value: Number(p.value), label: p.label || '' };
    });

    const lineD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x},${c.y}`).join(' ');
    const areaD = `${lineD} L${w},${h} L0,${h} Z`;
    const last = coords[coords.length - 1];

    container.innerHTML = `
      <div class="cx-chart-wrap" style="position:relative;width:100%">
        <svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" style="width:100%;height:${opts.cssHeight || '190px'};display:block;overflow:visible">
          <defs>
            <linearGradient id="${gradId}" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stop-color="${stroke}" stop-opacity="0.28"/>
              <stop offset="100%" stop-color="${stroke}" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <path d="${areaD}" fill="url(#${gradId})"/>
          <path d="${lineD}" fill="none" stroke="${stroke}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
          <circle class="cx-chart-dot" cx="${last.x}" cy="${last.y}" r="4.5" fill="${stroke}" stroke="#fff" stroke-width="1.5"/>
          <line class="cx-chart-cross" x1="0" x2="0" y1="0" y2="${h}" stroke="${stroke}" stroke-opacity="0.35" stroke-dasharray="3 3" style="display:none"/>
        </svg>
        <div class="cx-chart-tip" style="position:absolute;top:8px;right:10px;font:700 11px var(--cx-font);padding:4px 9px;border-radius:8px;background:var(--cx-surface-2);color:var(--cx-text);border:1px solid var(--cx-border);pointer-events:none">
          ${opts.formatValue ? opts.formatValue(last.value) : last.value.toFixed(3)}
        </div>
      </div>
    `;

    const svg = container.querySelector('svg');
    const dot = container.querySelector('.cx-chart-dot');
    const cross = container.querySelector('.cx-chart-cross');
    const tip = container.querySelector('.cx-chart-tip');

    svg?.addEventListener('mousemove', (ev) => {
      const rect = svg.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / (rect.width || 1)));
      const idx = Math.round(ratio * (coords.length - 1));
      const pt = coords[idx];
      if (!pt) return;
      dot?.setAttribute('cx', pt.x);
      dot?.setAttribute('cy', pt.y);
      if (cross) {
        cross.style.display = 'block';
        cross.setAttribute('x1', pt.x);
        cross.setAttribute('x2', pt.x);
      }
      if (tip) {
        const valText = opts.formatValue ? opts.formatValue(pt.value) : pt.value.toFixed(3);
        tip.textContent = pt.label ? `${pt.label} · ${valText}` : valText;
      }
    });
    svg?.addEventListener('mouseleave', () => {
      dot?.setAttribute('cx', last.x);
      dot?.setAttribute('cy', last.y);
      if (cross) cross.style.display = 'none';
      if (tip) tip.textContent = opts.formatValue ? opts.formatValue(last.value) : last.value.toFixed(3);
    });
  }

  function initScrollReveal() {
    const els = document.querySelectorAll('.cx-reveal');
    if (!els.length || !('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible');
            obs.unobserve(e.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    els.forEach((el) => obs.observe(el));
  }

  window.CampusXUI = {
    esc,
    formatNgn,
    formatNgnRaw,
    getTheme,
    applyTheme,
    toggleTheme,
    toast,
    showWelcomeOverlay,
    renderPriceChart,
    initScrollReveal,
  };

  if (document.readyState !== 'loading') {
    applyTheme(getTheme());
    initScrollReveal();
  } else {
    document.addEventListener('DOMContentLoaded', () => {
      applyTheme(getTheme());
      initScrollReveal();
    });
  }
})();

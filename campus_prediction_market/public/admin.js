(() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let user = null;
  let users = [];
  let markets = [];
  let roles = [];

  const panels = [...document.querySelectorAll('.admin-panel,.admin-profile-card,.admin-stats')];
  panels.forEach((p) => p.classList.add('hidden'));

  const error = (err) => {
    $('#adminError').innerHTML = `<div class="admin-error">${esc(err?.message || 'Could not connect to CampusX 2.0 API.')}</div>`;
  };
  window.CampusXBackendError = error;

  async function refreshAll() {
    try {
      const [uRes, mRes, ovRes, finRes, riskRes, logRes] = await Promise.all([
        window.CampusXApi.adminListUsers().catch(() => ({ users: [] })),
        window.CampusXApi.listMarkets(),
        window.CampusXApi.adminOverview().catch(() => null),
        window.CampusXApi.adminFinance().catch(() => null),
        window.CampusXApi.adminRisk().catch(() => null),
        window.CampusXApi.adminAuditLogs().catch(() => ({ logs: [] })),
      ]);
      users = uRes.users || [];
      markets = mRes.markets || [];
      renderUsers();
      renderMarketAdmin();
      renderTeamAndOperations(ovRes, finRes, riskRes, logRes?.logs || []);
      if (user?.isSuperAdmin || user?.permissions?.includes('MANAGE_ADMINS')) {
        await refreshRoles();
      }
      $('#adminError').innerHTML = '';
    } catch (err) {
      error(err);
    }
  }

  function renderTeamAndOperations(overview, finance, risk, auditLogs) {
    let host = $('#cxAdminOpsHost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'cxAdminOpsHost';
      document.querySelector('main.admin-wrap')?.appendChild(host);
    }
    const fmtNgn = (k) => '₦' + (Number(k || 0) / 100).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const team = [
      { id: 'Jossy08', role: 'CEO & Frontend Developer' },
      { id: 'Digimide00', role: 'Senior Backend Developer' },
      { id: 'Farid10', role: 'Financial Expert' },
      { id: 'Awwa_1', role: 'Product Manager' },
      { id: 'Honey13', role: 'PR Manager' },
      { id: 'Yusuph24', role: 'Sports Market Analyst' },
    ];
    const ov = overview?.overview || overview || {};
    const fin = finance || {};
    const snapshots = risk?.snapshots || [];

    host.innerHTML = `
      <section class="admin-panel" style="margin-top:18px">
        <div class="cx-admin-section-head"><div><span class="cx-admin-kicker">FINANCE &amp; RISK MONITORING</span><h2>Platform Telemetry &amp; AMM Exposure</h2><p>Live server-verified accounting and risk snapshots.</p></div></div>
        <div class="admin-stats" style="margin-bottom:14px">
          <article class="admin-stat"><small>OPEN MARKETS</small><b>${esc(ov.openMarkets ?? markets.filter(m => m.status === 'OPEN').length)}</b></article>
          <article class="admin-stat"><small>TOTAL VOLUME</small><b>${fmtNgn(ov.totalVolumeKobo ?? fin.totalVolumeKobo ?? 0)}</b></article>
          <article class="admin-stat"><small>TOTAL DEPOSITS</small><b>${fmtNgn(fin.totalDepositsKobo ?? 0)}</b></article>
          <article class="admin-stat"><small>RISK SNAPSHOTS</small><b>${esc(snapshots.length)}</b></article>
        </div>
        ${snapshots.slice(0, 5).map(s => `<div class="admin-user"><div class="admin-user-head"><div><h3>Market ${esc(s.market_id)}</h3><small>Utilization: ${esc(s.utilization_pct)}% · Band: <b>${esc(s.status_band)}</b> · Max Liability: ${fmtNgn(s.max_liability_kobo)}</small></div></div></div>`).join('') || '<div class="admin-empty">No risk snapshots recorded yet.</div>'}
      </section>
      <section class="admin-panel" style="margin-top:18px">
        <div class="cx-admin-section-head"><div><span class="cx-admin-kicker">LEADERSHIP DIRECTORY</span><h2>CampusX Administrator Team</h2><p>Official role assignments. Access is enforced strictly by backend permissions.</p></div></div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px">
          ${team.map(t => `<article class="admin-user" style="margin:0"><h3>${esc(t.id)}</h3><p>${esc(t.role)}</p></article>`).join('')}
        </div>
      </section>
      <section class="admin-panel" style="margin-top:18px">
        <div class="cx-admin-section-head"><div><span class="cx-admin-kicker">IMMUTABLE TRAIL</span><h2>Administrative Audit Logs</h2><p>Every privileged action recorded by the backend.</p></div></div>
        <div>
          ${(auditLogs || []).slice(0, 25).map(l => `<article class="admin-user"><div class="admin-user-head"><div><h3>${esc(l.action)} <span class="admin-status">${esc(l.entity_type)}</span></h3><p>Actor: ${esc(l.actor_email || l.actor_id)} (${esc(l.actor_role || 'ADMIN')})</p><small>${new Date(l.created_at).toLocaleString('en-NG')}</small></div></div></article>`).join('') || '<div class="admin-empty">No audit logs available for your permission scope.</div>'}
        </div>
      </section>
    `;
  }

  async function refreshRoles() {
    try {
      const res = await window.CampusXApi.adminListRoles();
      roles = res.adminRoles || [];
      renderSuperAdminPanel();
    } catch {}
  }

  function renderSuperAdminPanel() {
    let host = $('#superAdminRolePanel');
    if (!host) {
      host = document.createElement('section');
      host.id = 'superAdminRolePanel';
      host.className = 'admin-panel';
      const anchor = $('#admin-tools-account-management');
      anchor?.parentNode?.insertBefore(host, anchor);
    }
    host.innerHTML = `
      <div class="cx-admin-section-head">
        <div>
          <span class="cx-admin-kicker">SUPER ADMIN RBAC</span>
          <h2>Administrator Role Assignment</h2>
          <p>Assign or revoke least-privilege administrator roles by verified account email.</p>
        </div>
      </div>
      <form id="assignAdminRoleForm" class="cx-market-form" style="margin-bottom:18px">
        <label class="cx-field"><span>Verified User Email</span><input name="email" type="email" required placeholder="user@example.com"></label>
        <label class="cx-field"><span>Role</span>
          <select name="roleCode" required>
            <option value="CEO">CEO</option>
            <option value="BACKEND_DEV">Senior Back-end Developer</option>
            <option value="FINANCIAL_EXPERT">Financial Expert</option>
            <option value="PRODUCT_MANAGER">Product Manager</option>
            <option value="PR_MANAGER">PR Manager</option>
            <option value="SPORTS_ANALYST">Sports Market Analyst</option>
            ${user?.isSuperAdmin ? '<option value="SUPER_ADMIN">Super Administrator</option>' : ''}
          </select>
        </label>
        <label class="cx-field cx-field-wide"><span>Role Title</span><input name="roleTitle" required placeholder="e.g. Financial Expert"></label>
        <div class="cx-form-foot cx-field-wide"><small>Every assignment is recorded in immutable audit_logs.</small><button class="btn btn-primary" type="submit">Assign Admin Role</button></div>
      </form>
      <div id="adminRolesTable">
        ${roles
          .map(
            (r) => `<article class="admin-user"><div class="admin-user-head"><div>
              <h3>${esc(r.full_name)} <span class="admin-status ${r.status === 'REVOKED' ? 'suspended' : ''}">${esc(r.status)}</span></h3>
              <p>${esc(r.email)} · ${esc(r.role_code)} (${esc(r.role_title)})</p>
              <small>Permissions: ${esc((r.permissions || []).join(', '))}</small>
            </div></div>
            ${r.status === 'ACTIVE' ? `<div class="admin-user-buttons"><button class="danger" data-revoke-uid="${esc(r.user_id)}" data-revoke-role="${esc(r.role_code)}">Revoke role</button></div>` : ''}
            </article>`
          )
          .join('') || '<div class="admin-empty">No admin roles assigned yet.</div>'}
      </div>
    `;

    $('#assignAdminRoleForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      try {
        await window.CampusXApi.adminAssignRole({
          email: String(f.get('email')).trim(),
          roleCode: String(f.get('roleCode')),
          roleTitle: String(f.get('roleTitle')).trim(),
        });
        await refreshRoles();
      } catch (err) {
        error(err);
      }
    });

    host.querySelectorAll('[data-revoke-uid]').forEach((btn) => {
      btn.onclick = async () => {
        try {
          await window.CampusXApi.adminRevokeRole({
            userId: btn.dataset.revokeUid,
            roleCode: btn.dataset.revokeRole,
          });
          await refreshRoles();
        } catch (err) {
          error(err);
        }
      };
    });
  }

  function renderUsers() {
    const q = ($('#userSearch')?.value || '').toLowerCase();
    const status = $('#statusFilter')?.value || 'ALL';
    const filtered = users.filter(
      (u) =>
        (status === 'ALL' || u.status === status) &&
        `${u.full_name || ''} ${u.email || ''} ${u.id}`.toLowerCase().includes(q)
    );
    $('#statTotal').textContent = users.length;
    $('#statActive').textContent = users.filter((u) => u.status === 'ACTIVE').length;
    $('#statSuspended').textContent = users.filter((u) => u.status === 'SUSPENDED').length;
    $('#statAdmins').textContent = users.filter((u) => (u.admin_roles || []).length > 0).length;

    $('#adminUserList').innerHTML = filtered.length
      ? filtered
          .map(
            (u) => `<article class="admin-user"><div class="admin-user-head"><div>
              <h3>${esc(u.full_name)} <span class="admin-status ${u.status === 'SUSPENDED' ? 'suspended' : ''}">${esc(u.status)}</span></h3>
              <p>${esc(u.email)}</p>
              <small>ID: ${esc(u.id)} · Roles: ${esc((u.admin_roles || []).join(', ') || 'TRADER')} · Balance: ₦${(Number(u.available_kobo || 0) / 100).toFixed(2)}</small>
            </div></div>
            <div class="admin-user-buttons">
              <button class="danger" data-status="${u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'}" data-id="${esc(u.id)}">
                ${u.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'} account
              </button>
            </div></article>`
          )
          .join('')
      : '<div class="admin-empty">No matching accounts found.</div>';

    $('#adminUserList')
      .querySelectorAll('[data-status]')
      .forEach(
        (b) =>
          (b.onclick = async () => {
            try {
              await window.CampusXApi.adminUpdateUserStatus(b.dataset.id, b.dataset.status, 'Admin action');
              await refreshAll();
            } catch (err) {
              error(err);
            }
          })
      );
  }

  function renderMarketAdmin() {
    const host = $('#adminMarketList');
    const q = (host.dataset.query || '').toLowerCase();
    const filtered = markets.filter((m) => `${m.title} ${m.category_slug || ''}`.toLowerCase().includes(q));
    host.innerHTML = `<input class="cx-price-search" id="cxMarketSearch" placeholder="Search markets by question or category…" value="${esc(q)}"><div id="cxMarketCards">${
      filtered
        .map((m) => {
          const outcomes = m.outcomes || [];
          const yes = outcomes.find((o) => o.code === 'YES') || outcomes[0];
          const no = outcomes.find((o) => o.code === 'NO') || outcomes[1];
          return `<article class="cx-market-admin-card" data-id="${esc(m.id)}">
            <div class="cx-market-admin-top">
              <div>
                <h3>${esc(m.title)}</h3>
                <small>${esc(m.category_slug)} · LMSR b=${esc(m.liquidity_b)} · YES ${yes ? Math.round(yes.probability * 100) : 50}% / NO ${no ? Math.round(no.probability * 100) : 50}%</small>
              </div>
              <span class="cx-market-admin-status">${esc(m.status)}</span>
            </div>
            <div class="admin-user-buttons" style="margin-top:12px">
              ${m.status === 'OPEN' ? `<button type="button" data-mstatus="SUSPENDED" data-mid="${esc(m.id)}">Pause Trading</button>` : ''}
              ${m.status === 'SUSPENDED' ? `<button type="button" data-mstatus="OPEN" data-mid="${esc(m.id)}">Resume Trading</button>` : ''}
              ${yes ? `<button type="button" data-propose="${esc(m.id)}" data-oid="${esc(yes.id)}">Propose YES Win</button>` : ''}
              ${no ? `<button type="button" data-propose="${esc(m.id)}" data-oid="${esc(no.id)}">Propose NO Win</button>` : ''}
              <button type="button" class="danger" data-void="${esc(m.id)}">Propose Void/Refund</button>
              <button type="button" data-settle="${esc(m.id)}">Approve &amp; Settle (Checker)</button>
            </div>
          </article>`;
        })
        .join('') || '<div class="admin-empty">No markets match your search.</div>'
    }</div>`;

    $('#cxMarketSearch').oninput = (e) => {
      host.dataset.query = e.target.value;
      renderMarketAdmin();
      const input = $('#cxMarketSearch');
      input?.focus();
    };

    host.querySelectorAll('[data-mstatus]').forEach((b) => {
      b.onclick = async () => {
        try {
          await window.CampusXApi.adminUpdateMarketStatus(b.dataset.mid, b.dataset.mstatus, 'Admin control');
          await refreshAll();
        } catch (err) {
          error(err);
        }
      };
    });

    host.querySelectorAll('[data-propose]').forEach((b) => {
      b.onclick = async () => {
        const notes = prompt('Enter official resolution evidence notes (min 10 chars):');
        if (!notes || notes.length < 10) return;
        try {
          await window.CampusXApi.adminProposeResolution(b.dataset.propose, {
            action: 'RESOLVE',
            winningOutcomeId: b.dataset.oid,
            evidenceNotes: notes,
          });
          await refreshAll();
        } catch (err) {
          error(err);
        }
      };
    });

    host.querySelectorAll('[data-void]').forEach((b) => {
      b.onclick = async () => {
        const notes = prompt('Enter reason for voiding and refunding this market:');
        if (!notes || notes.length < 10) return;
        try {
          await window.CampusXApi.adminProposeResolution(b.dataset.void, {
            action: 'CANCEL_VOID',
            evidenceNotes: notes,
          });
          await refreshAll();
        } catch (err) {
          error(err);
        }
      };
    });

    host.querySelectorAll('[data-settle]').forEach((b) => {
      b.onclick = async () => {
        try {
          const res = await window.CampusXApi.adminApproveSettlement(b.dataset.settle);
          alert(`Settled ${res.settlement.settledPositions} positions.`);
          await refreshAll();
        } catch (err) {
          error(err);
        }
      };
    });
  }

  $('#adminCreateMarket')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const f = new FormData(form);
    const closeDate = new Date(f.get('closesAt'));
    const feedback = $('#marketCreateFeedback');
    if (!Number.isFinite(closeDate.getTime()) || closeDate <= new Date()) {
      feedback.textContent = 'Choose a future closing date and time.';
      return;
    }
    const yes = Number(f.get('yesPrice'));
    const no = Number(f.get('noPrice'));
    if (Math.abs(yes + no - 1) > 0.01) {
      feedback.textContent = 'LMSR opening probabilities (YES + NO) must sum to 1.00.';
      return;
    }

    const button = form.querySelector('button[type=submit]');
    button.disabled = true;
    feedback.textContent = 'Publishing LMSR market…';
    try {
      await window.CampusXApi.adminCreateMarket({
        title: String(f.get('question')).trim(),
        categorySlug: String(f.get('category')).trim().toLowerCase().replace(/\s+/g, '-'),
        description: String(f.get('description') || ''),
        marketType: 'BINARY',
        liquidityB: 150,
        feeBps: 200,
        closesAt: closeDate.toISOString(),
        resolutionCriteria: String(f.get('criteria')).trim(),
        resolutionSource: String(f.get('source')).trim(),
        outcomes: [
          { code: 'YES', label: 'YES', initialProbability: yes },
          { code: 'NO', label: 'NO', initialProbability: no },
        ],
      });
      feedback.textContent = 'LMSR market published to Supabase.';
      form.reset();
      await refreshAll();
    } catch (err) {
      feedback.textContent = err?.message || 'Could not publish market.';
    } finally {
      button.disabled = false;
    }
  });

  $('#userSearch')?.addEventListener('input', renderUsers);
  $('#statusFilter')?.addEventListener('change', renderUsers);
  $('#adminLogout')?.addEventListener('click', async () => {
    try {
      const api = await window.CampusXBackendReady;
      await api.signOut();
      location.href = 'index.html';
    } catch (err) {
      error(err);
    }
  });

  async function initAdminFromApi() {
    try {
      const { user: me } = await window.CampusXApi.getMe();
      if (!me?.isAdmin) {
        error(new Error('Administrator access is required.'));
        panels.forEach((p) => p.classList.add('hidden'));
        return;
      }
      user = me;
      panels.forEach((p) => p.classList.remove('hidden'));
      $('#adminProfileName').textContent = me.full_name || me.email;
      $('#adminProfileEmail').textContent = me.email;
      $('#adminProfileAvatar').textContent = (me.full_name || 'A').trim().slice(0, 2).toUpperCase();
      $('#adminProfileId').textContent = `Roles: ${(me.roles || []).join(', ')}`;
      $('#adminProfileRole').textContent = me.isSuperAdmin ? 'Super Administrator' : (me.roles?.[0] || 'Administrator');
      await refreshAll();
    } catch (err) {
      error(err);
    }
  }

  window.CampusXAdminStart = () => initAdminFromApi();
  if (document.readyState !== 'loading') initAdminFromApi();
  else document.addEventListener('DOMContentLoaded', initAdminFromApi, { once: true });
})();

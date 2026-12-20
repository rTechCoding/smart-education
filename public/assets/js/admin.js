/**
 * SmartEdu Separate Admin & Teacher Control Center
 */
import { Api, State, esc, setCsrfToken, showToast, sourceBadge } from './api.js';

const root = document.getElementById('admin-root');
let activeTab = new URLSearchParams(window.location.search).get('tab') || 'overview';
let catalogCache = null;
let alertCount = 0;

const ICON = {
  dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
  clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/>',
  globe: '<circle cx="12" cy="12" r="10"/><line x1="2" x2="22" y1="12" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  card: '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
};
const svg = (name) => `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[name] || ICON.dashboard}</svg>`;

function renderLogin() {
  root.innerHTML = `
    <div class="admin-login-wrap">
      <div class="panel" style="width:100%;max-width:440px;padding:2rem;box-shadow:var(--shadow-lg);">
        <div style="text-align:center;margin-bottom:1.3rem;">
          <div class="brand-logo" style="margin:0 auto 0.65rem;width:48px;height:48px;">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
          </div>
          <span class="badge badge-gold">Separate CMS Portal</span>
          <h1 style="font-size:1.45rem;margin-top:0.4rem;">SmartEdu Admin &amp; Teacher</h1>
          <p style="font-size:0.83rem;color:var(--text-muted);margin:0;">Role-protected content management, bulk importer &amp; analytics</p>
        </div>

        <form id="admin-login-form">
          <div class="field"><label>Email or Username</label><input class="input" name="identifier" required placeholder="admin@smartedu.app" /></div>
          <div class="field"><label>Password</label><input class="input" name="password" type="password" required /></div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Sign In to Admin Panel →</button>
        </form>

        <div style="margin-top:1.1rem;padding:0.8rem;border-radius:11px;background:var(--bg);font-size:0.77rem;color:var(--text-secondary);line-height:1.6;">
          <strong>Admin:</strong> <code>admin@smartedu.app</code> / <code>Admin@SmartEdu2026!</code><br>
          <strong>Teacher:</strong> <code>teacher@smartedu.app</code> / <code>Teacher@SmartEdu2026!</code><br>
          <a href="/" style="display:inline-block;margin-top:0.35rem;font-weight:700;">← Back to Student App</a>
        </div>
      </div>
    </div>
  `;

  document.getElementById('admin-login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target).entries());
    try {
      const r = await Api.post('/auth/login', body);
      if (!['admin', 'teacher'].includes(r.data.user.role)) {
        await Api.post('/auth/logout', {});
        showToast('Access denied. Admin or Teacher role required.', 'error');
        return;
      }
      State.user = r.data.user;
      if (r.data.csrf_token) setCsrfToken(r.data.csrf_token);
      renderShell();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

function renderShell() {
  const isAdmin = State.user?.role === 'admin';
  const savedTheme = localStorage.getItem('smartedu_theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  const initials = (State.user?.full_name || 'AD').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();

  const sections = [
    {
      heading: 'DASHBOARD',
      items: [['overview', 'Analytics Overview', 'dashboard', true]],
    },
    {
      heading: 'ACADEMICS & CONTENT',
      items: [
        ['catalog', 'Courses & Chapters', 'book', true],
        ['questions', 'Questions & Import', 'help', true],
        ['papers', 'PYQ Papers & PDFs', 'file', true],
        ['mock-tests', 'Mock Tests Builder', 'clock', true],
        ['translations', '11-Lang Translations', 'globe', true],
      ],
    },
    {
      heading: 'QUALITY & MODERATION',
      items: [['reports', 'Reports & AI Review', 'flag', true]],
    },
    {
      heading: 'USERS & OPERATIONS',
      items: [
        ['users', 'Users & Roles', 'users', isAdmin],
        ['announcements', 'Announcements', 'bell', isAdmin],
        ['subscriptions', 'Subscriptions', 'card', isAdmin],
      ],
    },
    {
      heading: 'SYSTEM',
      items: [
        ['settings', 'Settings & API Keys', 'settings', isAdmin],
        ['audit', 'Audit Logs', 'shield', isAdmin],
      ],
    },
  ].map((sec) => ({ ...sec, items: sec.items.filter((i) => i[3]) })).filter((sec) => sec.items.length);

  const flatTabs = sections.flatMap((s) => s.items.map((it) => ({ id: it[0], label: it[1], heading: s.heading })));
  const currentMeta = flatTabs.find((t) => t.id === activeTab) || flatTabs[0];
  activeTab = currentMeta.id;

  root.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar admin-sidebar" id="sidebar">
        <div class="sidebar-brand admin-shell-bar">
          <div class="brand-link">
            <div class="brand-logo" style="background:linear-gradient(135deg,#ffd02f,#ffaa00);color:#0b1f4d;">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/></svg>
            </div>
            <div>
              <span class="brand-title">Smart<span>Edu</span></span>
              <small class="brand-sub">${isAdmin ? 'ADMIN CMS' : 'TEACHER PORTAL'}</small>
            </div>
          </div>
          <button type="button" class="sidebar-close icon-btn" id="adm-close" aria-label="Close menu">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>

        <nav class="sidebar-nav">
          ${sections.map((sec) => `
            <div class="nav-group-label">${sec.heading}</div>
            ${sec.items.map(([id, label, icon]) => `
              <button type="button" class="nav-item ${activeTab === id ? 'active' : ''}" data-tab="${id}" title="${esc(label)}">
                ${svg(icon)}
                <span>${label}</span>
                ${id === 'reports' ? '<span class="adm-nav-count" id="adm-side-alert" hidden>0</span>' : ''}
              </button>
            `).join('')}
          `).join('')}
          <div class="nav-group-label">QUICK LINKS</div>
          <a href="/" target="_blank" rel="noopener" class="nav-item" title="Open Student App">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/></svg>
            <span>Open Student App</span>
          </a>
          <button type="button" class="nav-item" id="adm-logout" title="Sign Out">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>
            <span>Sign Out</span>
          </button>
        </nav>
      </aside>
      <div class="sidebar-backdrop" id="sidebar-backdrop"></div>
      <button type="button" class="icon-btn sidebar-collapse-btn" id="adm-collapse-btn" aria-label="Minimize or maximize sidebar" title="Minimize / Maximize Sidebar">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
      </button>

      <div class="main-column">
        <header class="topbar adm-topbar">
          <div class="adm-topbar-left">
            <button type="button" class="icon-btn mobile-menu-btn" id="adm-menu" aria-label="Open menu">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="18" y2="18"/></svg>
            </button>
            <div class="adm-title-wrap">
              <span class="adm-crumb" id="adm-crumb">${esc(currentMeta.heading)}</span>
              <strong id="admin-page-title" style="font-family:var(--font-head);font-size:1.05rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block;">${esc(currentMeta.label)}</strong>
            </div>
          </div>

          <div class="adm-topbar-right">
            <!-- Real Admin Quick Search -->
            <form class="global-search adm-search" id="adm-search-form" role="search">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
              <input type="search" id="adm-search-input" placeholder="Jump to section (e.g. papers, users)..." autocomplete="off" />
            </form>

            <!-- Quick Add Dropdown -->
            <div class="adm-drop-wrap">
              <button type="button" class="btn btn-primary btn-sm" id="adm-quick-btn" aria-haspopup="true">
                <span>+</span><span class="adm-quick-lbl">Quick Add</span>
              </button>
              <div class="adm-drop-menu" id="adm-quick-menu" hidden>
                <button type="button" class="adm-drop-item" data-jump="catalog">${svg('book')} New Course / Chapter</button>
                <button type="button" class="adm-drop-item" data-jump="questions">${svg('help')} New Question / Bulk Import</button>
                <button type="button" class="adm-drop-item" data-jump="papers">${svg('file')} Upload PYQ Paper PDF</button>
                <button type="button" class="adm-drop-item" data-jump="mock-tests">${svg('clock')} Create Mock Test</button>
                <button type="button" class="adm-drop-item" data-jump="translations">${svg('globe')} Add Translation</button>
                ${isAdmin ? `<button type="button" class="adm-drop-item" data-jump="announcements">${svg('bell')} Publish Announcement</button>` : ''}
              </div>
            </div>

            <!-- Live Reports / AI Queue Bell -->
            <button type="button" class="icon-btn" id="adm-alert-btn" title="Open Reports & AI Review Queue" style="position:relative;">
              ${svg('bell')}
              <span class="adm-badge-dot" id="adm-top-alert" hidden>0</span>
            </button>

            <!-- View Student Site -->
            <a href="/" target="_blank" rel="noopener" class="btn btn-outline btn-sm" title="Open Student Site">
              <span>↗</span><span class="adm-view-site-lbl">View Site</span>
            </a>

            <!-- Theme Toggle -->
            <button type="button" class="icon-btn" id="adm-theme-toggle" title="Toggle Dark / Light Mode">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
            </button>

            <!-- Profile Dropdown -->
            <div class="adm-drop-wrap">
              <button type="button" class="adm-profile-btn" id="adm-prof-btn">
                <span class="user-avatar" style="width:28px;height:28px;font-size:0.72rem;">${esc(initials)}</span>
                <span class="adm-user-name">${esc(State.user.full_name.split(' ')[0])}</span>
              </button>
              <div class="adm-drop-menu" id="adm-prof-menu" hidden>
                <div style="padding:0.5rem 0.75rem;border-bottom:1px solid var(--border);margin-bottom:0.35rem;">
                  <strong style="display:block;font-size:0.84rem;">${esc(State.user.full_name)}</strong>
                  <small style="color:var(--text-muted);">${esc(State.user.email)} • ${esc(State.user.role.toUpperCase())}</small>
                </div>
                <a href="/" class="adm-drop-item">${svg('book')} Student Dashboard</a>
                ${isAdmin ? `<button type="button" class="adm-drop-item" data-jump="settings">${svg('settings')} Settings &amp; API Keys</button>` : ''}
                ${isAdmin ? `<button type="button" class="adm-drop-item" data-jump="audit">${svg('shield')} Security Audit Logs</button>` : ''}
                <button type="button" class="adm-drop-item danger" id="adm-menu-logout">Sign Out</button>
              </div>
            </div>
          </div>
        </header>
        <main class="app-main" id="admin-body"></main>
      </div>
    </div>
  `;

  const switchTab = (tabId) => {
    const meta = flatTabs.find((t) => t.id === tabId);
    if (!meta) return;
    activeTab = tabId;
    window.history.replaceState({}, '', `/admin?tab=${encodeURIComponent(tabId)}`);
    root.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabId));
    document.getElementById('admin-page-title').textContent = meta.label;
    document.getElementById('adm-crumb').textContent = meta.heading;
    closeNav();
    closeDrops();
    loadTab(tabId);
  };

  document.getElementById('adm-menu')?.addEventListener('click', () => {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebar-backdrop').classList.add('open');
  });
  // Desktop sidebar minimize / maximize toggle + sliding left-to-right tooltip
  if (localStorage.getItem('smartedu_sidebar_collapsed') === '1') {
    document.body.classList.add('sidebar-collapsed');
  }
  document.querySelector('.rail-tooltip')?.remove();
  const railTip = document.createElement('div');
  railTip.className = 'rail-tooltip';
  railTip.setAttribute('role', 'tooltip');
  document.body.appendChild(railTip);

  const hideTip = () => railTip.classList.remove('show');
  root.querySelectorAll('#sidebar .nav-item').forEach((el) => {
    const label = el.querySelector('span')?.textContent?.trim() || el.getAttribute('title') || '';
    if (!label) return;
    el.setAttribute('data-tooltip', label);
    el.removeAttribute('title');
    el.addEventListener('mouseenter', () => {
      if (!document.body.classList.contains('sidebar-collapsed') || window.innerWidth <= 900) return;
      const rect = el.getBoundingClientRect();
      railTip.textContent = el.getAttribute('data-tooltip');
      railTip.style.top = `${rect.top + rect.height / 2}px`;
      railTip.style.left = `${rect.right + 14}px`;
      railTip.classList.add('show');
    });
    el.addEventListener('mouseleave', hideTip);
    el.addEventListener('click', hideTip);
  });
  document.getElementById('adm-collapse-btn')?.addEventListener('click', () => {
    hideTip();
    const collapsed = document.body.classList.toggle('sidebar-collapsed');
    localStorage.setItem('smartedu_sidebar_collapsed', collapsed ? '1' : '0');
  });
  const closeNav = () => {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-backdrop').classList.remove('open');
  };
  const closeDrops = () => {
    document.getElementById('adm-quick-menu')?.setAttribute('hidden', '');
    document.getElementById('adm-prof-menu')?.setAttribute('hidden', '');
  };
  document.getElementById('adm-close')?.addEventListener('click', closeNav);
  document.getElementById('sidebar-backdrop')?.addEventListener('click', closeNav);

  document.getElementById('adm-quick-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const m = document.getElementById('adm-quick-menu');
    const wasHidden = m.hidden;
    closeDrops();
    m.hidden = !wasHidden;
  });
  document.getElementById('adm-prof-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const m = document.getElementById('adm-prof-menu');
    const wasHidden = m.hidden;
    closeDrops();
    m.hidden = !wasHidden;
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.adm-drop-wrap')) closeDrops();
  });

  document.getElementById('adm-alert-btn')?.addEventListener('click', () => switchTab('reports'));
  document.getElementById('adm-theme-toggle')?.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('smartedu_theme', next);
  });

  // Search bar jumps straight to matching section
  document.getElementById('adm-search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = document.getElementById('adm-search-input').value.trim().toLowerCase();
    if (!q) return;
    const hit = flatTabs.find((t) => t.label.toLowerCase().includes(q) || t.id.includes(q));
    if (hit) {
      switchTab(hit.id);
      document.getElementById('adm-search-input').value = '';
    } else {
      showToast(`No admin section matching "${q}"`, 'info');
    }
  });

  const doLogout = async () => {
    try {
      const r = await Api.post('/auth/logout', {});
      if (r.data?.csrf_token) setCsrfToken(r.data.csrf_token);
    } catch {}
    State.user = null;
    renderLogin();
  };
  document.getElementById('adm-logout')?.addEventListener('click', doLogout);
  document.getElementById('adm-menu-logout')?.addEventListener('click', doLogout);

  root.querySelectorAll('[data-tab]').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
  root.querySelectorAll('[data-jump]').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.jump)));

  // Populate live badge count for Reports & AI Review queue
  Api.get('/admin/overview').then((r) => {
    alertCount = Number(r.data.counts.open_reports || 0) + Number(r.data.counts.pending_ai || 0);
    ['adm-top-alert', 'adm-side-alert'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.textContent = String(alertCount);
        el.hidden = alertCount <= 0;
      }
    });
  }).catch(() => {});

  loadTab(activeTab);
}

async function getCatalog() {
  if (!catalogCache) {
    catalogCache = (await Api.get('/admin/catalog')).data;
  }
  return catalogCache;
}

async function uploadFile(fileInput, kind) {
  const file = fileInput?.files?.[0];
  if (!file) return '';
  const fd = new FormData();
  fd.append('file', file);
  const r = await Api.post(`/admin/upload/${kind}`, fd);
  return r.data.url;
}

async function loadTab(tab) {
  const body = document.getElementById('admin-body');
  body.innerHTML = `<div class="panel">Loading ${esc(tab)}...</div>`;

  try {
    if (tab === 'overview') {
      const { counts, recent_users, questions_by_source, system } = (await Api.get('/admin/overview')).data;
      body.innerHTML = `
        <div class="kpi-grid">
          <div class="kpi-card"><div class="kpi-icon" style="background:var(--primary);">👥</div><div><div class="kpi-val">${counts.students}</div><div class="kpi-lbl">Students (${counts.teachers} teachers)</div></div></div>
          <div class="kpi-card"><div class="kpi-icon" style="background:var(--green);">📚</div><div><div class="kpi-val">${counts.programs}</div><div class="kpi-lbl">Courses (${counts.subjects} subjects)</div></div></div>
          <div class="kpi-card"><div class="kpi-icon" style="background:var(--purple);">❓</div><div><div class="kpi-val">${counts.questions}</div><div class="kpi-lbl">Questions (${counts.translations} trans)</div></div></div>
          <div class="kpi-card"><div class="kpi-icon" style="background:var(--orange);">⏱</div><div><div class="kpi-val">${counts.mock_tests}</div><div class="kpi-lbl">Mock Tests (${counts.test_attempts} taken)</div></div></div>
          <div class="kpi-card"><div class="kpi-icon" style="background:var(--teal);">📄</div><div><div class="kpi-val">${counts.papers}</div><div class="kpi-lbl">PYQ Archive Entries</div></div></div>
          <div class="kpi-card"><div class="kpi-icon" style="background:var(--danger);">⚑</div><div><div class="kpi-val">${counts.open_reports}</div><div class="kpi-lbl">Open Reports (${counts.pending_ai} AI queue)</div></div></div>
        </div>

        <div class="dash-split">
          <div class="panel">
            <h3>System &amp; API Configuration Status</h3>
            <div style="display:grid;gap:0.45rem;font-size:0.88rem;margin-top:0.5rem;">
              <div>Database Driver: <span class="badge badge-blue">${esc(system.db_driver)}</span> • PHP ${esc(system.php_version)}</div>
              <div>Active AI Provider: <span class="badge badge-purple">${esc(system.ai_provider.toUpperCase())}</span></div>
              <div>OpenAI API: ${system.openai_configured ? '<span class="badge badge-green">Configured (Encrypted)</span>' : '<span class="badge badge-gold">Not Set (Local Tutor Active)</span>'}</div>
              <div>Gemini API: ${system.gemini_configured ? '<span class="badge badge-green">Configured (Encrypted)</span>' : '<span class="badge badge-gold">Not Set</span>'}</div>
              <div>Translation API: ${system.translate_api_configured ? '<span class="badge badge-green">Connected</span>' : '<span class="badge badge-gold">Using Curated DB Cache</span>'}</div>
              <div>Active Subscription Revenue: <strong>₹${counts.revenue_inr.toFixed(2)}</strong></div>
            </div>
          </div>

          <div class="panel">
            <h3>Question Bank by Source Label</h3>
            <div style="display:grid;gap:0.5rem;margin-top:0.5rem;">
              ${questions_by_source.map((s) => `<div style="display:flex;justify-content:space-between;align-items:center;">${sourceBadge(s.source_type)}<strong>${s.cnt}</strong></div>`).join('')}
            </div>
          </div>
        </div>

        <div class="panel" style="margin-top:1rem;">
          <h3>Recent Users</h3>
          <div class="table-wrap"><table class="table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Target</th><th>Streak</th></tr></thead><tbody>
            ${recent_users.map((u) => `<tr><td>${esc(u.full_name)}</td><td>${esc(u.email)}</td><td><span class="badge badge-blue">${esc(u.role)}</span></td><td>${esc(u.target_exam)}</td><td>${u.streak_days}d</td></tr>`).join('')}
          </tbody></table></div>
        </div>
      `;
    }

    else if (tab === 'catalog') {
      catalogCache = null;
      const cat = await getCatalog();
      body.innerHTML = `
        <div class="card-grid-2">
          <div class="panel">
            <h3>Add New Course / Exam Track</h3>
            <form id="add-prog-form">
              <div class="field"><label>Category</label><select class="select" name="category_id">${cat.categories.map((c) => `<option value="${c.id}">${esc(c.short_title)}</option>`).join('')}</select></div>
              <div class="field"><label>Title</label><input class="input" name="title" required placeholder="e.g., Diploma in Robotics" /></div>
              <div class="form-grid">
                <div class="field"><label>Short Name</label><input class="input" name="short_name" placeholder="Robotics" /></div>
                <div class="field"><label>Sub-Group</label><input class="input" name="sub_group" placeholder="Polytechnic Branches" /></div>
              </div>
              <div class="field"><label>Description</label><textarea class="textarea" name="description" rows="2"></textarea></div>
              <button type="submit" class="btn btn-primary btn-sm">Save Course</button>
            </form>
          </div>

          <div class="panel">
            <h3>Add Subject to Course</h3>
            <form id="add-subj-form">
              <div class="field"><label>Course / Program</label><select class="select" name="program_id">${cat.programs.map((p) => `<option value="${p.id}">${esc(p.title)}</option>`).join('')}</select></div>
              <div class="field"><label>Subject Name</label><input class="input" name="name" required placeholder="e.g., Thermodynamics" /></div>
              <div class="form-grid">
                <div class="field"><label>Stream (Optional)</label><input class="input" name="stream" placeholder="Science / Commerce / Arts" /></div>
                <div class="field"><label>Semester (0 if N/A)</label><input class="input" type="number" name="semester" value="0" min="0" max="8" /></div>
              </div>
              <button type="submit" class="btn btn-primary btn-sm">Save Subject</button>
            </form>
          </div>
        </div>

        <div class="panel" style="margin-top:1rem;">
          <h3>Create Chapter &amp; Upload PDF Notes</h3>
          <form id="add-chap-form">
            <div class="form-grid">
              <div class="field"><label>Subject</label><select class="select" name="subject_id">${cat.subjects.map((s) => `<option value="${s.id}">${esc(s.program_title)} — ${esc(s.name)}</option>`).join('')}</select></div>
              <div class="field"><label>Chapter #</label><input class="input" type="number" name="chapter_number" value="1" min="1" /></div>
              <div class="field"><label>Title</label><input class="input" name="title" required placeholder="Chapter Title" /></div>
              <div class="field"><label>Attach PDF Note (optional)</label><input class="input" type="file" id="chap-pdf-file" accept=".pdf" /></div>
            </div>
            <div class="field"><label>Summary</label><input class="input" name="summary" /></div>
            <div class="field"><label>Detailed Notes</label><textarea class="textarea" name="detailed_notes" rows="3"></textarea></div>
            <div class="form-grid">
              <div class="field"><label>Formula Sheet</label><textarea class="textarea" name="formula_sheet" rows="2"></textarea></div>
              <div class="field"><label>Key Definitions</label><textarea class="textarea" name="key_definitions" rows="2"></textarea></div>
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Publish Chapter</button>
          </form>
        </div>

        <div class="panel" style="margin-top:1rem;">
          <h3>Existing Chapters (${cat.chapters.length})</h3>
          <div class="table-wrap"><table class="table"><thead><tr><th>#</th><th>Chapter</th><th>Subject</th><th>Program</th><th>Action</th></tr></thead><tbody>
            ${cat.chapters.slice(0, 40).map((c) => `<tr><td>${c.chapter_number}</td><td><strong>${esc(c.title)}</strong></td><td>${esc(c.subject_name)}</td><td>${esc(c.program_title)}</td><td><button type="button" class="btn btn-ghost btn-sm adm-del" data-tbl="chapters" data-id="${c.id}">Delete</button></td></tr>`).join('')}
          </tbody></table></div>
        </div>
      `;

      document.getElementById('add-prog-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await Api.post('/admin/programs', Object.fromEntries(new FormData(e.target)));
        showToast('Course saved!', 'success'); loadTab('catalog');
      });
      document.getElementById('add-subj-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await Api.post('/admin/subjects', Object.fromEntries(new FormData(e.target)));
        showToast('Subject saved!', 'success'); loadTab('catalog');
      });
      document.getElementById('add-chap-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.target));
        const pdfUrl = await uploadFile(document.getElementById('chap-pdf-file'), 'pdf');
        if (pdfUrl) data.pdf_url = pdfUrl;
        await Api.post('/admin/chapters', data);
        showToast('Chapter published!', 'success'); loadTab('catalog');
      });
      wireDeletes(body, 'catalog');
    }

    else if (tab === 'questions') {
      const cat = await getCatalog();
      const qs = (await Api.get('/admin/questions')).data;
      body.innerHTML = `
        <div class="panel" style="margin-bottom:1rem;">
          <h3>Add New Question (MCQ / Numerical / Descriptive)</h3>
          <form id="add-q-form">
            <div class="form-grid">
              <div class="field"><label>Category</label><select class="select" name="category_id">${cat.categories.map((c) => `<option value="${c.id}">${esc(c.short_title)}</option>`).join('')}</select></div>
              <div class="field"><label>Subject</label><select class="select" name="subject_id"><option value="">General</option>${cat.subjects.map((s) => `<option value="${s.id}">${esc(s.program_title)} — ${esc(s.name)}</option>`).join('')}</select></div>
              <div class="field"><label>Source Type (Honest Label)</label><select class="select" name="source_type"><option value="sample_practice">Sample Practice</option><option value="verified_pyq">Official Verified PYQ</option><option value="memory_based_pyq">Memory-Based PYQ</option><option value="ai_generated">AI-Generated</option></select></div>
              <div class="field"><label>Difficulty</label><select class="select" name="difficulty"><option>Easy</option><option selected>Medium</option><option>Hard</option></select></div>
            </div>
            <div class="field"><label>Question Statement</label><textarea class="textarea" name="question_text" required rows="2"></textarea></div>
            <div class="form-grid">
              <div class="field"><label>Option A</label><input class="input" name="option_a" required /></div>
              <div class="field"><label>Option B</label><input class="input" name="option_b" required /></div>
              <div class="field"><label>Option C</label><input class="input" name="option_c" required /></div>
              <div class="field"><label>Option D</label><input class="input" name="option_d" required /></div>
            </div>
            <div class="form-grid">
              <div class="field"><label>Correct Option</label><select class="select" name="correct_option"><option>A</option><option>B</option><option>C</option><option>D</option></select></div>
              <div class="field"><label>Topic Name</label><input class="input" name="topic_name" placeholder="e.g., Laws of Motion" /></div>
              <div class="field"><label>Formula Used</label><input class="input" name="formula_used" placeholder="F = m × a" /></div>
              <div class="field"><label>Shortcut Trick</label><input class="input" name="shortcut_trick" /></div>
            </div>
            <div class="field"><label>Detailed Explanation (Required)</label><textarea class="textarea" name="explanation" required rows="2"></textarea></div>
            <div class="field"><label>Step-by-Step Solution</label><textarea class="textarea" name="step_by_step_solution" rows="2"></textarea></div>
            <div class="field"><label>Why Other Options Are Incorrect</label><input class="input" name="wrong_options_analysis" /></div>
            <button type="submit" class="btn btn-primary btn-sm">Save Question</button>
          </form>
        </div>

        <div class="panel" style="margin-bottom:1rem;">
          <h3>Bulk JSON Import (Add Verified Question Banks at Scale)</h3>
          <p style="font-size:0.8rem;color:var(--text-muted);">Paste a JSON array of questions with <code>question_text</code>, <code>option_a..d</code>, <code>correct_option</code>, <code>explanation</code>, <code>source_type</code>.</p>
          <textarea class="textarea" id="bulk-json-input" rows="4" placeholder='[{"question_text":"SI unit of force?","option_a":"Joule","option_b":"Newton","option_c":"Watt","option_d":"Pascal","correct_option":"B","explanation":"1 Newton = 1 kg·m/s².","source_type":"sample_practice"}]'></textarea>
          <button type="button" class="btn btn-outline btn-sm" id="btn-bulk-import" style="margin-top:0.5rem;">Import JSON Array</button>
        </div>

        <div class="panel">
          <h3>Question Bank (${qs.length})</h3>
          <div class="table-wrap"><table class="table"><thead><tr><th>ID</th><th>Question</th><th>Ans</th><th>Source</th><th>Review</th><th>Action</th></tr></thead><tbody>
            ${qs.slice(0, 60).map((q) => `<tr><td>${q.id}</td><td style="max-width:340px;">${esc(q.question_text.slice(0, 90))}</td><td><strong>${esc(q.correct_option)}</strong></td><td>${sourceBadge(q.source_type)}</td><td><span class="badge ${q.ai_review_status === 'approved' ? 'badge-green' : 'badge-gold'}">${esc(q.ai_review_status)}</span></td><td><button type="button" class="btn btn-ghost btn-sm adm-del" data-tbl="questions" data-id="${q.id}">Delete</button></td></tr>`).join('')}
          </tbody></table></div>
        </div>
      `;

      document.getElementById('add-q-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await Api.post('/admin/questions', Object.fromEntries(new FormData(e.target)));
        showToast('Question added!', 'success'); loadTab('questions');
      });
      document.getElementById('btn-bulk-import').addEventListener('click', async () => {
        try {
          const parsed = JSON.parse(document.getElementById('bulk-json-input').value);
          const r = await Api.post('/admin/questions/bulk-import', { questions: parsed });
          showToast(`Imported ${r.data.imported} questions!`, 'success');
          loadTab('questions');
        } catch (err) { showToast('Invalid JSON: ' + err.message, 'error'); }
      });
      wireDeletes(body, 'questions');
    }

    else if (tab === 'papers') {
      const cat = await getCatalog();
      const papers = (await Api.get('/admin/papers')).data;
      body.innerHTML = `
        <div class="panel" style="margin-bottom:1rem;">
          <h3>Add / Upload Previous Year Question Paper PDF</h3>
          <form id="add-paper-form">
            <div class="form-grid">
              <div class="field"><label>Category</label><select class="select" name="category_id">${cat.categories.map((c) => `<option value="${c.id}">${esc(c.short_title)}</option>`).join('')}</select></div>
              <div class="field"><label>Exam Name</label><input class="input" name="exam_name" required placeholder="e.g., RRB NTPC CBT-1" /></div>
              <div class="field"><label>Year</label><input class="input" type="number" name="year" value="2025" min="1995" max="2030" /></div>
              <div class="field"><label>Paper Type</label><select class="select" name="paper_type"><option value="official_verified">Official Verified PDF</option><option value="memory_based">Memory-Based</option><option value="sample_practice">Sample Practice</option></select></div>
            </div>
            <div class="form-grid">
              <div class="field"><label>Title</label><input class="input" name="title" required placeholder="Title of paper" /></div>
              <div class="field"><label>Upload PDF File</label><input class="input" type="file" id="paper-pdf-file" accept=".pdf" /></div>
              <div class="field"><label>Total Questions</label><input class="input" type="number" name="total_questions" value="100" /></div>
              <div class="field"><label>Duration (Mins)</label><input class="input" type="number" name="duration_minutes" value="90" /></div>
            </div>
            <div class="field"><label>Source / Verification Note</label><input class="input" name="source_note" placeholder="Official board URL / citation / reference note" /></div>
            <button type="submit" class="btn btn-primary btn-sm">Save Paper</button>
          </form>
        </div>
        <div class="panel">
          <h3>Archive (${papers.length})</h3>
          <div class="table-wrap"><table class="table"><thead><tr><th>Year</th><th>Title</th><th>Exam</th><th>Type</th><th>PDF</th><th>Action</th></tr></thead><tbody>
            ${papers.map((p) => `<tr><td>${p.year}</td><td><strong>${esc(p.title)}</strong></td><td>${esc(p.exam_name)}</td><td>${sourceBadge(p.paper_type)}</td><td>${p.pdf_url ? `<a href="${esc(p.pdf_url)}" target="_blank">Open</a>` : '—'}</td><td><button type="button" class="btn btn-ghost btn-sm adm-del" data-tbl="previous_papers" data-id="${p.id}">Delete</button></td></tr>`).join('')}
          </tbody></table></div>
        </div>
      `;
      document.getElementById('add-paper-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.target));
        const pdfUrl = await uploadFile(document.getElementById('paper-pdf-file'), 'pdf');
        if (pdfUrl) data.pdf_url = pdfUrl;
        await Api.post('/admin/papers', data);
        showToast('Paper added!', 'success'); loadTab('papers');
      });
      wireDeletes(body, 'papers');
    }

    else if (tab === 'mock-tests') {
      const cat = await getCatalog();
      const [testsRes, qsRes] = await Promise.all([Api.get('/admin/mock-tests'), Api.get('/admin/questions')]);
      const tests = testsRes.data;
      const qs = qsRes.data;
      body.innerHTML = `
        <div class="panel" style="margin-bottom:1rem;">
          <h3>Create New Mock Test</h3>
          <form id="add-mt-form">
            <div class="form-grid">
              <div class="field"><label>Title</label><input class="input" name="title" required /></div>
              <div class="field"><label>Category</label><select class="select" name="category_id">${cat.categories.map((c) => `<option value="${c.id}">${esc(c.short_title)}</option>`).join('')}</select></div>
              <div class="field"><label>Duration (Mins)</label><input class="input" type="number" name="duration_minutes" value="15" /></div>
              <div class="field"><label>Negative Marking</label><input class="input" type="number" step="0.01" name="negative_marking" value="0.25" /></div>
            </div>
            <div class="field"><label>Description</label><input class="input" name="description" /></div>
            <div class="field"><label>Select Questions (Ctrl+Click multiple)</label>
              <select class="select" name="question_ids" multiple size="5" style="min-height:110px;">
                ${qs.slice(0, 60).map((q) => `<option value="${q.id}">#${q.id} — ${esc(q.question_text.slice(0, 70))}</option>`).join('')}
              </select>
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Publish Mock Test</button>
          </form>
        </div>
        <div class="panel">
          <h3>Mock Tests (${tests.length})</h3>
          <div class="table-wrap"><table class="table"><thead><tr><th>Title</th><th>Qs</th><th>Duration</th><th>Neg</th><th>Action</th></tr></thead><tbody>
            ${tests.map((m) => `<tr><td><strong>${esc(m.title)}</strong></td><td>${m.question_count}</td><td>${m.duration_minutes}m</td><td>-${m.negative_marking}</td><td><button type="button" class="btn btn-ghost btn-sm adm-del" data-tbl="mock_tests" data-id="${m.id}">Delete</button></td></tr>`).join('')}
          </tbody></table></div>
        </div>
      `;
      document.getElementById('add-mt-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const data = Object.fromEntries(fd.entries());
        data.question_ids = fd.getAll('question_ids').map(Number);
        await Api.post('/admin/mock-tests', data);
        showToast('Mock test published!', 'success'); loadTab('mock-tests');
      });
      wireDeletes(body, 'mock-tests');
    }

    else if (tab === 'translations') {
      const trs = (await Api.get('/admin/translations')).data;
      body.innerHTML = `
        <div class="panel" style="margin-bottom:1rem;">
          <h3>Add / Update Verified Translation (11 Languages)</h3>
          <form id="add-tr-form">
            <div class="form-grid">
              <div class="field"><label>Entity Type</label><select class="select" name="entity_type"><option value="question">Question</option><option value="chapter">Chapter</option><option value="term">Term</option></select></div>
              <div class="field"><label>Entity ID</label><input class="input" type="number" name="entity_id" value="1" min="1" /></div>
              <div class="field"><label>Field Name</label><select class="select" name="field_name"><option value="question_text">question_text</option><option value="option_a">option_a</option><option value="option_b">option_b</option><option value="option_c">option_c</option><option value="option_d">option_d</option><option value="explanation">explanation</option></select></div>
              <div class="field"><label>Language</label><select class="select" name="lang_code"><option value="hi">Hindi</option><option value="ur">Urdu</option><option value="bn">Bengali</option><option value="mr">Marathi</option><option value="ta">Tamil</option><option value="te">Telugu</option><option value="gu">Gujarati</option><option value="pa">Punjabi</option><option value="kn">Kannada</option><option value="ml">Malayalam</option></select></div>
            </div>
            <div class="field"><label>Translated Text</label><textarea class="textarea" name="translated_text" required rows="2"></textarea></div>
            <label style="display:flex;align-items:center;gap:0.4rem;font-size:0.84rem;margin-bottom:0.75rem;"><input type="checkbox" name="is_verified" value="1" checked /> Mark as Human Verified</label>
            <button type="submit" class="btn btn-primary btn-sm">Save Translation</button>
          </form>
        </div>
        <div class="panel">
          <h3>Saved Translations (${trs.length})</h3>
          <div class="table-wrap"><table class="table"><thead><tr><th>Entity</th><th>Field</th><th>Lang</th><th>Translated Text</th><th>Status</th></tr></thead><tbody>
            ${trs.slice(0, 50).map((t) => `<tr><td>${esc(t.entity_type)} #${t.entity_id}</td><td>${esc(t.field_name)}</td><td><span class="badge badge-purple">${esc(t.lang_code.toUpperCase())}</span></td><td style="max-width:340px;">${esc(t.translated_text)}</td><td><span class="badge ${t.is_verified ? 'badge-green' : 'badge-gold'}">${t.is_verified ? 'Verified' : esc(t.source)}</span></td></tr>`).join('')}
          </tbody></table></div>
        </div>
      `;
      document.getElementById('add-tr-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await Api.post('/admin/translations', Object.fromEntries(new FormData(e.target)));
        showToast('Translation saved!', 'success'); loadTab('translations');
      });
    }

    else if (tab === 'reports') {
      const [repRes, qsRes] = await Promise.all([Api.get('/admin/reports'), Api.get('/admin/questions')]);
      const reports = repRes.data;
      const aiQs = qsRes.data.filter((q) => q.source_type === 'ai_generated' || q.ai_review_status === 'pending');
      body.innerHTML = `
        <div class="panel" style="margin-bottom:1rem;">
          <h3>Reported Incorrect Answers (${reports.length})</h3>
          ${reports.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Question</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead><tbody>
            ${reports.map((r) => `<tr><td style="max-width:280px;">#${r.question_id}: ${esc(r.question_text.slice(0, 80))}</td><td>${esc(r.reason)}</td><td><span class="badge badge-gold">${esc(r.status)}</span></td><td><button type="button" class="btn btn-success btn-sm rep-res" data-id="${r.id}">Mark Resolved</button></td></tr>`).join('')}
          </tbody></table></div>` : '<p style="color:var(--text-muted);margin:0;">No reported question issues.</p>'}
        </div>
        <div class="panel">
          <h3>AI-Generated Content Review Queue (${aiQs.length})</h3>
          ${aiQs.map((q) => `<div class="list-row"><div><strong>#${q.id}: ${esc(q.question_text.slice(0, 90))}</strong><div style="font-size:0.78rem;color:var(--text-muted);">Status: ${esc(q.ai_review_status)}</div></div><div style="display:flex;gap:0.4rem;"><button type="button" class="btn btn-success btn-sm ai-rev" data-id="${q.id}" data-st="approved">Approve</button><button type="button" class="btn btn-danger btn-sm ai-rev" data-id="${q.id}" data-st="rejected">Reject</button></div></div>`).join('') || '<p style="color:var(--text-muted);margin:0;">Queue clear.</p>'}
        </div>
      `;
      body.querySelectorAll('.rep-res').forEach((b) => b.addEventListener('click', async () => { await Api.post(`/admin/reports/${b.dataset.id}`, { status: 'resolved' }); showToast('Report resolved!', 'success'); loadTab('reports'); }));
      body.querySelectorAll('.ai-rev').forEach((b) => b.addEventListener('click', async () => { await Api.post(`/admin/questions/${b.dataset.id}/review`, { ai_review_status: b.dataset.st }); showToast('Review updated!', 'success'); loadTab('reports'); }));
    }

    else if (tab === 'users') {
      const users = (await Api.get('/admin/users')).data;
      body.innerHTML = `<div class="panel"><h3>Manage Users &amp; Roles (${users.length})</h3><div class="table-wrap"><table class="table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Save</th></tr></thead><tbody>
        ${users.map((u) => `<tr><td>${esc(u.full_name)}</td><td>${esc(u.email)}</td>
          <td><select class="select" id="ur-${u.id}" style="padding:0.3rem;"><option value="student" ${u.role === 'student' ? 'selected' : ''}>student</option><option value="teacher" ${u.role === 'teacher' ? 'selected' : ''}>teacher</option><option value="admin" ${u.role === 'admin' ? 'selected' : ''}>admin</option></select></td>
          <td><select class="select" id="us-${u.id}" style="padding:0.3rem;"><option value="active" ${u.status === 'active' ? 'selected' : ''}>active</option><option value="suspended" ${u.status === 'suspended' ? 'selected' : ''}>suspended</option><option value="banned" ${u.status === 'banned' ? 'selected' : ''}>banned</option></select></td>
          <td><button type="button" class="btn btn-primary btn-sm u-save" data-id="${u.id}">Update</button></td></tr>`).join('')}
      </tbody></table></div></div>`;
      body.querySelectorAll('.u-save').forEach((b) => b.addEventListener('click', async () => {
        const id = b.dataset.id;
        try {
          await Api.post(`/admin/users/${id}`, { role: document.getElementById(`ur-${id}`).value, status: document.getElementById(`us-${id}`).value });
          showToast('User updated!', 'success');
        } catch (err) { showToast(err.message, 'error'); }
      }));
    }

    else if (tab === 'announcements') {
      const list = (await Api.get('/admin/announcements')).data;
      body.innerHTML = `
        <div class="panel" style="margin-bottom:1rem;"><h3>Publish Announcement / Upcoming Exam</h3>
          <form id="add-ann-form">
            <div class="form-grid">
              <div class="field"><label>Title</label><input class="input" name="title" required /></div>
              <div class="field"><label>Type</label><select class="select" name="badge_type"><option value="exam">Exam Date</option><option value="update">Update</option><option value="feature">Feature</option><option value="info">Info</option></select></div>
              <div class="field"><label>Target Date (Optional)</label><input class="input" type="date" name="exam_date" /></div>
            </div>
            <div class="field"><label>Message</label><textarea class="textarea" name="body" required rows="2"></textarea></div>
            <button type="submit" class="btn btn-primary btn-sm">Publish</button>
          </form>
        </div>
        <div class="panel">${list.map((a) => `<div class="list-row"><div><strong>${esc(a.title)}</strong><div style="font-size:0.82rem;color:var(--text-secondary);">${esc(a.body)}</div></div><button type="button" class="btn btn-ghost btn-sm adm-del" data-tbl="announcements" data-id="${a.id}">Delete</button></div>`).join('')}</div>
      `;
      document.getElementById('add-ann-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await Api.post('/admin/announcements', Object.fromEntries(new FormData(e.target)));
        showToast('Announcement published!', 'success'); loadTab('announcements');
      });
      wireDeletes(body, 'announcements');
    }

    else if (tab === 'subscriptions') {
      const subs = (await Api.get('/admin/subscriptions')).data;
      body.innerHTML = `<div class="panel"><h3>Subscriptions &amp; Payments Ledger (${subs.length})</h3><div class="table-wrap"><table class="table"><thead><tr><th>Student</th><th>Plan</th><th>Amount</th><th>Status</th><th>Ref</th></tr></thead><tbody>
        ${subs.map((s) => `<tr><td>${esc(s.full_name)}<br><small>${esc(s.email)}</small></td><td>${esc(s.plan_name)}</td><td>₹${s.amount_inr}</td><td><span class="badge badge-green">${esc(s.payment_status)}</span></td><td><code>${esc(s.payment_ref)}</code></td></tr>`).join('')}
      </tbody></table></div></div>`;
    }

    else if (tab === 'settings') {
      const st = (await Api.get('/admin/settings')).data;
      body.innerHTML = `
        <div class="panel" style="max-width:740px;">
          <h3>Platform Settings &amp; Encrypted API Keys</h3>
          <p style="font-size:0.82rem;color:var(--text-muted);">API keys are encrypted with AES-256-CBC before storage in the database.</p>
          <form id="settings-form">
            <div class="form-grid">
              <div class="field"><label>Site Name</label><input class="input" name="site_name" value="${esc(st.site_name)}" /></div>
              <div class="field"><label>AI Assistant Provider</label><select class="select" name="AI_PROVIDER"><option value="local" ${st.AI_PROVIDER === 'local' ? 'selected' : ''}>Local Smart Tutor (Offline)</option><option value="openai" ${st.AI_PROVIDER === 'openai' ? 'selected' : ''}>OpenAI</option><option value="gemini" ${st.AI_PROVIDER === 'gemini' ? 'selected' : ''}>Google Gemini</option></select></div>
              <div class="field"><label>OpenAI API Key</label><input class="input" name="OPENAI_API_KEY" placeholder="sk-..." value="${esc(st.OPENAI_API_KEY)}" /></div>
              <div class="field"><label>OpenAI Model</label><input class="input" name="OPENAI_MODEL" value="${esc(st.OPENAI_MODEL)}" /></div>
              <div class="field"><label>Gemini API Key</label><input class="input" name="GEMINI_API_KEY" placeholder="AIza..." value="${esc(st.GEMINI_API_KEY)}" /></div>
              <div class="field"><label>Gemini Model</label><input class="input" name="GEMINI_MODEL" value="${esc(st.GEMINI_MODEL)}" /></div>
              <div class="field"><label>External Translation API URL</label><input class="input" name="TRANSLATE_API_URL" placeholder="https://..." value="${esc(st.TRANSLATE_API_URL)}" /></div>
              <div class="field"><label>Translation API Key</label><input class="input" name="TRANSLATE_API_KEY" value="${esc(st.TRANSLATE_API_KEY)}" /></div>
            </div>
            <button type="submit" class="btn btn-primary">Save Settings Securely</button>
          </form>
        </div>
      `;
      document.getElementById('settings-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await Api.post('/admin/settings', Object.fromEntries(new FormData(e.target)));
        showToast('Settings encrypted and saved!', 'success'); loadTab('settings');
      });
    }

    else if (tab === 'audit') {
      const logs = (await Api.get('/admin/audit-logs')).data;
      body.innerHTML = `<div class="panel"><h3>Security Audit Logs</h3><div class="table-wrap"><table class="table"><thead><tr><th>Time</th><th>User</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead><tbody>
        ${logs.map((l) => `<tr><td><small>${esc(l.created_at)}</small></td><td>${esc(l.username || 'system')}</td><td><span class="badge badge-blue">${esc(l.action)}</span></td><td>${esc(l.entity_type)} ${l.entity_id ? '#' + l.entity_id : ''}</td><td>${esc(l.details)}</td></tr>`).join('')}
      </tbody></table></div></div>`;
    }
  } catch (err) {
    body.innerHTML = `<div class="panel" style="color:var(--danger);">${esc(err.message)}</div>`;
  }
}

function wireDeletes(container, reloadTab) {
  container.querySelectorAll('.adm-del').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('Delete this item permanently?')) return;
      try {
        await Api.del(`/admin/entity/${btn.dataset.tbl}/${btn.dataset.id}`);
        showToast('Deleted.', 'success');
        loadTab(reloadTab);
      } catch (err) { showToast(err.message, 'error'); }
    });
  });
}

async function init() {
  try {
    const boot = await Api.get('/bootstrap');
    State.csrf = boot.data.csrf_token;
    State.user = boot.data.user;
    if (State.user && ['admin', 'teacher'].includes(State.user.role)) {
      renderShell();
    } else {
      renderLogin();
    }
  } catch {
    renderLogin();
  }
}

init();

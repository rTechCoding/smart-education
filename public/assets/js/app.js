/**
 * SmartEdu SPA Router, Theme, 11-Language Selector & Global Live Search
 */
import { Api, State, esc, setCsrfToken, applyLanguageUI, translatePageContent, showToast } from './api.js';
import { renderHomePage } from './views_home.js';
import { renderCategoryPage, renderProgramPage, renderSubjectPage, renderChapterPage } from './views_catalog.js';
import { renderPracticePage, renderPapersPage } from './views_practice.js';
import { renderMockTestsPage, renderExamRunner, renderAiAssistantPage, cleanupExamTimer } from './views_exam_ai.js';
import { renderMyLearningPage, renderProfilePage, renderAuthPage } from './views_student.js';

const mainEl = () => document.getElementById('app-main');

function renderAuthHeader() {
  const slot = document.getElementById('auth-header-slot');
  if (!slot) return;
  if (State.user) {
    const initials = (State.user.full_name || 'S').split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase();
    const isStaff = ['admin', 'teacher'].includes(State.user.role);
    slot.innerHTML = `
      <div class="user-menu-wrap" style="position:relative;">
        <button type="button" class="user-chip" id="student-user-btn" aria-haspopup="true">
          <span class="user-avatar">${esc(initials)}</span>
          <span>${esc(State.user.full_name.split(' ')[0])}</span>
        </button>
        <div id="student-user-menu" class="search-dropdown" style="inset-inline-start:auto;inset-inline-end:0;width:220px;padding:0.45rem;" hidden>
          <div style="padding:0.45rem 0.65rem;border-bottom:1px solid var(--border);margin-bottom:0.3rem;">
            <strong style="display:block;font-size:0.84rem;">${esc(State.user.full_name)}</strong>
            <small style="color:var(--text-muted);word-break:break-all;">${esc(State.user.email)} • ${esc(State.user.role.toUpperCase())}</small>
          </div>
          <a href="/my-learning" data-link class="search-hit"><span>📊 My Learning</span></a>
          <a href="/profile" data-link class="search-hit"><span>👤 Profile &amp; Goals</span></a>
          ${isStaff ? `<a href="/admin" class="search-hit"><span>⚙️ Open Admin Panel</span></a>` : ''}
          <button type="button" id="header-logout-btn" class="search-hit" style="width:100%;border:0;background:transparent;cursor:pointer;color:var(--danger);font-weight:700;text-align:start;"><span>🚪 Sign Out</span></button>
        </div>
      </div>
    `;
    const btn = document.getElementById('student-user-btn');
    const menu = document.getElementById('student-user-menu');
    btn?.addEventListener('click', (e) => {
      e.stopPropagation();
      menu.hidden = !menu.hidden;
    });
    document.getElementById('header-logout-btn')?.addEventListener('click', async () => {
      try {
        const r = await Api.post('/auth/logout', {});
        if (r.data?.csrf_token) setCsrfToken(r.data.csrf_token);
      } catch {}
      State.user = null;
      window.dispatchEvent(new Event('smartedu:auth-changed'));
      navigate('/login');
      showToast('Signed out successfully.', 'info');
    });
  } else {
    slot.innerHTML = `<a href="/login" data-link class="btn btn-primary btn-sm">Sign In</a>`;
  }
}
document.addEventListener('click', (e) => {
  const m = document.getElementById('student-user-menu');
  if (m && (!e.target.closest('.user-menu-wrap') || e.target.closest('a[data-link]'))) m.hidden = true;
});

function updateActiveNav(path) {
  document.querySelectorAll('.nav-item').forEach((el) => {
    const route = el.getAttribute('data-route');
    el.classList.toggle('active', route === path || (route !== '/' && path.startsWith(route)));
  });

  // Sync Curved Floating Notch Mobile Bottom Navigation
  const mobNav = document.getElementById('mobile-bottom-nav');
  if (mobNav) {
    const tabs = [...mobNav.querySelectorAll('.mob-tab')];
    let activeIdx = 0;
    const matchIdx = tabs.findIndex((t) => {
      const r = t.getAttribute('data-route');
      return r === path || (r !== '/' && path.startsWith(r));
    });
    if (matchIdx >= 0) activeIdx = matchIdx;
    else if (path.startsWith('/exam/')) activeIdx = 2;
    else if (path === '/profile') activeIdx = 4;
    mobNav.setAttribute('data-active-idx', String(activeIdx));
    tabs.forEach((t, i) => t.classList.toggle('active', i === activeIdx));
  }
}

async function route() {
  cleanupExamTimer();
  const url = new URL(window.location.href);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const query = url.searchParams;
  const root = mainEl();
  const isAuthRoute = path === '/login' || path === '/register';
  document.body.classList.toggle('auth-layout', isAuthRoute);
  updateActiveNav(path);
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('sidebar-backdrop')?.classList.remove('open');
  window.scrollTo({ top: 0, behavior: 'instant' });

  try {
    let m;
    if (path === '/') return await renderHomePage(root);
    if ((m = path.match(/^\/category\/([a-z0-9\-]+)$/))) return await renderCategoryPage(root, m[1]);
    if ((m = path.match(/^\/program\/([a-z0-9\-]+)$/))) return await renderProgramPage(root, m[1]);
    if ((m = path.match(/^\/subject\/(\d+)$/))) return await renderSubjectPage(root, Number(m[1]));
    if ((m = path.match(/^\/chapter\/(\d+)$/))) return await renderChapterPage(root, Number(m[1]));
    if (path === '/practice') return await renderPracticePage(root, query);
    if (path === '/papers') return await renderPapersPage(root, query);
    if (path === '/mock-tests') return await renderMockTestsPage(root);
    if ((m = path.match(/^\/exam\/(\d+)$/))) return await renderExamRunner(root, Number(m[1]));
    if (path === '/ai') return await renderAiAssistantPage(root);
    if (path === '/my-learning') return await renderMyLearningPage(root);
    if (path === '/profile') return await renderProfilePage(root);
    if (path === '/login') return renderAuthPage(root, 'login');
    if (path === '/register') return renderAuthPage(root, 'register');
    root.innerHTML = `<div class="panel" style="max-width:520px;margin:2rem auto;text-align:center;"><h2>Page Not Found</h2><p style="color:var(--text-secondary);">The requested route <code>${esc(path)}</code> does not exist.</p><a href="/" data-link class="btn btn-primary btn-sm">Return Home</a></div>`;
  } catch (err) {
    root.innerHTML = `<div class="panel" style="max-width:540px;margin:2rem auto;text-align:center;"><h3>Something went wrong</h3><p style="color:var(--danger);">${esc(err.message)}</p><a href="/" data-link class="btn btn-primary btn-sm">Go Home</a></div>`;
    showToast(err.message, 'error');
  } finally {
    if (State.lang && State.lang !== 'en' && !path.startsWith('/exam/')) {
      translatePageContent(root, State.lang);
    }
  }
}

export function navigate(href) {
  window.history.pushState({}, '', href);
  route();
}
window.smarteduNavigate = navigate;

async function init() {
  // Restore theme & language
  document.documentElement.setAttribute('data-theme', State.theme);
  const langSel = document.getElementById('lang-selector');
  if (langSel) {
    langSel.value = State.lang;
    langSel.addEventListener('change', (e) => {
      const lang = e.target.value;
      applyLanguageUI(lang);
      window.dispatchEvent(new Event('smartedu:lang-changed'));
      const curPath = window.location.pathname;
      if (!curPath.startsWith('/exam/')) {
        translatePageContent(mainEl(), lang);
      }
      showToast(`Language switched to ${e.target.options[e.target.selectedIndex].text}`, 'success');
    });
  }
  applyLanguageUI(State.lang);

  // Theme toggle
  document.getElementById('theme-toggle')?.addEventListener('click', () => {
    State.theme = State.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('smartedu_theme', State.theme);
    document.documentElement.setAttribute('data-theme', State.theme);
  });

  // Desktop sidebar minimize / maximize toggle + sliding left-to-right tooltip
  if (localStorage.getItem('smartedu_sidebar_collapsed') === '1') {
    document.body.classList.add('sidebar-collapsed');
  }
  const railTip = document.createElement('div');
  railTip.className = 'rail-tooltip';
  railTip.setAttribute('role', 'tooltip');
  document.body.appendChild(railTip);

  const hideTip = () => railTip.classList.remove('show');
  document.querySelectorAll('#sidebar .nav-item').forEach((el) => {
    const label = el.querySelector('span')?.textContent?.trim() || el.getAttribute('title') || '';
    if (!label) return;
    el.setAttribute('data-tooltip', label);
    el.removeAttribute('title');
    el.addEventListener('mouseenter', () => {
      if (!document.body.classList.contains('sidebar-collapsed') || window.innerWidth <= 900) return;
      const rect = el.getBoundingClientRect();
      const isRtl = document.documentElement.dir === 'rtl';
      railTip.textContent = el.querySelector('span')?.textContent?.trim() || el.getAttribute('data-tooltip');
      railTip.style.top = `${rect.top + rect.height / 2}px`;
      if (isRtl) {
        railTip.style.left = 'auto';
        railTip.style.right = `${window.innerWidth - rect.left + 14}px`;
      } else {
        railTip.style.right = 'auto';
        railTip.style.left = `${rect.right + 14}px`;
      }
      railTip.classList.add('show');
    });
    el.addEventListener('mouseleave', hideTip);
    el.addEventListener('click', hideTip);
  });
  document.getElementById('student-collapse-btn')?.addEventListener('click', () => {
    hideTip();
    const collapsed = document.body.classList.toggle('sidebar-collapsed');
    localStorage.setItem('smartedu_sidebar_collapsed', collapsed ? '1' : '0');
  });

  // Live Notifications / Upcoming Exams Bell
  const notifBtn = document.getElementById('student-notif-btn');
  const notifDrop = document.getElementById('student-notif-drop');
  const notifDot = document.getElementById('student-notif-dot');
  let notifCache = null;
  Api.get('/dashboard').then((r) => {
    notifCache = r.data.announcements || [];
    if (notifDot) notifDot.hidden = notifCache.length === 0;
  }).catch(() => {});
  notifBtn?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!notifDrop.hidden) { notifDrop.hidden = true; return; }
    if (!notifCache) {
      try { notifCache = (await Api.get('/dashboard')).data.announcements || []; } catch { notifCache = []; }
    }
    notifDrop.innerHTML = `<div style="font-size:0.75rem;font-weight:800;color:var(--text-muted);padding:0.25rem 0.5rem 0.45rem;text-transform:uppercase;letter-spacing:0.05em;">Notifications &amp; Exams</div>` +
      (notifCache.length
        ? notifCache.map((a) => `<div style="padding:0.55rem 0.6rem;border-top:1px solid var(--border);font-size:0.82rem;"><strong style="display:block;color:var(--text-primary);">${esc(a.title)}</strong><small style="color:var(--text-secondary);">${esc(a.body)}</small>${a.exam_date ? `<div style="margin-top:0.2rem;"><span class="badge badge-orange">Target: ${esc(a.exam_date)}</span></div>` : ''}</div>`).join('')
        : `<div style="padding:0.6rem;font-size:0.82rem;color:var(--text-muted);">No announcements right now.</div>`);
    notifDrop.hidden = false;
    if (notifDot) notifDot.hidden = true;
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.notif-wrap') && notifDrop) notifDrop.hidden = true;
  });

  // Mobile sidebar drawer
  document.getElementById('menu-toggle')?.addEventListener('click', () => {
    document.getElementById('sidebar')?.classList.add('open');
    document.getElementById('sidebar-backdrop')?.classList.add('open');
  });
  const closeDrawer = () => {
    document.getElementById('sidebar')?.classList.remove('open');
    document.getElementById('sidebar-backdrop')?.classList.remove('open');
  };
  document.getElementById('sidebar-close')?.addEventListener('click', closeDrawer);
  document.getElementById('sidebar-backdrop')?.addEventListener('click', closeDrawer);

  // Intercept internal SPA links
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-link]');
    if (!a) return;
    const href = a.getAttribute('href');
    if (!href || href.startsWith('http') || href.startsWith('/admin')) return;
    e.preventDefault();
    navigate(href);
  });
  window.addEventListener('popstate', route);
  window.addEventListener('smartedu:auth-changed', renderAuthHeader);

  // Live global search (with mobile expand support)
  const topbar = document.querySelector('.topbar');
  const sInput = document.getElementById('global-search-input');
  const sDrop = document.getElementById('search-dropdown');
  let sTimer;
  sInput?.addEventListener('focus', () => topbar?.classList.add('search-open'));
  sInput?.addEventListener('blur', () => {
    setTimeout(() => {
      if (!document.activeElement?.closest('#global-search-form')) {
        topbar?.classList.remove('search-open');
      }
    }, 150);
  });
  sInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      sDrop.hidden = true;
      sInput.value = '';
      topbar?.classList.remove('search-open');
      sInput.blur();
    }
  });
  sInput?.addEventListener('input', () => {
    clearTimeout(sTimer);
    const q = sInput.value.trim();
    if (q.length < 2) { sDrop.hidden = true; return; }
    sTimer = setTimeout(async () => {
      try {
        const r = await Api.get('/search?q=' + encodeURIComponent(q));
        const d = r.data;
        const rows = [];
        d.programs.slice(0, 4).forEach((p) => rows.push(`<a href="/program/${esc(p.slug)}" data-link class="search-hit"><span>📘 ${esc(p.title)}</span><small>Course</small></a>`));
        d.subjects.slice(0, 4).forEach((s) => rows.push(`<a href="/subject/${s.id}" data-link class="search-hit"><span>📚 ${esc(s.name)}</span><small>${esc(s.program_title)}</small></a>`));
        d.chapters.slice(0, 3).forEach((c) => rows.push(`<a href="/chapter/${c.id}" data-link class="search-hit"><span>📄 ${esc(c.title)}</span><small>Chapter</small></a>`));
        d.questions.slice(0, 3).forEach((qs) => rows.push(`<a href="/practice?q=${encodeURIComponent(q)}" data-link class="search-hit"><span>❓ ${esc(qs.question_text.slice(0, 62))}...</span><small>Q&amp;A</small></a>`));
        sDrop.innerHTML = rows.length ? rows.join('') : `<div style="padding:0.7rem;font-size:0.84rem;color:var(--text-muted);">No matching results for "${esc(q)}".</div>`;
        sDrop.hidden = false;
      } catch {}
    }, 220);
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#global-search-form')) {
      if (sDrop) sDrop.hidden = true;
      topbar?.classList.remove('search-open');
    } else if (e.target.closest('a[data-link]')) {
      if (sDrop) sDrop.hidden = true;
      topbar?.classList.remove('search-open');
    }
  });
  document.getElementById('global-search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = sInput.value.trim();
    if (sDrop) sDrop.hidden = true;
    topbar?.classList.remove('search-open');
    sInput.blur();
    if (q) navigate('/practice?q=' + encodeURIComponent(q));
  });

  // Bootstrap session & CSRF
  try {
    const boot = await Api.get('/bootstrap');
    State.user = boot.data.user;
    State.csrf = boot.data.csrf_token;
    State.languages = boot.data.languages || {};
  } catch {}
  renderAuthHeader();
  await route();
}

init();

/**
 * Student Dashboard, Progress Tracking, Profile, Login & Registration
 */
import { Api, State, esc, setCsrfToken, showToast, skeletonGrid, applyLanguageUI } from './api.js';

export async function renderMyLearningPage(root) {
  if (!State.user) {
    root.innerHTML = `
      <div class="page-enter panel" style="max-width:520px;margin:2rem auto;text-align:center;padding:2.2rem;">
        <span class="badge badge-blue">Student Dashboard</span>
        <h2 style="margin-top:0.5rem;">Sign In to Track Your Progress</h2>
        <p style="color:var(--text-secondary);">View enrolled courses, daily study streak, test history, accuracy charts, saved questions, and earned badges.</p>
        <div style="display:flex;justify-content:center;gap:0.6rem;margin-top:1rem;">
          <a href="/login" data-link class="btn btn-primary">Sign In</a>
          <a href="/register" data-link class="btn btn-outline">Create Student Account</a>
        </div>
      </div>`;
    return;
  }

  root.innerHTML = skeletonGrid(4);
  const res = await Api.get('/student/overview');
  const o = res.data;
  const maxMin = Math.max(30, ...((o.weekly_logs || []).map((l) => Number(l.minutes_studied))));

  root.innerHTML = `
    <div class="page-enter">
      <div class="section-head" style="margin-top:0;">
        <div>
          <h1 class="section-title" style="font-size:1.55rem;">My Learning &amp; Progress</h1>
          <p class="section-sub">Target Exam: <strong>${esc(State.user.target_exam)}</strong> • Daily Goal: ${State.user.daily_goal_minutes} mins</p>
        </div>
        <a href="/profile" data-link class="btn btn-outline btn-sm">Edit Profile &amp; Goals</a>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-icon" style="background:var(--primary);">🔥</div><div><div class="kpi-val">${State.user.streak_days} days</div><div class="kpi-lbl">Learning Streak</div></div></div>
        <div class="kpi-card"><div class="kpi-icon" style="background:var(--green);">✅</div><div><div class="kpi-val">${o.questions_correct} / ${o.questions_attempted}</div><div class="kpi-lbl">Questions Correct</div></div></div>
        <div class="kpi-card"><div class="kpi-icon" style="background:var(--purple);">🎯</div><div><div class="kpi-val">${o.accuracy_pct}%</div><div class="kpi-lbl">Overall Accuracy</div></div></div>
        <div class="kpi-card"><div class="kpi-icon" style="background:var(--orange);">⏱️</div><div><div class="kpi-val">${o.today_minutes} mins</div><div class="kpi-lbl">Studied Today</div></div></div>
      </div>

      <div class="dash-split">
        <div class="panel">
          <h3>Last 7 Days Study Activity</h3>
          <div style="display:flex;align-items:flex-end;gap:0.6rem;height:160px;padding:1rem 0 0.3rem;">
            ${(o.weekly_logs.length ? o.weekly_logs : [{ study_date: 'Today', minutes_studied: 0, questions_solved: 0 }]).map((l) => {
              const h = Math.max(8, Math.round((Number(l.minutes_studied) / maxMin) * 125));
              return `
                <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:0.35rem;">
                  <small style="font-size:0.72rem;font-weight:700;">${l.minutes_studied}m</small>
                  <div style="width:100%;max-width:44px;height:${h}px;border-radius:10px 10px 4px 4px;background:linear-gradient(180deg,var(--primary),#38bdf8);"></div>
                  <small style="font-size:0.68rem;color:var(--text-muted);">${esc(String(l.study_date).slice(5))}</small>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="panel">
          <h3>Achievement Badges (${o.badges.length})</h3>
          <div style="display:flex;flex-wrap:wrap;gap:0.55rem;margin-top:0.5rem;">
            ${o.badges.length ? o.badges.map((b) => `
              <div style="background:var(--bg);border:1px solid var(--border);border-radius:12px;padding:0.6rem 0.85rem;">
                <strong style="font-size:0.84rem;display:block;">🏅 ${esc(b.badge_name)}</strong>
                <small style="color:var(--text-muted);">${esc(b.badge_desc)}</small>
              </div>
            `).join('') : '<small style="color:var(--text-muted);">Solve questions and mock tests to unlock badges!</small>'}
          </div>
        </div>
      </div>

      <div class="section-head"><h2 class="section-title">Enrolled Courses</h2></div>
      <div class="card-grid">
        ${o.enrollments.length ? o.enrollments.map((e) => `
          <a href="/program/${esc(e.slug)}" data-link class="course-card">
            <div><span class="badge badge-blue">${esc(e.category_name)}</span><h3>${esc(e.title)}</h3></div>
            <div><div class="course-meta" style="margin-bottom:0.3rem;"><span>Completion</span><strong>${Math.round(e.progress_pct)}%</strong></div><div class="progress-track"><div class="progress-fill" style="width:${Math.max(4, e.progress_pct)}%;"></div></div></div>
          </a>
        `).join('') : '<div class="panel"><p style="margin:0;color:var(--text-muted);">Open any chapter or lesson to start tracking course completion.</p></div>'}
      </div>

      <div class="dash-split" style="margin-top:1.5rem;">
        <div class="panel">
          <h3>Saved Questions (${o.saved_questions.length})</h3>
          ${o.saved_questions.length ? o.saved_questions.map((q) => `
            <div class="list-row"><div><small class="badge badge-teal">${esc(q.subject_name || q.topic_name || 'Saved')}</small><div style="font-size:0.86rem;font-weight:600;margin-top:0.2rem;">${esc(q.question_text)}</div></div><a href="/practice" data-link class="btn btn-outline btn-sm">Practice</a></div>
          `).join('') : '<p style="color:var(--text-muted);font-size:0.85rem;margin:0;">No saved questions yet.</p>'}
        </div>

        <div class="panel">
          <h3>Mock Test History (${o.test_history.length})</h3>
          ${o.test_history.length ? o.test_history.map((t) => `
            <div class="list-row"><div><strong>${esc(t.test_title)}</strong><div style="font-size:0.78rem;color:var(--text-muted);">${esc(String(t.submitted_at).slice(0, 16))} • Accuracy: ${t.accuracy_pct}%</div></div><span class="badge badge-green">${t.marks_obtained}/${t.total_marks}</span></div>
          `).join('') : '<p style="color:var(--text-muted);font-size:0.85rem;margin:0;">Complete a mock test to view your score history.</p>'}
        </div>
      </div>
    </div>
  `;
}

export async function renderProfilePage(root) {
  if (!State.user) {
    root.innerHTML = `<div class="panel" style="max-width:480px;margin:2rem auto;text-align:center;"><h3>Please sign in to view your profile.</h3><a href="/login" data-link class="btn btn-primary btn-sm">Sign In</a></div>`;
    return;
  }
  const u = State.user;
  root.innerHTML = `
    <div class="page-enter panel" style="max-width:680px;margin:0 auto;">
      <h2>Student Profile &amp; Preferences</h2>
      <p style="color:var(--text-muted);font-size:0.86rem;">Account role: <strong class="badge badge-blue">${esc(u.role.toUpperCase())}</strong> • Email: ${esc(u.email)}</p>
      <form id="profile-form" style="margin-top:1rem;">
        <div class="form-grid">
          <div class="field"><label>Full Name</label><input class="input" name="full_name" value="${esc(u.full_name)}" required /></div>
          <div class="field"><label>Target Class / Exam</label><input class="input" name="target_exam" value="${esc(u.target_exam)}" /></div>
          <div class="field"><label>Primary Category</label>
            <select class="select" name="target_category">
              <option value="school-primary-secondary" ${u.target_category === 'school-primary-secondary' ? 'selected' : ''}>Primary & Secondary School</option>
              <option value="higher-secondary" ${u.target_category === 'higher-secondary' ? 'selected' : ''}>Higher Secondary (11th/12th)</option>
              <option value="diploma-polytechnic" ${u.target_category === 'diploma-polytechnic' ? 'selected' : ''}>Diploma & Polytechnic</option>
              <option value="engineering-technical" ${u.target_category === 'engineering-technical' ? 'selected' : ''}>Engineering & Technical</option>
              <option value="railway-exams" ${u.target_category === 'railway-exams' ? 'selected' : ''}>Railway Exams (RRB)</option>
              <option value="competitive-exams" ${u.target_category === 'competitive-exams' ? 'selected' : ''}>Competitive Exams</option>
            </select>
          </div>
          <div class="field"><label>Daily Study Goal (Minutes)</label><input type="number" class="input" name="daily_goal_minutes" value="${u.daily_goal_minutes || 60}" min="10" max="720" /></div>
          <div class="field"><label>Preferred Language</label>
            <select class="select" name="preferred_lang">
              ${Object.entries(State.languages || {}).map(([code, info]) => `<option value="${code}" ${u.preferred_lang === code ? 'selected' : ''}>${esc(info.native)} (${esc(info.name)})</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="field"><label>Bio</label><textarea class="textarea" name="bio" rows="3">${esc(u.bio || '')}</textarea></div>
        <div style="display:flex;gap:0.6rem;flex-wrap:wrap;margin-top:0.5rem;">
          <button type="submit" class="btn btn-primary">Save Changes</button>
          <button type="button" class="btn btn-outline" id="btn-logout-profile">Sign Out</button>
        </div>
      </form>
    </div>
  `;

  document.getElementById('profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target).entries());
    try {
      const r = await Api.put('/auth/profile', body);
      State.user = r.data.user;
      applyLanguageUI(body.preferred_lang || State.lang);
      window.dispatchEvent(new Event('smartedu:auth-changed'));
      showToast('Profile saved!', 'success');
    } catch (err) { showToast(err.message, 'error'); }
  });

  document.getElementById('btn-logout-profile').addEventListener('click', async () => {
    try {
      const r = await Api.post('/auth/logout', {});
      if (r.data?.csrf_token) setCsrfToken(r.data.csrf_token);
    } catch {}
    State.user = null;
    window.dispatchEvent(new Event('smartedu:auth-changed'));
    window.smarteduNavigate('/login');
    showToast('Signed out successfully.', 'info');
  });
}

export function renderAuthPage(root, initialMode = 'login') {
  let mode = initialMode; // 'login' | 'register' | 'otp' | 'forgot' | 'reset'
  let pendingEmail = '';
  let devOtpHint = '';
  let resendTimer = null;

  const stopTimer = () => {
    if (resendTimer) {
      clearInterval(resendTimer);
      resendTimer = null;
    }
  };

  // Already signed in view
  if (State.user) {
    const isStaff = ['admin', 'teacher'].includes(State.user.role);
    root.innerHTML = `
      <div class="auth-scene">
        <div class="auth-wave-card" style="max-width:760px;min-height:380px;">
          <div class="auth-form-col" style="text-align:center;">
            <span class="badge badge-green" style="margin:0 auto;">Verified Session</span>
            <h2 style="margin-top:0.55rem;">Hello, ${esc(State.user.full_name)}</h2>
            <p style="font-size:0.86rem;color:var(--text-secondary);">${esc(State.user.email)} • <strong>${esc(State.user.role.toUpperCase())}</strong></p>
            <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:0.55rem;margin-top:1.1rem;">
              <a href="/my-learning" data-link class="btn btn-primary auth-pill-btn btn-sm">My Learning</a>
              ${isStaff ? `<a href="/admin" class="btn btn-gold auth-pill-btn btn-sm">Open Admin Panel</a>` : ''}
              <button type="button" class="btn btn-outline auth-pill-btn btn-sm" id="btn-auth-signout">Sign Out</button>
            </div>
          </div>
          <div class="auth-art-col">
            <img src="/assets/img/smartedu-auth-art.jpg" alt="SmartEdu E-Learning" class="auth-art-img" />
            <svg class="auth-wave-divider" viewBox="0 0 120 600" preserveAspectRatio="none">
              <path d="M0,0 L74,0 C118,90 42,170 86,260 C124,338 36,430 92,520 C112,554 90,582 70,600 L0,600 Z" fill="rgba(255,255,255,0.28)"/>
              <path d="M0,0 L56,0 C98,92 26,176 68,266 C104,344 22,436 74,524 C92,556 72,584 52,600 L0,600 Z" fill="rgba(255,255,255,0.58)"/>
              <path d="M0,0 L38,0 C78,94 12,182 52,272 C84,350 8,440 58,526 C74,556 54,586 34,600 L0,600 Z" fill="currentColor"/>
            </svg>
          </div>
        </div>
      </div>
    `;
    document.getElementById('btn-auth-signout')?.addEventListener('click', async () => {
      try {
        const r = await Api.post('/auth/logout', {});
        if (r.data?.csrf_token) setCsrfToken(r.data.csrf_token);
      } catch {}
      State.user = null;
      window.dispatchEvent(new Event('smartedu:auth-changed'));
      showToast('Signed out successfully.', 'info');
      renderAuthPage(root, 'login');
    });
    return;
  }

  const waveSvg = `
    <svg class="auth-wave-divider" viewBox="0 0 90 600" preserveAspectRatio="none" aria-hidden="true" style="width:74px;">
      <path d="M0,0 L46,0 C78,96 22,190 54,288 C82,374 16,464 50,554 C58,574 50,590 42,600 L0,600 Z" fill="rgba(255,255,255,0.42)"/>
      <path d="M0,0 L28,0 C58,100 10,196 40,294 C66,378 6,468 36,556 C44,578 36,592 26,600 L0,600 Z" fill="currentColor"/>
    </svg>
  `;

  const brandHeader = `
    <div class="auth-brand-row">
      <div class="auth-brand-logo" aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
      </div>
      <div>
        <span style="font-family:var(--font-head);font-size:1.18rem;font-weight:800;display:block;line-height:1.05;color:var(--text-primary);">Smart<span style="color:var(--primary);">Edu</span></span>
        <small style="font-size:0.68rem;font-weight:600;color:var(--text-muted);letter-spacing:0.03em;">Learn • Practice • Excel</small>
      </div>
      <a href="/" data-link class="auth-topbar-back" style="margin:0;margin-inline-start:auto;font-size:0.78rem;">← Home</a>
    </div>
  `;

  const renderOtpBoxesHtml = () => `
    <div class="otp-grid" id="otp-grid">
      ${[0, 1, 2, 3, 4, 5].map((i) => `<input class="otp-box" type="text" inputmode="numeric" maxlength="1" data-oidx="${i}" aria-label="Digit ${i + 1}" autocomplete="one-time-code" />`).join('')}
    </div>
  `;

  const wireOtpBoxes = () => {
    const boxes = [...root.querySelectorAll('.otp-box')];
    const getCode = () => boxes.map((b) => b.value).join('');
    boxes.forEach((box, idx) => {
      box.addEventListener('input', () => {
        box.value = box.value.replace(/\D/g, '').slice(0, 1);
        box.classList.toggle('filled', box.value !== '');
        if (box.value && idx < 5) boxes[idx + 1].focus();
      });
      box.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !box.value && idx > 0) boxes[idx - 1].focus();
      });
      box.addEventListener('paste', (e) => {
        const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6);
        if (!pasted) return;
        e.preventDefault();
        pasted.split('').forEach((ch, j) => {
          if (boxes[j]) {
            boxes[j].value = ch;
            boxes[j].classList.add('filled');
          }
        });
        boxes[Math.min(5, pasted.length - 1)]?.focus();
      });
    });
    boxes[0]?.focus();
    return { boxes, getCode };
  };

  const startCountdown = (seconds = 25) => {
    stopTimer();
    let left = seconds;
    const btn = document.getElementById('btn-resend-otp');
    if (!btn) return;
    btn.disabled = true;
    btn.textContent = `Resend in ${left}s`;
    resendTimer = setInterval(() => {
      left--;
      if (!document.getElementById('btn-resend-otp')) return stopTimer();
      if (left <= 0) {
        stopTimer();
        btn.disabled = false;
        btn.textContent = 'Resend OTP';
      } else {
        btn.textContent = `Resend in ${left}s`;
      }
    }, 1000);
  };

  const showErr = (msg) => {
    const errBox = document.getElementById('auth-error-box');
    if (!errBox) return;
    errBox.textContent = msg;
    errBox.hidden = false;
  };

  const draw = () => {
    stopTimer();
    const showTabs = mode === 'login' || mode === 'register';
    let formHtml = '';

    if (mode === 'login') {
      formHtml = `
        <div class="auth-step-anim">
          <h1 style="font-size:1.68rem;margin:0 0 0.28rem;">Welcome back</h1>
          <p style="font-size:0.86rem;color:var(--text-muted);margin:0 0 1.2rem;">Sign in to continue your courses, mock tests, and saved notes.</p>
          <div id="auth-error-box" hidden style="padding:0.62rem 0.85rem;margin-bottom:0.85rem;border-radius:12px;background:var(--danger-soft);color:var(--danger);font-size:0.82rem;font-weight:600;"></div>
          <form id="auth-login-form" novalidate>
            <div class="field"><label>Email or username</label><input class="input auth-pill-input" id="auth-identifier" name="identifier" autocomplete="username" required placeholder="Enter your email or username" /></div>
            <div class="field">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <label style="margin:0;">Password</label>
                <button type="button" id="btn-goto-forgot" style="border:0;background:transparent;color:var(--primary);font-size:0.78rem;font-weight:600;cursor:pointer;padding:0;">Forgot password?</button>
              </div>
              <div style="position:relative;display:flex;align-items:center;margin-top:0.25rem;">
                <input class="input auth-pill-input" id="auth-password" name="password" type="password" autocomplete="current-password" required style="padding-inline-end:2.75rem;" placeholder="Enter your password" />
                <button type="button" id="auth-toggle-pw" aria-label="Show or hide password" style="position:absolute;inset-inline-end:0.9rem;border:0;background:transparent;cursor:pointer;color:var(--text-muted);display:grid;place-items:center;padding:0.2rem;">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                </button>
              </div>
            </div>
            <button type="submit" class="btn btn-primary auth-pill-btn" id="auth-submit-btn" style="width:100%;margin-top:0.45rem;">Sign In →</button>
          </form>

          <p style="text-align:center;font-size:0.82rem;color:var(--text-muted);margin:1.25rem 0 0;">
            Don't have an account? <button type="button" data-amode="register" style="border:0;background:transparent;color:var(--primary);font-weight:700;cursor:pointer;padding:0;font-size:0.82rem;">Create free account</button>
          </p>
        </div>
      `;
    } else if (mode === 'register') {
      formHtml = `
        <div class="auth-step-anim">
          <h1 style="font-size:1.6rem;margin:0 0 0.22rem;">Create Account</h1>
          <p style="font-size:0.83rem;color:var(--text-muted);margin:0 0 0.9rem;">Sign up free — we'll verify your email with a 6-digit OTP.</p>
          <div id="auth-error-box" hidden style="padding:0.62rem 0.85rem;margin-bottom:0.8rem;border-radius:12px;background:var(--danger-soft);color:var(--danger);font-size:0.82rem;font-weight:600;"></div>
          <form id="auth-register-form" novalidate>
            <div class="form-grid" style="gap:0.6rem;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));">
              <div class="field" style="margin-bottom:0.5rem;"><label>Full Name</label><input class="input auth-pill-input" name="full_name" required placeholder="Priya Sharma" /></div>
              <div class="field" style="margin-bottom:0.5rem;"><label>Username</label><input class="input auth-pill-input" name="username" required placeholder="priya_sharma" /></div>
            </div>
            <div class="field" style="margin-bottom:0.55rem;"><label>Email Address (OTP sent here)</label><input class="input auth-pill-input" name="email" type="email" autocomplete="email" required placeholder="you@example.com" /></div>
            <div class="form-grid" style="gap:0.6rem;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));">
              <div class="field" style="margin-bottom:0.5rem;"><label>Target Class / Exam</label><input class="input auth-pill-input" name="target_exam" placeholder="Class 10th / RRB / B.Tech" /></div>
              <div class="field" style="margin-bottom:0.5rem;">
                <label>Password (min 8)</label>
                <input class="input auth-pill-input" name="password" type="password" minlength="8" required placeholder="Min. 8 chars" />
              </div>
            </div>
            <button type="submit" class="btn btn-primary auth-pill-btn" id="auth-submit-btn" style="width:100%;margin-top:0.35rem;">Send Email OTP →</button>
          </form>
        </div>
      `;
    } else if (mode === 'otp') {
      formHtml = `
        <div class="auth-step-anim" style="text-align:center;">
          <span class="badge badge-purple" style="margin-bottom:0.45rem;">✉️ Email Verification</span>
          <h1 style="font-size:1.55rem;margin:0 0 0.25rem;">Verify 6-Digit OTP</h1>
          <p style="font-size:0.83rem;color:var(--text-muted);margin:0;">We sent a 6-digit code to <strong>${esc(pendingEmail)}</strong></p>
          ${devOtpHint ? `
            <div class="otp-preview-pill">
              <span><strong>Local Dev Preview</strong> (SMTP not configured)</span>
              <span class="otp-preview-code">${esc(devOtpHint)}</span>
            </div>
          ` : ''}
          <div id="auth-error-box" hidden style="padding:0.62rem 0.85rem;margin-bottom:0.6rem;border-radius:12px;background:var(--danger-soft);color:var(--danger);font-size:0.82rem;font-weight:600;"></div>
          <form id="auth-otp-form">
            ${renderOtpBoxesHtml()}
            <button type="submit" class="btn btn-primary auth-pill-btn" id="auth-submit-btn" style="width:100%;">Verify &amp; Create Account ✓</button>
          </form>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:0.9rem;font-size:0.8rem;">
            <button type="button" id="btn-back-reg" style="border:0;background:transparent;color:var(--text-muted);font-weight:600;cursor:pointer;">← Change email</button>
            <button type="button" id="btn-resend-otp" class="btn btn-outline btn-sm" style="padding:0.25rem 0.7rem;font-size:0.75rem;">Resend OTP</button>
          </div>
        </div>
      `;
    } else if (mode === 'forgot') {
      formHtml = `
        <div class="auth-step-anim">
          <span class="badge badge-gold" style="margin-bottom:0.4rem;">Password Recovery</span>
          <h1 style="font-size:1.5rem;margin:0 0 0.25rem;">Forgot Password?</h1>
          <p style="font-size:0.83rem;color:var(--text-muted);margin:0 0 0.9rem;">Enter your registered email to receive a 6-digit reset OTP.</p>
          <div id="auth-error-box" hidden style="padding:0.62rem 0.85rem;margin-bottom:0.8rem;border-radius:12px;background:var(--danger-soft);color:var(--danger);font-size:0.82rem;font-weight:600;"></div>
          <form id="auth-forgot-form">
            <div class="field"><label>Registered Email</label><input class="input auth-pill-input" name="email" type="email" required placeholder="student@smartedu.app" /></div>
            <button type="submit" class="btn btn-primary auth-pill-btn" id="auth-submit-btn" style="width:100%;">Send Reset OTP →</button>
          </form>
          <button type="button" id="btn-back-login" style="margin-top:0.9rem;border:0;background:transparent;color:var(--primary);font-weight:600;cursor:pointer;font-size:0.82rem;">← Back to Log in</button>
        </div>
      `;
    } else if (mode === 'reset') {
      formHtml = `
        <div class="auth-step-anim" style="text-align:center;">
          <span class="badge badge-gold" style="margin-bottom:0.4rem;">Set New Password</span>
          <h1 style="font-size:1.45rem;margin:0 0 0.25rem;">Enter Reset OTP</h1>
          <p style="font-size:0.82rem;color:var(--text-muted);margin:0;">Code sent to <strong>${esc(pendingEmail)}</strong></p>
          ${devOtpHint ? `<div class="otp-preview-pill"><span><strong>Local Dev Preview</strong></span><span class="otp-preview-code">${esc(devOtpHint)}</span></div>` : ''}
          <div id="auth-error-box" hidden style="padding:0.62rem 0.85rem;margin-bottom:0.6rem;border-radius:12px;background:var(--danger-soft);color:var(--danger);font-size:0.82rem;font-weight:600;"></div>
          <form id="auth-reset-form">
            ${renderOtpBoxesHtml()}
            <div class="field" style="text-align:start;"><label>New Password (min 8 chars)</label><input class="input auth-pill-input" name="new_password" type="password" minlength="8" required placeholder="Enter new strong password" /></div>
            <button type="submit" class="btn btn-primary auth-pill-btn" id="auth-submit-btn" style="width:100%;">Reset Password ✓</button>
          </form>
          <button type="button" id="btn-back-login" style="margin-top:0.8rem;border:0;background:transparent;color:var(--text-muted);font-weight:600;cursor:pointer;font-size:0.8rem;">← Back to Log in</button>
        </div>
      `;
    }

    root.innerHTML = `
      <div class="auth-scene">
        <div class="auth-wave-card">
          <div class="auth-form-col">
            ${brandHeader}
            ${showTabs ? `
              <div class="auth-mode-tabs" role="tablist">
                <button type="button" class="auth-mode-tab ${mode === 'login' ? 'active' : ''}" data-amode="login">Log in</button>
                <button type="button" class="auth-mode-tab ${mode === 'register' ? 'active' : ''}" data-amode="register">Sign up</button>
              </div>
            ` : ''}
            ${formHtml}
          </div>

          <div class="auth-art-col">
            <img src="/assets/img/smartedu-auth-art.jpg" alt="SmartEdu E-Learning Illustration" class="auth-art-img" />
            ${waveSvg}
            <div class="auth-art-caption">
              <h3>SmartEdu E-Learning</h3>
              <p>Class 8th–12th NCERT, Diploma, Engineering, Railway &amp; Competitive Exams — 11 languages, AI Tutor &amp; Solved PDFs.</p>
            </div>
          </div>
        </div>
      </div>
    `;

    root.querySelectorAll('[data-amode]').forEach((b) => {
      b.addEventListener('click', () => { mode = b.dataset.amode; devOtpHint = ''; draw(); });
    });
    document.getElementById('btn-goto-forgot')?.addEventListener('click', () => { mode = 'forgot'; devOtpHint = ''; draw(); });
    document.getElementById('btn-back-login')?.addEventListener('click', () => { mode = 'login'; devOtpHint = ''; draw(); });
    document.getElementById('btn-back-reg')?.addEventListener('click', () => { mode = 'register'; devOtpHint = ''; draw(); });

    // Login handler
    if (mode === 'login') {
      document.getElementById('auth-toggle-pw')?.addEventListener('click', () => {
        const pw = document.getElementById('auth-password');
        pw.type = pw.type === 'password' ? 'text' : 'password';
      });
      document.getElementById('auth-login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('auth-submit-btn');
        btn.disabled = true; btn.textContent = 'Logging in...';
        try {
          const r = await Api.post('/auth/login', Object.fromEntries(new FormData(e.target).entries()));
          State.user = r.data.user;
          if (r.data.csrf_token) setCsrfToken(r.data.csrf_token);
          window.dispatchEvent(new Event('smartedu:auth-changed'));
          showToast(`Welcome back, ${r.data.user.full_name.split(' ')[0]}!`, 'success');
          window.smarteduNavigate('/');
        } catch (err) {
          showErr(err.message);
          showToast(err.message, 'error');
        } finally {
          btn.disabled = false; btn.textContent = 'Log in';
        }
      });
    }

    // Register -> Send Email OTP handler
    if (mode === 'register') {
      document.getElementById('auth-register-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('auth-submit-btn');
        btn.disabled = true; btn.textContent = 'Sending OTP...';
        const body = Object.fromEntries(new FormData(e.target).entries());
        try {
          const r = await Api.post('/auth/send-otp', body);
          pendingEmail = r.data.email;
          devOtpHint = r.data.dev_otp_preview || '';
          mode = 'otp';
          showToast(devOtpHint ? `OTP generated! Preview: ${devOtpHint}` : `OTP sent to ${pendingEmail}`, 'success');
          draw();
        } catch (err) {
          showErr(err.message);
          showToast(err.message, 'error');
        } finally {
          btn.disabled = false; btn.textContent = 'Send Email OTP →';
        }
      });
    }

    // Verify 6-Digit Email OTP handler
    if (mode === 'otp') {
      const { getCode } = wireOtpBoxes();
      startCountdown(25);
      document.getElementById('btn-resend-otp')?.addEventListener('click', async () => {
        try {
          const r = await Api.post('/auth/resend-otp', { email: pendingEmail });
          devOtpHint = r.data.dev_otp_preview || '';
          showToast('Fresh OTP sent!', 'success');
          draw();
        } catch (err) { showErr(err.message); }
      });
      document.getElementById('auth-otp-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const code = getCode();
        if (code.length !== 6) {
          document.getElementById('otp-grid')?.classList.add('otp-shake');
          setTimeout(() => document.getElementById('otp-grid')?.classList.remove('otp-shake'), 400);
          return showErr('Please enter all 6 digits of your OTP code.');
        }
        const btn = document.getElementById('auth-submit-btn');
        btn.disabled = true; btn.textContent = 'Verifying...';
        try {
          const r = await Api.post('/auth/verify-otp', { email: pendingEmail, otp: code });
          stopTimer();
          State.user = r.data.user;
          if (r.data.csrf_token) setCsrfToken(r.data.csrf_token);
          window.dispatchEvent(new Event('smartedu:auth-changed'));
          showToast('Email verified! Welcome to SmartEdu 🎉', 'success');
          window.smarteduNavigate('/');
        } catch (err) {
          document.getElementById('otp-grid')?.classList.add('otp-shake');
          setTimeout(() => document.getElementById('otp-grid')?.classList.remove('otp-shake'), 400);
          showErr(err.message);
        } finally {
          btn.disabled = false; btn.textContent = 'Verify & Create Account ✓';
        }
      });
    }

    // Forgot Password -> Send Reset OTP
    if (mode === 'forgot') {
      document.getElementById('auth-forgot-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('auth-submit-btn');
        btn.disabled = true; btn.textContent = 'Sending...';
        const body = Object.fromEntries(new FormData(e.target).entries());
        try {
          const r = await Api.post('/auth/forgot-otp', body);
          pendingEmail = r.data.email;
          devOtpHint = r.data.dev_otp_preview || '';
          mode = 'reset';
          showToast('Reset OTP sent!', 'success');
          draw();
        } catch (err) { showErr(err.message); } finally { btn.disabled = false; btn.textContent = 'Send Reset OTP →'; }
      });
    }

    // Reset Password with OTP
    if (mode === 'reset') {
      const { getCode } = wireOtpBoxes();
      document.getElementById('auth-reset-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const code = getCode();
        const newPw = new FormData(e.target).get('new_password');
        if (code.length !== 6) return showErr('Please enter all 6 digits of your reset OTP.');
        try {
          await Api.post('/auth/reset-password', { email: pendingEmail, otp: code, new_password: newPw });
          showToast('Password updated! Please log in.', 'success');
          mode = 'login'; devOtpHint = ''; draw();
        } catch (err) { showErr(err.message); }
      });
    }
  };

  draw();
}

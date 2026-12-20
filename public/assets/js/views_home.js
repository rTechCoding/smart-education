/**
 * Main Dashboard & Home Page
 */
import { Api, State, esc, iconSvg, sourceBadge, diffBadge, skeletonGrid, showToast } from './api.js';

export async function renderHomePage(root) {
  root.innerHTML = skeletonGrid(6);
  const res = await Api.get('/dashboard');
  const d = res.data;
  const userName = State.user ? State.user.full_name.split(' ')[0] : 'Scholar';
  const perf = d.performance;

  root.innerHTML = `
    <div class="page-enter">
      <!-- SmartEdu Brand Hero Banner -->
      <section class="hero-banner-wrap">
        <img src="/assets/img/smartedu-banner.jpg" alt="SmartEdu — From Class 8th to Competitive Exams, All-in-One Learning Companion" class="hero-banner-img" />
        <div class="hero-welcome-bar">
          <div>
            <h1 class="hero-welcome-title">Welcome back, ${esc(userName)}! 👋</h1>
            <p class="hero-welcome-sub">${State.user ? `Target: <strong>${esc(State.user.target_exam)}</strong> • ${State.user.streak_days || 1}-day learning streak 🔥` : 'Dream Big, Study Smart! Class 8th–12th, Diploma, Engineering, Railway &amp; Competitive Exams.'}</p>
          </div>
          <div class="hero-actions">
            <a href="/practice" data-link class="btn btn-primary">Practice Questions</a>
            <a href="/mock-tests" data-link class="btn btn-gold">Start Daily Quiz →</a>
            <a href="/ai" data-link class="btn btn-outline">Ask AI Tutor</a>
          </div>
        </div>
      </section>

      <!-- Platform KPI Strip -->
      <section class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-icon" style="background:linear-gradient(135deg,#1d63ed,#3b82f6);">📚</div>
          <div><div class="kpi-val">${d.platform_counts.programs}</div><div class="kpi-lbl">Courses &amp; Exam Tracks</div></div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon" style="background:linear-gradient(135deg,#0b8a56,#10b981);">📖</div>
          <div><div class="kpi-val">${d.platform_counts.subjects}</div><div class="kpi-lbl">Structured Subjects</div></div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon" style="background:linear-gradient(135deg,#6a38d4,#8b5cf6);">❓</div>
          <div><div class="kpi-val">${d.platform_counts.questions}</div><div class="kpi-lbl">Solved MCQs &amp; Numericals</div></div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon" style="background:linear-gradient(135deg,#ea6a12,#f59e0b);">⏱️</div>
          <div><div class="kpi-val">${d.platform_counts.mock_tests}</div><div class="kpi-lbl">Live Mock Tests</div></div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon" style="background:linear-gradient(135deg,#0c7d91,#0ea5e9);">📄</div>
          <div><div class="kpi-val">${d.platform_counts.papers}</div><div class="kpi-lbl">PYQ Archive Entries</div></div>
        </div>
      </section>

      <!-- 6 Core SmartEdu Education Pillars -->
      <div class="section-head">
        <div>
          <h2 class="section-title">Explore All Education Categories</h2>
          <p class="section-sub">Choose your class, branch, or examination to open complete syllabus, notes, and mock tests.</p>
        </div>
      </div>
      <section class="category-grid">
        ${d.categories.map((cat) => `
          <a href="/category/${esc(cat.slug)}" data-link class="cat-card">
            <div class="cat-card-top" style="background:${esc(cat.gradient_css || cat.theme_color)};">
              <div>
                <h3>${esc(cat.short_title)}</h3>
                <p>${esc(cat.subtitle)}</p>
              </div>
              <div class="cat-icon-bubble">${iconSvg(cat.icon)}</div>
            </div>
            <div class="cat-card-body">
              <p>${esc(cat.description)}</p>
              <div class="cat-card-foot">
                <span class="badge badge-blue">${cat.program_count} Tracks</span>
                <span style="font-size:0.84rem;font-weight:700;color:${esc(cat.theme_color)};">Explore →</span>
              </div>
            </div>
          </a>
        `).join('')}
      </section>

      <!-- Continue Learning (when signed in) -->
      ${d.continue_learning?.length ? `
        <div class="section-head">
          <div><h2 class="section-title">Continue Learning</h2><p class="section-sub">Pick up right where you left off.</p></div>
          <a href="/my-learning" data-link class="btn btn-outline btn-sm">View Full Progress</a>
        </div>
        <div class="card-grid">
          ${d.continue_learning.map((e) => `
            <a href="/program/${esc(e.slug)}" data-link class="course-card">
              <div>
                <span class="badge badge-blue">${esc(e.category_name)}</span>
                <h3>${esc(e.title)}</h3>
                <p>${e.last_chapter_title ? `Last chapter: ${esc(e.last_chapter_title)}` : 'Ready to continue lessons'}</p>
              </div>
              <div>
                <div class="course-meta" style="margin-bottom:0.35rem;"><span>Completion</span><strong>${Math.round(e.progress_pct)}%</strong></div>
                <div class="progress-track"><div class="progress-fill" style="width:${Math.max(4, Math.min(100, e.progress_pct))}%;"></div></div>
              </div>
            </a>
          `).join('')}
        </div>
      ` : ''}

      <!-- Popular & Recommended Courses -->
      <div class="section-head">
        <div><h2 class="section-title">Popular Courses &amp; Exam Tracks</h2><p class="section-sub">Top classes, technical branches, and competitive exams chosen by learners.</p></div>
      </div>
      <div class="card-grid">
        ${d.popular_programs.map((p) => `
          <a href="/program/${esc(p.slug)}" data-link class="course-card">
            <div>
              <span class="badge badge-gold">${esc(p.level_badge || 'Popular')}</span>
              <h3>${esc(p.title)}</h3>
              <p>${esc(p.description)}</p>
            </div>
            <div class="course-meta">
              <span>${p.subject_count} Subjects</span>
              <span style="color:var(--primary);font-weight:700;">Open Course →</span>
            </div>
          </a>
        `).join('')}
      </div>

      <!-- Daily Split: Practice Challenge vs Upcoming Exams & Student Overview -->
      <div class="dash-split" style="margin-top:1.75rem;">
        <div class="panel">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.85rem;">
            <div>
              <h2 class="section-title" style="font-size:1.15rem;">Daily Practice Question</h2>
              <p class="section-sub">Instant feedback, step-by-step explanation &amp; 11-language translation</p>
            </div>
            <a href="/practice" data-link class="btn btn-outline btn-sm">All Questions</a>
          </div>
          ${d.daily_questions.slice(0, 1).map((q) => `
            <div id="home-daily-q" data-qid="${q.id}">
              <div style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-bottom:0.65rem;">
                ${sourceBadge(q.source_type)} ${diffBadge(q.difficulty)}
                <span class="badge badge-teal">${esc(q.subject_name || q.topic_name || 'Practice')}</span>
              </div>
              <div class="q-text">${esc(q.question_text)}</div>
              <div class="q-options">
                ${['A', 'B', 'C', 'D'].map((k) => `
                  <button type="button" class="q-opt home-q-opt" data-opt="${k}">
                    <span class="opt-key">${k}</span>
                    <span>${esc(q['option_' + k.toLowerCase()])}</span>
                  </button>
                `).join('')}
              </div>
              <div id="home-q-feedback"></div>
            </div>
          `).join('')}
        </div>

        <div style="display:flex;flex-direction:column;gap:1rem;">
          <!-- Daily Study Goal / Performance Card -->
          <div class="panel">
            <h3 style="margin-bottom:0.6rem;">Daily Study Goal &amp; Performance</h3>
            ${perf ? `
              <div class="course-meta" style="margin-bottom:0.35rem;">
                <span>Today: <strong>${perf.today_minutes} / ${State.user.daily_goal_minutes || 60} mins</strong></span>
                <strong>${perf.accuracy_pct}% accuracy</strong>
              </div>
              <div class="progress-track" style="margin-bottom:0.85rem;">
                <div class="progress-fill" style="width:${Math.min(100, Math.round((perf.today_minutes / Math.max(1, State.user.daily_goal_minutes || 60)) * 100))}%;"></div>
              </div>
              <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0.5rem;text-align:center;">
                <div style="background:var(--bg);padding:0.55rem;border-radius:10px;"><strong style="display:block;font-size:1.1rem;">${perf.questions_attempted}</strong><small style="color:var(--text-muted);">Solved</small></div>
                <div style="background:var(--green-soft);padding:0.55rem;border-radius:10px;"><strong style="display:block;font-size:1.1rem;color:var(--green);">${perf.questions_correct}</strong><small style="color:var(--text-muted);">Correct</small></div>
                <div style="background:var(--purple-soft);padding:0.55rem;border-radius:10px;"><strong style="display:block;font-size:1.1rem;color:var(--purple);">${State.user.streak_days || 1}d</strong><small style="color:var(--text-muted);">Streak</small></div>
              </div>
            ` : `
              <p style="font-size:0.85rem;color:var(--text-secondary);">Sign in to track daily study minutes, streaks, saved questions, badges, and mock test analytics.</p>
              <a href="/login" data-link class="btn btn-primary btn-sm">Sign In / Register Free</a>
            `}
          </div>

          <!-- Announcements & Upcoming Exams -->
          <div class="panel">
            <h3 style="margin-bottom:0.5rem;">Upcoming Exams &amp; Notices</h3>
            ${d.announcements.map((a) => `
              <div class="list-row">
                <div>
                  <div style="display:flex;align-items:center;gap:0.4rem;margin-bottom:0.2rem;">
                    <span class="badge ${a.badge_type === 'exam' ? 'badge-orange' : a.badge_type === 'feature' ? 'badge-purple' : 'badge-blue'}">${esc(a.badge_type.toUpperCase())}</span>
                    ${a.exam_date ? `<small style="color:var(--text-muted);font-weight:600;">Target: ${esc(a.exam_date)}</small>` : ''}
                  </div>
                  <strong style="font-size:0.86rem;display:block;">${esc(a.title)}</strong>
                  <small style="color:var(--text-secondary);">${esc(a.body)}</small>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- Daily Quiz Challenges & Recent Papers -->
      <div class="section-head">
        <div><h2 class="section-title">Mock Tests &amp; Daily Quiz Challenges</h2><p class="section-sub">Timed CBT exam interface with negative marking and topic-wise analytics.</p></div>
        <a href="/mock-tests" data-link class="btn btn-outline btn-sm">All Mock Tests</a>
      </div>
      <div class="card-grid">
        ${d.daily_quizzes.map((m) => `
          <div class="course-card">
            <div>
              <span class="badge ${m.is_daily_quiz ? 'badge-gold' : 'badge-teal'}">${m.is_daily_quiz ? 'Daily Challenge' : esc(m.difficulty)}</span>
              <h3>${esc(m.title)}</h3>
              <p>${esc(m.description)}</p>
            </div>
            <div class="course-meta">
              <span>${m.question_count} Qs • ${m.duration_minutes} mins • -${m.negative_marking} neg</span>
              <a href="/exam/${m.id}" data-link class="btn btn-primary btn-sm">Start Test</a>
            </div>
          </div>
        `).join('')}
      </div>

      <div class="section-head">
        <div><h2 class="section-title">Recently Added &amp; PYQ Highlights</h2><p class="section-sub">Honest archive distinguishing Official PDFs, Memory-Based references, and Sample Practice papers.</p></div>
        <a href="/papers" data-link class="btn btn-outline btn-sm">Open 10-Year Library</a>
      </div>
      <div class="card-grid">
        ${d.recent_papers.slice(0, 3).map((pp) => `
          <a href="/papers" data-link class="course-card">
            <div>
              <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">${sourceBadge(pp.paper_type)} <span class="badge badge-teal">${pp.year}</span></div>
              <h3>${esc(pp.title)}</h3>
              <p>${esc(pp.exam_name)} • ${pp.total_questions} Questions • ${pp.duration_minutes} mins</p>
            </div>
            <span style="font-size:0.8rem;color:var(--primary);font-weight:700;">Explore Paper →</span>
          </a>
        `).join('')}
      </div>
    </div>
  `;

  // Wire daily practice question instant check
  const dailyWrap = document.getElementById('home-daily-q');
  if (dailyWrap) {
    const qid = Number(dailyWrap.dataset.qid);
    dailyWrap.querySelectorAll('.home-q-opt').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const opt = btn.dataset.opt;
        try {
          const r = await Api.post('/questions/answer', { question_id: qid, selected_option: opt });
          const ans = r.data;
          dailyWrap.querySelectorAll('.home-q-opt').forEach((b) => {
            b.disabled = true;
            if (b.dataset.opt === ans.correct_option) b.classList.add('correct');
            else if (b.dataset.opt === opt && !ans.is_correct) b.classList.add('incorrect');
          });
          document.getElementById('home-q-feedback').innerHTML = `
            <div class="q-solution ${ans.is_correct ? 'ok' : 'bad'}">
              <strong>${ans.is_correct ? '✅ Correct Answer!' : `❌ Incorrect — Correct Answer is ${ans.correct_option}`}</strong>
              <p style="margin:0.35rem 0;">${esc(ans.explanation)}</p>
              ${ans.formula_used ? `<small><strong>Formula:</strong> ${esc(ans.formula_used)}</small><br>` : ''}
              ${ans.shortcut_trick ? `<small><strong>Shortcut Trick:</strong> ${esc(ans.shortcut_trick)}</small>` : ''}
            </div>
          `;
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  }
}

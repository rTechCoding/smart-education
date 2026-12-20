/**
 * Practice Question Bank (Advanced Q&A + 11-Language Translator) & Previous 10 Years Paper Library
 */
import { Api, State, esc, sourceBadge, diffBadge, renderMarkdownLite, openModal, showToast, skeletonGrid } from './api.js';

export async function renderPracticePage(root, query) {
  root.innerHTML = skeletonGrid(4);
  const catsRes = await Api.get('/categories');
  const cats = catsRes.data || [];

  let state = {
    category_id: query.get('category_id') || '',
    program_id: query.get('program_id') || '',
    subject_id: query.get('subject_id') || '',
    chapter_id: query.get('chapter_id') || '',
    question_type: query.get('question_type') || '',
    difficulty: '',
    source_type: '',
    q: query.get('q') || '',
    page: 1,
  };

  root.innerHTML = `
    <div class="page-enter">
      <div class="section-head" style="margin-top:0;">
        <div>
          <h1 class="section-title" style="font-size:1.55rem;">Advanced Question &amp; Answer Bank</h1>
          <p class="section-sub">Every question includes step-by-step solutions, wrong-option analysis, shortcut tricks, formulas &amp; 11-language translation.</p>
        </div>
      </div>

      <div class="panel" style="margin-bottom:1.15rem;">
        <div class="form-grid">
          <div class="field" style="margin:0;">
            <label>Category</label>
            <select class="select" id="pf-cat"><option value="">All Categories</option>${cats.map((c) => `<option value="${c.id}" ${String(c.id) === state.category_id ? 'selected' : ''}>${esc(c.short_title)}</option>`).join('')}</select>
          </div>
          <div class="field" style="margin:0;">
            <label>Question Type</label>
            <select class="select" id="pf-type">
              <option value="">All Types</option>
              <option value="mcq" ${state.question_type === 'mcq' ? 'selected' : ''}>MCQ (Objective)</option>
              <option value="short" ${state.question_type === 'short' ? 'selected' : ''}>Short Type (2–3 Marks)</option>
              <option value="long" ${state.question_type === 'long' ? 'selected' : ''}>Long Type (6–10 Marks)</option>
            </select>
          </div>
          <div class="field" style="margin:0;">
            <label>Difficulty</label>
            <select class="select" id="pf-diff"><option value="">All Levels</option><option value="Easy">Easy</option><option value="Medium">Medium</option><option value="Hard">Hard</option></select>
          </div>
          <div class="field" style="margin:0;">
            <label>Source Type (Honest Labeling)</label>
            <select class="select" id="pf-src">
              <option value="">All Sources</option>
              <option value="sample_practice">Sample Practice</option>
              <option value="verified_pyq">Official Verified PYQ</option>
              <option value="memory_based_pyq">Memory-Based PYQ</option>
              <option value="ai_generated">AI-Generated Practice</option>
            </select>
          </div>
          <div class="field" style="margin:0;">
            <label>Keyword / Topic</label>
            <input class="input" id="pf-q" value="${esc(state.q)}" placeholder="e.g., Newton, Ohm, SQL, Train..." />
          </div>
        </div>
      </div>

      <div id="practice-results"></div>
    </div>
  `;

  const loadQuestions = async () => {
    const target = document.getElementById('practice-results');
    if (!target) return;
    target.innerHTML = skeletonGrid(3);
    const params = new URLSearchParams();
    Object.entries(state).forEach(([k, v]) => { if (v) params.set(k, v); });
    const res = await Api.get('/questions?' + params.toString());
    const data = res.data;

    if (!data.items.length) {
      target.innerHTML = `<div class="panel"><p style="color:var(--text-muted);margin:0;">No questions match those filters. Try clearing filters or add more questions in the <a href="/admin">Admin Panel</a>.</p></div>`;
      return;
    }

    target.innerHTML = `
      <div style="margin-bottom:0.75rem;font-size:0.84rem;color:var(--text-muted);">Showing <strong>${data.items.length}</strong> of <strong>${data.total}</strong> questions (Page ${data.page} / ${data.total_pages})</div>
      ${data.items.map((q, idx) => `
        <article class="q-card" data-qid="${q.id}" id="qcard-${q.id}">
          <div class="q-header">
            <div style="display:flex;gap:0.4rem;flex-wrap:wrap;align-items:center;">
              <span class="badge badge-blue">Q${((data.page - 1) * data.limit) + idx + 1}</span>
              ${sourceBadge(q.source_type)}
              ${diffBadge(q.difficulty)}
              ${q.subject_name ? `<span class="badge badge-teal">${esc(q.subject_name)}</span>` : ''}
              ${q.topic_name ? `<span class="badge badge-purple">${esc(q.topic_name)}</span>` : ''}
            </div>
            <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-sm btn-translate-q" data-qid="${q.id}">🌐 Translate (${State.lang.toUpperCase()})</button>
              <button type="button" class="btn btn-ghost btn-sm btn-bm-q" data-qid="${q.id}">${q.bookmarked ? '★ Saved' : '☆ Save'}</button>
              <button type="button" class="btn btn-ghost btn-sm btn-report-q" data-qid="${q.id}">⚑ Report</button>
            </div>
          </div>

          <div class="q-text">${esc(q.question_text)}</div>
          <div class="bilingual-target" id="trans-${q.id}" hidden></div>

          ${q.question_type === 'descriptive' ? `
            <details style="background:var(--bg);border:1px solid var(--border);border-radius:12px;padding:0.75rem 0.95rem;">
              <summary style="cursor:pointer;font-weight:700;font-size:0.86rem;color:var(--primary);">Show ${esc(q.shortcut_trick || 'Model Answer')} (${esc(q.exam_name || 'Descriptive')})</summary>
              <div class="pre-text" style="margin-top:0.55rem;font-size:0.9rem;color:var(--text-secondary);line-height:1.65;">${renderMarkdownLite(q.explanation)}</div>
            </details>
          ` : `
            <div class="q-options">
              ${['A', 'B', 'C', 'D'].map((k) => `
                <button type="button" class="q-opt prac-opt" data-qid="${q.id}" data-opt="${k}">
                  <span class="opt-key">${k}</span>
                  <span>${esc(q['option_' + k.toLowerCase()])}</span>
                </button>
              `).join('')}
            </div>
            <div class="q-feedback" id="qfb-${q.id}"></div>
          `}
        </article>
      `).join('')}

      ${data.total_pages > 1 ? `
        <div style="display:flex;justify-content:center;gap:0.5rem;margin-top:1rem;">
          <button type="button" class="btn btn-outline btn-sm" id="pg-prev" ${data.page <= 1 ? 'disabled' : ''}>← Previous</button>
          <span style="padding:0.4rem 0.7rem;font-size:0.85rem;font-weight:700;">${data.page} / ${data.total_pages}</span>
          <button type="button" class="btn btn-outline btn-sm" id="pg-next" ${data.page >= data.total_pages ? 'disabled' : ''}>Next →</button>
        </div>
      ` : ''}
    `;

    // Answer click handlers
    target.querySelectorAll('.prac-opt').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const qid = Number(btn.dataset.qid);
        const opt = btn.dataset.opt;
        const card = document.getElementById(`qcard-${qid}`);
        try {
          const r = await Api.post('/questions/answer', { question_id: qid, selected_option: opt });
          const ans = r.data;
          card.querySelectorAll('.prac-opt').forEach((b) => {
            b.disabled = true;
            if (b.dataset.opt === ans.correct_option) b.classList.add('correct');
            else if (b.dataset.opt === opt && !ans.is_correct) b.classList.add('incorrect');
          });
          document.getElementById(`qfb-${qid}`).innerHTML = `
            <div class="q-solution ${ans.is_correct ? 'ok' : 'bad'}">
              <strong style="font-size:0.95rem;">${ans.is_correct ? '✅ Correct Answer!' : `❌ Incorrect — Correct Answer is Option ${ans.correct_option}`}</strong>
              <p style="margin:0.4rem 0;">${esc(ans.explanation)}</p>
              <div class="sol-grid">
                ${ans.step_by_step_solution ? `<div class="sol-box"><strong>Step-by-Step Solution</strong><div class="pre-text">${esc(ans.step_by_step_solution)}</div></div>` : ''}
                ${ans.wrong_options_analysis ? `<div class="sol-box"><strong>Why Other Options Are Incorrect</strong>${esc(ans.wrong_options_analysis)}</div>` : ''}
                ${ans.formula_used ? `<div class="sol-box"><strong>Formula Used</strong><code>${esc(ans.formula_used)}</code></div>` : ''}
                ${ans.shortcut_trick ? `<div class="sol-box"><strong>Shortcut Trick</strong>${esc(ans.shortcut_trick)}</div>` : ''}
                ${ans.logical_reasoning ? `<div class="sol-box"><strong>Logical Reasoning</strong>${esc(ans.logical_reasoning)}</div>` : ''}
                ${ans.related_concepts ? `<div class="sol-box"><strong>Related Concepts to Study</strong>${esc(ans.related_concepts)}</div>` : ''}
              </div>
            </div>
          `;
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    // Translate button
    target.querySelectorAll('.btn-translate-q').forEach((btn) => {
      const targetLang = () => (State.lang === 'en' ? 'hi' : State.lang);
      btn.textContent = `🌐 Translate (${targetLang().toUpperCase()})`;
      btn.addEventListener('click', async () => {
        const qid = Number(btn.dataset.qid);
        const lang = targetLang();
        const box = document.getElementById(`trans-${qid}`);
        if (!box.hidden && box.dataset.lang === lang) {
          box.hidden = true;
          btn.textContent = `🌐 Translate (${lang.toUpperCase()})`;
          return;
        }
        try {
          const r = await Api.post('/translate/question', { question_id: qid, lang });
          const tr = r.data;
          const isRtl = lang === 'ur';
          box.hidden = false;
          box.dataset.lang = lang;
          box.className = 'bilingual-box';
          box.dir = isRtl ? 'rtl' : 'ltr';
          box.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.35rem;">
              <strong style="font-size:0.78rem;color:var(--purple);">Translated (${esc(tr.lang_info?.native || lang.toUpperCase())})</strong>
              <span class="badge ${tr.source === 'verified' ? 'badge-green' : tr.source === 'fallback_original' ? 'badge-gold' : 'badge-purple'}">${esc(tr.source === 'fallback_original' ? 'Original Kept (No cached translation yet)' : tr.source)}</span>
            </div>
            <div style="font-weight:700;margin-bottom:0.35rem;">${esc(tr.translations.question_text)}</div>
            <div style="font-size:0.83rem;display:grid;gap:0.2rem;">
              <div><strong>A)</strong> ${esc(tr.translations.option_a)}</div>
              <div><strong>B)</strong> ${esc(tr.translations.option_b)}</div>
              <div><strong>C)</strong> ${esc(tr.translations.option_c)}</div>
              <div><strong>D)</strong> ${esc(tr.translations.option_d)}</div>
            </div>
            <div style="margin-top:0.45rem;font-size:0.82rem;color:var(--text-secondary);"><strong>Explanation:</strong> ${esc(tr.translations.explanation)}</div>
          `;
          btn.textContent = 'Hide Translation';
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    // Bookmark
    target.querySelectorAll('.btn-bm-q').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!State.user) return showToast('Please sign in to save questions.', 'error');
        const qid = Number(btn.dataset.qid);
        const r = await Api.post('/student/bookmarks/toggle', { item_type: 'question', item_id: qid });
        btn.textContent = r.data.bookmarked ? '★ Saved' : '☆ Save';
        showToast(r.data.bookmarked ? 'Question bookmarked!' : 'Removed from saved.', 'success');
      });
    });

    // Report Incorrect Answer
    target.querySelectorAll('.btn-report-q').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qid = Number(btn.dataset.qid);
        openModal('Report Question / Answer Issue', `
          <form id="report-q-form">
            <div class="field"><label>Reason</label>
              <select class="select" name="reason" required>
                <option value="Wrong answer key">Wrong answer key</option>
                <option value="Calculation error in solution">Calculation error in solution</option>
                <option value="Typo / Translation issue">Typo / Translation issue</option>
                <option value="Outdated syllabus">Outdated syllabus</option>
              </select>
            </div>
            <div class="field"><label>Details (optional)</label><textarea class="textarea" name="details" rows="3" placeholder="Explain the issue briefly..."></textarea></div>
            <button type="submit" class="btn btn-primary" style="width:100%;">Submit Report to Admin</button>
          </form>
        `, (close) => {
          document.getElementById('report-q-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            try {
              await Api.post('/questions/report', { question_id: qid, reason: fd.get('reason'), details: fd.get('details') });
              showToast('Report submitted for educator review!', 'success');
              close();
            } catch (err) { showToast(err.message, 'error'); }
          });
        });
      });
    });

    document.getElementById('pg-prev')?.addEventListener('click', () => { state.page--; loadQuestions(); });
    document.getElementById('pg-next')?.addEventListener('click', () => { state.page++; loadQuestions(); });
  };

  let timer;
  document.getElementById('pf-cat').addEventListener('change', (e) => { state.category_id = e.target.value; state.program_id = ''; state.subject_id = ''; state.chapter_id = ''; state.page = 1; loadQuestions(); });
  document.getElementById('pf-type').addEventListener('change', (e) => { state.question_type = e.target.value; state.page = 1; loadQuestions(); });
  document.getElementById('pf-diff').addEventListener('change', (e) => { state.difficulty = e.target.value; state.page = 1; loadQuestions(); });
  document.getElementById('pf-src').addEventListener('change', (e) => { state.source_type = e.target.value; state.page = 1; loadQuestions(); });
  document.getElementById('pf-q').addEventListener('input', (e) => { clearTimeout(timer); timer = setTimeout(() => { state.q = e.target.value; state.page = 1; loadQuestions(); }, 280); });

  const onLangChange = () => {
    const code = (State.lang === 'en' ? 'hi' : State.lang).toUpperCase();
    document.querySelectorAll('.btn-translate-q').forEach((b) => {
      const box = document.getElementById(`trans-${b.dataset.qid}`);
      if (!box || box.hidden) b.textContent = `🌐 Translate (${code})`;
    });
  };
  window.removeEventListener('smartedu:lang-changed', window.__smarteduPracLang || onLangChange);
  window.__smarteduPracLang = onLangChange;
  window.addEventListener('smartedu:lang-changed', onLangChange);

  await loadQuestions();
}

export async function renderPapersPage(root, query) {
  root.innerHTML = skeletonGrid(4);
  const initRes = await Api.get('/papers');
  const { categories, years } = initRes.data;

  let filters = { category_id: '', program_id: query.get('program_id') || '', year: '', paper_type: '', q: '' };

  root.innerHTML = `
    <div class="page-enter">
      <div class="section-head" style="margin-top:0;">
        <div>
          <h1 class="section-title" style="font-size:1.55rem;">Previous Year Question Papers – Last 10 Years</h1>
          <p class="section-sub">Filter by category, year, and paper type. Official PDFs, Memory-Based references, and Sample Practice sets are strictly separated.</p>
        </div>
      </div>

      <div class="panel" style="background:var(--primary-soft);border-color:var(--border-strong);margin-bottom:1.1rem;font-size:0.84rem;">
        <strong>🛡️ Transparency Notice:</strong> SmartEdu never labels generated questions as official historical papers. Official verified PDFs can be uploaded directly by administrators in <a href="/admin" style="font-weight:700;">Admin Panel → PYQ Papers</a>.
      </div>

      <div class="panel" style="margin-bottom:1.15rem;">
        <div class="form-grid">
          <div class="field" style="margin:0;"><label>Category</label><select class="select" id="ppf-cat"><option value="">All Categories</option>${categories.map((c) => `<option value="${c.id}">${esc(c.short_title)}</option>`).join('')}</select></div>
          <div class="field" style="margin:0;"><label>Year</label><select class="select" id="ppf-year"><option value="">All Years</option>${years.map((y) => `<option value="${y}">${y}</option>`).join('')}</select></div>
          <div class="field" style="margin:0;"><label>Paper Type</label>
            <select class="select" id="ppf-type">
              <option value="">All Types</option>
              <option value="official_verified">Official Verified</option>
              <option value="memory_based">Memory-Based Reference</option>
              <option value="sample_practice">Sample Practice</option>
            </select>
          </div>
          <div class="field" style="margin:0;"><label>Search Exam / Title</label><input class="input" id="ppf-q" placeholder="e.g., RRB NTPC, Class 10, SSC..." /></div>
        </div>
      </div>

      <div id="papers-grid"></div>
    </div>
  `;

  const loadPapers = async () => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => { if (v) params.set(k, v); });
    const res = await Api.get('/papers?' + params.toString());
    const papers = res.data.papers || [];
    const el = document.getElementById('papers-grid');
    if (!papers.length) {
      el.innerHTML = `<div class="panel"><p style="color:var(--text-muted);margin:0;">No papers match your filter.</p></div>`;
      return;
    }
    el.innerHTML = `<div class="card-grid">${papers.map((pp) => `
      <div class="course-card">
        <div>
          <div style="display:flex;gap:0.35rem;flex-wrap:wrap;margin-bottom:0.35rem;">
            ${sourceBadge(pp.paper_type)}
            <span class="badge badge-teal">${pp.year}</span>
          </div>
          <h3>${esc(pp.title)}</h3>
          <p style="margin-bottom:0.4rem;"><strong>${esc(pp.exam_name)}</strong> • ${pp.total_questions} Qs • ${pp.duration_minutes} mins</p>
          <small style="color:var(--text-muted);display:block;">${esc(pp.source_note || '')}</small>
        </div>
        <div class="course-meta" style="margin-top:0.5rem;">
          <span>${pp.download_count || 0} opens</span>
          <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
            <a href="/practice${pp.program_id ? `?program_id=${pp.program_id}` : ''}" data-link class="btn btn-primary btn-sm">Practice Online</a>
            <a href="/notes/pdf/paper/${pp.id}" target="_blank" rel="noopener" class="btn btn-gold btn-sm pp-dl" data-pid="${pp.id}">📥 PDF + Solutions</a>
          </div>
        </div>
      </div>
    `).join('')}</div>`;

    el.querySelectorAll('.pp-dl').forEach((a) => {
      a.addEventListener('click', () => Api.post(`/papers/${a.dataset.pid}/download`, {}).catch(() => {}));
    });
  };

  let t;
  document.getElementById('ppf-cat').addEventListener('change', (e) => { filters.category_id = e.target.value; loadPapers(); });
  document.getElementById('ppf-year').addEventListener('change', (e) => { filters.year = e.target.value; loadPapers(); });
  document.getElementById('ppf-type').addEventListener('change', (e) => { filters.paper_type = e.target.value; loadPapers(); });
  document.getElementById('ppf-q').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { filters.q = e.target.value; loadPapers(); }, 260); });
  await loadPapers();
}

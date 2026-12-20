/**
 * Category, Program/Course, Subject & Chapter Views
 */
import { Api, State, esc, sourceBadge, diffBadge, renderMarkdownLite, skeletonGrid, showToast } from './api.js';

export async function renderCategoryPage(root, slug) {
  root.innerHTML = skeletonGrid(6);
  const res = await Api.get(`/categories/${slug}`);
  const cat = res.data;

  // Group programs by sub_group
  const groups = {};
  (cat.programs || []).forEach((p) => {
    const g = p.sub_group || 'All Tracks';
    if (!groups[g]) groups[g] = [];
    groups[g].push(p);
  });

  root.innerHTML = `
    <div class="page-enter">
      <div class="breadcrumb"><a href="/" data-link>Home</a> / <span>${esc(cat.name)}</span></div>
      <div class="panel" style="background:${esc(cat.gradient_css || cat.theme_color)};color:#fff;margin-bottom:1.35rem;border:0;padding:1.75rem;">
        <span class="badge" style="background:rgba(255,255,255,0.22);color:#fff;">SmartEdu Pillar</span>
        <h1 style="color:#fff;margin:0.45rem 0 0.35rem;font-size:1.7rem;">${esc(cat.name)}</h1>
        <p style="color:rgba(255,255,255,0.92);max-width:760px;margin:0;">${esc(cat.description)}</p>
      </div>

      ${Object.entries(groups).map(([groupName, progs]) => `
        <div class="section-head">
          <div><h2 class="section-title">${esc(groupName)}</h2><p class="section-sub">${progs.length} structured courses/exams available</p></div>
        </div>
        <div class="card-grid">
          ${progs.map((p) => `
            <a href="/program/${esc(p.slug)}" data-link class="course-card">
              <div>
                <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                  <span class="badge badge-blue">${esc(p.level_badge || 'Course')}</span>
                  ${p.semesters_count > 0 ? `<span class="badge badge-purple">${p.semesters_count} Semesters</span>` : ''}
                </div>
                <h3>${esc(p.title)}</h3>
                <p>${esc(p.description)}</p>
              </div>
              <div class="course-meta">
                <span>${p.subject_count} Subjects • ${p.question_count} Qs</span>
                <strong style="color:${esc(cat.theme_color)};">Open →</strong>
              </div>
            </a>
          `).join('')}
        </div>
      `).join('')}

      ${cat.mock_tests?.length ? `
        <div class="section-head"><h2 class="section-title">Mock Tests for ${esc(cat.short_title)}</h2></div>
        <div class="card-grid">
          ${cat.mock_tests.map((m) => `
            <div class="course-card">
              <div>
                <span class="badge badge-gold">${esc(m.difficulty)}</span>
                <h3>${esc(m.title)}</h3>
                <p>${esc(m.description)}</p>
              </div>
              <div class="course-meta">
                <span>${m.question_count} Qs • ${m.duration_minutes} mins</span>
                <a href="/exam/${m.id}" data-link class="btn btn-primary btn-sm">Start Mock</a>
              </div>
            </div>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `;
}

export async function renderProgramPage(root, slug) {
  root.innerHTML = skeletonGrid(4);
  const res = await Api.get(`/programs/${slug}`);
  const p = res.data;

  // Detect streams or semesters
  const streams = [...new Set((p.subjects || []).map((s) => s.stream).filter(Boolean))];
  const semesters = [...new Set((p.subjects || []).map((s) => Number(s.semester)).filter((v) => v > 0))].sort((a, b) => a - b);

  let activeFilter = 'all';

  const drawSubjects = () => {
    const list = (p.subjects || []).filter((s) => {
      if (activeFilter === 'all') return true;
      if (streams.length) return s.stream === activeFilter;
      if (semesters.length) return String(s.semester) === activeFilter;
      return true;
    });
    const el = document.getElementById('program-subjects-grid');
    if (!el) return;
    if (!list.length) {
      el.innerHTML = `<div class="panel"><p style="color:var(--text-muted);margin:0;">No subjects added yet. Educators can add subjects inside the Admin Panel.</p></div>`;
      return;
    }

    const renderSubjectCard = (s) => `
      <a href="/subject/${s.id}" data-link class="course-card" style="border-top:4px solid ${esc(s.color || '#1D63ED')};">
        <div>
          <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
            ${s.stream ? `<span class="badge badge-green">${esc(s.stream)}</span>` : ''}
            ${s.semester > 0 ? `<span class="badge badge-purple">Semester ${s.semester}</span>` : ''}
          </div>
          <h3>${esc(s.name)}</h3>
          <p>${esc(s.description)}</p>
        </div>
        <div class="course-meta">
          <span>${s.chapter_count} Chapters • ${s.question_count} Qs</span>
          <strong style="color:${esc(s.color || '#1D63ED')};">Study →</strong>
        </div>
      </a>
    `;

    // When showing "All" on semester-based or stream-based programs, group clearly under headings
    if (activeFilter === 'all' && semesters.length > 0) {
      el.className = '';
      el.innerHTML = semesters.map((sem) => {
        const semItems = list.filter((s) => Number(s.semester) === sem);
        return `
          <div style="margin-bottom:1.45rem;">
            <div style="display:flex;align-items:center;gap:0.55rem;margin-bottom:0.75rem;">
              <span class="badge badge-purple" style="font-size:0.8rem;padding:0.3rem 0.78rem;">Semester ${sem}</span>
              <span style="font-size:0.82rem;color:var(--text-muted);font-weight:600;">${semItems.length} Subjects</span>
            </div>
            <div class="card-grid">${semItems.map(renderSubjectCard).join('')}</div>
          </div>
        `;
      }).join('');
      return;
    }

    if (activeFilter === 'all' && streams.length > 0) {
      el.className = '';
      el.innerHTML = streams.map((st) => {
        const stItems = list.filter((s) => s.stream === st);
        return `
          <div style="margin-bottom:1.45rem;">
            <div style="display:flex;align-items:center;gap:0.55rem;margin-bottom:0.75rem;">
              <span class="badge badge-green" style="font-size:0.8rem;padding:0.3rem 0.78rem;">${esc(st)} Stream</span>
              <span style="font-size:0.82rem;color:var(--text-muted);font-weight:600;">${stItems.length} Subjects</span>
            </div>
            <div class="card-grid">${stItems.map(renderSubjectCard).join('')}</div>
          </div>
        `;
      }).join('');
      return;
    }

    el.className = 'card-grid';
    el.innerHTML = list.map(renderSubjectCard).join('');
  };

  root.innerHTML = `
    <div class="page-enter">
      <div class="breadcrumb">
        <a href="/" data-link>Home</a> /
        <a href="/category/${esc(p.category_slug)}" data-link>${esc(p.category_name)}</a> /
        <span>${esc(p.title)}</span>
      </div>

      <div class="panel" style="margin-bottom:1.25rem;">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:1rem;">
          <div style="max-width:760px;">
            <div style="display:flex;gap:0.4rem;flex-wrap:wrap;margin-bottom:0.4rem;">
              <span class="badge badge-blue">${esc(p.level_badge || 'Course')}</span>
              ${p.duration_label ? `<span class="badge badge-teal">${esc(p.duration_label)}</span>` : ''}
              ${p.enrolled ? `<span class="badge badge-green">Enrolled • ${Math.round(p.progress_pct)}%</span>` : ''}
            </div>
            <h1 style="font-size:1.65rem;">${esc(p.title)}</h1>
            <p style="color:var(--text-secondary);">${esc(p.description)}</p>
          </div>
          <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
            <a href="/practice?program_id=${p.id}" data-link class="btn btn-primary btn-sm">Practice Questions</a>
            <a href="/papers?program_id=${p.id}" data-link class="btn btn-outline btn-sm">Previous Papers</a>
          </div>
        </div>

        <div class="card-grid" style="margin-top:1rem;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));">
          <div style="background:var(--bg);padding:0.85rem;border-radius:12px;"><strong style="font-size:0.78rem;color:var(--primary);display:block;margin-bottom:0.2rem;">SYLLABUS OVERVIEW</strong><small>${esc(p.syllabus_overview || 'Complete structured syllabus.')}</small></div>
          <div style="background:var(--bg);padding:0.85rem;border-radius:12px;"><strong style="font-size:0.78rem;color:var(--green);display:block;margin-bottom:0.2rem;">EXAM PATTERN</strong><small>${esc(p.exam_pattern || 'Theory + MCQs + Mock tests.')}</small></div>
          <div style="background:var(--bg);padding:0.85rem;border-radius:12px;"><strong style="font-size:0.78rem;color:var(--purple);display:block;margin-bottom:0.2rem;">ELIGIBILITY</strong><small>${esc(p.eligibility || 'Open to all learners.')}</small></div>
        </div>
      </div>

      <div class="section-head">
        <div>
          <h2 class="section-title">${streams.length ? 'Select Stream & Subjects' : semesters.length ? 'Semester-Wise Subjects' : 'Course Subjects'}</h2>
          <p class="section-sub">Open any subject to access chapters, notes, formulas, numericals, and practice tests.</p>
        </div>
      </div>

      ${(streams.length || semesters.length) ? `
        <div class="chip-bar" id="prog-filter-bar">
          <button type="button" class="chip active" data-f="all">All</button>
          ${streams.map((st) => `<button type="button" class="chip" data-f="${esc(st)}">${esc(st)}</button>`).join('')}
          ${semesters.map((sm) => `<button type="button" class="chip" data-f="${sm}">Semester ${sm}</button>`).join('')}
        </div>
      ` : ''}

      <div class="card-grid" id="program-subjects-grid"></div>

      ${p.mock_tests?.length ? `
        <div class="section-head"><h2 class="section-title">Mock Tests</h2></div>
        <div class="card-grid">
          ${p.mock_tests.map((m) => `
            <div class="course-card">
              <div><span class="badge badge-gold">${esc(m.difficulty)}</span><h3>${esc(m.title)}</h3><p>${esc(m.description)}</p></div>
              <div class="course-meta"><span>${m.question_count} Qs • ${m.duration_minutes} mins</span><a href="/exam/${m.id}" data-link class="btn btn-primary btn-sm">Start Test</a></div>
            </div>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `;

  drawSubjects();
  document.getElementById('prog-filter-bar')?.querySelectorAll('.chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.f;
      document.querySelectorAll('#prog-filter-bar .chip').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      drawSubjects();
    });
  });
}

function renderQaSection(shortQs, longQs, mcqQs, subjectId, chapterId = '') {
  const total = shortQs.length + longQs.length + mcqQs.length;
  if (!total) return '';
  const pQuery = chapterId ? `chapter_id=${chapterId}` : `subject_id=${subjectId}`;
  const cardDesc = (q, idx, label, cls) => `
    <div style="padding:0.9rem 0;border-bottom:1px solid var(--border);">
      <div style="display:flex;gap:0.4rem;flex-wrap:wrap;align-items:center;margin-bottom:0.35rem;">
        <span class="badge ${cls}">${esc(label)} #${idx + 1}</span>
        ${sourceBadge(q.source_type)}
        ${diffBadge(q.difficulty)}
      </div>
      <div style="font-weight:700;font-size:0.95rem;margin-bottom:0.45rem;">Q${idx + 1}. ${esc(q.question_text)}</div>
      <details style="background:var(--bg);border:1px solid var(--border);border-radius:11px;padding:0.65rem 0.9rem;" ${idx === 0 ? 'open' : ''}>
        <summary style="cursor:pointer;font-weight:700;font-size:0.83rem;color:var(--primary);">Model Answer (Click to show/hide)</summary>
        <div class="pre-text" style="margin-top:0.5rem;font-size:0.88rem;color:var(--text-secondary);line-height:1.65;">${renderMarkdownLite(q.explanation)}</div>
      </details>
    </div>
  `;

  return `
    <div class="section-head"><h2 class="section-title">Question &amp; Answer Bank (${total})</h2></div>
    <div class="panel">
      <div class="chip-bar qa-tab-bar" style="margin-bottom:0.75rem;">
        ${shortQs.length ? `<button type="button" class="chip active" data-qtab="short">Short Type • 2–3 Marks (${shortQs.length})</button>` : ''}
        ${longQs.length ? `<button type="button" class="chip ${!shortQs.length ? 'active' : ''}" data-qtab="long">Long Type • 6–10 Marks (${longQs.length})</button>` : ''}
        ${mcqQs.length ? `<button type="button" class="chip ${!shortQs.length && !longQs.length ? 'active' : ''}" data-qtab="mcq">MCQs • Objective (${mcqQs.length})</button>` : ''}
      </div>
      <div class="qa-pane" data-qpane="short" ${shortQs.length ? '' : 'hidden'}>
        ${shortQs.map((q, i) => cardDesc(q, i, 'Short Answer (2–3 Marks)', 'badge-green')).join('')}
      </div>
      <div class="qa-pane" data-qpane="long" ${!shortQs.length && longQs.length ? '' : 'hidden'}>
        ${longQs.map((q, i) => cardDesc(q, i, 'Long Answer (6–10 Marks)', 'badge-purple')).join('')}
      </div>
      <div class="qa-pane" data-qpane="mcq" ${!shortQs.length && !longQs.length && mcqQs.length ? '' : 'hidden'}>
        ${mcqQs.map((q, i) => `
          <div style="padding:0.85rem 0;border-bottom:1px solid var(--border);">
            <div style="display:flex;gap:0.4rem;margin-bottom:0.25rem;">${sourceBadge(q.source_type)} ${diffBadge(q.difficulty)}</div>
            <strong>Q${i + 1}. ${esc(q.question_text)}</strong>
            <div style="margin-top:0.4rem;"><a href="/practice?${pQuery}&amp;question_type=mcq" data-link class="btn btn-primary btn-sm">Solve MCQ with Explanation</a></div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function wireQaTabs(root) {
  root.querySelectorAll('.qa-tab-bar .chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.qtab;
      const panel = btn.closest('.panel');
      panel.querySelectorAll('.qa-tab-bar .chip').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      panel.querySelectorAll('.qa-pane').forEach((p) => { p.hidden = p.dataset.qpane !== target; });
    });
  });
}

export async function renderSubjectPage(root, subjectId) {
  root.innerHTML = skeletonGrid(4);
  const res = await Api.get(`/subjects/${subjectId}`);
  const s = res.data;

  root.innerHTML = `
    <div class="page-enter">
      <div class="breadcrumb">
        <a href="/" data-link>Home</a> /
        <a href="/category/${esc(s.category_slug)}" data-link>${esc(s.category_name)}</a> /
        <a href="/program/${esc(s.program_slug)}" data-link>${esc(s.program_short)}</a> /
        <span>${esc(s.name)}</span>
      </div>

      <div class="panel" style="border-inline-start:5px solid ${esc(s.color)};margin-bottom:1.25rem;">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:1rem;">
          <div>
            <div style="display:flex;gap:0.4rem;margin-bottom:0.35rem;">
              ${s.stream ? `<span class="badge badge-green">${esc(s.stream)}</span>` : ''}
              ${s.semester > 0 ? `<span class="badge badge-purple">Semester ${s.semester}</span>` : ''}
              <span class="badge badge-blue">${esc(s.program_title)}</span>
            </div>
            <h1>${esc(s.name)}</h1>
            <p style="color:var(--text-secondary);max-width:720px;margin:0;">${esc(s.description)}</p>
          </div>
          <div style="display:flex;gap:0.45rem;flex-wrap:wrap;align-self:flex-start;">
            <a href="/notes/pdf/subject/${s.id}" target="_blank" rel="noopener" class="btn btn-gold btn-sm">📥 Download Subject PDF</a>
            <a href="/practice?subject_id=${s.id}" data-link class="btn btn-primary btn-sm">Practice MCQs</a>
          </div>
        </div>
        ${s.syllabus_text ? `<div style="margin-top:0.85rem;padding:0.75rem 0.95rem;background:var(--bg);border-radius:10px;font-size:0.84rem;"><strong>Syllabus:</strong> ${esc(s.syllabus_text)}</div>` : ''}
      </div>

      <div class="panel" style="margin-bottom:1.1rem;background:linear-gradient(135deg,var(--primary-soft),var(--surface));border-color:var(--border-strong);">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.75rem;">
          <div>
            <strong style="font-size:0.9rem;color:var(--primary);display:block;">Choose Your Learning Track (2 Options Available)</strong>
            <small style="color:var(--text-secondary);">Switch anytime between Concept Theory and Exam Mastery Practice.</small>
          </div>
          <div class="chip-bar" style="margin:0;">
            <span class="badge badge-blue" style="padding:0.35rem 0.75rem;">📘 Option 1: NCERT / Core Theory</span>
            <span class="badge badge-purple" style="padding:0.35rem 0.75rem;">🎯 Option 2: Exam Mastery (Arihant-Style)</span>
          </div>
        </div>
      </div>

      <div class="section-head"><h2 class="section-title">Chapters &amp; Units (${s.chapters.length})</h2></div>
      ${s.chapters.length ? `
        <div class="card-grid">
          ${s.chapters.map((ch) => `
            <div class="course-card">
              <a href="/chapter/${ch.id}" data-link style="color:inherit;flex:1;">
                <div style="display:flex;justify-content:space-between;gap:0.4rem;">
                  <span class="badge badge-blue">Chapter ${ch.chapter_number}</span>
                  ${diffBadge(ch.difficulty)}
                </div>
                <h3>${esc(ch.title)}</h3>
                <p>${esc(ch.summary)}</p>
              </a>
              <div class="course-meta" style="margin-top:0.45rem;">
                <span>${ch.lesson_count} Lessons • ${ch.question_count} Qs</span>
                <div style="display:flex;gap:0.35rem;align-items:center;">
                  <a href="/notes/pdf/chapter/${ch.id}" target="_blank" rel="noopener" class="btn btn-outline btn-sm" style="padding:0.28rem 0.65rem;font-size:0.74rem;">PDF ↓</a>
                  <a href="/chapter/${ch.id}" data-link style="color:var(--primary);font-weight:700;font-size:0.8rem;">Open →</a>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      ` : `<div class="panel"><p style="color:var(--text-muted);margin:0;">Detailed chapters for <strong>${esc(s.name)}</strong> can be added anytime via the <a href="/admin">Admin Panel</a>. You can also explore related questions and AI tutor explanations right now!</p><div style="margin-top:0.75rem;display:flex;gap:0.5rem;"><a href="/ai" data-link class="btn btn-primary btn-sm">Ask AI Tutor about ${esc(s.name)}</a><a href="/practice" data-link class="btn btn-outline btn-sm">Browse Practice Bank</a></div></div>`}

      ${renderQaSection(s.short_questions || [], s.long_questions || [], s.mcq_questions || [], s.id)}
    </div>
  `;
  wireQaTabs(root);

  // Wire Option 1 (NCERT / Core Theory) vs Option 2 (Exam Mastery Arihant-Style) Track Switcher
  document.getElementById('study-track-bar')?.querySelectorAll('.chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.track;
      document.querySelectorAll('#study-track-bar .chip').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      root.querySelectorAll('[data-track-box]').forEach((box) => {
        box.hidden = mode !== 'all' && box.dataset.trackBox !== mode;
      });
      root.querySelectorAll('.lesson-track-item').forEach((item) => {
        item.hidden = mode !== 'all' && item.dataset.ltrack !== mode;
      });
    });
  });
}

export async function renderChapterPage(root, chapterId) {
  root.innerHTML = skeletonGrid(3);
  const res = await Api.get(`/chapters/${chapterId}`);
  const ch = res.data;

  root.innerHTML = `
    <div class="page-enter">
      <div class="breadcrumb">
        <a href="/" data-link>Home</a> /
        <a href="/program/${esc(ch.program_slug)}" data-link>${esc(ch.program_title)}</a> /
        <a href="/subject/${ch.subject_id}" data-link>${esc(ch.subject_name)}</a> /
        <span>Chapter ${ch.chapter_number}</span>
      </div>

      <div class="panel" style="margin-bottom:1.15rem;">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:1rem;">
          <div>
            <div style="display:flex;gap:0.4rem;flex-wrap:wrap;margin-bottom:0.4rem;">
              <span class="badge badge-blue">Chapter ${ch.chapter_number}</span>
              ${diffBadge(ch.difficulty)}
              <span class="badge badge-teal">~${ch.estimated_minutes} mins</span>
            </div>
            <h1>${esc(ch.title)}</h1>
            <p style="color:var(--text-secondary);max-width:780px;margin:0;">${esc(ch.summary)}</p>
          </div>
          <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
            <a href="/notes/pdf/chapter/${ch.id}" target="_blank" rel="noopener" class="btn btn-gold btn-sm">📥 Download PDF (With Solutions)</a>
            <button type="button" class="btn btn-outline btn-sm" id="btn-bookmark-chapter">${ch.bookmarked ? '★ Saved' : '☆ Bookmark Note'}</button>
            ${ch.pdf_url ? `<a href="${esc(ch.pdf_url)}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">Attached PDF ↓</a>` : ''}
          </div>
        </div>
      </div>

      <div class="panel" style="margin-bottom:1rem;padding:0.9rem 1.1rem;background:var(--primary-soft);border-color:var(--border-strong);">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.65rem;">
          <strong style="font-size:0.86rem;color:var(--primary);">Study Track Mode:</strong>
          <div class="chip-bar" id="study-track-bar" style="margin:0;">
            <button type="button" class="chip active" data-track="all">All (Theory + Mastery)</button>
            <button type="button" class="chip" data-track="track1">📘 Option 1: NCERT / Core Theory</button>
            <button type="button" class="chip" data-track="track2">🎯 Option 2: Exam Mastery (Arihant-Style)</button>
          </div>
        </div>
      </div>

      <div class="dash-split">
        <div style="display:flex;flex-direction:column;gap:1rem;">
          <!-- Detailed Study Notes (Option 1: Core Theory) -->
          <div class="panel" data-track-box="track1">
            <h3>📘 Option 1 — Detailed Concept Theory &amp; Explanation</h3>
            <div class="pre-text" style="color:var(--text-secondary);font-size:0.92rem;">${renderMarkdownLite(ch.detailed_notes || ch.summary)}</div>
          </div>

          <!-- Lessons (Option 1: NCERT/Core Theory & Option 2: Exam Mastery Arihant-Style) -->
          ${ch.lessons?.length ? `
            <div class="panel">
              <h3>Interactive Dual-Track Lessons (${ch.lessons.length})</h3>
              ${ch.lessons.map((l, idx) => {
                const isTrack2 = String(l.title || '').toLowerCase().includes('mastery') || String(l.title || '').toLowerCase().includes('arihant') || (ch.lessons.length >= 2 && idx >= 1 && l.content_type !== 'coding');
                return `
                <div class="lesson-track-item" data-ltrack="${isTrack2 ? 'track2' : 'track1'}" style="padding:0.95rem 0;border-bottom:1px solid var(--border);">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:0.6rem;flex-wrap:wrap;margin-bottom:0.45rem;">
                    <div style="display:flex;align-items:center;gap:0.4rem;flex-wrap:wrap;">
                      <span class="badge ${isTrack2 ? 'badge-purple' : 'badge-blue'}">${isTrack2 ? '🎯 Option 2 • Exam Mastery' : '📘 Option 1 • Core Theory'}</span>
                      <span class="badge badge-teal">${esc(l.content_type.toUpperCase())}</span>
                      <strong>${esc(l.title)}</strong>
                    </div>
                    <button type="button" class="btn btn-sm ${l.completed ? 'btn-success' : 'btn-outline'} lesson-complete-btn" data-lid="${l.id}">
                      ${l.completed ? '✓ Completed' : 'Mark Complete'}
                    </button>
                  </div>
                  <div class="pre-text" style="font-size:0.88rem;color:var(--text-secondary);">${renderMarkdownLite(l.content_body)}</div>
                  ${l.code_snippet ? `
                    <div style="margin-top:0.5rem;">
                      <span class="badge badge-orange">${esc((l.code_language || 'code').toUpperCase())}</span>
                      <pre class="code-block"><code>${esc(l.code_snippet)}</code></pre>
                    </div>
                  ` : ''}
                </div>`;
              }).join('')}
            </div>
          ` : ''}

          <!-- Chapter Short, Long & MCQ Question Bank -->
          ${(ch.short_questions?.length || ch.long_questions?.length || ch.mcq_questions?.length) ? renderQaSection(ch.short_questions || [], ch.long_questions || [], ch.mcq_questions || [], ch.subject_id, ch.id) : ''}
        </div>

        <aside style="display:flex;flex-direction:column;gap:1rem;">
          ${ch.formula_sheet ? `
            <div class="panel" style="border-top:4px solid var(--primary);">
              <h3>📐 Formula Sheet</h3>
              <div class="pre-text no-translate" dir="ltr" style="font-size:0.85rem;font-family:ui-monospace,Consolas,monospace;text-align:left;">${esc(ch.formula_sheet)}</div>
            </div>
          ` : ''}
          ${ch.key_definitions ? `
            <div class="panel" style="border-top:4px solid var(--green);">
              <h3>📘 Key Definitions</h3>
              <div class="pre-text" style="font-size:0.85rem;color:var(--text-secondary);">${esc(ch.key_definitions)}</div>
            </div>
          ` : ''}
          ${ch.important_questions ? `
            <div class="panel" style="border-top:4px solid var(--orange);">
              <h3>⭐ Important Exam Questions</h3>
              <div class="pre-text" style="font-size:0.84rem;color:var(--text-secondary);">${esc(ch.important_questions)}</div>
            </div>
          ` : ''}
          <div class="panel">
            <h3>Chapters in ${esc(ch.subject_name)}</h3>
            ${(ch.sibling_chapters || []).map((sc) => `
              <a href="/chapter/${sc.id}" data-link class="list-row" style="font-size:0.84rem;color:${sc.id === ch.id ? 'var(--primary)' : 'var(--text-secondary)'};font-weight:${sc.id === ch.id ? '700' : '500'};">
                <span>Ch ${sc.chapter_number}: ${esc(sc.title)}</span>
              </a>
            `).join('')}
          </div>
        </aside>
      </div>
    </div>
  `;

  document.getElementById('btn-bookmark-chapter')?.addEventListener('click', async (e) => {
    if (!State.user) return showToast('Please sign in to bookmark notes.', 'error');
    try {
      const r = await Api.post('/student/bookmarks/toggle', { item_type: 'chapter', item_id: ch.id });
      e.target.textContent = r.data.bookmarked ? '★ Saved' : '☆ Bookmark Note';
      showToast(r.data.bookmarked ? 'Chapter saved to bookmarks!' : 'Removed from bookmarks.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  root.querySelectorAll('.lesson-complete-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!State.user) return showToast('Sign in to save lesson progress.', 'error');
      const lid = Number(btn.dataset.lid);
      try {
        const r = await Api.post('/student/lessons/complete', { lesson_id: lid });
        btn.classList.toggle('btn-success', r.data.completed);
        btn.classList.toggle('btn-outline', !r.data.completed);
        btn.textContent = r.data.completed ? '✓ Completed' : 'Mark Complete';
        showToast(r.data.completed ? 'Lesson marked completed! Progress updated.' : 'Marked incomplete.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  wireQaTabs(root);

  // Wire Option 1 (NCERT / Core Theory) vs Option 2 (Exam Mastery Arihant-Style) Track Switcher
  document.getElementById('study-track-bar')?.querySelectorAll('.chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.track;
      document.querySelectorAll('#study-track-bar .chip').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      root.querySelectorAll('[data-track-box]').forEach((box) => {
        box.hidden = mode !== 'all' && box.dataset.trackBox !== mode;
      });
      root.querySelectorAll('.lesson-track-item').forEach((item) => {
        item.hidden = mode !== 'all' && item.dataset.ltrack !== mode;
      });
    });
  });
}

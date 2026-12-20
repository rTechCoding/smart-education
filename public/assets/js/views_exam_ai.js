/**
 * Online Mock Tests, Full-Screen CBT Exam Interface & Smart AI Learning Assistant
 */
import { Api, State, esc, sourceBadge, diffBadge, renderMarkdownLite, showToast, openModal, skeletonGrid } from './api.js';

let activeExamTimer = null;

export function cleanupExamTimer() {
  if (activeExamTimer) {
    clearInterval(activeExamTimer);
    activeExamTimer = null;
  }
}

export async function renderMockTestsPage(root) {
  root.innerHTML = skeletonGrid(4);
  const res = await Api.get('/mock-tests');
  const tests = res.data || [];

  root.innerHTML = `
    <div class="page-enter">
      <div class="section-head" style="margin-top:0;">
        <div>
          <h1 class="section-title" style="font-size:1.55rem;">Online Mock Tests &amp; Exam Center</h1>
          <p class="section-sub">Timed CBT examination interface with Question Palette, Mark for Review, auto-save, negative marking &amp; instant topic analytics.</p>
        </div>
      </div>
      <div class="card-grid">
        ${tests.map((m) => `
          <div class="course-card">
            <div>
              <div style="display:flex;gap:0.4rem;flex-wrap:wrap;margin-bottom:0.35rem;">
                ${m.is_daily_quiz ? '<span class="badge badge-gold">Daily Quiz</span>' : ''}
                ${diffBadge(m.difficulty)}
                ${m.category_name ? `<span class="badge badge-blue">${esc(m.category_name)}</span>` : ''}
              </div>
              <h3>${esc(m.title)}</h3>
              <p>${esc(m.description)}</p>
              <div style="margin-top:0.65rem;font-size:0.78rem;color:var(--text-muted);display:flex;flex-wrap:wrap;gap:0.6rem;">
                <span>📝 ${m.question_count} Questions</span>
                <span>⏱ ${m.duration_minutes} mins</span>
                <span>+${m.marks_per_question} / -${m.negative_marking}</span>
              </div>
            </div>
            <div class="course-meta" style="margin-top:0.6rem;">
              <span>${m.attempt_count || 0} completed attempts</span>
              <a href="/exam/${m.id}" data-link class="btn btn-primary btn-sm">Launch Exam →</a>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

export async function renderExamRunner(root, mockTestId) {
  cleanupExamTimer();
  root.innerHTML = skeletonGrid(2);
  const res = await Api.post(`/mock-tests/${mockTestId}/start`, {});
  const { attempt_id: attemptId, test, questions } = res.data;

  if (!questions.length) {
    root.innerHTML = `<div class="panel"><h3>No questions attached to this mock test yet.</h3><a href="/mock-tests" data-link class="btn btn-primary btn-sm">Back to Mock Tests</a></div>`;
    return;
  }

  let currentIdx = 0;
  let answers = {};
  let marked = new Set();
  let remaining = Math.max(60, Number(test.duration_minutes) * 60);
  const startTime = Date.now();

  const fmtTime = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const renderResult = (resData) => {
    cleanupExamTimer();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    const pct = resData.total_marks > 0 ? Math.max(0, Math.round((resData.marks_obtained / resData.total_marks) * 100)) : 0;

    root.innerHTML = `
      <div class="page-enter">
        <div class="panel" style="margin-bottom:1.25rem;text-align:center;background:linear-gradient(135deg,var(--primary-soft),var(--surface));">
          <span class="badge badge-green">Examination Submitted</span>
          <h1 style="margin:0.4rem 0 0.25rem;">${esc(test.title)} — Score Report</h1>
          <p style="color:var(--text-secondary);">Time taken: <strong>${fmtTime(resData.time_taken_seconds)}</strong></p>

          <div class="kpi-grid" style="margin-top:1.15rem;text-align:start;">
            <div class="kpi-card"><div class="kpi-icon" style="background:var(--primary);">🎯</div><div><div class="kpi-val">${resData.marks_obtained} / ${resData.total_marks}</div><div class="kpi-lbl">Marks Obtained (${pct}%)</div></div></div>
            <div class="kpi-card"><div class="kpi-icon" style="background:var(--green);">✅</div><div><div class="kpi-val">${resData.correct_count}</div><div class="kpi-lbl">Correct Answers</div></div></div>
            <div class="kpi-card"><div class="kpi-icon" style="background:var(--danger);">❌</div><div><div class="kpi-val">${resData.incorrect_count}</div><div class="kpi-lbl">Incorrect Answers</div></div></div>
            <div class="kpi-card"><div class="kpi-icon" style="background:var(--purple);">📊</div><div><div class="kpi-val">${resData.accuracy_pct}%</div><div class="kpi-lbl">Accuracy (${resData.unattempted_count} skipped)</div></div></div>
          </div>

          <div style="margin-top:0.8rem;font-size:0.84rem;color:var(--text-secondary);">
            ${resData.rank !== null
              ? `<strong>Rank: #${resData.rank}</strong> out of ${resData.peer_attempts_count} real submitted attempts • <strong>Percentile: ${resData.percentile}%</strong>`
              : `Rank &amp; percentile are shown only when real comparison data exists (${resData.peer_attempts_count} attempt recorded so far).`}
          </div>
          <div style="margin-top:1rem;display:flex;justify-content:center;gap:0.6rem;flex-wrap:wrap;">
            <a href="/mock-tests" data-link class="btn btn-primary btn-sm">More Mock Tests</a>
            <a href="/my-learning" data-link class="btn btn-outline btn-sm">View Progress Dashboard</a>
          </div>
        </div>

        <div class="panel" style="margin-bottom:1.25rem;">
          <h3>Topic-Wise Performance</h3>
          <div style="display:grid;gap:0.65rem;margin-top:0.75rem;">
            ${resData.topic_breakdown.map((t) => {
              const tPct = t.total ? Math.round((t.correct / t.total) * 100) : 0;
              return `
                <div>
                  <div class="course-meta" style="margin-bottom:0.25rem;"><strong>${esc(t.topic)}</strong><span>${t.correct}/${t.total} correct (${tPct}%)</span></div>
                  <div class="progress-track"><div class="progress-fill" style="width:${tPct}%;background:${tPct >= 60 ? 'var(--green)' : 'var(--orange)'};"></div></div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <h2 class="section-title" style="margin-bottom:0.8rem;">Complete Answer Explanations</h2>
        ${resData.questions.map((q, idx) => `
          <div class="q-card" style="border-inline-start:4px solid ${q.status === 'correct' ? 'var(--green)' : q.status === 'incorrect' ? 'var(--danger)' : 'var(--border-strong)'};">
            <div class="q-header">
              <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                <span class="badge badge-blue">Q${idx + 1}</span>
                <span class="badge ${q.status === 'correct' ? 'badge-green' : q.status === 'incorrect' ? 'badge-red' : 'badge-gold'}">${esc(q.status.toUpperCase())}</span>
                ${sourceBadge(q.source_type)}
              </div>
              <small style="color:var(--text-muted);">Your Answer: <strong>${esc(q.selected_option || '—')}</strong> • Correct: <strong style="color:var(--green);">${esc(q.correct_option)}</strong></small>
            </div>
            <div class="q-text">${esc(q.question_text)}</div>
            <div class="q-solution ${q.status === 'correct' ? 'ok' : 'bad'}" style="margin-top:0.5rem;">
              <p style="margin:0 0 0.35rem;">${esc(q.explanation)}</p>
              ${q.step_by_step_solution ? `<div class="pre-text" style="font-size:0.82rem;color:var(--text-secondary);"><strong>Steps:</strong> ${esc(q.step_by_step_solution)}</div>` : ''}
              ${q.shortcut_trick ? `<div style="font-size:0.82rem;margin-top:0.3rem;"><strong>Trick:</strong> ${esc(q.shortcut_trick)}</div>` : ''}
            </div>
          </div>
        `).join('')}
      </div>
    `;
  };

  const submitExam = async (auto = false) => {
    cleanupExamTimer();
    const elapsed = Math.max(1, Math.round((Date.now() - startTime) / 1000));
    try {
      const r = await Api.post(`/attempts/${attemptId}/submit`, { answers, time_taken_seconds: elapsed });
      if (auto) showToast('Time is up! Your test was submitted automatically.', 'info');
      renderResult(r.data);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const drawExam = () => {
    const q = questions[currentIdx];
    const qid = String(q.id);
    const chosen = answers[qid] || '';

    root.innerHTML = `
      <div class="page-enter">
        <div class="exam-topbar">
          <div>
            <strong style="font-size:1.02rem;display:block;">${esc(test.title)}</strong>
            <small style="color:var(--text-muted);">+${test.marks_per_question} correct • -${test.negative_marking} negative • Auto-save active</small>
          </div>
          <div style="display:flex;align-items:center;gap:0.55rem;flex-wrap:wrap;">
            <span class="exam-timer ${remaining <= 60 ? 'urgent' : ''}" id="live-exam-timer">⏱ ${fmtTime(remaining)}</span>
            <button type="button" class="btn btn-outline btn-sm" id="btn-fullscreen">⛶ Fullscreen</button>
            <button type="button" class="btn btn-success btn-sm" id="btn-submit-exam">Submit Exam</button>
          </div>
        </div>

        <div class="exam-layout">
          <div class="q-card" style="margin:0;">
            <div class="q-header">
              <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                <span class="badge badge-blue">Question ${currentIdx + 1} of ${questions.length}</span>
                ${sourceBadge(q.source_type)} ${diffBadge(q.difficulty)}
              </div>
              <button type="button" class="btn btn-sm ${marked.has(qid) ? 'btn-primary' : 'btn-outline'}" id="btn-mark-review">
                ${marked.has(qid) ? '⚑ Marked for Review' : '⚐ Mark for Review'}
              </button>
            </div>
            <div class="q-text" style="font-size:1.1rem;">${esc(q.question_text)}</div>
            <div class="q-options">
              ${['A', 'B', 'C', 'D'].map((k) => `
                <button type="button" class="q-opt exam-opt ${chosen === k ? 'selected' : ''}" data-opt="${k}">
                  <span class="opt-key">${k}</span>
                  <span>${esc(q['option_' + k.toLowerCase()])}</span>
                </button>
              `).join('')}
            </div>
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:0.5rem;margin-top:1.25rem;">
              <div style="display:flex;gap:0.45rem;">
                <button type="button" class="btn btn-outline btn-sm" id="btn-prev-q" ${currentIdx === 0 ? 'disabled' : ''}>← Previous</button>
                <button type="button" class="btn btn-ghost btn-sm" id="btn-clear-q">Clear</button>
              </div>
              <button type="button" class="btn btn-primary btn-sm" id="btn-next-q">${currentIdx === questions.length - 1 ? 'Review & Submit' : 'Save & Next →'}</button>
            </div>
          </div>

          <aside class="panel">
            <h4 style="margin-bottom:0.35rem;">Question Palette</h4>
            <div class="palette-grid">
              ${questions.map((qq, idx) => {
                const k = String(qq.id);
                const isAns = Boolean(answers[k]);
                const isM = marked.has(k);
                const cls = isAns && isM ? 'answered-marked' : isAns ? 'answered' : isM ? 'marked' : '';
                return `<button type="button" class="pal-btn ${cls} ${idx === currentIdx ? 'current' : ''}" data-idx="${idx}">${idx + 1}</button>`;
              }).join('')}
            </div>
            <div style="font-size:0.74rem;color:var(--text-muted);display:grid;gap:0.3rem;margin-top:0.5rem;">
              <div><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--green);margin-inline-end:6px;"></span>Answered (${Object.keys(answers).filter((k) => answers[k]).length})</div>
              <div><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--purple);margin-inline-end:6px;"></span>Marked for Review (${marked.size})</div>
              <div><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--bg);border:1px solid var(--border-strong);margin-inline-end:6px;"></span>Unanswered (${questions.length - Object.keys(answers).filter((k) => answers[k]).length})</div>
            </div>
          </aside>
        </div>
      </div>
    `;

    root.querySelectorAll('.exam-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        answers[qid] = btn.dataset.opt;
        Api.post(`/attempts/${attemptId}/save`, { answers }).catch(() => {});
        drawExam();
      });
    });
    document.getElementById('btn-clear-q')?.addEventListener('click', () => { delete answers[qid]; drawExam(); });
    document.getElementById('btn-mark-review')?.addEventListener('click', () => {
      marked.has(qid) ? marked.delete(qid) : marked.add(qid);
      drawExam();
    });
    document.getElementById('btn-prev-q')?.addEventListener('click', () => { if (currentIdx > 0) { currentIdx--; drawExam(); } });
    document.getElementById('btn-next-q')?.addEventListener('click', () => {
      if (currentIdx < questions.length - 1) { currentIdx++; drawExam(); }
      else confirmSubmit();
    });
    root.querySelectorAll('.pal-btn').forEach((b) => {
      b.addEventListener('click', () => { currentIdx = Number(b.dataset.idx); drawExam(); });
    });
    document.getElementById('btn-fullscreen')?.addEventListener('click', () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    });
    document.getElementById('btn-submit-exam')?.addEventListener('click', confirmSubmit);
  };

  const confirmSubmit = () => {
    const ansCount = Object.keys(answers).filter((k) => answers[k]).length;
    openModal('Submit Examination?', `
      <p style="color:var(--text-secondary);">You have answered <strong>${ansCount} of ${questions.length}</strong> questions (${marked.size} marked for review). Are you sure you want to submit?</p>
      <div style="display:flex;gap:0.6rem;justify-content:flex-end;margin-top:1rem;">
        <button type="button" class="btn btn-outline btn-sm" id="cancel-sub">Keep Reviewing</button>
        <button type="button" class="btn btn-success btn-sm" id="confirm-sub">Yes, Submit Now</button>
      </div>
    `, (close) => {
      document.getElementById('cancel-sub').addEventListener('click', close);
      document.getElementById('confirm-sub').addEventListener('click', () => { close(); submitExam(false); });
    });
  };

  drawExam();
  activeExamTimer = setInterval(() => {
    remaining--;
    const tEl = document.getElementById('live-exam-timer');
    if (tEl) {
      tEl.textContent = `⏱ ${fmtTime(Math.max(0, remaining))}`;
      if (remaining <= 60) tEl.classList.add('urgent');
    }
    if (remaining <= 0) submitExam(true);
  }, 1000);
}

export async function renderAiAssistantPage(root) {
  const histRes = await Api.get('/ai/history').catch(() => ({ data: [] }));
  const history = histRes.data || [];

  root.innerHTML = `
    <div class="page-enter">
      <div class="ai-shell">
        <div class="ai-head">
          <div>
            <h2 style="margin:0;font-size:1.15rem;">✨ SmartEdu AI Learning Assistant</h2>
            <small style="color:var(--text-muted);">Step-by-step explanations, numerical solver, revision notes, quizzes &amp; 11-language help</small>
          </div>
          <span class="badge badge-purple">AI-Generated • Verify for Accuracy</span>
        </div>

        <div class="ai-messages" id="ai-messages">
          <div class="ai-msg assistant">
            <div>${renderMarkdownLite("### Hello! I'm your SmartEdu AI Tutor.\nAsk me any concept, numerical problem, formula shortcut, or request a practice quiz! Try the quick prompts below:")}</div>
            <div style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-top:0.65rem;">
              <button type="button" class="chip ai-prompt-chip">Explain Newton's Second Law</button>
              <button type="button" class="chip ai-prompt-chip">Ohm's Law numerical</button>
              <button type="button" class="chip ai-prompt-chip">Percentage shortcut tricks</button>
              <button type="button" class="chip ai-prompt-chip">Train formulas for RRB</button>
              <button type="button" class="chip ai-prompt-chip">SQL WHERE vs HAVING</button>
              <button type="button" class="chip ai-prompt-chip">Generate a practice quiz</button>
              <button type="button" class="chip ai-prompt-chip">Solve (25 * 4) + 120 / 6</button>
            </div>
          </div>
          ${history.map((m) => `
            <div class="ai-msg ${m.role}">
              <div>${m.role === 'assistant' ? renderMarkdownLite(m.message) : esc(m.message)}</div>
              ${m.role === 'assistant' && m.source_label ? `<div class="ai-msg-meta">🤖 ${esc(m.source_label)}</div>` : ''}
            </div>
          `).join('')}
        </div>

        <form class="ai-composer" id="ai-form">
          <input type="text" id="ai-input" placeholder="Ask any educational question, solve a problem, or request a quiz..." autocomplete="off" required />
          <button type="submit" class="btn btn-primary" id="ai-send-btn">Send →</button>
        </form>
      </div>
    </div>
  `;

  const msgs = document.getElementById('ai-messages');
  msgs.scrollTop = msgs.scrollHeight;

  const sendPrompt = async (text) => {
    const clean = text.trim();
    if (!clean) return;
    const input = document.getElementById('ai-input');
    input.value = '';
    msgs.insertAdjacentHTML('beforeend', `<div class="ai-msg user">${esc(clean)}</div>`);
    const typingId = 'ai-typing-' + Date.now();
    msgs.insertAdjacentHTML('beforeend', `<div class="ai-msg assistant" id="${typingId}"><em>Thinking...</em></div>`);
    msgs.scrollTop = msgs.scrollHeight;

    try {
      const r = await Api.post('/ai/ask', { prompt: clean, lang: State.lang, mode: clean.toLowerCase().includes('quiz') ? 'quiz' : 'general' });
      const node = document.getElementById(typingId);
      if (node) {
        node.innerHTML = `<div>${renderMarkdownLite(r.data.reply)}</div><div class="ai-msg-meta">🤖 ${esc(r.data.source_label)}</div>`;
      }
      msgs.scrollTop = msgs.scrollHeight;
    } catch (err) {
      document.getElementById(typingId)?.remove();
      showToast(err.message, 'error');
    }
  };

  document.getElementById('ai-form').addEventListener('submit', (e) => {
    e.preventDefault();
    sendPrompt(document.getElementById('ai-input').value);
  });
  root.querySelectorAll('.ai-prompt-chip').forEach((chip) => {
    chip.addEventListener('click', () => sendPrompt(chip.textContent));
  });
}

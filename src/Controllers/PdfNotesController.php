<?php
declare(strict_types=1);

namespace SmartEdu\Controllers;

use SmartEdu\Core\Database;

class PdfNotesController
{
    public static function handle(string $uri): void
    {
        if (preg_match('#^/notes/pdf/chapter/(\d+)$#', $uri, $m)) {
            self::renderChapterPdf((int) $m[1]);
            return;
        }
        if (preg_match('#^/notes/pdf/subject/(\d+)$#', $uri, $m)) {
            self::renderSubjectPdf((int) $m[1]);
            return;
        }
        if (preg_match('#^/notes/pdf/paper/(\d+)$#', $uri, $m)) {
            self::renderPaperPdf((int) $m[1]);
            return;
        }

        http_response_code(404);
        echo 'Notes PDF not found.';
        exit;
    }

    private static function e(mixed $val): string
    {
        return htmlspecialchars((string) ($val ?? ''), ENT_QUOTES, 'UTF-8');
    }

    private static function renderRich(string $text): string
    {
        $s = self::e($text);
        $s = preg_replace('/\*\*([^*]+)\*\*/', '<strong>$1</strong>', $s) ?? $s;
        $s = preg_replace('/`([^`]+)`/', '<code class="inline-code">$1</code>', $s) ?? $s;
        return nl2br($s, false);
    }

    private static function safeFilename(string $title): string
    {
        $clean = preg_replace('/[^a-zA-Z0-9]+/', '_', $title) ?? 'SmartEdu_Notes';
        return trim($clean, '_') . '_SmartEdu_Solutions';
    }

    private static function renderChapterPdf(int $chapterId): void
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'SELECT ch.*, s.id AS subject_id, s.name AS subject_name, s.semester, s.stream,
                    p.title AS program_title, p.slug AS program_slug, c.name AS category_name
             FROM chapters ch
             JOIN subjects s ON s.id = ch.subject_id
             JOIN programs p ON p.id = s.program_id
             JOIN categories c ON c.id = p.category_id
             WHERE ch.id = ? LIMIT 1'
        );
        $stmt->execute([$chapterId]);
        $ch = $stmt->fetch();
        if (!$ch) {
            http_response_code(404);
            exit('Chapter not found.');
        }

        $lStmt = $pdo->prepare('SELECT * FROM lessons WHERE chapter_id = ? ORDER BY lesson_number ASC, id ASC');
        $lStmt->execute([$chapterId]);
        $ch['lessons'] = $lStmt->fetchAll();

        $qStmt = $pdo->prepare("SELECT * FROM questions WHERE chapter_id = ? AND ai_review_status = 'approved' ORDER BY question_type ASC, id ASC");
        $qStmt->execute([$chapterId]);
        $qs = $qStmt->fetchAll();

        $meta = [
            'filename' => self::safeFilename($ch['subject_name'] . '_Ch' . $ch['chapter_number'] . '_' . $ch['title']),
            'doc_title' => $ch['title'],
            'subtitle' => $ch['subject_name'] . ($ch['semester'] > 0 ? ' • Semester ' . $ch['semester'] : ($ch['stream'] ? ' • ' . $ch['stream'] . ' Stream' : '')),
            'crumb' => $ch['category_name'] . ' › ' . $ch['program_title'] . ' › ' . $ch['subject_name'],
            'back_url' => '/chapter/' . $chapterId,
            'badge' => 'Chapter ' . $ch['chapter_number'] . ' Complete Notes & Solutions',
        ];

        self::outputHtml($meta, [$ch], $qs, '');
    }

    private static function renderSubjectPdf(int $subjectId): void
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'SELECT s.*, p.title AS program_title, p.slug AS program_slug, c.name AS category_name
             FROM subjects s
             JOIN programs p ON p.id = s.program_id
             JOIN categories c ON c.id = p.category_id
             WHERE s.id = ? LIMIT 1'
        );
        $stmt->execute([$subjectId]);
        $subj = $stmt->fetch();
        if (!$subj) {
            http_response_code(404);
            exit('Subject not found.');
        }

        $cStmt = $pdo->prepare('SELECT * FROM chapters WHERE subject_id = ? ORDER BY chapter_number ASC, id ASC');
        $cStmt->execute([$subjectId]);
        $chapters = $cStmt->fetchAll();

        $lStmt = $pdo->prepare('SELECT * FROM lessons WHERE chapter_id = ? ORDER BY lesson_number ASC, id ASC');
        foreach ($chapters as &$c) {
            $lStmt->execute([(int) $c['id']]);
            $c['lessons'] = $lStmt->fetchAll();
        }
        unset($c);

        $qStmt = $pdo->prepare("SELECT * FROM questions WHERE subject_id = ? AND ai_review_status = 'approved' ORDER BY question_type ASC, id ASC");
        $qStmt->execute([$subjectId]);
        $qs = $qStmt->fetchAll();

        $meta = [
            'filename' => self::safeFilename($subj['program_title'] . '_' . $subj['name']),
            'doc_title' => $subj['name'] . ' — Full Study Notes & Solutions',
            'subtitle' => $subj['program_title'] . ($subj['semester'] > 0 ? ' • Semester ' . $subj['semester'] : ($subj['stream'] ? ' • ' . $subj['stream'] . ' Stream' : '')),
            'crumb' => $subj['category_name'] . ' › ' . $subj['program_title'],
            'back_url' => '/subject/' . $subjectId,
            'badge' => count($chapters) . ' Units • ' . count($qs) . ' Solved Questions',
        ];

        self::outputHtml($meta, $chapters, $qs, (string) ($subj['syllabus_text'] ?? ''));
    }

    private static function renderPaperPdf(int $paperId): void
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'SELECT pp.*, c.name AS category_name, p.title AS program_title, s.name AS subject_name
             FROM previous_papers pp
             LEFT JOIN categories c ON c.id = pp.category_id
             LEFT JOIN programs p ON p.id = pp.program_id
             LEFT JOIN subjects s ON s.id = pp.subject_id
             WHERE pp.id = ? LIMIT 1'
        );
        $stmt->execute([$paperId]);
        $pp = $stmt->fetch();
        if (!$pp) {
            http_response_code(404);
            exit('Paper not found.');
        }

        // Increment download count
        $pdo->prepare('UPDATE previous_papers SET download_count = download_count + 1 WHERE id = ?')->execute([$paperId]);

        // If an actual uploaded PDF exists on disk, redirect straight to it
        if (!empty($pp['pdf_url']) && str_starts_with((string) $pp['pdf_url'], '/uploads/')) {
            header('Location: ' . $pp['pdf_url']);
            exit;
        }

        // Otherwise build a clean solved study booklet from matching subject/program questions
        $qs = [];
        if (!empty($pp['subject_id'])) {
            $qStmt = $pdo->prepare("SELECT * FROM questions WHERE subject_id = ? AND ai_review_status = 'approved' ORDER BY question_type ASC, id ASC LIMIT 25");
            $qStmt->execute([(int) $pp['subject_id']]);
            $qs = $qStmt->fetchAll();
        }
        if (!$qs && !empty($pp['program_id'])) {
            $qStmt = $pdo->prepare("SELECT * FROM questions WHERE program_id = ? AND ai_review_status = 'approved' ORDER BY question_type ASC, id ASC LIMIT 25");
            $qStmt->execute([(int) $pp['program_id']]);
            $qs = $qStmt->fetchAll();
        }

        $typeLabel = match ($pp['paper_type']) {
            'official_verified' => 'Official Verified PYQ',
            'memory_based' => 'Memory-Based Reference',
            default => 'Sample Practice Paper',
        };

        $meta = [
            'filename' => self::safeFilename($pp['exam_name'] . '_' . $pp['year']),
            'doc_title' => $pp['title'],
            'subtitle' => $pp['exam_name'] . ' • Year ' . $pp['year'] . ' • ' . $pp['duration_minutes'] . ' mins',
            'crumb' => ($pp['category_name'] ?: 'PYQ Library') . ' › ' . $typeLabel,
            'back_url' => '/papers',
            'badge' => $typeLabel . ' • With Solutions',
            'source_note' => (string) ($pp['source_note'] ?? ''),
        ];

        self::outputHtml($meta, [], $qs, '');
    }

    private static function outputHtml(array $meta, array $chapters, array $allQs, string $syllabus): void
    {
        $shortQs = array_values(array_filter($allQs, fn($q) => $q['question_type'] === 'descriptive' && str_contains(strtolower((string) $q['shortcut_trick']), 'short')));
        $longQs = array_values(array_filter($allQs, fn($q) => $q['question_type'] === 'descriptive' && str_contains(strtolower((string) $q['shortcut_trick']), 'long')));
        $mcqQs = array_values(array_filter($allQs, fn($q) => $q['question_type'] !== 'descriptive'));
        $otherDesc = array_values(array_filter($allQs, fn($q) => $q['question_type'] === 'descriptive' && !str_contains(strtolower((string) $q['shortcut_trick']), 'short') && !str_contains(strtolower((string) $q['shortcut_trick']), 'long')));
        $longQs = array_merge($longQs, $otherDesc);

        header('Content-Type: text/html; charset=utf-8');
        ?><!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title><?= self::e($meta['filename']) ?></title>
  <style>
    @page { size: A4; margin: 14mm 14mm 16mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: 'Segoe UI', 'Noto Sans', 'Noto Sans Devanagari', Arial, sans-serif;
      color: #0f172a;
      background: #e9eff8;
      line-height: 1.55;
      font-size: 13.5px;
    }
    .toolbar {
      position: sticky; top: 0; z-index: 50;
      background: #0b1f4d; color: #fff;
      padding: 10px 18px;
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;
      box-shadow: 0 4px 16px rgba(0,0,0,0.2);
    }
    .toolbar-left { display: flex; align-items: center; gap: 10px; font-size: 13px; }
    .toolbar-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .tbtn {
      border: 1px solid rgba(255,255,255,0.28); background: rgba(255,255,255,0.12); color: #fff;
      padding: 7px 14px; border-radius: 999px; font-weight: 700; font-size: 12.5px;
      cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 6px;
    }
    .tbtn:hover { background: rgba(255,255,255,0.22); }
    .tbtn-gold { background: #ffb800; color: #0b1f4d; border-color: #ffb800; }
    .tbtn-gold:hover { background: #ffca38; }
    .toggle-sol { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; cursor: pointer; }

    .sheet {
      max-width: 210mm;
      margin: 20px auto 36px;
      background: #fff;
      padding: 18mm 16mm;
      border-radius: 8px;
      box-shadow: 0 10px 30px rgba(11, 31, 77, 0.14);
    }
    .pdf-header {
      border-bottom: 3px solid #1d63ed;
      padding-bottom: 12px;
      margin-bottom: 16px;
      display: flex; justify-content: space-between; align-items: flex-start; gap: 14px;
    }
    .brand { font-size: 20px; font-weight: 800; color: #0b1f4d; letter-spacing: -0.02em; }
    .brand span { color: #1d63ed; }
    .brand-tag { font-size: 10.5px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; }
    .crumb { font-size: 11px; color: #475569; margin-bottom: 4px; font-weight: 600; }
    h1 { font-size: 20px; margin: 2px 0 4px; color: #0b1f4d; line-height: 1.25; }
    .sub { font-size: 12.5px; color: #334155; font-weight: 600; }
    .badge {
      display: inline-block; font-size: 10.5px; font-weight: 700;
      padding: 3px 9px; border-radius: 999px;
      background: #e8f0ff; color: #1d63ed; white-space: nowrap;
    }
    .badge-green { background: #e7f8f0; color: #0b8a56; }
    .badge-purple { background: #f1ecfd; color: #6a38d4; }
    .badge-amber { background: #fff4db; color: #9a5700; }

    .notice {
      background: #f8fafc; border: 1px solid #cbd5e1; border-left: 4px solid #1d63ed;
      padding: 8px 12px; border-radius: 6px; font-size: 11.5px; color: #334155; margin-bottom: 16px;
    }
    h2.sec {
      font-size: 14.5px; color: #0b1f4d; margin: 20px 0 10px;
      padding: 6px 10px; background: #eff6ff; border-left: 4px solid #1d63ed;
      border-radius: 4px; page-break-after: avoid;
    }
    .unit-box {
      border: 1px solid #dbe4f3; border-radius: 8px; padding: 12px 14px; margin-bottom: 14px;
      page-break-inside: avoid;
    }
    .unit-title { font-size: 14.5px; font-weight: 800; color: #0b1f4d; margin: 0 0 6px; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 8px; }
    .mini-box {
      background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 10px; font-size: 12px;
    }
    .mini-box strong.lbl {
      display: block; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.04em;
      color: #1d63ed; margin-bottom: 3px;
    }
    pre.code {
      background: #0f172a; color: #f1f5f9; padding: 9px 11px; border-radius: 6px;
      font-family: Consolas, monospace; font-size: 11px; overflow-x: auto; white-space: pre-wrap; margin: 6px 0;
    }
    code.inline-code { background: #e8f0ff; color: #0b1f4d; padding: 1px 4px; border-radius: 4px; font-family: Consolas, monospace; font-size: 11.5px; }

    .q-item {
      border: 1px solid #dbe4f3; border-radius: 7px; padding: 10px 12px; margin-bottom: 10px;
      page-break-inside: avoid;
    }
    .q-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 4px; }
    .q-text { font-weight: 700; color: #0f172a; font-size: 13px; margin-bottom: 6px; }
    .opts { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 12px; font-size: 12px; margin-bottom: 6px; }
    .opt { padding: 3px 6px; border-radius: 4px; border: 1px solid #e2e8f0; }
    .sol-block {
      margin-top: 6px; padding: 8px 10px; background: #f0fdf4; border-left: 3px solid #0b8a56;
      border-radius: 4px; font-size: 12px; color: #1e293b;
    }
    body.hide-solutions .sol-block { display: none !important; }
    .opt.is-correct { background: #dcfce7; border-color: #16a34a; font-weight: 700; color: #14532d; }
    body.hide-solutions .opt.is-correct { background: transparent; border-color: #e2e8f0; font-weight: 400; color: #0f172a; }

    .pdf-footer {
      margin-top: 24px; padding-top: 10px; border-top: 1px solid #cbd5e1;
      display: flex; justify-content: space-between; font-size: 10.5px; color: #64748b;
    }

    @media (max-width: 720px) {
      .sheet { margin: 10px; padding: 16px; }
      .grid-2, .opts { grid-template-columns: 1fr; }
      .pdf-header { flex-direction: column; }
    }
    @media print {
      body { background: #fff; }
      .toolbar { display: none !important; }
      .sheet { margin: 0; padding: 0; box-shadow: none; max-width: none; border-radius: 0; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div class="toolbar-left">
      <a href="<?= self::e($meta['back_url']) ?>" class="tbtn">← Back</a>
      <span><strong>SmartEdu PDF Study Sheet</strong> • A4 Print-Ready</span>
    </div>
    <div class="toolbar-actions">
      <label class="toggle-sol"><input type="checkbox" id="toggle-sol" checked /> Include Proper Solutions</label>
      <button type="button" class="tbtn tbtn-gold" onclick="window.print()">⬇ Save / Download as PDF</button>
    </div>
  </div>

  <article class="sheet">
    <header class="pdf-header">
      <div>
        <div class="crumb"><?= self::e($meta['crumb']) ?></div>
        <h1><?= self::e($meta['doc_title']) ?></h1>
        <div class="sub"><?= self::e($meta['subtitle']) ?></div>
      </div>
      <div style="text-align:right;">
        <div class="brand">Smart<span>Edu</span></div>
        <div class="brand-tag">Learn • Practice • Excel</div>
        <div style="margin-top:5px;"><span class="badge"><?= self::e($meta['badge']) ?></span></div>
      </div>
    </header>

    <div class="notice">
      <strong>Source &amp; Study Tip:</strong> <?= self::e($meta['source_note'] ?? 'Structured SmartEdu Sample Practice study material with model solutions. Click "Save / Download as PDF" above and choose "Save as PDF" as your destination.') ?>
    </div>

    <?php if ($syllabus !== ''): ?>
      <h2 class="sec">Syllabus Overview</h2>
      <p style="margin:0 0 10px;font-size:12.5px;"><?= self::renderRich($syllabus) ?></p>
    <?php endif; ?>

    <?php if ($chapters): ?>
      <h2 class="sec">Unit / Chapter Notes, Definitions &amp; Formulas (<?= count($chapters) ?>)</h2>
      <?php foreach ($chapters as $ch): ?>
        <section class="unit-box">
          <div class="unit-title"><?= self::e($ch['title']) ?> <span class="badge" style="margin-left:6px;"><?= self::e($ch['difficulty'] ?? 'Medium') ?></span></div>
          <?php if (!empty($ch['summary'])): ?>
            <p style="margin:0 0 6px;font-size:12.3px;color:#334155;"><strong>Summary:</strong> <?= self::renderRich((string) $ch['summary']) ?></p>
          <?php endif; ?>
          <?php if (!empty($ch['detailed_notes'])): ?>
            <div style="font-size:12.2px;margin-bottom:6px;"><?= self::renderRich((string) $ch['detailed_notes']) ?></div>
          <?php endif; ?>

          <?php if (!empty($ch['key_definitions']) || !empty($ch['formula_sheet'])): ?>
            <div class="grid-2">
              <?php if (!empty($ch['key_definitions'])): ?>
                <div class="mini-box"><strong class="lbl">Key Definitions</strong><?= self::renderRich((string) $ch['key_definitions']) ?></div>
              <?php endif; ?>
              <?php if (!empty($ch['formula_sheet'])): ?>
                <div class="mini-box"><strong class="lbl">Formula &amp; Concept Sheet</strong><?= self::renderRich((string) $ch['formula_sheet']) ?></div>
              <?php endif; ?>
            </div>
          <?php endif; ?>

          <?php if (!empty($ch['lessons'])): ?>
            <div style="margin-top:8px;">
              <?php foreach ($ch['lessons'] as $ls): ?>
                <div style="margin-top:6px;font-size:12px;">
                  <strong>Lesson <?= (int) $ls['lesson_number'] ?>: <?= self::e($ls['title']) ?></strong>
                  <span class="badge badge-purple" style="margin-left:4px;"><?= self::e(strtoupper((string) $ls['content_type'])) ?></span>
                  <?php if (!empty($ls['content_body'])): ?>
                    <div style="margin-top:3px;color:#334155;"><?= self::renderRich((string) $ls['content_body']) ?></div>
                  <?php endif; ?>
                  <?php if (!empty($ls['code_snippet'])): ?>
                    <pre class="code"><?= self::e($ls['code_snippet']) ?></pre>
                  <?php endif; ?>
                </div>
              <?php endforeach; ?>
            </div>
          <?php endif; ?>
        </section>
      <?php endforeach; ?>
    <?php endif; ?>

    <?php if ($shortQs): ?>
      <h2 class="sec">Part A: Short-Type Questions &amp; Model Answers (2–3 Marks) — <?= count($shortQs) ?> Questions</h2>
      <?php foreach ($shortQs as $i => $q): ?>
        <div class="q-item">
          <div class="q-head">
            <span class="badge badge-green">Short Answer #<?= $i + 1 ?> (2–3 Marks)</span>
            <span style="font-size:10.5px;color:#64748b;"><?= self::e($q['topic_name'] ?: $q['difficulty']) ?></span>
          </div>
          <div class="q-text">Q<?= $i + 1 ?>. <?= self::e($q['question_text']) ?></div>
          <div class="sol-block">
            <strong>Answer:</strong> <?= self::renderRich((string) $q['explanation']) ?>
          </div>
        </div>
      <?php endforeach; ?>
    <?php endif; ?>

    <?php if ($longQs): ?>
      <h2 class="sec">Part B: Long-Type Questions &amp; Detailed Solutions (6–10 Marks) — <?= count($longQs) ?> Questions</h2>
      <?php foreach ($longQs as $i => $q): ?>
        <div class="q-item">
          <div class="q-head">
            <span class="badge badge-purple">Long Answer #<?= $i + 1 ?> (6–10 Marks)</span>
            <span style="font-size:10.5px;color:#64748b;"><?= self::e($q['topic_name'] ?: $q['difficulty']) ?></span>
          </div>
          <div class="q-text">Q<?= $i + 1 ?>. <?= self::e($q['question_text']) ?></div>
          <div class="sol-block">
            <strong>Detailed Solution:</strong><br><?= self::renderRich((string) $q['explanation']) ?>
          </div>
        </div>
      <?php endforeach; ?>
    <?php endif; ?>

    <?php if ($mcqQs): ?>
      <h2 class="sec">Part C: Objective MCQs with Step-by-Step Solutions — <?= count($mcqQs) ?> Questions</h2>
      <?php foreach ($mcqQs as $i => $q): $ans = strtoupper(trim((string) $q['correct_option'])); ?>
        <div class="q-item">
          <div class="q-head">
            <span class="badge badge-amber">MCQ #<?= $i + 1 ?></span>
            <span style="font-size:10.5px;color:#64748b;"><?= self::e($q['difficulty']) ?> • <?= self::e($q['source_type']) ?></span>
          </div>
          <div class="q-text">Q<?= $i + 1 ?>. <?= self::e($q['question_text']) ?></div>
          <div class="opts">
            <?php foreach (['A', 'B', 'C', 'D'] as $k): $val = $q['option_' . strtolower($k)] ?? ''; ?>
              <div class="opt <?= $k === $ans ? 'is-correct' : '' ?>"><strong><?= $k ?>)</strong> <?= self::e($val) ?></div>
            <?php endforeach; ?>
          </div>
          <div class="sol-block">
            <strong>Correct Answer: Option <?= self::e($ans) ?></strong><br>
            <?= self::renderRich((string) $q['explanation']) ?>
            <?php if (!empty($q['step_by_step_solution']) && $q['step_by_step_solution'] !== $q['explanation']): ?>
              <div style="margin-top:4px;"><strong>Step-by-Step:</strong> <?= self::renderRich((string) $q['step_by_step_solution']) ?></div>
            <?php endif; ?>
            <?php if (!empty($q['formula_used'])): ?>
              <div style="margin-top:3px;"><strong>Formula:</strong> <code class="inline-code"><?= self::e($q['formula_used']) ?></code></div>
            <?php endif; ?>
            <?php if (!empty($q['shortcut_trick'])): ?>
              <div style="margin-top:3px;"><strong>Shortcut Trick:</strong> <?= self::e($q['shortcut_trick']) ?></div>
            <?php endif; ?>
            <?php if (!empty($q['wrong_options_analysis'])): ?>
              <div style="margin-top:3px;color:#475569;"><strong>Why others are incorrect:</strong> <?= self::e($q['wrong_options_analysis']) ?></div>
            <?php endif; ?>
          </div>
        </div>
      <?php endforeach; ?>
    <?php endif; ?>

    <footer class="pdf-footer">
      <span>Generated by <strong>SmartEdu</strong> — All-in-One Education Platform</span>
      <span><?= date('d M Y') ?></span>
    </footer>
  </article>

  <script>
    document.getElementById('toggle-sol').addEventListener('change', (e) => {
      document.body.classList.toggle('hide-solutions', !e.target.checked);
    });
  </script>
</body>
</html>
<?php
        exit;
    }
}

<?php
declare(strict_types=1);

namespace SmartEdu\Services;

use SmartEdu\Core\Database;
use SmartEdu\Core\Response;
use SmartEdu\Core\Security;
use SmartEdu\Core\Validator;

class AdminService
{
    public static function overview(): array
    {
        $pdo = Database::pdo();
        $counts = [
            'users' => (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn(),
            'students' => (int) $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'student'")->fetchColumn(),
            'teachers' => (int) $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'teacher'")->fetchColumn(),
            'categories' => (int) $pdo->query('SELECT COUNT(*) FROM categories')->fetchColumn(),
            'programs' => (int) $pdo->query('SELECT COUNT(*) FROM programs')->fetchColumn(),
            'subjects' => (int) $pdo->query('SELECT COUNT(*) FROM subjects')->fetchColumn(),
            'chapters' => (int) $pdo->query('SELECT COUNT(*) FROM chapters')->fetchColumn(),
            'lessons' => (int) $pdo->query('SELECT COUNT(*) FROM lessons')->fetchColumn(),
            'questions' => (int) $pdo->query('SELECT COUNT(*) FROM questions')->fetchColumn(),
            'papers' => (int) $pdo->query('SELECT COUNT(*) FROM previous_papers')->fetchColumn(),
            'mock_tests' => (int) $pdo->query('SELECT COUNT(*) FROM mock_tests')->fetchColumn(),
            'test_attempts' => (int) $pdo->query("SELECT COUNT(*) FROM test_attempts WHERE status = 'submitted'")->fetchColumn(),
            'open_reports' => (int) $pdo->query("SELECT COUNT(*) FROM reported_questions WHERE status = 'open'")->fetchColumn(),
            'pending_ai' => (int) $pdo->query("SELECT COUNT(*) FROM questions WHERE ai_review_status = 'pending'")->fetchColumn(),
            'translations' => (int) $pdo->query('SELECT COUNT(*) FROM translations')->fetchColumn(),
            'revenue_inr' => (float) $pdo->query("SELECT COALESCE(SUM(amount_inr),0) FROM subscriptions WHERE payment_status = 'active'")->fetchColumn(),
        ];

        $recentUsers = $pdo->query(
            'SELECT id, full_name, username, email, role, status, target_exam, streak_days, created_at FROM users ORDER BY id DESC LIMIT 8'
        )->fetchAll();

        $recentAudit = $pdo->query(
            'SELECT a.*, u.username FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT 12'
        )->fetchAll();

        $questionsBySource = $pdo->query(
            'SELECT source_type, COUNT(*) AS cnt FROM questions GROUP BY source_type'
        )->fetchAll();

        $openaiKey = Validator::getSetting('OPENAI_API_KEY', OPENAI_API_KEY, true);
        $geminiKey = Validator::getSetting('GEMINI_API_KEY', GEMINI_API_KEY, true);
        $transUrl = Validator::getSetting('TRANSLATE_API_URL', TRANSLATE_API_URL, false);

        return [
            'counts' => $counts,
            'recent_users' => $recentUsers,
            'recent_audit' => $recentAudit,
            'questions_by_source' => $questionsBySource,
            'system' => [
                'db_driver' => strtoupper(Database::driver()),
                'php_version' => PHP_VERSION,
                'ai_provider' => Validator::getSetting('AI_PROVIDER', AI_PROVIDER, false),
                'openai_configured' => $openaiKey !== '',
                'gemini_configured' => $geminiKey !== '',
                'translate_api_configured' => $transUrl !== '',
            ],
        ];
    }

    public static function saveProgram(array $user, array $data): array
    {
        $pdo = Database::pdo();
        $id = Validator::int($data['id'] ?? 0, 0);
        $catId = Validator::int($data['category_id'] ?? 0, 0, 1);
        $title = Validator::str($data, 'title', 180, true);
        $shortName = Validator::str($data, 'short_name', 100) ?: $title;
        $slug = Validator::slug(Validator::str($data, 'slug', 120) ?: $title);
        $subGroup = Validator::str($data, 'sub_group', 100);
        $stream = Validator::str($data, 'stream', 80);
        $desc = Validator::str($data, 'description', 2000);
        $syllabus = Validator::str($data, 'syllabus_overview', 4000);
        $pattern = Validator::str($data, 'exam_pattern', 2000);
        $elig = Validator::str($data, 'eligibility', 1000);
        $dur = Validator::str($data, 'duration_label', 80);
        $sems = Validator::int($data['semesters_count'] ?? 0, 0, 0, 12);
        $badge = Validator::str($data, 'level_badge', 60) ?: 'Popular';
        $featured = !empty($data['is_featured']) ? 1 : 0;
        $recent = !empty($data['is_recent']) ? 1 : 0;

        if ($id > 0) {
            $pdo->prepare(
                'UPDATE programs SET category_id=?, title=?, short_name=?, sub_group=?, stream=?, description=?, syllabus_overview=?, exam_pattern=?, eligibility=?, duration_label=?, semesters_count=?, level_badge=?, is_featured=?, is_recent=? WHERE id=?'
            )->execute([$catId, $title, $shortName, $subGroup, $stream, $desc, $syllabus, $pattern, $elig, $dur, $sems, $badge, $featured, $recent, $id]);
            Security::audit((int) $user['id'], 'update_program', 'program', $id, $title);
            return ['id' => $id];
        }

        // Ensure unique slug
        $chk = $pdo->prepare('SELECT COUNT(*) FROM programs WHERE slug = ?');
        $chk->execute([$slug]);
        if ((int) $chk->fetchColumn() > 0) {
            $slug .= '-' . random_int(100, 999);
        }

        $pdo->prepare(
            'INSERT INTO programs (category_id, slug, title, short_name, sub_group, stream, description, syllabus_overview, exam_pattern, eligibility, duration_label, semesters_count, level_badge, is_featured, is_recent)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute([$catId, $slug, $title, $shortName, $subGroup, $stream, $desc, $syllabus, $pattern, $elig, $dur, $sems, $badge, $featured, $recent]);
        $newId = (int) $pdo->lastInsertId();
        Security::audit((int) $user['id'], 'create_program', 'program', $newId, $title);
        return ['id' => $newId, 'slug' => $slug];
    }

    public static function saveSubject(array $user, array $data): array
    {
        $pdo = Database::pdo();
        $id = Validator::int($data['id'] ?? 0, 0);
        $programId = Validator::int($data['program_id'] ?? 0, 0, 1);
        $name = Validator::str($data, 'name', 150, true);
        $slug = Validator::slug($name);
        $stream = Validator::str($data, 'stream', 80);
        $sem = Validator::int($data['semester'] ?? 0, 0, 0, 12);
        $desc = Validator::str($data, 'description', 1500);
        $color = Validator::str($data, 'color', 20) ?: '#1D63ED';
        $icon = Validator::str($data, 'icon', 50) ?: 'book';
        $syllabus = Validator::str($data, 'syllabus_text', 4000);

        if ($id > 0) {
            $pdo->prepare('UPDATE subjects SET program_id=?, name=?, stream=?, semester=?, description=?, color=?, icon=?, syllabus_text=? WHERE id=?')
                ->execute([$programId, $name, $stream, $sem, $desc, $color, $icon, $syllabus, $id]);
            Security::audit((int) $user['id'], 'update_subject', 'subject', $id, $name);
            return ['id' => $id];
        }

        $pdo->prepare('INSERT INTO subjects (program_id, slug, name, stream, semester, description, color, icon, syllabus_text) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([$programId, $slug . '-' . random_int(10, 99), $name, $stream, $sem, $desc, $color, $icon, $syllabus]);
        $newId = (int) $pdo->lastInsertId();
        Security::audit((int) $user['id'], 'create_subject', 'subject', $newId, $name);
        return ['id' => $newId];
    }

    public static function saveChapter(array $user, array $data): array
    {
        $pdo = Database::pdo();
        $id = Validator::int($data['id'] ?? 0, 0);
        $subjectId = Validator::int($data['subject_id'] ?? 0, 0, 1);
        $num = Validator::int($data['chapter_number'] ?? 1, 1, 1, 200);
        $title = Validator::str($data, 'title', 200, true);
        $summary = Validator::str($data, 'summary', 2000);
        $notes = Validator::str($data, 'detailed_notes', 20000);
        $defs = Validator::str($data, 'key_definitions', 10000);
        $formulas = Validator::str($data, 'formula_sheet', 10000);
        $imp = Validator::str($data, 'important_questions', 10000);
        $pdf = Validator::str($data, 'pdf_url', 500);
        $video = Validator::str($data, 'video_url', 500);
        $mins = Validator::int($data['estimated_minutes'] ?? 35, 35, 5, 600);
        $diff = Validator::enum((string) ($data['difficulty'] ?? 'Medium'), ['Easy', 'Medium', 'Hard'], 'Medium');

        if ($id > 0) {
            $pdo->prepare(
                'UPDATE chapters SET subject_id=?, chapter_number=?, title=?, summary=?, detailed_notes=?, key_definitions=?, formula_sheet=?, important_questions=?, pdf_url=?, video_url=?, estimated_minutes=?, difficulty=? WHERE id=?'
            )->execute([$subjectId, $num, $title, $summary, $notes, $defs, $formulas, $imp, $pdf, $video, $mins, $diff, $id]);
            Security::audit((int) $user['id'], 'update_chapter', 'chapter', $id, $title);
            return ['id' => $id];
        }

        $pdo->prepare(
            'INSERT INTO chapters (subject_id, chapter_number, title, summary, detailed_notes, key_definitions, formula_sheet, important_questions, pdf_url, video_url, estimated_minutes, difficulty)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute([$subjectId, $num, $title, $summary, $notes, $defs, $formulas, $imp, $pdf, $video, $mins, $diff]);
        $newId = (int) $pdo->lastInsertId();
        Security::audit((int) $user['id'], 'create_chapter', 'chapter', $newId, $title);
        return ['id' => $newId];
    }

    public static function saveQuestion(array $user, array $data): array
    {
        $pdo = Database::pdo();
        $id = Validator::int($data['id'] ?? 0, 0);
        $catId = !empty($data['category_id']) ? (int) $data['category_id'] : null;
        $progId = !empty($data['program_id']) ? (int) $data['program_id'] : null;
        $subjId = !empty($data['subject_id']) ? (int) $data['subject_id'] : null;
        $chapId = !empty($data['chapter_id']) ? (int) $data['chapter_id'] : null;
        $exam = Validator::str($data, 'exam_name', 120);
        $year = !empty($data['year']) ? Validator::int($data['year'], 2025, 1990, 2030) : null;
        $qType = Validator::enum((string) ($data['question_type'] ?? 'mcq'), ['mcq', 'numerical', 'descriptive'], 'mcq');
        $text = Validator::str($data, 'question_text', 4000, true);
        $optA = Validator::str($data, 'option_a', 1000);
        $optB = Validator::str($data, 'option_b', 1000);
        $optC = Validator::str($data, 'option_c', 1000);
        $optD = Validator::str($data, 'option_d', 1000);
        $correct = Validator::enum(strtoupper((string) ($data['correct_option'] ?? 'A')), ['A', 'B', 'C', 'D'], 'A');
        $expl = Validator::str($data, 'explanation', 5000, true);
        $steps = Validator::str($data, 'step_by_step_solution', 5000);
        $logic = Validator::str($data, 'logical_reasoning', 3000);
        $shortcut = Validator::str($data, 'shortcut_trick', 1000);
        $formula = Validator::str($data, 'formula_used', 1000);
        $wrong = Validator::str($data, 'wrong_options_analysis', 3000);
        $related = Validator::str($data, 'related_concepts', 1000);
        $diff = Validator::enum((string) ($data['difficulty'] ?? 'Medium'), ['Easy', 'Medium', 'Hard'], 'Medium');
        $topic = Validator::str($data, 'topic_name', 150);
        $source = Validator::enum((string) ($data['source_type'] ?? 'sample_practice'), ['sample_practice', 'ai_generated', 'verified_pyq', 'memory_based_pyq'], 'sample_practice');
        $review = Validator::enum((string) ($data['ai_review_status'] ?? 'approved'), ['approved', 'pending', 'rejected'], 'approved');
        $daily = !empty($data['is_daily_challenge']) ? 1 : 0;

        if ($id > 0) {
            $pdo->prepare(
                'UPDATE questions SET category_id=?, program_id=?, subject_id=?, chapter_id=?, exam_name=?, year=?, question_type=?, question_text=?, option_a=?, option_b=?, option_c=?, option_d=?, correct_option=?, explanation=?, step_by_step_solution=?, logical_reasoning=?, shortcut_trick=?, formula_used=?, wrong_options_analysis=?, related_concepts=?, difficulty=?, topic_name=?, source_type=?, ai_review_status=?, is_daily_challenge=? WHERE id=?'
            )->execute([$catId, $progId, $subjId, $chapId, $exam, $year, $qType, $text, $optA, $optB, $optC, $optD, $correct, $expl, $steps, $logic, $shortcut, $formula, $wrong, $related, $diff, $topic, $source, $review, $daily, $id]);
            Security::audit((int) $user['id'], 'update_question', 'question', $id);
            return ['id' => $id];
        }

        $pdo->prepare(
            'INSERT INTO questions (category_id, program_id, subject_id, chapter_id, exam_name, year, question_type, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, step_by_step_solution, logical_reasoning, shortcut_trick, formula_used, wrong_options_analysis, related_concepts, difficulty, topic_name, source_type, ai_review_status, is_daily_challenge, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute([$catId, $progId, $subjId, $chapId, $exam, $year, $qType, $text, $optA, $optB, $optC, $optD, $correct, $expl, $steps, $logic, $shortcut, $formula, $wrong, $related, $diff, $topic, $source, $review, $daily, (int) $user['id']]);
        $newId = (int) $pdo->lastInsertId();
        Security::audit((int) $user['id'], 'create_question', 'question', $newId, substr($text, 0, 80));
        return ['id' => $newId];
    }

    public static function bulkImportQuestions(array $user, array $items): array
    {
        $imported = 0;
        $errors = [];
        foreach ($items as $idx => $item) {
            if (!is_array($item) || empty($item['question_text']) || empty($item['explanation'])) {
                $errors[] = "Row " . ($idx + 1) . ": missing question_text or explanation.";
                continue;
            }
            try {
                self::saveQuestion($user, $item);
                $imported++;
            } catch (\Throwable $e) {
                $errors[] = "Row " . ($idx + 1) . ": " . $e->getMessage();
            }
        }
        Security::audit((int) $user['id'], 'bulk_import_questions', 'question', null, "Imported {$imported}");
        return ['imported' => $imported, 'errors' => $errors];
    }

    public static function savePaper(array $user, array $data): array
    {
        $pdo = Database::pdo();
        $id = Validator::int($data['id'] ?? 0, 0);
        $catId = !empty($data['category_id']) ? (int) $data['category_id'] : null;
        $progId = !empty($data['program_id']) ? (int) $data['program_id'] : null;
        $subjId = !empty($data['subject_id']) ? (int) $data['subject_id'] : null;
        $exam = Validator::str($data, 'exam_name', 150, true);
        $year = Validator::int($data['year'] ?? date('Y'), (int) date('Y'), 1995, 2030);
        $title = Validator::str($data, 'title', 255, true);
        $type = Validator::enum((string) ($data['paper_type'] ?? 'sample_practice'), ['official_verified', 'memory_based', 'sample_practice'], 'sample_practice');
        $pdf = Validator::str($data, 'pdf_url', 500);
        $keyUrl = Validator::str($data, 'answer_key_url', 500);
        $totalQ = Validator::int($data['total_questions'] ?? 0, 0, 0, 500);
        $dur = Validator::int($data['duration_minutes'] ?? 60, 60, 5, 300);
        $note = Validator::str($data, 'source_note', 1000);
        $sol = !empty($data['has_solutions']) ? 1 : 0;

        if ($id > 0) {
            $pdo->prepare('UPDATE previous_papers SET category_id=?, program_id=?, subject_id=?, exam_name=?, year=?, title=?, paper_type=?, pdf_url=?, answer_key_url=?, has_solutions=?, total_questions=?, duration_minutes=?, source_note=? WHERE id=?')
                ->execute([$catId, $progId, $subjId, $exam, $year, $title, $type, $pdf, $keyUrl, $sol, $totalQ, $dur, $note, $id]);
            return ['id' => $id];
        }

        $pdo->prepare('INSERT INTO previous_papers (category_id, program_id, subject_id, exam_name, year, title, paper_type, pdf_url, answer_key_url, has_solutions, total_questions, duration_minutes, source_note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([$catId, $progId, $subjId, $exam, $year, $title, $type, $pdf, $keyUrl, $sol, $totalQ, $dur, $note]);
        $newId = (int) $pdo->lastInsertId();
        Security::audit((int) $user['id'], 'create_paper', 'paper', $newId, $title);
        return ['id' => $newId];
    }

    public static function saveMockTest(array $user, array $data): array
    {
        $pdo = Database::pdo();
        $id = Validator::int($data['id'] ?? 0, 0);
        $catId = !empty($data['category_id']) ? (int) $data['category_id'] : null;
        $progId = !empty($data['program_id']) ? (int) $data['program_id'] : null;
        $title = Validator::str($data, 'title', 200, true);
        $desc = Validator::str($data, 'description', 1500);
        $dur = Validator::int($data['duration_minutes'] ?? 20, 20, 2, 300);
        $mpq = max(0.5, (float) ($data['marks_per_question'] ?? 1));
        $neg = max(0.0, (float) ($data['negative_marking'] ?? 0.25));
        $diff = Validator::enum((string) ($data['difficulty'] ?? 'Medium'), ['Easy', 'Medium', 'Hard'], 'Medium');
        $pub = isset($data['is_published']) ? (!empty($data['is_published']) ? 1 : 0) : 1;
        $daily = !empty($data['is_daily_quiz']) ? 1 : 0;

        if ($id > 0) {
            $pdo->prepare('UPDATE mock_tests SET category_id=?, program_id=?, title=?, description=?, duration_minutes=?, marks_per_question=?, negative_marking=?, difficulty=?, is_published=?, is_daily_quiz=? WHERE id=?')
                ->execute([$catId, $progId, $title, $desc, $dur, $mpq, $neg, $diff, $pub, $daily, $id]);
        } else {
            $pdo->prepare('INSERT INTO mock_tests (category_id, program_id, title, description, duration_minutes, marks_per_question, negative_marking, difficulty, is_published, is_daily_quiz, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
                ->execute([$catId, $progId, $title, $desc, $dur, $mpq, $neg, $diff, $pub, $daily, (int) $user['id']]);
            $id = (int) $pdo->lastInsertId();
        }

        if (isset($data['question_ids']) && is_array($data['question_ids'])) {
            $pdo->prepare('DELETE FROM mock_test_questions WHERE mock_test_id = ?')->execute([$id]);
            $ins = $pdo->prepare('INSERT INTO mock_test_questions (mock_test_id, question_id, sort_order) VALUES (?, ?, ?)');
            foreach ($data['question_ids'] as $order => $qid) {
                if ((int) $qid > 0) {
                    $ins->execute([$id, (int) $qid, (int) $order]);
                }
            }
        }

        Security::audit((int) $user['id'], 'save_mock_test', 'mock_test', $id, $title);
        return ['id' => $id];
    }

    public static function saveTranslation(array $user, array $data): array
    {
        $pdo = Database::pdo();
        $entityType = Validator::enum((string) ($data['entity_type'] ?? 'question'), ['question', 'chapter', 'lesson', 'term', 'ui'], 'question');
        $entityId = Validator::int($data['entity_id'] ?? 0, 0);
        $field = Validator::str($data, 'field_name', 80, true);
        $lang = Validator::enum((string) ($data['lang_code'] ?? 'hi'), array_keys(SUPPORTED_LANGUAGES), 'hi');
        $sourceText = Validator::str($data, 'source_text', 4000);
        $translated = Validator::str($data, 'translated_text', 4000, true);
        $verified = !empty($data['is_verified']) ? 1 : 0;

        $sql = Database::driver() === 'mysql'
            ? 'REPLACE INTO translations (entity_type, entity_id, field_name, lang_code, source_text, translated_text, is_verified, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
            : 'INSERT OR REPLACE INTO translations (entity_type, entity_id, field_name, lang_code, source_text, translated_text, is_verified, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
        $pdo->prepare($sql)->execute([$entityType, $entityId, $field, $lang, $sourceText, $translated, $verified, 'curated']);
        Security::audit((int) $user['id'], 'save_translation', $entityType, $entityId, "{$field} -> {$lang}");
        return ['saved' => true];
    }

    public static function handleUpload(array $user, string $kind): array
    {
        if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
            Response::error('No valid file uploaded.', 422);
        }
        $file = $_FILES['file'];
        $ext = strtolower(pathinfo((string) $file['name'], PATHINFO_EXTENSION));

        if ($kind === 'pdf') {
            $allowedExt = ['pdf'];
            $maxBytes = MAX_UPLOAD_PDF_MB * 1024 * 1024;
            $dir = UPLOAD_PDF_PATH;
            $urlPrefix = '/uploads/pdfs/';
        } else {
            $allowedExt = ['mp4', 'webm', 'ogg'];
            $maxBytes = MAX_UPLOAD_VIDEO_MB * 1024 * 1024;
            $dir = UPLOAD_VIDEO_PATH;
            $urlPrefix = '/uploads/videos/';
        }

        if (!in_array($ext, $allowedExt, true)) {
            Response::error('Invalid file type. Allowed: ' . implode(', ', $allowedExt), 422);
        }
        if ((int) $file['size'] > $maxBytes) {
            Response::error('File exceeds maximum allowed size.', 422);
        }
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }

        $safeName = Security::sanitizeFilename($ext);
        $dest = $dir . '/' . $safeName;
        if (!move_uploaded_file((string) $file['tmp_name'], $dest)) {
            Response::error('Failed to store uploaded file.', 500);
        }

        Security::audit((int) $user['id'], 'upload_' . $kind, 'file', null, $safeName);
        return ['url' => $urlPrefix . $safeName, 'filename' => $safeName];
    }

    public static function saveSettings(array $user, array $data): void
    {
        $pdo = Database::pdo();
        $allowedPublic = ['site_name', 'site_tagline', 'AI_PROVIDER', 'OPENAI_MODEL', 'GEMINI_MODEL', 'TRANSLATE_API_URL', 'allow_registration'];
        $allowedSecret = ['OPENAI_API_KEY', 'GEMINI_API_KEY', 'TRANSLATE_API_KEY'];

        $sql = Database::driver() === 'mysql'
            ? 'REPLACE INTO site_settings (setting_key, setting_value, is_secret, updated_at) VALUES (?, ?, ?, ?)'
            : 'INSERT OR REPLACE INTO site_settings (setting_key, setting_value, is_secret, updated_at) VALUES (?, ?, ?, ?)';
        $stmt = $pdo->prepare($sql);
        $now = date('Y-m-d H:i:s');

        foreach ($allowedPublic as $k) {
            if (array_key_exists($k, $data)) {
                $stmt->execute([$k, trim((string) $data[$k]), 0, $now]);
            }
        }
        foreach ($allowedSecret as $k) {
            if (!empty($data[$k]) && !str_contains((string) $data[$k], '•')) {
                $stmt->execute([$k, Security::encrypt(trim((string) $data[$k])), 1, $now]);
            }
        }
        Security::audit((int) $user['id'], 'update_settings', 'settings', null, 'Updated platform settings / API keys');
    }

    public static function getSettingsMasked(): array
    {
        $pdo = Database::pdo();
        $rows = $pdo->query('SELECT setting_key, setting_value, is_secret FROM site_settings')->fetchAll();
        $out = [
            'site_name' => 'SmartEdu',
            'site_tagline' => 'All-in-One Education & Exam Preparation Platform',
            'AI_PROVIDER' => AI_PROVIDER,
            'OPENAI_MODEL' => OPENAI_MODEL,
            'GEMINI_MODEL' => GEMINI_MODEL,
            'TRANSLATE_API_URL' => TRANSLATE_API_URL,
            'OPENAI_API_KEY' => '',
            'GEMINI_API_KEY' => '',
            'TRANSLATE_API_KEY' => '',
            'allow_registration' => '1',
        ];
        foreach ($rows as $r) {
            $k = (string) $r['setting_key'];
            if ((int) $r['is_secret'] === 1) {
                $plain = Security::decrypt((string) $r['setting_value']);
                $out[$k] = $plain !== '' ? Security::maskSecret($plain) : '';
            } else {
                $out[$k] = (string) $r['setting_value'];
            }
        }
        return $out;
    }

    public static function deleteEntity(array $user, string $table, int $id): void
    {
        $allowed = ['programs', 'subjects', 'chapters', 'lessons', 'questions', 'previous_papers', 'mock_tests', 'announcements', 'translations'];
        if (!in_array($table, $allowed, true) || $id <= 0) {
            Response::error('Invalid delete request.', 422);
        }
        Database::pdo()->prepare("DELETE FROM {$table} WHERE id = ?")->execute([$id]);
        Security::audit((int) $user['id'], 'delete_' . $table, $table, $id);
    }
}

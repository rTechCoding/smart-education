<?php
declare(strict_types=1);

namespace SmartEdu\Services;

use SmartEdu\Core\Database;

class CatalogService
{
    public static function dashboard(?array $user): array
    {
        $pdo = Database::pdo();

        $categories = $pdo->query(
            'SELECT c.*, (SELECT COUNT(*) FROM programs p WHERE p.category_id = c.id) AS program_count
             FROM categories c WHERE c.is_active = 1 ORDER BY c.sort_order ASC, c.id ASC'
        )->fetchAll();

        $popularPrograms = $pdo->query(
            'SELECT p.*, c.name AS category_name, c.slug AS category_slug, c.theme_color,
                    (SELECT COUNT(*) FROM subjects s WHERE s.program_id = p.id) AS subject_count
             FROM programs p JOIN categories c ON c.id = p.category_id
             WHERE p.is_featured = 1 ORDER BY p.sort_order ASC LIMIT 8'
        )->fetchAll();

        $recentPrograms = $pdo->query(
            'SELECT p.*, c.name AS category_name, c.slug AS category_slug, c.theme_color,
                    (SELECT COUNT(*) FROM subjects s WHERE s.program_id = p.id) AS subject_count
             FROM programs p JOIN categories c ON c.id = p.category_id
             ORDER BY p.is_recent DESC, p.id DESC LIMIT 6'
        )->fetchAll();

        $dailyQuestions = $pdo->query(
            "SELECT q.*, s.name AS subject_name, p.title AS program_title
             FROM questions q
             LEFT JOIN subjects s ON s.id = q.subject_id
             LEFT JOIN programs p ON p.id = q.program_id
             WHERE q.ai_review_status = 'approved'
             ORDER BY q.is_daily_challenge DESC, q.id ASC LIMIT 5"
        )->fetchAll();

        $dailyQuiz = $pdo->query(
            'SELECT m.*, (SELECT COUNT(*) FROM mock_test_questions mq WHERE mq.mock_test_id = m.id) AS question_count
             FROM mock_tests m WHERE m.is_published = 1 ORDER BY m.is_daily_quiz DESC, m.id ASC LIMIT 3'
        )->fetchAll();

        $announcements = $pdo->query(
            'SELECT * FROM announcements WHERE is_active = 1 ORDER BY is_pinned DESC, id DESC LIMIT 6'
        )->fetchAll();

        $recentPapers = $pdo->query(
            'SELECT pp.*, c.name AS category_name, p.short_name AS program_name
             FROM previous_papers pp
             LEFT JOIN categories c ON c.id = pp.category_id
             LEFT JOIN programs p ON p.id = pp.program_id
             ORDER BY pp.year DESC, pp.id DESC LIMIT 6'
        )->fetchAll();

        $counts = [
            'programs' => (int) $pdo->query('SELECT COUNT(*) FROM programs')->fetchColumn(),
            'subjects' => (int) $pdo->query('SELECT COUNT(*) FROM subjects')->fetchColumn(),
            'chapters' => (int) $pdo->query('SELECT COUNT(*) FROM chapters')->fetchColumn(),
            'questions' => (int) $pdo->query("SELECT COUNT(*) FROM questions WHERE ai_review_status = 'approved'")->fetchColumn(),
            'papers' => (int) $pdo->query('SELECT COUNT(*) FROM previous_papers')->fetchColumn(),
            'mock_tests' => (int) $pdo->query('SELECT COUNT(*) FROM mock_tests WHERE is_published = 1')->fetchColumn(),
        ];

        $continueLearning = [];
        $performance = null;
        $recommendedPrograms = [];

        if ($user) {
            $uid = (int) $user['id'];
            $stmt = $pdo->prepare(
                'SELECT e.*, p.title, p.slug, p.short_name, c.theme_color, c.name AS category_name, ch.title AS last_chapter_title
                 FROM user_enrollments e
                 JOIN programs p ON p.id = e.program_id
                 JOIN categories c ON c.id = p.category_id
                 LEFT JOIN chapters ch ON ch.id = e.last_chapter_id
                 WHERE e.user_id = ? ORDER BY e.last_accessed_at DESC LIMIT 4'
            );
            $stmt->execute([$uid]);
            $continueLearning = $stmt->fetchAll();

            $performance = ExamService::studentOverview($uid);

            $recStmt = $pdo->prepare(
                'SELECT p.*, c.name AS category_name, c.slug AS category_slug, c.theme_color,
                        (SELECT COUNT(*) FROM subjects s WHERE s.program_id = p.id) AS subject_count
                 FROM programs p JOIN categories c ON c.id = p.category_id
                 WHERE c.slug = ? ORDER BY p.sort_order ASC LIMIT 4'
            );
            $recStmt->execute([$user['target_category'] ?: 'school-primary-secondary']);
            $recommendedPrograms = $recStmt->fetchAll();
        } else {
            $recommendedPrograms = array_slice($popularPrograms, 0, 4);
        }

        return [
            'categories' => $categories,
            'popular_programs' => $popularPrograms,
            'recent_programs' => $recentPrograms,
            'recommended_programs' => $recommendedPrograms,
            'continue_learning' => $continueLearning,
            'daily_questions' => $dailyQuestions,
            'daily_quizzes' => $dailyQuiz,
            'announcements' => $announcements,
            'recent_papers' => $recentPapers,
            'platform_counts' => $counts,
            'performance' => $performance,
            'languages' => SUPPORTED_LANGUAGES,
        ];
    }

    public static function categories(): array
    {
        return Database::pdo()->query(
            'SELECT c.*, (SELECT COUNT(*) FROM programs p WHERE p.category_id = c.id) AS program_count
             FROM categories c WHERE c.is_active = 1 ORDER BY c.sort_order ASC'
        )->fetchAll();
    }

    public static function categoryDetail(string $slug): ?array
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM categories WHERE slug = ? LIMIT 1');
        $stmt->execute([$slug]);
        $cat = $stmt->fetch();
        if (!$cat) {
            return null;
        }
        $pStmt = $pdo->prepare(
            'SELECT p.*, (SELECT COUNT(*) FROM subjects s WHERE s.program_id = p.id) AS subject_count,
                    (SELECT COUNT(*) FROM questions q WHERE q.program_id = p.id) AS question_count
             FROM programs p WHERE p.category_id = ? ORDER BY p.sort_order ASC, p.id ASC'
        );
        $pStmt->execute([(int) $cat['id']]);
        $cat['programs'] = $pStmt->fetchAll();

        $mStmt = $pdo->prepare(
            'SELECT m.*, (SELECT COUNT(*) FROM mock_test_questions mq WHERE mq.mock_test_id = m.id) AS question_count
             FROM mock_tests m WHERE m.category_id = ? AND m.is_published = 1 ORDER BY m.id DESC LIMIT 8'
        );
        $mStmt->execute([(int) $cat['id']]);
        $cat['mock_tests'] = $mStmt->fetchAll();

        return $cat;
    }

    public static function programDetail(string $slug, ?array $user = null): ?array
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'SELECT p.*, c.name AS category_name, c.slug AS category_slug, c.theme_color
             FROM programs p JOIN categories c ON c.id = p.category_id
             WHERE p.slug = ? LIMIT 1'
        );
        $stmt->execute([$slug]);
        $prog = $stmt->fetch();
        if (!$prog) {
            return null;
        }

        $sStmt = $pdo->prepare(
            'SELECT s.*,
                    (SELECT COUNT(*) FROM chapters ch WHERE ch.subject_id = s.id) AS chapter_count,
                    (SELECT COUNT(*) FROM questions q WHERE q.subject_id = s.id) AS question_count
             FROM subjects s WHERE s.program_id = ?
             ORDER BY s.semester ASC, s.stream ASC, s.sort_order ASC, s.id ASC'
        );
        $sStmt->execute([(int) $prog['id']]);
        $prog['subjects'] = $sStmt->fetchAll();

        $tStmt = $pdo->prepare(
            'SELECT m.*, (SELECT COUNT(*) FROM mock_test_questions mq WHERE mq.mock_test_id = m.id) AS question_count
             FROM mock_tests m WHERE m.program_id = ? AND m.is_published = 1 ORDER BY m.id DESC'
        );
        $tStmt->execute([(int) $prog['id']]);
        $prog['mock_tests'] = $tStmt->fetchAll();

        $ppStmt = $pdo->prepare('SELECT * FROM previous_papers WHERE program_id = ? ORDER BY year DESC, id DESC LIMIT 12');
        $ppStmt->execute([(int) $prog['id']]);
        $prog['papers'] = $ppStmt->fetchAll();

        $prog['enrolled'] = false;
        $prog['progress_pct'] = 0;
        if ($user) {
            $eStmt = $pdo->prepare('SELECT progress_pct FROM user_enrollments WHERE user_id = ? AND program_id = ?');
            $eStmt->execute([(int) $user['id'], (int) $prog['id']]);
            $row = $eStmt->fetch();
            if ($row) {
                $prog['enrolled'] = true;
                $prog['progress_pct'] = (float) $row['progress_pct'];
            }
        }

        return $prog;
    }

    public static function subjectDetail(int $subjectId): ?array
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'SELECT s.*, p.title AS program_title, p.slug AS program_slug, p.short_name AS program_short,
                    c.name AS category_name, c.slug AS category_slug, c.theme_color
             FROM subjects s
             JOIN programs p ON p.id = s.program_id
             JOIN categories c ON c.id = p.category_id
             WHERE s.id = ? LIMIT 1'
        );
        $stmt->execute([$subjectId]);
        $subj = $stmt->fetch();
        if (!$subj) {
            return null;
        }

        $cStmt = $pdo->prepare(
            'SELECT ch.*,
                    (SELECT COUNT(*) FROM lessons l WHERE l.chapter_id = ch.id) AS lesson_count,
                    (SELECT COUNT(*) FROM questions q WHERE q.chapter_id = ch.id) AS question_count
             FROM chapters ch WHERE ch.subject_id = ? ORDER BY ch.chapter_number ASC, ch.id ASC'
        );
        $cStmt->execute([$subjectId]);
        $subj['chapters'] = $cStmt->fetchAll();

        $qStmt = $pdo->prepare("SELECT * FROM questions WHERE subject_id = ? AND ai_review_status = 'approved' ORDER BY question_type ASC, id ASC LIMIT 60");
        $qStmt->execute([$subjectId]);
        $allQs = $qStmt->fetchAll();
        $subj['questions'] = $allQs;
        $subj['short_questions'] = array_values(array_filter($allQs, fn($q) => $q['question_type'] === 'descriptive' && str_contains(strtolower((string) $q['shortcut_trick']), 'short')));
        $subj['long_questions'] = array_values(array_filter($allQs, fn($q) => $q['question_type'] === 'descriptive' && str_contains(strtolower((string) $q['shortcut_trick']), 'long')));
        $subj['mcq_questions'] = array_values(array_filter($allQs, fn($q) => $q['question_type'] !== 'descriptive'));

        $pStmt = $pdo->prepare('SELECT * FROM previous_papers WHERE subject_id = ? OR program_id = ? ORDER BY year DESC LIMIT 10');
        $pStmt->execute([$subjectId, (int) $subj['program_id']]);
        $subj['papers'] = $pStmt->fetchAll();

        return $subj;
    }

    public static function chapterDetail(int $chapterId, ?array $user = null): ?array
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'SELECT ch.*, s.id AS subject_id, s.name AS subject_name, s.color AS subject_color, s.stream, s.semester,
                    p.id AS program_id, p.title AS program_title, p.slug AS program_slug,
                    c.name AS category_name, c.slug AS category_slug
             FROM chapters ch
             JOIN subjects s ON s.id = ch.subject_id
             JOIN programs p ON p.id = s.program_id
             JOIN categories c ON c.id = p.category_id
             WHERE ch.id = ? LIMIT 1'
        );
        $stmt->execute([$chapterId]);
        $ch = $stmt->fetch();
        if (!$ch) {
            return null;
        }

        $lStmt = $pdo->prepare('SELECT * FROM lessons WHERE chapter_id = ? ORDER BY lesson_number ASC, id ASC');
        $lStmt->execute([$chapterId]);
        $lessons = $lStmt->fetchAll();

        $completedIds = [];
        $bookmarked = false;
        if ($user) {
            $uid = (int) $user['id'];
            $lp = $pdo->prepare('SELECT lesson_id FROM user_lesson_progress WHERE user_id = ?');
            $lp->execute([$uid]);
            $completedIds = array_map('intval', $lp->fetchAll(\PDO::FETCH_COLUMN));

            $bm = $pdo->prepare("SELECT id FROM user_bookmarks WHERE user_id = ? AND item_type = 'chapter' AND item_id = ?");
            $bm->execute([$uid, $chapterId]);
            $bookmarked = $bm->fetchColumn() !== false;

            // Update enrollment last accessed
            $pdo->prepare(
                Database::insertIgnoreClause() . ' INTO user_enrollments (user_id, program_id, progress_pct, last_chapter_id, last_accessed_at) VALUES (?, ?, 0, ?, ?)'
            )->execute([$uid, (int) $ch['program_id'], $chapterId, date('Y-m-d H:i:s')]);
            $pdo->prepare('UPDATE user_enrollments SET last_chapter_id = ?, last_accessed_at = ? WHERE user_id = ? AND program_id = ?')
                ->execute([$chapterId, date('Y-m-d H:i:s'), $uid, (int) $ch['program_id']]);
        }

        foreach ($lessons as &$lesson) {
            $lesson['completed'] = in_array((int) $lesson['id'], $completedIds, true);
        }
        $ch['lessons'] = $lessons;
        $ch['bookmarked'] = $bookmarked;

        $qStmt = $pdo->prepare("SELECT * FROM questions WHERE chapter_id = ? AND ai_review_status = 'approved' ORDER BY question_type ASC, id ASC");
        $qStmt->execute([$chapterId]);
        $chQs = $qStmt->fetchAll();
        $ch['questions'] = $chQs;
        $ch['short_questions'] = array_values(array_filter($chQs, fn($q) => $q['question_type'] === 'descriptive' && str_contains(strtolower((string) $q['shortcut_trick']), 'short')));
        $ch['long_questions'] = array_values(array_filter($chQs, fn($q) => $q['question_type'] === 'descriptive' && str_contains(strtolower((string) $q['shortcut_trick']), 'long')));
        $ch['mcq_questions'] = array_values(array_filter($chQs, fn($q) => $q['question_type'] !== 'descriptive'));

        $sibStmt = $pdo->prepare('SELECT id, chapter_number, title FROM chapters WHERE subject_id = ? ORDER BY chapter_number ASC');
        $sibStmt->execute([(int) $ch['subject_id']]);
        $ch['sibling_chapters'] = $sibStmt->fetchAll();

        return $ch;
    }

    public static function search(string $query): array
    {
        $q = trim($query);
        if ($q === '') {
            return ['programs' => [], 'subjects' => [], 'chapters' => [], 'questions' => [], 'papers' => []];
        }
        $like = '%' . $q . '%';
        $pdo = Database::pdo();

        $p = $pdo->prepare(
            'SELECT p.id, p.slug, p.title, p.short_name, p.sub_group, p.stream, c.name AS category_name, c.theme_color
             FROM programs p JOIN categories c ON c.id = p.category_id
             WHERE p.title LIKE ? OR p.description LIKE ? OR p.short_name LIKE ? OR p.sub_group LIKE ? LIMIT 12'
        );
        $p->execute([$like, $like, $like, $like]);

        $s = $pdo->prepare(
            'SELECT s.id, s.name, s.stream, s.semester, s.color, p.title AS program_title, p.slug AS program_slug
             FROM subjects s JOIN programs p ON p.id = s.program_id
             WHERE s.name LIKE ? OR s.description LIKE ? LIMIT 15'
        );
        $s->execute([$like, $like]);

        $ch = $pdo->prepare(
            'SELECT ch.id, ch.chapter_number, ch.title, ch.summary, s.name AS subject_name, p.title AS program_title
             FROM chapters ch JOIN subjects s ON s.id = ch.subject_id JOIN programs p ON p.id = s.program_id
             WHERE ch.title LIKE ? OR ch.summary LIKE ? OR ch.detailed_notes LIKE ? LIMIT 15'
        );
        $ch->execute([$like, $like, $like]);

        $qs = $pdo->prepare(
            "SELECT q.id, q.question_text, q.topic_name, q.difficulty, q.source_type, q.exam_name, s.name AS subject_name
             FROM questions q LEFT JOIN subjects s ON s.id = q.subject_id
             WHERE q.ai_review_status = 'approved' AND (q.question_text LIKE ? OR q.topic_name LIKE ? OR q.explanation LIKE ? OR q.exam_name LIKE ?) LIMIT 15"
        );
        $qs->execute([$like, $like, $like, $like]);

        $pp = $pdo->prepare(
            'SELECT pp.id, pp.title, pp.exam_name, pp.year, pp.paper_type, pp.has_solutions
             FROM previous_papers pp
             WHERE pp.title LIKE ? OR pp.exam_name LIKE ? OR CAST(pp.year AS TEXT) LIKE ? LIMIT 12'
        );
        $pp->execute([$like, $like, $like]);

        return [
            'programs' => $p->fetchAll(),
            'subjects' => $s->fetchAll(),
            'chapters' => $ch->fetchAll(),
            'questions' => $qs->fetchAll(),
            'papers' => $pp->fetchAll(),
        ];
    }

    public static function papers(array $filters): array
    {
        $pdo = Database::pdo();
        $where = ['1=1'];
        $params = [];

        if (!empty($filters['category_id'])) {
            $where[] = 'pp.category_id = ?';
            $params[] = (int) $filters['category_id'];
        }
        if (!empty($filters['program_id'])) {
            $where[] = 'pp.program_id = ?';
            $params[] = (int) $filters['program_id'];
        }
        if (!empty($filters['subject_id'])) {
            $where[] = 'pp.subject_id = ?';
            $params[] = (int) $filters['subject_id'];
        }
        if (!empty($filters['year'])) {
            $where[] = 'pp.year = ?';
            $params[] = (int) $filters['year'];
        }
        if (!empty($filters['paper_type'])) {
            $where[] = 'pp.paper_type = ?';
            $params[] = (string) $filters['paper_type'];
        }
        if (!empty($filters['q'])) {
            $like = '%' . trim((string) $filters['q']) . '%';
            $where[] = '(pp.title LIKE ? OR pp.exam_name LIKE ?)';
            $params[] = $like;
            $params[] = $like;
        }

        $sql = 'SELECT pp.*, c.name AS category_name, p.title AS program_title, s.name AS subject_name
                FROM previous_papers pp
                LEFT JOIN categories c ON c.id = pp.category_id
                LEFT JOIN programs p ON p.id = pp.program_id
                LEFT JOIN subjects s ON s.id = pp.subject_id
                WHERE ' . implode(' AND ', $where) . '
                ORDER BY pp.year DESC, pp.id DESC LIMIT 100';

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        $years = $pdo->query('SELECT DISTINCT year FROM previous_papers ORDER BY year DESC')->fetchAll(\PDO::FETCH_COLUMN);
        $programs = $pdo->query('SELECT id, category_id, title, short_name FROM programs ORDER BY sort_order ASC')->fetchAll();

        return [
            'papers' => $rows,
            'years' => $years,
            'categories' => self::categories(),
            'programs' => $programs,
        ];
    }
}

<?php
declare(strict_types=1);

namespace SmartEdu\Services;

use SmartEdu\Core\Database;
use SmartEdu\Core\Response;
use SmartEdu\Core\Validator;

class ExamService
{
    public static function listQuestions(array $filters, ?array $user = null): array
    {
        $pdo = Database::pdo();
        $where = ["q.ai_review_status = 'approved'"];
        $params = [];

        if (!empty($filters['category_id'])) {
            $where[] = 'q.category_id = ?';
            $params[] = (int) $filters['category_id'];
        }
        if (!empty($filters['program_id'])) {
            $where[] = 'q.program_id = ?';
            $params[] = (int) $filters['program_id'];
        }
        if (!empty($filters['subject_id'])) {
            $where[] = 'q.subject_id = ?';
            $params[] = (int) $filters['subject_id'];
        }
        if (!empty($filters['chapter_id'])) {
            $where[] = 'q.chapter_id = ?';
            $params[] = (int) $filters['chapter_id'];
        }
        if (!empty($filters['difficulty'])) {
            $where[] = 'q.difficulty = ?';
            $params[] = (string) $filters['difficulty'];
        }
        if (!empty($filters['source_type'])) {
            $where[] = 'q.source_type = ?';
            $params[] = (string) $filters['source_type'];
        }
        if (!empty($filters['question_type'])) {
            if ($filters['question_type'] === 'short') {
                $where[] = "q.question_type = 'descriptive' AND LOWER(q.shortcut_trick) LIKE '%short%'";
            } elseif ($filters['question_type'] === 'long') {
                $where[] = "q.question_type = 'descriptive' AND LOWER(q.shortcut_trick) LIKE '%long%'";
            } else {
                $where[] = 'q.question_type = ?';
                $params[] = (string) $filters['question_type'];
            }
        }
        if (!empty($filters['q'])) {
            $like = '%' . trim((string) $filters['q']) . '%';
            $where[] = '(q.question_text LIKE ? OR q.topic_name LIKE ? OR q.exam_name LIKE ?)';
            $params[] = $like;
            $params[] = $like;
            $params[] = $like;
        }

        $page = max(1, (int) ($filters['page'] ?? 1));
        $limit = min(50, max(5, (int) ($filters['limit'] ?? 20)));
        $offset = ($page - 1) * $limit;

        $countSql = 'SELECT COUNT(*) FROM questions q WHERE ' . implode(' AND ', $where);
        $cStmt = $pdo->prepare($countSql);
        $cStmt->execute($params);
        $total = (int) $cStmt->fetchColumn();

        $sql = 'SELECT q.*, c.name AS category_name, p.title AS program_title, s.name AS subject_name, ch.title AS chapter_title
                FROM questions q
                LEFT JOIN categories c ON c.id = q.category_id
                LEFT JOIN programs p ON p.id = q.program_id
                LEFT JOIN subjects s ON s.id = q.subject_id
                LEFT JOIN chapters ch ON ch.id = q.chapter_id
                WHERE ' . implode(' AND ', $where) . "
                ORDER BY q.id ASC LIMIT {$limit} OFFSET {$offset}";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $items = $stmt->fetchAll();

        $bookmarkedIds = [];
        if ($user) {
            $b = $pdo->prepare("SELECT item_id FROM user_bookmarks WHERE user_id = ? AND item_type = 'question'");
            $b->execute([(int) $user['id']]);
            $bookmarkedIds = array_map('intval', $b->fetchAll(\PDO::FETCH_COLUMN));
        }

        foreach ($items as &$item) {
            $item['bookmarked'] = in_array((int) $item['id'], $bookmarkedIds, true);
        }

        return [
            'items' => $items,
            'total' => $total,
            'page' => $page,
            'limit' => $limit,
            'total_pages' => max(1, (int) ceil($total / $limit)),
        ];
    }

    public static function recordAnswer(?array $user, int $questionId, string $selectedOption): array
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM questions WHERE id = ? LIMIT 1');
        $stmt->execute([$questionId]);
        $q = $stmt->fetch();
        if (!$q) {
            Response::error('Question not found.', 404);
        }

        $opt = strtoupper(trim($selectedOption));
        $correct = strtoupper(trim((string) $q['correct_option']));
        $isCorrect = ($opt === $correct);

        if ($user) {
            $uid = (int) $user['id'];
            $pdo->prepare('INSERT INTO user_question_attempts (user_id, question_id, selected_option, is_correct) VALUES (?, ?, ?, ?)')
                ->execute([$uid, $questionId, $opt, $isCorrect ? 1 : 0]);
            self::logStudy($uid, 2, 1);
            self::checkAndAwardBadges($uid);
        }

        return [
            'question_id' => $questionId,
            'selected_option' => $opt,
            'correct_option' => $correct,
            'is_correct' => $isCorrect,
            'explanation' => $q['explanation'],
            'step_by_step_solution' => $q['step_by_step_solution'],
            'logical_reasoning' => $q['logical_reasoning'],
            'shortcut_trick' => $q['shortcut_trick'],
            'formula_used' => $q['formula_used'],
            'wrong_options_analysis' => $q['wrong_options_analysis'],
            'related_concepts' => $q['related_concepts'],
        ];
    }

    public static function listMockTests(array $filters = []): array
    {
        $pdo = Database::pdo();
        $where = ['m.is_published = 1'];
        $params = [];
        if (!empty($filters['category_id'])) {
            $where[] = 'm.category_id = ?';
            $params[] = (int) $filters['category_id'];
        }
        if (!empty($filters['program_id'])) {
            $where[] = 'm.program_id = ?';
            $params[] = (int) $filters['program_id'];
        }
        $sql = 'SELECT m.*, c.name AS category_name, c.theme_color, p.title AS program_title,
                       (SELECT COUNT(*) FROM mock_test_questions mq WHERE mq.mock_test_id = m.id) AS question_count,
                       (SELECT COUNT(*) FROM test_attempts ta WHERE ta.mock_test_id = m.id AND ta.status = \'submitted\') AS attempt_count
                FROM mock_tests m
                LEFT JOIN categories c ON c.id = m.category_id
                LEFT JOIN programs p ON p.id = m.program_id
                WHERE ' . implode(' AND ', $where) . '
                ORDER BY m.is_daily_quiz DESC, m.id ASC';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    public static function startMockTest(int $mockTestId, ?array $user): array
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM mock_tests WHERE id = ? AND is_published = 1 LIMIT 1');
        $stmt->execute([$mockTestId]);
        $test = $stmt->fetch();
        if (!$test) {
            Response::error('Mock test not found.', 404);
        }

        $qStmt = $pdo->prepare(
            'SELECT q.id, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d, q.difficulty, q.topic_name, q.source_type, q.exam_name, q.year, s.name AS subject_name
             FROM mock_test_questions mq
             JOIN questions q ON q.id = mq.question_id
             LEFT JOIN subjects s ON s.id = q.subject_id
             WHERE mq.mock_test_id = ? ORDER BY mq.sort_order ASC, q.id ASC'
        );
        $qStmt->execute([$mockTestId]);
        $questions = $qStmt->fetchAll();

        $uid = $user ? (int) $user['id'] : null;
        $sessKey = session_id() ?: bin2hex(random_bytes(8));
        $totalMarks = count($questions) * (float) $test['marks_per_question'];

        $ins = $pdo->prepare(
            'INSERT INTO test_attempts (user_id, session_key, mock_test_id, status, total_questions, total_marks) VALUES (?, ?, ?, ?, ?, ?)'
        );
        $ins->execute([$uid, $sessKey, $mockTestId, 'in_progress', count($questions), $totalMarks]);
        $attemptId = (int) $pdo->lastInsertId();

        return [
            'attempt_id' => $attemptId,
            'test' => $test,
            'questions' => $questions,
            'total_marks' => $totalMarks,
        ];
    }

    public static function saveAttemptProgress(int $attemptId, array $answers): void
    {
        $pdo = Database::pdo();
        $pdo->prepare("UPDATE test_attempts SET answers_json = ? WHERE id = ? AND status = 'in_progress'")
            ->execute([json_encode($answers, JSON_UNESCAPED_UNICODE), $attemptId]);
    }

    public static function submitMockTest(int $attemptId, array $answers, int $timeTakenSeconds, ?array $user): array
    {
        $pdo = Database::pdo();
        $aStmt = $pdo->prepare('SELECT * FROM test_attempts WHERE id = ? LIMIT 1');
        $aStmt->execute([$attemptId]);
        $attempt = $aStmt->fetch();
        if (!$attempt) {
            Response::error('Test attempt not found.', 404);
        }

        $tStmt = $pdo->prepare('SELECT * FROM mock_tests WHERE id = ? LIMIT 1');
        $tStmt->execute([(int) $attempt['mock_test_id']]);
        $test = $tStmt->fetch();

        $qStmt = $pdo->prepare(
            'SELECT q.*, s.name AS subject_name
             FROM mock_test_questions mq JOIN questions q ON q.id = mq.question_id
             LEFT JOIN subjects s ON s.id = q.subject_id
             WHERE mq.mock_test_id = ? ORDER BY mq.sort_order ASC, q.id ASC'
        );
        $qStmt->execute([(int) $attempt['mock_test_id']]);
        $questions = $qStmt->fetchAll();

        $mpq = (float) ($test['marks_per_question'] ?? 1.0);
        $neg = (float) ($test['negative_marking'] ?? 0.25);
        $correctCount = 0;
        $incorrectCount = 0;
        $unattemptedCount = 0;
        $topicStats = [];
        $detailed = [];

        foreach ($questions as $q) {
            $qid = (string) $q['id'];
            $selected = isset($answers[$qid]) && $answers[$qid] !== '' ? strtoupper((string) $answers[$qid]) : '';
            $right = strtoupper((string) $q['correct_option']);
            $topic = $q['topic_name'] ?: ($q['subject_name'] ?: 'General');

            if (!isset($topicStats[$topic])) {
                $topicStats[$topic] = ['topic' => $topic, 'total' => 0, 'correct' => 0, 'incorrect' => 0, 'unattempted' => 0];
            }
            $topicStats[$topic]['total']++;

            if ($selected === '') {
                $unattemptedCount++;
                $topicStats[$topic]['unattempted']++;
                $status = 'unattempted';
            } elseif ($selected === $right) {
                $correctCount++;
                $topicStats[$topic]['correct']++;
                $status = 'correct';
            } else {
                $incorrectCount++;
                $topicStats[$topic]['incorrect']++;
                $status = 'incorrect';
            }

            $detailed[] = [
                'id' => (int) $q['id'],
                'question_text' => $q['question_text'],
                'option_a' => $q['option_a'],
                'option_b' => $q['option_b'],
                'option_c' => $q['option_c'],
                'option_d' => $q['option_d'],
                'selected_option' => $selected,
                'correct_option' => $right,
                'status' => $status,
                'explanation' => $q['explanation'],
                'step_by_step_solution' => $q['step_by_step_solution'],
                'shortcut_trick' => $q['shortcut_trick'],
                'formula_used' => $q['formula_used'],
                'wrong_options_analysis' => $q['wrong_options_analysis'],
                'topic_name' => $topic,
                'source_type' => $q['source_type'],
            ];
        }

        $totalQ = count($questions);
        $attemptedCount = $correctCount + $incorrectCount;
        $totalMarks = round($totalQ * $mpq, 2);
        $marksObtained = round(($correctCount * $mpq) - ($incorrectCount * $neg), 2);
        $accuracy = $attemptedCount > 0 ? round(($correctCount / $attemptedCount) * 100, 1) : 0.0;
        $safeTime = max(1, min($timeTakenSeconds, (int) $test['duration_minutes'] * 60 + 300));

        $pdo->prepare(
            'UPDATE test_attempts SET status = ?, submitted_at = ?, time_taken_seconds = ?, total_questions = ?, attempted_count = ?, correct_count = ?, incorrect_count = ?, unattempted_count = ?, total_marks = ?, marks_obtained = ?, accuracy_pct = ?, answers_json = ?, topic_breakdown_json = ? WHERE id = ?'
        )->execute([
            'submitted',
            date('Y-m-d H:i:s'),
            $safeTime,
            $totalQ,
            $attemptedCount,
            $correctCount,
            $incorrectCount,
            $unattemptedCount,
            $totalMarks,
            $marksObtained,
            $accuracy,
            json_encode($answers, JSON_UNESCAPED_UNICODE),
            json_encode(array_values($topicStats), JSON_UNESCAPED_UNICODE),
            $attemptId,
        ]);

        // Honest rank & percentile ONLY when actual peer comparison data exists (>= 2 submitted attempts)
        $peerStmt = $pdo->prepare("SELECT marks_obtained FROM test_attempts WHERE mock_test_id = ? AND status = 'submitted' ORDER BY marks_obtained DESC");
        $peerStmt->execute([(int) $attempt['mock_test_id']]);
        $allScores = array_map('floatval', $peerStmt->fetchAll(\PDO::FETCH_COLUMN));
        $peerCount = count($allScores);
        $rank = null;
        $percentile = null;
        if ($peerCount >= 2) {
            $higher = 0;
            $lowerOrEq = 0;
            foreach ($allScores as $sc) {
                if ($sc > $marksObtained) {
                    $higher++;
                } else {
                    $lowerOrEq++;
                }
            }
            $rank = $higher + 1;
            $percentile = round(($lowerOrEq / $peerCount) * 100, 1);
        }

        if ($user) {
            $uid = (int) $user['id'];
            self::logStudy($uid, max(1, (int) ceil($safeTime / 60)), $attemptedCount);
            self::checkAndAwardBadges($uid);
        }

        return [
            'attempt_id' => $attemptId,
            'test' => $test,
            'total_questions' => $totalQ,
            'attempted_count' => $attemptedCount,
            'correct_count' => $correctCount,
            'incorrect_count' => $incorrectCount,
            'unattempted_count' => $unattemptedCount,
            'total_marks' => $totalMarks,
            'marks_obtained' => $marksObtained,
            'accuracy_pct' => $accuracy,
            'time_taken_seconds' => $safeTime,
            'peer_attempts_count' => $peerCount,
            'rank' => $rank,
            'percentile' => $percentile,
            'topic_breakdown' => array_values($topicStats),
            'questions' => $detailed,
        ];
    }

    public static function toggleBookmark(int $userId, string $itemType, int $itemId): bool
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id FROM user_bookmarks WHERE user_id = ? AND item_type = ? AND item_id = ?');
        $stmt->execute([$userId, $itemType, $itemId]);
        if ($stmt->fetchColumn() !== false) {
            $pdo->prepare('DELETE FROM user_bookmarks WHERE user_id = ? AND item_type = ? AND item_id = ?')
                ->execute([$userId, $itemType, $itemId]);
            return false;
        }
        $pdo->prepare('INSERT INTO user_bookmarks (user_id, item_type, item_id) VALUES (?, ?, ?)')
            ->execute([$userId, $itemType, $itemId]);
        return true;
    }

    public static function toggleLessonComplete(int $userId, int $lessonId): bool
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id FROM user_lesson_progress WHERE user_id = ? AND lesson_id = ?');
        $stmt->execute([$userId, $lessonId]);
        if ($stmt->fetchColumn() !== false) {
            $pdo->prepare('DELETE FROM user_lesson_progress WHERE user_id = ? AND lesson_id = ?')->execute([$userId, $lessonId]);
            $done = false;
        } else {
            $pdo->prepare('INSERT INTO user_lesson_progress (user_id, lesson_id) VALUES (?, ?)')->execute([$userId, $lessonId]);
            self::logStudy($userId, 15, 0);
            $done = true;
        }

        // Recalculate enrollment progress for that lesson's program
        $pStmt = $pdo->prepare(
            'SELECT s.program_id FROM lessons l JOIN chapters ch ON ch.id = l.chapter_id JOIN subjects s ON s.id = ch.subject_id WHERE l.id = ?'
        );
        $pStmt->execute([$lessonId]);
        $programId = (int) $pStmt->fetchColumn();
        if ($programId > 0) {
            $totStmt = $pdo->prepare(
                'SELECT COUNT(*) FROM lessons l JOIN chapters ch ON ch.id = l.chapter_id JOIN subjects s ON s.id = ch.subject_id WHERE s.program_id = ?'
            );
            $totStmt->execute([$programId]);
            $total = max(1, (int) $totStmt->fetchColumn());

            $dStmt = $pdo->prepare(
                'SELECT COUNT(*) FROM user_lesson_progress ulp
                 JOIN lessons l ON l.id = ulp.lesson_id
                 JOIN chapters ch ON ch.id = l.chapter_id
                 JOIN subjects s ON s.id = ch.subject_id
                 WHERE ulp.user_id = ? AND s.program_id = ?'
            );
            $dStmt->execute([$userId, $programId]);
            $completed = (int) $dStmt->fetchColumn();
            $pct = min(100, round(($completed / $total) * 100, 1));

            $pdo->prepare(
                Database::insertIgnoreClause() . ' INTO user_enrollments (user_id, program_id, progress_pct, last_accessed_at) VALUES (?, ?, ?, ?)'
            )->execute([$userId, $programId, $pct, date('Y-m-d H:i:s')]);
            $pdo->prepare('UPDATE user_enrollments SET progress_pct = ?, last_accessed_at = ? WHERE user_id = ? AND program_id = ?')
                ->execute([$pct, date('Y-m-d H:i:s'), $userId, $programId]);
        }

        return $done;
    }

    public static function reportQuestion(?array $user, array $data): void
    {
        $qid = Validator::int($data['question_id'] ?? 0, 0, 1);
        $reason = Validator::str($data, 'reason', 120, true);
        $details = Validator::str($data, 'details', 1000);
        if ($qid <= 0) {
            Response::error('Invalid question ID.', 422);
        }
        Database::pdo()->prepare(
            'INSERT INTO reported_questions (question_id, user_id, reason, details, status) VALUES (?, ?, ?, ?, ?)'
        )->execute([$qid, $user ? (int) $user['id'] : null, $reason, $details, 'open']);
    }

    public static function logStudy(int $userId, int $minutes, int $questions): void
    {
        $pdo = Database::pdo();
        $today = date('Y-m-d');
        $pdo->prepare(Database::insertIgnoreClause() . ' INTO user_study_logs (user_id, study_date, minutes_studied, questions_solved) VALUES (?, ?, 0, 0)')
            ->execute([$userId, $today]);
        $pdo->prepare('UPDATE user_study_logs SET minutes_studied = minutes_studied + ?, questions_solved = questions_solved + ? WHERE user_id = ? AND study_date = ?')
            ->execute([$minutes, $questions, $userId, $today]);
    }

    public static function checkAndAwardBadges(int $userId): void
    {
        $pdo = Database::pdo();
        $qCount = (int) $pdo->query("SELECT COUNT(*) FROM user_question_attempts WHERE user_id = {$userId}")->fetchColumn();
        $tCount = (int) $pdo->query("SELECT COUNT(*) FROM test_attempts WHERE user_id = {$userId} AND status = 'submitted'")->fetchColumn();

        $badges = [];
        if ($qCount >= 1) {
            $badges[] = ['first_answer', 'First Step', 'Solved your first practice question.', 'check-circle'];
        }
        if ($qCount >= 10) {
            $badges[] = ['quiz_solver_10', 'Sharp Learner', 'Attempted 10+ practice questions.', 'zap'];
        }
        if ($tCount >= 1) {
            $badges[] = ['mock_finisher', 'Test Warrior', 'Completed your first online mock test.', 'trophy'];
        }
        foreach ($badges as [$code, $name, $desc, $icon]) {
            $pdo->prepare(Database::insertIgnoreClause() . ' INTO user_badges (user_id, badge_code, badge_name, badge_desc, badge_icon) VALUES (?, ?, ?, ?, ?)')
                ->execute([$userId, $code, $name, $desc, $icon]);
        }
    }

    public static function studentOverview(int $userId): array
    {
        $pdo = Database::pdo();
        $qaStmt = $pdo->prepare('SELECT COUNT(*) AS total, SUM(CASE WHEN is_correct = 1 THEN 1 ELSE 0 END) AS correct FROM user_question_attempts WHERE user_id = ?');
        $qaStmt->execute([$userId]);
        $qa = $qaStmt->fetch() ?: ['total' => 0, 'correct' => 0];

        $today = date('Y-m-d');
        $slStmt = $pdo->prepare('SELECT minutes_studied, questions_solved FROM user_study_logs WHERE user_id = ? AND study_date = ?');
        $slStmt->execute([$userId, $today]);
        $todayLog = $slStmt->fetch() ?: ['minutes_studied' => 0, 'questions_solved' => 0];

        $weekStmt = $pdo->prepare('SELECT study_date, minutes_studied, questions_solved FROM user_study_logs WHERE user_id = ? ORDER BY study_date DESC LIMIT 7');
        $weekStmt->execute([$userId]);
        $weekly = array_reverse($weekStmt->fetchAll());

        $historyStmt = $pdo->prepare(
            "SELECT ta.*, m.title AS test_title FROM test_attempts ta
             JOIN mock_tests m ON m.id = ta.mock_test_id
             WHERE ta.user_id = ? AND ta.status = 'submitted'
             ORDER BY ta.submitted_at DESC LIMIT 10"
        );
        $historyStmt->execute([$userId]);

        $enrollStmt = $pdo->prepare(
            'SELECT e.*, p.title, p.slug, p.short_name, c.name AS category_name, c.theme_color
             FROM user_enrollments e JOIN programs p ON p.id = e.program_id JOIN categories c ON c.id = p.category_id
             WHERE e.user_id = ? ORDER BY e.last_accessed_at DESC'
        );
        $enrollStmt->execute([$userId]);

        $bmQStmt = $pdo->prepare(
            "SELECT q.id, q.question_text, q.topic_name, q.difficulty, q.correct_option, s.name AS subject_name
             FROM user_bookmarks ub JOIN questions q ON q.id = ub.item_id
             LEFT JOIN subjects s ON s.id = q.subject_id
             WHERE ub.user_id = ? AND ub.item_type = 'question' ORDER BY ub.created_at DESC"
        );
        $bmQStmt->execute([$userId]);

        $bmChStmt = $pdo->prepare(
            "SELECT ch.id, ch.chapter_number, ch.title, s.name AS subject_name, p.title AS program_title
             FROM user_bookmarks ub JOIN chapters ch ON ch.id = ub.item_id
             JOIN subjects s ON s.id = ch.subject_id JOIN programs p ON p.id = s.program_id
             WHERE ub.user_id = ? AND ub.item_type = 'chapter' ORDER BY ub.created_at DESC"
        );
        $bmChStmt->execute([$userId]);

        $badgeStmt = $pdo->prepare('SELECT * FROM user_badges WHERE user_id = ? ORDER BY earned_at DESC');
        $badgeStmt->execute([$userId]);

        $totalAttempted = (int) ($qa['total'] ?? 0);
        $totalCorrect = (int) ($qa['correct'] ?? 0);

        return [
            'questions_attempted' => $totalAttempted,
            'questions_correct' => $totalCorrect,
            'questions_incorrect' => max(0, $totalAttempted - $totalCorrect),
            'accuracy_pct' => $totalAttempted > 0 ? round(($totalCorrect / $totalAttempted) * 100, 1) : 0,
            'today_minutes' => (int) ($todayLog['minutes_studied'] ?? 0),
            'today_questions' => (int) ($todayLog['questions_solved'] ?? 0),
            'weekly_logs' => $weekly,
            'test_history' => $historyStmt->fetchAll(),
            'enrollments' => $enrollStmt->fetchAll(),
            'saved_questions' => $bmQStmt->fetchAll(),
            'saved_chapters' => $bmChStmt->fetchAll(),
            'badges' => $badgeStmt->fetchAll(),
        ];
    }
}

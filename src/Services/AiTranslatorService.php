<?php
declare(strict_types=1);

namespace SmartEdu\Services;

use SmartEdu\Core\Database;
use SmartEdu\Core\Validator;

class AiTranslatorService
{
    public static function translateEntity(string $entityType, int $entityId, string $targetLang, array $fields = []): array
    {
        $lang = Validator::enum($targetLang, array_keys(SUPPORTED_LANGUAGES), 'en');
        if ($lang === 'en') {
            return ['lang' => 'en', 'source' => 'original', 'translations' => $fields];
        }

        $pdo = Database::pdo();
        $out = [];
        $sources = [];

        foreach ($fields as $fieldName => $text) {
            $text = (string) $text;
            if ($text === '') {
                $out[$fieldName] = '';
                continue;
            }

            // 1. Check DB translations table first
            $stmt = $pdo->prepare(
                'SELECT translated_text, is_verified, source FROM translations WHERE entity_type = ? AND entity_id = ? AND field_name = ? AND lang_code = ? LIMIT 1'
            );
            $stmt->execute([$entityType, $entityId, $fieldName, $lang]);
            $row = $stmt->fetch();
            if ($row) {
                $out[$fieldName] = $row['translated_text'];
                $sources[$fieldName] = $row['is_verified'] ? 'verified' : $row['source'];
                continue;
            }

            // 2. Check optional external translation API
            $apiResult = self::callExternalTranslateApi($text, $lang);
            if ($apiResult !== null) {
                $out[$fieldName] = $apiResult;
                $sources[$fieldName] = 'api';
                $pdo->prepare(
                    Database::insertIgnoreClause() . ' INTO translations (entity_type, entity_id, field_name, lang_code, source_text, translated_text, is_verified, source) VALUES (?, ?, ?, ?, ?, ?, 0, ?)'
                )->execute([$entityType, $entityId, $fieldName, $lang, $text, $apiResult, 'api']);
                continue;
            }

            // 3. Fallback: keep accurate technical original with honest indicator
            $out[$fieldName] = $text;
            $sources[$fieldName] = 'untranslated';
        }

        $hasVerified = in_array('verified', $sources, true);
        $hasCurated = in_array('curated', $sources, true);
        $hasApi = in_array('api', $sources, true);
        $overallSource = $hasVerified ? 'verified' : ($hasCurated ? 'curated' : ($hasApi ? 'api' : 'fallback_original'));

        return [
            'lang' => $lang,
            'lang_info' => SUPPORTED_LANGUAGES[$lang],
            'source' => $overallSource,
            'field_sources' => $sources,
            'translations' => $out,
        ];
    }

    public static function translateQuestion(int $questionId, string $targetLang): array
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM questions WHERE id = ? LIMIT 1');
        $stmt->execute([$questionId]);
        $q = $stmt->fetch();
        if (!$q) {
            return ['lang' => $targetLang, 'source' => 'not_found', 'translations' => []];
        }
        $fields = [
            'question_text' => $q['question_text'],
            'option_a' => $q['option_a'],
            'option_b' => $q['option_b'],
            'option_c' => $q['option_c'],
            'option_d' => $q['option_d'],
            'explanation' => $q['explanation'],
            'step_by_step_solution' => $q['step_by_step_solution'],
            'shortcut_trick' => $q['shortcut_trick'],
        ];
        $res = self::translateEntity('question', $questionId, $targetLang, $fields);
        $res['original'] = $fields;
        return $res;
    }

    public static function translateBatch(array $texts, string $targetLang): array
    {
        $lang = Validator::enum($targetLang, array_keys(SUPPORTED_LANGUAGES), 'en');
        if ($lang === 'en') {
            $out = [];
            foreach ($texts as $t) {
                $s = (string) $t;
                $out[$s] = $s;
            }
            return ['lang' => 'en', 'source' => 'original', 'translations' => $out];
        }

        $pdo = Database::pdo();
        $cleanList = [];
        foreach ($texts as $raw) {
            $s = trim((string) $raw);
            if ($s === '' || mb_strlen($s) < 2 || mb_strlen($s) > 1200) {
                continue;
            }
            // Skip pure numbers, math formulas, punctuation
            if (!preg_match('/[a-zA-Z]{2,}/', $s)) {
                continue;
            }
            $cleanList[$s] = true;
        }
        $unique = array_slice(array_keys($cleanList), 0, 60);
        if (!$unique) {
            return ['lang' => $lang, 'source' => 'original', 'translations' => []];
        }

        $results = [];
        $misses = [];
        $lookup = $pdo->prepare(
            "SELECT translated_text FROM translations WHERE entity_type = 'term' AND entity_id = 0 AND field_name = ? AND lang_code = ? LIMIT 1"
        );
        foreach ($unique as $str) {
            $key = substr(sha1($str), 0, 40);
            $lookup->execute([$key, $lang]);
            $cached = $lookup->fetchColumn();
            if ($cached !== false && $cached !== '') {
                $results[$str] = (string) $cached;
            } else {
                $misses[] = $str;
            }
        }

        $customUrl = Validator::getSetting('TRANSLATE_API_URL', TRANSLATE_API_URL, false);
        $source = count($misses) === 0 ? 'cache' : ($customUrl !== '' ? 'api' : 'mymemory');

        if ($misses) {
            // Translate misses concurrently (batches of 10) for snappy page translation
            $saveStmt = $pdo->prepare(
                Database::insertIgnoreClause() . " INTO translations (entity_type, entity_id, field_name, lang_code, source_text, translated_text, is_verified, source) VALUES ('term', 0, ?, ?, ?, ?, 0, 'api')"
            );
            foreach (array_chunk($misses, 10) as $chunk) {
                $translatedChunk = ($customUrl !== '')
                    ? array_map(fn($txt) => self::callCustomApi($txt, $lang) ?? $txt, $chunk)
                    : self::callMyMemoryParallel($chunk, $lang);

                foreach ($chunk as $idx => $orig) {
                    $tr = trim((string) ($translatedChunk[$idx] ?? ''));
                    if ($tr !== '' && $tr !== $orig && !str_contains(strtoupper($tr), 'MYMEMORY WARNING')) {
                        $results[$orig] = $tr;
                        $saveStmt->execute([substr(sha1($orig), 0, 40), $lang, $orig, $tr]);
                    } else {
                        $results[$orig] = $orig;
                    }
                }
            }
        }

        return [
            'lang' => $lang,
            'lang_info' => SUPPORTED_LANGUAGES[$lang],
            'source' => $source,
            'cached_hits' => count($unique) - count($misses),
            'live_translated' => count($misses),
            'translations' => $results,
        ];
    }

    private static function callExternalTranslateApi(string $text, string $targetLang): ?string
    {
        if (trim($text) === '' || !preg_match('/[a-zA-Z]{2,}/', $text)) {
            return null;
        }
        $custom = self::callCustomApi($text, $targetLang);
        if ($custom !== null) {
            return $custom;
        }
        $batch = self::callMyMemoryParallel([$text], $targetLang);
        $res = trim((string) ($batch[0] ?? ''));
        if ($res !== '' && $res !== $text && !str_contains(strtoupper($res), 'MYMEMORY WARNING')) {
            return $res;
        }
        return null;
    }

    private static function callCustomApi(string $text, string $targetLang): ?string
    {
        $url = Validator::getSetting('TRANSLATE_API_URL', TRANSLATE_API_URL, false);
        $key = Validator::getSetting('TRANSLATE_API_KEY', TRANSLATE_API_KEY, true);
        if ($url === '') {
            return null;
        }

        $payload = json_encode([
            'q' => $text,
            'source' => 'en',
            'target' => $targetLang,
            'format' => 'text',
            'api_key' => $key,
        ]);

        $ch = curl_init($url);
        if ($ch === false) {
            return null;
        }
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $payload,
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 8,
        ]);
        $resp = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($resp === false || $code < 200 || $code >= 300) {
            return null;
        }
        $json = json_decode((string) $resp, true);
        if (!empty($json['translatedText'])) {
            return (string) $json['translatedText'];
        }
        if (!empty($json['data']['translations'][0]['translatedText'])) {
            return (string) $json['data']['translations'][0]['translatedText'];
        }
        return null;
    }

    private static function callMyMemoryParallel(array $texts, string $targetLang): array
    {
        $mh = curl_multi_init();
        $handles = [];
        $out = [];

        foreach ($texts as $idx => $txt) {
            // MyMemory works best with <= 460 chars per request; translate leading segment cleanly if longer
            $queryText = mb_substr(trim($txt), 0, 460);
            $url = 'https://api.mymemory.translated.net/get?q=' . rawurlencode($queryText) . '&langpair=' . rawurlencode('en|' . $targetLang);
            $ch = curl_init($url);
            if ($ch === false) {
                $out[$idx] = $txt;
                continue;
            }
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 8,
                CURLOPT_CONNECTTIMEOUT => 5,
                CURLOPT_USERAGENT => 'SmartEdu-Platform/1.0',
            ]);
            curl_multi_add_handle($mh, $ch);
            $handles[$idx] = $ch;
        }

        $running = null;
        do {
            curl_multi_exec($mh, $running);
            if ($running) {
                curl_multi_select($mh, 0.2);
            }
        } while ($running > 0);

        foreach ($handles as $idx => $ch) {
            $resp = curl_multi_getcontent($ch);
            $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_multi_remove_handle($mh, $ch);
            curl_close($ch);

            if ($resp && $code >= 200 && $code < 300) {
                $json = json_decode($resp, true);
                $tr = $json['responseData']['translatedText'] ?? '';
                if (is_string($tr) && $tr !== '' && !str_contains(strtoupper($tr), 'MYMEMORY WARNING')) {
                    $out[$idx] = html_entity_decode($tr, ENT_QUOTES | ENT_HTML5, 'UTF-8');
                    continue;
                }
            }
            $out[$idx] = $texts[$idx];
        }

        curl_multi_close($mh);
        return $out;
    }

    public static function askAssistant(?array $user, string $prompt, string $sessionKey, string $lang = 'en', string $mode = 'general'): array
    {
        $pdo = Database::pdo();
        $cleanPrompt = trim($prompt);
        $uid = $user ? (int) $user['id'] : null;

        $pdo->prepare('INSERT INTO ai_conversations (user_id, session_key, role, message, source_label) VALUES (?, ?, ?, ?, ?)')
            ->execute([$uid, $sessionKey, 'user', $cleanPrompt, 'student']);

        $provider = strtolower(Validator::getSetting('AI_PROVIDER', AI_PROVIDER, false));
        $openaiKey = Validator::getSetting('OPENAI_API_KEY', OPENAI_API_KEY, true);
        $geminiKey = Validator::getSetting('GEMINI_API_KEY', GEMINI_API_KEY, true);

        $reply = null;
        $sourceLabel = 'AI-Generated (SmartEdu Local Tutor — Verify for Accuracy)';

        if ($provider === 'openai' && $openaiKey !== '') {
            $reply = self::callOpenAi($openaiKey, $cleanPrompt, $lang, $mode);
            if ($reply !== null) {
                $sourceLabel = 'AI-Generated (OpenAI — Verify for Accuracy)';
            }
        } elseif ($provider === 'gemini' && $geminiKey !== '') {
            $reply = self::callGemini($geminiKey, $cleanPrompt, $lang, $mode);
            if ($reply !== null) {
                $sourceLabel = 'AI-Generated (Gemini — Verify for Accuracy)';
            }
        }

        if ($reply === null) {
            $reply = self::localTutorReply($cleanPrompt, $lang, $mode);
        }

        $pdo->prepare('INSERT INTO ai_conversations (user_id, session_key, role, message, source_label) VALUES (?, ?, ?, ?, ?)')
            ->execute([$uid, $sessionKey, 'assistant', $reply, $sourceLabel]);

        return [
            'reply' => $reply,
            'source_label' => $sourceLabel,
            'ai_generated' => true,
            'disclaimer' => 'This response is generated by SmartEdu AI Assistant. Always cross-verify formulas, numerical results, and official exam details with your textbook or syllabus.',
        ];
    }

    private static function callOpenAi(string $apiKey, string $prompt, string $lang, string $mode): ?string
    {
        $model = Validator::getSetting('OPENAI_MODEL', OPENAI_MODEL, false);
        $langName = SUPPORTED_LANGUAGES[$lang]['name'] ?? 'English';
        $sys = "You are SmartEdu AI Learning Assistant for Indian school (Class 8-12), Diploma, Engineering, Railway (RRB), and Competitive Exam (SSC/UPSC/Banking/JEE/NEET) students. Respond clearly in {$langName} with structured headings, formulas, step-by-step calculations, shortcut tricks when relevant, and conceptual explanations. Mode: {$mode}.";

        $ch = curl_init('https://api.openai.com/v1/chat/completions');
        if ($ch === false) {
            return null;
        }
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_HTTPHEADER => [
                'Content-Type: application/json',
                'Authorization: Bearer ' . $apiKey,
            ],
            CURLOPT_POSTFIELDS => json_encode([
                'model' => $model,
                'messages' => [
                    ['role' => 'system', 'content' => $sys],
                    ['role' => 'user', 'content' => $prompt],
                ],
                'temperature' => 0.4,
            ]),
        ]);
        $resp = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($resp === false || $code < 200 || $code >= 300) {
            return null;
        }
        $data = json_decode((string) $resp, true);
        return $data['choices'][0]['message']['content'] ?? null;
    }

    private static function callGemini(string $apiKey, string $prompt, string $lang, string $mode): ?string
    {
        $model = Validator::getSetting('GEMINI_MODEL', GEMINI_MODEL, false);
        $langName = SUPPORTED_LANGUAGES[$lang]['name'] ?? 'English';
        $url = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent?key=" . urlencode($apiKey);
        $fullPrompt = "You are SmartEdu AI Learning Assistant. Reply in {$langName} with clean step-by-step educational structure (Mode: {$mode}). Student question:\n{$prompt}";

        $ch = curl_init($url);
        if ($ch === false) {
            return null;
        }
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
            CURLOPT_POSTFIELDS => json_encode([
                'contents' => [['parts' => [['text' => $fullPrompt]]]],
            ]),
        ]);
        $resp = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($resp === false || $code < 200 || $code >= 300) {
            return null;
        }
        $data = json_decode((string) $resp, true);
        return $data['candidates'][0]['content']['parts'][0]['text'] ?? null;
    }

    private static function localTutorReply(string $prompt, string $lang, string $mode): string
    {
        $lower = strtolower($prompt);
        $pdo = Database::pdo();

        // Arithmetic expression helper (safe, limited to numbers & + - * / ^ ( ) )
        if (preg_match('/(?:solve|calculate|compute|evaluate)?\s*([\d\.\s\+\-\*\/\(\)]+)/i', $prompt, $m) && preg_match('/[\+\-\*\/]/', $m[1])) {
            $expr = preg_replace('/\s+/', '', $m[1]) ?? '';
            if (preg_match('/^[0-9\+\-\*\/\(\)\.]+$/', $expr) && strlen($expr) <= 60) {
                // Safe tokenizer for simple arithmetic
                $result = self::safeEvalArithmetic($expr);
                if ($result !== null) {
                    return "### Step-by-Step Calculation\n\n**Expression:** `{$expr}`\n\n1. Apply **BODMAS / PEMDAS** order (Brackets → Orders → Division/Multiplication → Addition/Subtraction).\n2. Evaluating `{$expr}` gives: **{$result}**\n\n**Tip:** Double-check bracket placement and decimal positions for competitive exams.\n\n*Want me to explain a formula or generate practice questions on this topic?*";
                }
            }
        }

        // Quiz generator from actual DB questions
        if (str_contains($lower, 'quiz') || str_contains($lower, 'practice question') || $mode === 'quiz') {
            $keyword = '';
            foreach (['physics', 'newton', 'ohm', 'math', 'algebra', 'trigonometry', 'percentage', 'railway', 'rrb', 'ssc', 'sql', 'python', 'java', 'history', 'chemistry', 'biology', 'account'] as $kw) {
                if (str_contains($lower, $kw)) {
                    $keyword = $kw;
                    break;
                }
            }
            if ($keyword !== '') {
                $stmt = $pdo->prepare("SELECT question_text, option_a, option_b, option_c, option_d, correct_option, explanation, shortcut_trick FROM questions WHERE ai_review_status = 'approved' AND (LOWER(question_text) LIKE ? OR LOWER(topic_name) LIKE ? OR LOWER(explanation) LIKE ?) LIMIT 3");
                $like = '%' . $keyword . '%';
                $stmt->execute([$like, $like, $like]);
                $rows = $stmt->fetchAll();
            } else {
                $rows = $pdo->query("SELECT question_text, option_a, option_b, option_c, option_d, correct_option, explanation, shortcut_trick FROM questions WHERE ai_review_status = 'approved' ORDER BY RANDOM() LIMIT 3")->fetchAll();
            }

            if ($rows) {
                $out = "### Practice Mini-Quiz (Sample Practice Questions)\n\n";
                foreach ($rows as $i => $r) {
                    $num = $i + 1;
                    $out .= "**Q{$num}. {$r['question_text']}**\n";
                    $out .= "- A) {$r['option_a']}\n- B) {$r['option_b']}\n- C) {$r['option_c']}\n- D) {$r['option_d']}\n";
                    $out .= "> **Answer:** {$r['correct_option']} — {$r['explanation']}\n";
                    if (!empty($r['shortcut_trick'])) {
                        $out .= "> **Shortcut:** {$r['shortcut_trick']}\n";
                    }
                    $out .= "\n";
                }
                return $out . "*Note: These are sample practice questions drawn from your SmartEdu database. To enable live external LLM responses, add an OpenAI or Gemini API key inside **Admin Panel → Settings & APIs**.*";
            }
        }

        // Known concept library
        $concepts = [
            'newton' => "### Newton's Three Laws of Motion\n\n1. **First Law (Inertia):** An object stays at rest or in uniform motion unless acted upon by a net external force.\n   - *Example:* Passengers jerk forward when a bus stops suddenly.\n2. **Second Law (F = ma):** Rate of change of momentum is directly proportional to the applied force.\n   - **Formula:** `F = m × a` (Force in Newtons `N`, mass `m` in kg, acceleration `a` in m/s²)\n   - *Hindi:* न्यूटन का गति का दूसरा नियम: बल = द्रव्यमान × त्वरण (`F = m × a`)\n3. **Third Law (Action–Reaction):** Every action has an equal and opposite reaction acting on *different* bodies.\n\n**Exam Numerical Example:**\nFind the force needed to accelerate a `5 kg` mass at `4 m/s²`.\n- Given: `m = 5 kg`, `a = 4 m/s²`\n- Formula: `F = m × a = 5 × 4 = 20 N` ✅",
            'ohm' => "### Ohm's Law (Electrical & Physics)\n\nAt constant temperature, the current (`I`) through a conductor is directly proportional to the voltage (`V`) across it.\n\n- **Formula:** `V = I × R`\n- `I = V / R` (Current in Ampere)\n- `R = V / I` (Resistance in Ohm `Ω`)\n\n**Memory Triangle Trick:** Cover the quantity you want to find in **V / (I × R)**.\n\n**Solved Example:** If `V = 12 V` and `R = 4 Ω`, then `I = 12 / 4 = 3 A`.",
            'quadratic' => "### Quadratic Equations — Step-by-Step Guide\n\n**Standard Form:** `ax² + bx + c = 0` (where `a ≠ 0`)\n\n**Quadratic Formula:**\n`x = (-b ± √(b² - 4ac)) / (2a)`\n\n**Discriminant (`D = b² - 4ac`):**\n- `D > 0` → Two distinct real roots\n- `D = 0` → Two equal real roots\n- `D < 0` → No real roots (complex conjugates)\n\n**Sum & Product of Roots:**\n- `α + β = -b/a`\n- `α × β = c/a`",
            'percentage' => "### Percentage Shortcut Tricks (Railway & SSC)\n\n**Core Conversions to Memorize:**\n- `1/2 = 50%` | `1/3 = 33.33%` | `1/4 = 25%` | `1/5 = 20%`\n- `1/6 = 16.67%` | `1/8 = 12.5%` | `1/12 = 8.33%`\n\n**Successive Change Formula:**\nNet change `% = x + y + (xy / 100)`\n- *Example:* +20% then -10% → `20 - 10 + (20×-10)/100 = 10 - 2 = +8%`.\n\n**AB Rule:** If A is `25%` (`1/4`) more than B, then B is `1/(4+1) = 1/5 = 20%` less than A!",
            'sql' => "### SQL Quick Revision (Engineering & IT Exams)\n\n**Command Categories:**\n- **DDL** (Structure): `CREATE`, `ALTER`, `DROP`, `TRUNCATE`\n- **DML** (Data): `SELECT`, `INSERT`, `UPDATE`, `DELETE`\n- **DCL** (Access): `GRANT`, `REVOKE`\n- **TCL** (Transactions): `COMMIT`, `ROLLBACK`, `SAVEPOINT`\n\n**WHERE vs HAVING:**\n- `WHERE` filters *rows before* grouping (`GROUP BY`).\n- `HAVING` filters *groups after* aggregation (`COUNT`, `SUM`, `AVG`).\n\n**Example:**\n```sql\nSELECT department, COUNT(*) AS total\nFROM students\nWHERE active = 1\nGROUP BY department\nHAVING COUNT(*) > 5;\n```",
            'train' => "### Problems on Trains (RRB NTPC / ALP / Group D)\n\n**Unit Conversion Trick:**\n- `km/h → m/s`: multiply by **`5/18`**\n- `m/s → km/h`: multiply by **`18/5`**\n\n**Key Formulas:**\n- Crossing a pole/man: `Time = L_train / Speed`\n- Crossing a platform of length `L_p`: `Time = (L_train + L_p) / Speed`\n- Opposite directions: `Relative Speed = S1 + S2`\n- Same direction: `Relative Speed = |S1 - S2|`",
        ];

        foreach ($concepts as $kw => $content) {
            if (str_contains($lower, $kw)) {
                return $content . "\n\n*Ask another doubt, or click **Generate Quiz** to test yourself!*";
            }
        }

        // Search DB chapters for matching study material
        $words = array_filter(explode(' ', preg_replace('/[^a-zA-Z0-9\s]/', '', $lower) ?? ''), fn($w) => strlen($w) >= 4);
        foreach (array_slice($words, 0, 4) as $w) {
            $stmt = $pdo->prepare('SELECT ch.title, ch.summary, ch.formula_sheet, ch.key_definitions, s.name AS subject_name FROM chapters ch JOIN subjects s ON s.id = ch.subject_id WHERE LOWER(ch.title) LIKE ? OR LOWER(ch.summary) LIKE ? OR LOWER(ch.detailed_notes) LIKE ? LIMIT 1');
            $stmt->execute(["%{$w}%", "%{$w}%", "%{$w}%"]);
            $ch = $stmt->fetch();
            if ($ch) {
                $msg = "### Study Summary: {$ch['title']} ({$ch['subject_name']})\n\n{$ch['summary']}\n\n";
                if (!empty($ch['key_definitions'])) {
                    $msg .= "**Key Definitions:**\n{$ch['key_definitions']}\n\n";
                }
                if (!empty($ch['formula_sheet'])) {
                    $msg .= "**Important Formulas:**\n{$ch['formula_sheet']}\n\n";
                }
                return $msg . "*Tip: Open this chapter from the syllabus browser for full detailed notes, MCQs, and practice tests.*";
            }
        }

        return "### SmartEdu Study Assistant\n\nI received your question: **\"{$prompt}\"**\n\nRight now I am running in **offline local tutor mode** (no external OpenAI/Gemini API key is configured in Admin Settings yet).\n\nHere is how you can get instant rich help right now:\n1. **Ask about core topics:** e.g., *\"Explain Newton's Second Law\"*, *\"Ohm's Law numerical\"*, *\"Quadratic equations\"*, *\"Percentage shortcut tricks\"*, *\"Train formulas for RRB\"*, or *\"SQL WHERE vs HAVING\"*.\n2. **Ask for a Quiz:** e.g., *\"Generate a practice quiz on physics\"* or *\"Railway quiz\"*.\n3. **Solve Arithmetic:** e.g., *\"Solve (25 * 4) + 120 / 6\"*.\n4. **Enable Full AI:** An administrator can enter an **OpenAI** or **Gemini** API key securely under **Admin Panel → Settings & APIs** for live open-ended tutoring in all 11 languages.";
    }

    private static function safeEvalArithmetic(string $expr): ?string
    {
        // Only allow digits, decimal, + - * / ( )
        if (!preg_match('/^[0-9\.\+\-\*\/\(\)]+$/', $expr)) {
            return null;
        }
        $pos = 0;
        $len = strlen($expr);
        $parseExpr = null;

        $parseFactor = function () use (&$parseExpr, &$parseFactor, $expr, &$pos, $len): ?float {
            if ($pos >= $len) {
                return null;
            }
            if ($expr[$pos] === '(') {
                $pos++;
                $v = $parseExpr();
                if ($pos >= $len || $expr[$pos] !== ')') {
                    return null;
                }
                $pos++;
                return $v;
            }
            if ($expr[$pos] === '-') {
                $pos++;
                $v = $parseFactor();
                return $v === null ? null : -$v;
            }
            if (preg_match('/\G[0-9]+(?:\.[0-9]+)?/', $expr, $m, 0, $pos)) {
                $pos += strlen($m[0]);
                return (float) $m[0];
            }
            return null;
        };

        $parseTerm = function () use ($parseFactor, $expr, &$pos, $len): ?float {
            $left = $parseFactor();
            if ($left === null) {
                return null;
            }
            while ($pos < $len && ($expr[$pos] === '*' || $expr[$pos] === '/')) {
                $op = $expr[$pos++];
                $right = $parseFactor();
                if ($right === null || ($op === '/' && abs($right) < 1e-12)) {
                    return null;
                }
                $left = $op === '*' ? $left * $right : $left / $right;
            }
            return $left;
        };

        $parseExpr = function () use ($parseTerm, $expr, &$pos, $len): ?float {
            $left = $parseTerm();
            if ($left === null) {
                return null;
            }
            while ($pos < $len && ($expr[$pos] === '+' || $expr[$pos] === '-')) {
                $op = $expr[$pos++];
                $right = $parseTerm();
                if ($right === null) {
                    return null;
                }
                $left = $op === '+' ? $left + $right : $left - $right;
            }
            return $left;
        };

        $res = $parseExpr();
        if ($res === null || $pos !== $len) {
            return null;
        }
        return abs($res - round($res)) < 1e-9 ? (string) (int) round($res) : number_format($res, 4, '.', '');
    }
}

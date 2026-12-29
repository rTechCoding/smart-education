<?php
declare(strict_types=1);
  
require_once dirname(__DIR__) . '/config/config.php';
use SmartEdu\Controllers\ApiRouter;
use SmartEdu\Controllers\PdfNotesController;
use SmartEdu\Core\Database;
use SmartEdu\Core\Security;
 
// Ensure DB bootstrapped cleanly 
Database::pdo();
Security::startSession();
  
$uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

// Dispatch API Routes
if (str_starts_with($uri, '/api/') || $uri === '/api') {
    ApiRouter::dispatch($method, $uri);
}

// Print-ready A4 PDF Study Notes & Solved Booklets
if (str_starts_with($uri, '/notes/pdf/')) {
    PdfNotesController::handle($uri);
}

// Route /admin to separate admin portal
if ($uri === '/admin' || $uri === '/admin/' || str_starts_with($uri, '/admin/')) {
    require __DIR__ . '/admin/index.php';
    exit;
}
 
$csrf = Security::csrfToken();
?><!DOCTYPE html>
<html lang="en" dir="ltr" data-theme="light">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="description" content="SmartEdu — All-in-One Education & Exam Preparation Platform from Class 8th to Class 12th, Diploma, Engineering, Railway (RRB), SSC, Banking, UPSC, JEE & NEET." />
  <meta name="csrf-token" content="<?= htmlspecialchars($csrf, ENT_QUOTES, 'UTF-8') ?>" />
  <title>SmartEdu — All-in-One Education &amp; Exam Preparation Platform </title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/assets/css/styles.css?v=9" />
</head>
<body>
  <div class="app-shell">
    <!-- Left Navigation Sidebar -->
    <aside class="sidebar" id="sidebar" aria-label="Primary Navigation">
      <div class="sidebar-brand">
        <a href="/" data-link class="brand-link">
          <div class="brand-logo" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
          </div>
          <div>
            <span class="brand-title">Smart<span>Edu</span></span>
            <small class="brand-sub">Learn • Practice • Excel</small>
          </div>
        </a>
        <button type="button" class="sidebar-close icon-btn" id="sidebar-close" aria-label="Close navigation">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>

      <nav class="sidebar-nav" id="sidebar-nav">
        <div class="nav-group-label" data-i18n="nav_main">MAIN</div>
        <a href="/" data-link class="nav-item" data-route="/">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
          <span data-i18n="nav_home">Home</span>
        </a>
        <a href="/category/school-primary-secondary" data-link class="nav-item" data-route="/category/school-primary-secondary">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
          <span data-i18n="nav_school">School Education</span>
        </a>
        <div class="nav-sub-links">
          <a href="/program/class-8" data-link>Class 8th</a>
          <a href="/program/class-9" data-link>Class 9th</a>
          <a href="/program/class-10" data-link>Class 10th</a>
          <a href="/program/class-11" data-link>Class 11th</a>
          <a href="/program/class-12" data-link>Class 12th</a>
        </div>
        <a href="/category/higher-secondary" data-link class="nav-item" data-route="/category/higher-secondary">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 2v7.31"/><path d="M14 9.3V1.99"/><path d="M8.5 2h7"/><path d="M14 9.3a6.5 6.5 0 1 1-4 0"/><path d="M5.52 16h12.96"/></svg>
          <span data-i18n="nav_higher_sec">Higher Secondary</span>
        </a>
        <a href="/category/diploma-polytechnic" data-link class="nav-item" data-route="/category/diploma-polytechnic">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 18a1 1 0 0 0 1 1h18a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v2z"/><path d="M10 10V5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5"/><path d="M4 15v-3a6 6 0 0 1 6-6"/><path d="M14 6a6 6 0 0 1 6 6v3"/></svg>
          <span data-i18n="nav_diploma">Diploma</span>
        </a>
        <a href="/category/engineering-technical" data-link class="nav-item" data-route="/category/engineering-technical">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
          <span data-i18n="nav_engineering">Engineering</span>
        </a>

        <div class="nav-group-label" data-i18n="nav_exams_grp">EXAMS &amp; PRACTICE</div>
        <a href="/category/railway-exams" data-link class="nav-item" data-route="/category/railway-exams">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="16" height="16" x="4" y="3" rx="2"/><path d="M4 11h16"/><path d="M12 3v8"/><path d="m8 19-2 3"/><path d="m18 22-2-3"/><path d="M8 15h.01"/><path d="M16 15h.01"/></svg>
          <span data-i18n="nav_railway">Railway Exams</span>
        </a>
        <a href="/category/competitive-exams" data-link class="nav-item" data-route="/category/competitive-exams">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" x2="21" y1="22" y2="22"/><line x1="6" x2="6" y1="18" y2="11"/><line x1="10" x2="10" y1="18" y2="11"/><line x1="14" x2="14" y1="18" y2="11"/><line x1="18" x2="18" y1="18" y2="11"/><polygon points="12 2 20 7 4 7"/></svg>
          <span data-i18n="nav_competitive">Competitive Exams</span>
        </a>
        <a href="/papers" data-link class="nav-item" data-route="/papers">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/></svg>
          <span data-i18n="nav_papers">Previous Year Papers</span>
        </a>
        <a href="/practice" data-link class="nav-item" data-route="/practice">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>
          <span data-i18n="nav_practice">Practice Questions</span>
        </a>
        <a href="/mock-tests" data-link class="nav-item" data-route="/mock-tests">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M5 3 2 6"/><path d="m22 6-3-3"/></svg>
          <span data-i18n="nav_mock_tests">Mock Tests</span>
        </a>
        <a href="/ai" data-link class="nav-item nav-ai" data-route="/ai">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
          <span data-i18n="nav_ai">AI Learning Assistant</span>
          <span class="pill-mini">AI</span>
        </a>

        <div class="nav-group-label" data-i18n="nav_personal_grp">PERSONAL</div>
        <a href="/my-learning" data-link class="nav-item" data-route="/my-learning">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20v-6M6 20V10M18 20V4"/></svg>
          <span data-i18n="nav_my_learning">My Learning</span>
        </a>
        <a href="/profile" data-link class="nav-item" data-route="/profile">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          <span data-i18n="nav_profile">Student Profile</span>
        </a>
        <a href="/admin" class="nav-item nav-admin-link" id="sidebar-admin-link">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/></svg>
          <span>Admin Panel</span>
          <span class="pill-mini pill-gold">CMS</span>
        </a>
      </nav>
    </aside>
    <div class="sidebar-backdrop" id="sidebar-backdrop"></div>
    <button type="button" class="icon-btn sidebar-collapse-btn" id="student-collapse-btn" aria-label="Minimize or maximize sidebar" title="Minimize / Maximize Sidebar">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
    </button>

    <!-- Main Content Column -->
    <div class="main-column">
      <!-- Top Bar -->
      <header class="topbar">
        <div class="topbar-left">
          <button type="button" class="icon-btn mobile-menu-btn" id="menu-toggle" aria-label="Open menu">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="18" y2="18"/></svg>
          </button>
          <form class="global-search" id="global-search-form" role="search">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input type="search" id="global-search-input" placeholder="Search courses, subjects, chapters, questions, exams..." autocomplete="off" />
            <div class="search-dropdown" id="search-dropdown" hidden></div>
          </form>
        </div>
        <div class="topbar-right">
          <div class="lang-picker" title="Translate content across 11 languages">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" x2="22" y1="12" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
            <select id="lang-selector" aria-label="Select Language">
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
              <option value="ur">اردو (Urdu)</option>
              <option value="bn">বাংলা (Bengali)</option>
              <option value="mr">मराठी (Marathi)</option>
              <option value="ta">தமிழ் (Tamil)</option>
              <option value="te">తెలుగు (Telugu)</option>
              <option value="gu">ગુજરાતી (Gujarati)</option>
              <option value="pa">ਪੰਜਾਬੀ (Punjabi)</option>
              <option value="kn">ಕನ್ನಡ (Kannada)</option>
              <option value="ml">മലയാളം (Malayalam)</option>
            </select>
          </div>
          <div class="notif-wrap" style="position:relative;">
            <button type="button" class="icon-btn" id="student-notif-btn" aria-label="Notifications and upcoming exams" title="Notifications & Upcoming Exams" style="position:relative;">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
              <span id="student-notif-dot" style="position:absolute;top:2px;inset-inline-end:3px;width:8px;height:8px;border-radius:50%;background:#ef4444;border:1.5px solid var(--surface);" hidden></span>
            </button>
            <div id="student-notif-drop" class="search-dropdown" style="inset-inline-start:auto;inset-inline-end:0;width:min(320px,88vw);" hidden></div>
          </div>
          <button type="button" class="icon-btn" id="theme-toggle" aria-label="Toggle dark or light theme" title="Toggle Dark / Light Mode">
            <svg id="theme-icon-moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
          </button>
          <div id="auth-header-slot" class="auth-header-slot"></div>
        </div>
      </header>

      <!-- Dynamic SPA View Root -->
      <main id="app-main" class="app-main" tabindex="-1"></main>

      <!-- Footer -->
      <footer class="app-footer">
        <div>
          <strong>SmartEdu</strong> — All-in-One Education &amp; Exam Preparation Platform.
          <span class="footer-note">Demo content is clearly labeled as Sample Practice / Memory-Based Reference. Upload verified official PDFs via the separate Admin Panel.</span>
        </div>
        <div class="footer-links">
          <a href="/papers" data-link>PYQ Library</a>
          <a href="/mock-tests" data-link>Mock Tests</a>
          <a href="/ai" data-link>AI Assistant</a>
          <a href="/admin">Admin Portal</a>
        </div>
      </footer>
    </div>
  </div>

  <!-- Curved Floating Notch Mobile Bottom Navigation -->
  <nav class="mobile-bottom-nav" id="mobile-bottom-nav" aria-label="Mobile Navigation" data-active-idx="0">
    <div class="mob-nav-track" id="mob-nav-track" aria-hidden="true">
      <div class="mob-notch-slider" id="mob-notch-slider">
        <svg viewBox="0 0 112 68" class="mob-notch-svg" preserveAspectRatio="none">
          <path d="M0,0 L16,0 C28,0 32,36 56,36 C80,36 84,0 96,0 L112,0 L112,68 L0,68 Z" fill="currentColor"/>
        </svg>
        <div class="mob-bubble" id="mob-bubble"></div>
      </div>
    </div>
    <a href="/" data-link data-route="/" data-idx="0" class="mob-tab active">
      <span class="mob-ico"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg></span>
      <span class="mob-lbl">Home</span>
    </a>
    <a href="/practice" data-link data-route="/practice" data-idx="1" class="mob-tab">
      <span class="mob-ico"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg></span>
      <span class="mob-lbl">Practice</span>
    </a>
    <a href="/mock-tests" data-link data-route="/mock-tests" data-idx="2" class="mob-tab">
      <span class="mob-ico"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M5 3 2 6"/><path d="m22 6-3-3"/></svg></span>
      <span class="mob-lbl">Tests</span>
    </a>
    <a href="/ai" data-link data-route="/ai" data-idx="3" class="mob-tab">
      <span class="mob-ico"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg></span>
      <span class="mob-lbl">AI Tutor</span>
    </a>
    <a href="/my-learning" data-link data-route="/my-learning" data-idx="4" class="mob-tab">
      <span class="mob-ico"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20v-6M6 20V10M18 20V4"/></svg></span>
      <span class="mob-lbl">Progress</span>
    </a>
  </nav>

  <!-- Toast Container & Modal Root -->
  <div id="toast-container" class="toast-container" aria-live="polite"></div>
  <div id="modal-root"></div>

  <script type="module" src="/assets/js/app.js?v=5"></script>
</body>
</html>

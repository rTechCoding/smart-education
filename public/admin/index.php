<?php
declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/config/config.php';
 
use SmartEdu\Core\Database;
use SmartEdu\Core\Security;

Database::pdo();
Security::startSession();
$csrf = Security::csrfToken();
?><!DOCTYPE html>
<html lang="en" data-theme="light">
<head> 
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="csrf-token" content="<?= htmlspecialchars($csrf, ENT_QUOTES, 'UTF-8') ?>" />
  <title>SmartEdu — Admin &amp; Teacher Control Center </title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/assets/css/styles.css?v=6" />
  <style>
    .admin-shell-bar { background: linear-gradient(135deg, #0b1f4d, #1d4ed8); color: #fff; }
    .admin-shell-bar .brand-title, .admin-shell-bar .brand-sub { color: #fff; }
    .admin-shell-bar .brand-title span { color: #ffd02f; } 
    .admin-sidebar { background: #0b1f4d; border-inline-end: 1px solid rgba(255,255,255,0.08); }
    .admin-sidebar .nav-group-label { color: rgba(255,255,255,0.46); font-size: 0.64rem; letter-spacing: 0.09em; }
    .admin-sidebar .nav-item { color: rgba(255,255,255,0.82); cursor: pointer; border: 0; background: transparent; width: 100%; text-align: start; font-size: 0.85rem; }
    .admin-sidebar .nav-item:hover { background: rgba(255,255,255,0.1); color: #fff; }
    .admin-sidebar .nav-item.active { background: linear-gradient(135deg, #1d63ed, #3b82f6); color: #fff; font-weight: 600; box-shadow: 0 4px 12px rgba(29,99,237,0.35); }
    .admin-login-wrap { min-height: 100vh; display: grid; place-items: center; padding: 1.5rem; background: radial-gradient(circle at top right, #dbeafe, #f3f7ff 55%, #e0e7ff); }
  
    .adm-topbar { gap: 0.75rem; }
    .adm-topbar-left { display: flex; align-items: center; gap: 0.65rem; min-width: 0; flex: 1; }
    .adm-topbar-right { display: flex; align-items: center; gap: 0.5rem; flex-shrink: 0; }
    .adm-search { max-width: 280px; }
    .adm-drop-wrap { position: relative; }
    .adm-drop-menu {
      position: absolute; inset-inline-end: 0; top: calc(100% + 8px); min-width: 215px;
      background: var(--surface); border: 1px solid var(--border); border-radius: 14px;
      box-shadow: var(--shadow-lg); padding: 0.45rem; z-index: 95;
    }
    .adm-drop-item {
      display: flex; align-items: center; gap: 0.55rem; width: 100%; border: 0; background: transparent;
      color: var(--text-primary); font-size: 0.84rem; font-weight: 600; padding: 0.55rem 0.75rem;
      border-radius: 9px; cursor: pointer; text-align: start; text-decoration: none;
    }
    .adm-drop-item:hover { background: var(--primary-soft); color: var(--primary); }
    .adm-drop-item.danger { color: var(--danger); }
    .adm-drop-item.danger:hover { background: var(--danger-soft); }
    .adm-badge-dot {
      position: absolute; top: -2px; inset-inline-end: -2px;
      min-width: 17px; height: 17px; padding: 0 4px; border-radius: 999px;
      background: #dc2626; color: #fff; font-size: 0.64rem; font-weight: 800;
      display: grid; place-items: center; border: 2px solid var(--surface);
    }
    .adm-badge-dot[hidden], .adm-nav-count[hidden], .adm-drop-menu[hidden] { display: none !important; }
    .adm-nav-count {
      margin-inline-start: auto; font-size: 0.68rem; font-weight: 800; padding: 0.1rem 0.45rem;
      border-radius: 999px; background: #ef4444; color: #fff; 
    }
    .adm-profile-btn {
      display: flex; align-items: center; gap: 0.5rem; padding: 0.22rem 0.65rem 0.22rem 0.24rem;
      border-radius: 999px; border: 1px solid var(--border); background: var(--bg);
      color: var(--text-primary); cursor: pointer; font-size: 0.82rem; font-weight: 600;
    }
    .adm-profile-btn:hover { border-color: var(--primary); }
    .adm-title-wrap { min-width: 0; }
    .adm-crumb { font-size: 0.67rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; display: block; line-height: 1; }
    @media (max-width: 1080px) { .adm-search { display: none; } .adm-view-site-lbl { display: none; } }
    @media (max-width: 680px) { .adm-user-name, .adm-quick-lbl, .adm-crumb { display: none; } .adm-profile-btn { padding: 0.15rem; } }
  </style>
</head>
<body>
  <div id="admin-root"></div>
  <div id="toast-container" class="toast-container" aria-live="polite"></div>
  <div id="modal-root"></div>
  <script type="module" src="/assets/js/admin.js?v=2"></script>
</body>
</html>

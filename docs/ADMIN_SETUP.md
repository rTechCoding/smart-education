# SmartEdu Admin & Teacher Portal Guide

The Admin & Teacher Panel runs as a **separate standalone portal** at **`/admin`** (`public/admin/index.php`).

## Default Demo Credentials

| Role | Email | Password | Permissions |
|---|---|---|---|
| **Admin** | `admin@smartedu.app` | `Admin@SmartEdu2026!` | Full platform access: CMS, users, roles, announcements, subscriptions, encrypted API keys, audit logs |
| **Teacher** | `teacher@smartedu.app` | `Teacher@SmartEdu2026!` | Courses, subjects, chapters, questions, bulk import, PYQ papers, mock tests, translations, AI review |
| **Student** | `student@smartedu.app` | `Student@SmartEdu2026!` | Student dashboard, progress tracking, bookmarks, mock tests (cannot enter `/admin`) |

> **Security Notice**: Change all default passwords immediately before any public deployment.

## Honest Content Labeling Policy

SmartEdu distinguishes 4 question/paper source types:
1. **`official_verified` / `verified_pyq`** — Official published board/exam question papers uploaded by Admin.
2. **`memory_based` / `memory_based_pyq`** — Structure/pattern references based on candidate recall.
3. **`sample_practice`** — Curated practice questions and blueprints.
4. **`ai_generated`** — AI-assisted practice questions requiring review before approval.

## Enabling Live AI & External Translation

Sign in as **Admin → Settings & API Keys**:
- Select **AI Provider**: `openai` or `gemini` and paste your API key (stored AES-256-CBC encrypted in `site_settings`).
- Optionally add a LibreTranslate-compatible or custom **Translation API URL & Key**.

# SmartEdu — All-in-One Education & Exam Preparation Platform

SmartEdu is a full-stack, responsive PHP 8.2+ learning management & exam preparation platform supporting students from **Class 8th to Class 12th (Science, Commerce, Arts)**, **Diploma & Polytechnic (Sem 1–6)**, **Engineering (B.Tech CSE/IT/ME/Civil/EE/ECE/AI&ML/DS with C/C++/Java/Python/SQL coding labs)**, **Railway Recruitment (RRB NTPC, Group D, ALP, Technician, JE, RPF)**, and **Competitive Exams (SSC, Banking, UPSC, State PCS, CTET, CUET, JEE Main, NEET, Defence)**.

---
 
## Features Implemented

- **Premium White & Blue UI/UX** with dark/light theme toggle, responsive sidebar + mobile bottom navigation, skeleton loaders, smooth transitions, and `Plus Jakarta Sans` + `Inter` typography.
- **Complete Syllabus Hierarchy**: Category → Course/Class/Branch/Exam → Subject (with stream & semester filters) → Chapter (notes, definitions, formula sheets, important questions, printable view) → Interactive Lessons (theory, numericals, C/C++/Java/Python/SQL code snippets, completion tracking).
- **Advanced Q&A Bank**: Instant answer check, step-by-step calculation, wrong-options analysis, logical reasoning, shortcut tricks, formula used, difficulty & honest source labeling, bookmarking, and error reporting.
- **Previous 10 Years' Question Paper Library**: Filters by category, year, paper type (`Official Verified`, `Memory-Based`, `Sample Practice`), transparency policy, PDF download tracking, and online practice mode.
- **11-Language Multilingual Translator**: English, Hindi, Urdu (automatic RTL layout!), Bengali, Marathi, Tamil, Telugu, Gujarati, Punjabi, Kannada, and Malayalam. Includes curated DB translations + optional external Translation API + bilingual toggle.
- **Smart AI Learning Assistant**: Chat UI with local structured tutor (formula/concept library, arithmetic step-by-step solver, DB quiz generator) + optional encrypted OpenAI / Gemini API integration. All AI responses are clearly labeled.
- **Online CBT Mock Examination Engine**: Fullscreen mode, countdown timer, auto-save, Mark for Review, Question Palette, negative marking, topic-wise breakdown, detailed solution review, and honest rank/percentile (shown only with real peer attempts).
- **Separate Admin & Teacher Control Center (`/admin`)**: Standalone CMS portal with RBAC (`admin`, `teacher`, `student`), full CRUD for courses/subjects/chapters/questions/papers/mock tests/translations, **Bulk JSON Question Importer**, PDF/Video uploads, reported issues & AI review queue, user management, announcements, subscriptions, AES-256-CBC encrypted API keys, and audit logs.

---

## Quick Start (Zero-Setup SQLite Mode)

```powershell
cd "UI-UX Degine\SmartEdu"
php -S 127.0.0.1:8090 -t public public/router.php
```
Or double-click **`run-server.bat`**.

- **Student App**: `http://127.0.0.1:8090/`
- **Separate Admin & Teacher Portal**: `http://127.0.0.1:8090/admin`

For production MySQL setup, set `DB_DRIVER=mysql` in `.env` and import `database/smartedu_mysql.sql`.

See [docs/ADMIN_SETUP.md](docs/ADMIN_SETUP.md) for demo login credentials and CMS instructions.

/**
 * SmartEdu API Client, UI Helpers & 11-Language Dictionary
 */
export const State = {
  user: null,
  csrf: document.querySelector('meta[name="csrf-token"]')?.content || '',
  lang: localStorage.getItem('smartedu_lang') || 'en',
  theme: localStorage.getItem('smartedu_theme') || 'light',
  languages: {},
};

export function setCsrfToken(token) {
  if (!token) return;
  State.csrf = token;
  const meta = document.querySelector('meta[name="csrf-token"]');
  if (meta) meta.setAttribute('content', token);
}

export const Api = {
  async request(method, path, body = null, _retried = false) {
    const headers = { Accept: 'application/json' };
    if (State.csrf) headers['X-CSRF-Token'] = State.csrf;
    const opts = { method, headers, credentials: 'same-origin' };
    if (body !== null && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    } else if (body instanceof FormData) {
      opts.body = body;
    }
    const res = await fetch('/api' + path, opts);
    // Auto-refresh stale CSRF token across tabs once (e.g. after logout in another tab)
    if (res.status === 419 && !_retried && path !== '/bootstrap') {
      try {
        const bootRes = await fetch('/api/bootstrap', { credentials: 'same-origin' });
        const bootJson = await bootRes.json();
        if (bootJson?.data?.csrf_token) {
          setCsrfToken(bootJson.data.csrf_token);
          return Api.request(method, path, body, true);
        }
      } catch {}
    }
    const json = await res.json().catch(() => ({ ok: false, message: 'Unexpected server response.' }));
    if (!res.ok || !json.ok) {
      const err = new Error(json.message || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return json;
  },
  get: (path) => Api.request('GET', path),
  post: (path, body = {}) => Api.request('POST', path, body),
  put: (path, body = {}) => Api.request('PUT', path, body),
  del: (path) => Api.request('DELETE', path),
};

export function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function showToast(msg, type = 'info') {
  const c = document.getElementById('toast-container');
  if (!c) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => el.remove(), 3400);
}

export function openModal(title, bodyHtml, onMount = null) {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.innerHTML = `
    <div class="modal-overlay" id="active-modal-overlay">
      <div class="modal-card" role="dialog" aria-modal="true">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.9rem;">
          <h3 style="margin:0;">${esc(title)}</h3>
          <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Close">✕</button>
        </div>
        <div>${bodyHtml}</div>
      </div>
    </div>
  `;
  const close = () => { root.innerHTML = ''; };
  document.getElementById('modal-close-btn')?.addEventListener('click', close);
  document.getElementById('active-modal-overlay')?.addEventListener('click', (e) => {
    if (e.target.id === 'active-modal-overlay') close();
  });
  if (onMount) onMount(close);
}

export function sourceBadge(sourceType) {
  const map = {
    official_verified: ['Official Verified PYQ', 'badge-green'],
    verified_pyq: ['Official Verified PYQ', 'badge-green'],
    memory_based: ['Memory-Based Reference', 'badge-orange'],
    memory_based_pyq: ['Memory-Based Reference', 'badge-orange'],
    ai_generated: ['AI-Generated Practice', 'badge-purple'],
    sample_practice: ['Sample Practice', 'badge-blue'],
  };
  const [label, cls] = map[sourceType] || ['Practice Item', 'badge-blue'];
  return `<span class="badge ${cls}">${esc(label)}</span>`;
}

export function diffBadge(diff) {
  const cls = diff === 'Easy' ? 'badge-green' : diff === 'Hard' ? 'badge-red' : 'badge-gold';
  return `<span class="badge ${cls}">${esc(diff || 'Medium')}</span>`;
}

export function renderMarkdownLite(text) {
  let s = esc(text || '');
  const tokens = [];
  const stash = (html) => {
    const idx = tokens.push(html) - 1;
    return `%%SE_TOK_${idx}%%`;
  };
  // Protect fenced and inline code blocks before bold/italic parsing
  s = s.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => stash(`<pre class="code-block"><code>${code}</code></pre>`));
  s = s.replace(/`([^`]+)`/g, (_, code) => stash(`<code style="background:var(--bg-subtle);padding:0.1rem 0.35rem;border-radius:6px;font-size:0.86em;">${code}</code>`));
  s = s.replace(/^### (.+)$/gm, '<h4 style="margin:0.65rem 0 0.3rem;color:var(--primary);">$1</h4>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  s = s.replace(/^&gt; (.+)$/gm, '<div style="padding:0.4rem 0.7rem;border-inline-start:3px solid var(--green);background:var(--green-soft);border-radius:6px;margin:0.3rem 0;">$1</div>');
  s = s.replace(/^- (.+)$/gm, '<div style="padding-inline-start:0.8rem;">• $1</div>');
  s = s.replace(/\n/g, '<br>');
  s = s.replace(/%%SE_TOK_(\d+)%%/g, (_, i) => tokens[Number(i)]);
  return s;
}

export function skeletonGrid(count = 4) {
  return `<div class="card-grid">${Array.from({ length: count }).map(() => `<div class="skeleton" style="height:150px;"></div>`).join('')}</div>`;
}

export const UI_DICT = {
  en: { nav_main: 'MAIN', nav_exams_grp: 'EXAMS & PRACTICE', nav_personal_grp: 'PERSONAL', search_ph: 'Search courses, subjects, chapters, questions, exams...', nav_home: 'Home', nav_school: 'School Education', nav_higher_sec: 'Higher Secondary', nav_diploma: 'Diploma', nav_engineering: 'Engineering', nav_railway: 'Railway Exams', nav_competitive: 'Competitive Exams', nav_papers: 'Previous Year Papers', nav_practice: 'Practice Questions', nav_mock_tests: 'Mock Tests', nav_ai: 'AI Learning Assistant', nav_my_learning: 'My Learning', nav_profile: 'Student Profile' },
  hi: { nav_main: 'मुख्य', nav_exams_grp: 'परीक्षा और अभ्यास', nav_personal_grp: 'व्यक्तिगत', search_ph: 'कोर्स, विषय, अध्याय, प्रश्न, परीक्षा खोजें...', nav_home: 'होम', nav_school: 'स्कूल शिक्षा', nav_higher_sec: 'उच्च माध्यमिक', nav_diploma: 'डिप्लोमा', nav_engineering: 'इंजीनियरिंग', nav_railway: 'रेलवे परीक्षा', nav_competitive: 'प्रतियोगी परीक्षा', nav_papers: 'पिछले वर्षों के प्रश्न पत्र', nav_practice: 'अभ्यास प्रश्न', nav_mock_tests: 'मॉक टेस्ट', nav_ai: 'AI लर्निंग असिस्टेंट', nav_my_learning: 'मेरी पढ़ाई', nav_profile: 'छात्र प्रोफ़ाइल' },
  ur: { nav_main: 'اہم', nav_exams_grp: 'امتحانات اور مشق', nav_personal_grp: 'ذاتی', search_ph: 'کورسز، مضامین، ابواب، سوالات تلاش کریں...', nav_home: 'ہوم', nav_school: 'اسکول تعلیم', nav_higher_sec: 'ہائر سیکنڈری', nav_diploma: 'ڈپلومہ', nav_engineering: 'انجینئرنگ', nav_railway: 'ریلوے امتحانات', nav_competitive: 'مسابقتی امتحانات', nav_papers: 'پچھلے سال کے پرچے', nav_practice: 'مشقی سوالات', nav_mock_tests: 'ماک ٹیسٹ', nav_ai: 'AI لرننگ اسسٹنٹ', nav_my_learning: 'میری تعلیم', nav_profile: 'طالب علم پروفائل' },
  bn: { nav_main: 'প্রধান', nav_exams_grp: 'পরীক্ষা ও অনুশীলন', nav_personal_grp: 'ব্যক্তিগত', search_ph: 'কোর্স, বিষয়, অধ্যায়, প্রশ্ন খুঁজুন...', nav_home: 'হোম', nav_school: 'স্কুল শিক্ষা', nav_higher_sec: 'উচ্চ মাধ্যমিক', nav_diploma: 'ডিপ্লোমা', nav_engineering: 'ইঞ্জিনিয়ারিং', nav_railway: 'রেলওয়ে পরীক্ষা', nav_competitive: 'প্রতিযোগিতামূলক পরীক্ষা', nav_papers: 'বিগত বছরের প্রশ্নপত্র', nav_practice: 'অনুশীলন প্রশ্ন', nav_mock_tests: 'মক টেস্ট', nav_ai: 'AI লার্নিং অ্যাসিস্ট্যান্ট', nav_my_learning: 'আমার পড়াশোনা', nav_profile: 'ছাত্র প্রোফাইল' },
  mr: { nav_main: 'मुख्य', nav_exams_grp: 'परीक्षा व सराव', nav_personal_grp: 'वैयक्तिक', search_ph: 'कोर्स, विषय, प्रकरणे, प्रश्न शोधा...', nav_home: 'होम', nav_school: 'शालेय शिक्षण', nav_higher_sec: 'उच्च माध्यमिक', nav_diploma: 'डिप्लोमा', nav_engineering: 'अभियांत्रिकी', nav_railway: 'रेल्वे परीक्षा', nav_competitive: 'स्पर्धा परीक्षा', nav_papers: 'मागील प्रश्नपत्रिका', nav_practice: 'सराव प्रश्न', nav_mock_tests: 'मॉक टेस्ट', nav_ai: 'AI सहाय्यक', nav_my_learning: 'माझे शिक्षण', nav_profile: 'विद्यार्थी प्रोफाइल' },
  ta: { nav_main: 'முதன்மை', nav_exams_grp: 'தேர்வுகள் & பயிற்சி', nav_personal_grp: 'தனிப்பட்டது', search_ph: 'பாடங்கள், அத்தியாயங்கள், வினாக்களைத் தேடு...', nav_home: 'முகப்பு', nav_school: 'பள்ளி கல்வி', nav_higher_sec: 'மேல்நிலை கல்வி', nav_diploma: 'டிப்ளமோ', nav_engineering: 'பொறியியல்', nav_railway: 'ரயில்வே தேர்வுகள்', nav_competitive: 'போட்டித் தேர்வுகள்', nav_papers: 'முந்தைய வினாத்தாள்கள்', nav_practice: 'பயிற்சி வினாக்கள்', nav_mock_tests: 'மாதிரித் தேர்வுகள்', nav_ai: 'AI உதவியாளர்', nav_my_learning: 'எனது கற்றல்', nav_profile: 'மாணவர் சுயவிவரம்' },
  te: { nav_main: 'ప్రధానం', nav_exams_grp: 'పరీక్షలు & ప్రాక్టీస్', nav_personal_grp: 'వ్యక్తిగతం', search_ph: 'కోర్సులు, సబ్జెక్టులు, అధ్యాయాలు వెతకండి...', nav_home: 'హోమ్', nav_school: 'పాఠశాల విద్య', nav_higher_sec: 'ఇంటర్మీడియట్', nav_diploma: 'డిప్లొమా', nav_engineering: 'ఇంజనీరింగ్', nav_railway: 'రైల్వే పరీక్షలు', nav_competitive: 'పోటీ పరీక్షలు', nav_papers: 'గత సంవత్సరం పేపర్లు', nav_practice: 'ప్రాక్టీస్ ప్రశ్నలు', nav_mock_tests: 'మాక్ టెస్టులు', nav_ai: 'AI అసిస్టెంట్', nav_my_learning: 'నా అభ్యాసం', nav_profile: 'విద్యార్థి ప్రొఫైల్' },
  gu: { nav_main: 'મુખ્ય', nav_exams_grp: 'પરીક્ષા અને પ્રેક્ટિસ', nav_personal_grp: 'વ્યક્તિગત', search_ph: 'કોર્સ, વિષયો, પ્રકરણો, પ્રશ્નો શોધો...', nav_home: 'હોમ', nav_school: 'શાળા શિક્ષણ', nav_higher_sec: 'ઉચ્ચતર માધ્યમિક', nav_diploma: 'ડિપ્લોમા', nav_engineering: 'એન્જિનિયરિંગ', nav_railway: 'રેલવે પરીક્ષા', nav_competitive: 'સ્પર્ધાત્મક પરીક્ષા', nav_papers: 'પાછલા વર્ષના પેપર', nav_practice: 'પ્રેક્ટિસ પ્રશ્નો', nav_mock_tests: 'મોક ટેસ્ટ', nav_ai: 'AI સહાયક', nav_my_learning: 'મારું શિક્ષણ', nav_profile: 'વિદ્યાર્થી પ્રોફાઇલ' },
  pa: { nav_main: 'ਮੁੱਖ', nav_exams_grp: 'ਪ੍ਰੀਖਿਆਵਾਂ ਤੇ ਅਭਿਆਸ', nav_personal_grp: 'ਨਿੱਜੀ', search_ph: 'ਕੋਰਸ, ਵਿਸ਼ੇ, ਅਧਿਆਏ, ਪ੍ਰਸ਼ਨ ਖੋਜੋ...', nav_home: 'ਹੋਮ', nav_school: 'ਸਕੂਲ ਸਿੱਖਿਆ', nav_higher_sec: 'ਉੱਚ ਸੈਕੰਡਰੀ', nav_diploma: 'ਡਿਪਲੋਮਾ', nav_engineering: 'ਇੰਜੀਨੀਅਰਿੰਗ', nav_railway: 'ਰੇਲਵੇ ਪ੍ਰੀਖਿਆ', nav_competitive: 'ਮੁਕਾਬਲੇ ਦੀਆਂ ਪ੍ਰੀਖਿਆਵਾਂ', nav_papers: 'ਪਿਛਲੇ ਸਾਲ ਦੇ ਪੇਪਰ', nav_practice: 'ਅਭਿਆਸ ਪ੍ਰਸ਼ਨ', nav_mock_tests: 'ਮੌਕ ਟੈਸਟ', nav_ai: 'AI ਸਹਾਇਕ', nav_my_learning: 'ਮੇਰੀ ਪੜ੍ਹਾਈ', nav_profile: 'ਵਿਦਿਆਰਥੀ ਪ੍ਰੋਫਾਈਲ' },
  kn: { nav_main: 'ಮುಖ್ಯ', nav_exams_grp: 'ಪರೀಕ್ಷೆಗಳು & ಅಭ್ಯಾಸ', nav_personal_grp: 'ವೈಯಕ್ತಿಕ', search_ph: 'ಕೋರ್ಸ್, ವಿಷಯ, ಅಧ್ಯಾಯ, ಪ್ರಶ್ನೆ ಹುಡುಕಿ...', nav_home: 'ಮುಖಪುಟ', nav_school: 'ಶಾಲಾ ಶಿಕ್ಷಣ', nav_higher_sec: 'ಪದವಿ ಪೂರ್ವ', nav_diploma: 'ಡಿಪ್ಲೋಮಾ', nav_engineering: 'ಇಂಜಿನಿಯರಿಂಗ್', nav_railway: 'ರೈಲ್ವೆ ಪರೀಕ್ಷೆಗಳು', nav_competitive: 'ಸ್ಪರ್ಧಾತ್ಮಕ ಪರೀಕ್ಷೆಗಳು', nav_papers: 'ಹಿಂದಿನ ಪ್ರಶ್ನೆ ಪತ್ರಿಕೆಗಳು', nav_practice: 'ಅಭ್ಯಾಸ ಪ್ರಶ್ನೆಗಳು', nav_mock_tests: 'ಮಾಕ್ ಟೆಸ್ಟ್', nav_ai: 'AI ಸಹಾಯಕ', nav_my_learning: 'ನನ್ನ ಕಲಿಕೆ', nav_profile: 'ವಿದ್ಯಾರ್ಥಿ ಪ್ರೊಫೈಲ್' },
  ml: { nav_main: 'പ്രധാനം', nav_exams_grp: 'പരീക്ഷകളും പരിശീലനവും', nav_personal_grp: 'വ്യക്തിഗതം', search_ph: 'കോഴ്സുകൾ, വിഷയങ്ങൾ, അധ്യായങ്ങൾ തിരയുക...', nav_home: 'ഹോം', nav_school: 'സ്കൂൾ വിദ്യാഭ്യാസം', nav_higher_sec: 'ഹയർ സെക്കൻഡറി', nav_diploma: 'ഡിപ്ലോമ', nav_engineering: 'എഞ്ചിനീയറിംഗ്', nav_railway: 'റെയിൽവേ പരീക്ഷകൾ', nav_competitive: 'മത്സര പരീക്ഷകൾ', nav_papers: 'മുൻകാല ചോദ്യപ്പേപ്പറുകൾ', nav_practice: 'പരിശീലന ചോദ്യങ്ങൾ', nav_mock_tests: 'മോക്ക് ടെസ്റ്റ്', nav_ai: 'AI സഹായി', nav_my_learning: 'എന്റെ പഠനം', nav_profile: 'വിദ്യാർത്ഥി പ്രൊഫൈൽ' },
};

export function applyLanguageUI(lang) {
  State.lang = lang;
  localStorage.setItem('smartedu_lang', lang);
  const dict = UI_DICT[lang] || UI_DICT.en;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const k = el.getAttribute('data-i18n');
    if (dict[k]) el.textContent = dict[k];
  });
  const searchEl = document.getElementById('global-search-input');
  if (searchEl && dict.search_ph) searchEl.placeholder = dict.search_ph;
}

/* =====================================================================
   Live Full-Page Translator (DB Cached + Lossless Original Restore)
   ===================================================================== */
const ORIG_TEXT_MAP = new WeakMap();
let transRunId = 0;

function readLocalTransCache(lang) {
  try { return JSON.parse(localStorage.getItem('smartedu_tr_v1_' + lang) || '{}'); } catch { return {}; }
}
function writeLocalTransCache(lang, obj) {
  try {
    const keys = Object.keys(obj);
    if (keys.length > 600) {
      const trimmed = {};
      keys.slice(-500).forEach((k) => { trimmed[k] = obj[k]; });
      localStorage.setItem('smartedu_tr_v1_' + lang, JSON.stringify(trimmed));
      return;
    }
    localStorage.setItem('smartedu_tr_v1_' + lang, JSON.stringify(obj));
  } catch {}
}

function collectTranslatableNodes(container) {
  const skipTags = new Set(['SCRIPT', 'STYLE', 'CODE', 'PRE', 'INPUT', 'SELECT', 'TEXTAREA', 'SVG']);
  const nodes = [];
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      if (skipTags.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
      if (parent.closest('.no-translate, code, pre, svg')) return NodeFilter.FILTER_REJECT;
      const orig = ORIG_TEXT_MAP.has(node) ? ORIG_TEXT_MAP.get(node) : node.nodeValue;
      const trimmed = (orig || '').trim();
      if (trimmed.length < 2 || trimmed.length > 460) return NodeFilter.FILTER_REJECT;
      // Must contain at least 2 English letters (skips pure formulas/numbers/symbols)
      if (!/[a-zA-Z]{2,}/.test(trimmed)) return NodeFilter.FILTER_REJECT;
      // Skip formula equations (e.g. "d/dx(xⁿ) = n·xⁿ⁻¹" or "P(A|B) = P(A∩B) / P(B)")
      if (/[=∫∑√±≤≥∩∪]/.test(trimmed) && trimmed.split(/\s+/).length <= 8) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let n;
  while ((n = walker.nextNode())) {
    if (!ORIG_TEXT_MAP.has(n)) ORIG_TEXT_MAP.set(n, n.nodeValue);
    nodes.push(n);
  }
  return nodes;
}

export function restoreOriginalPage(container) {
  if (!container) return;
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    if (ORIG_TEXT_MAP.has(n)) n.nodeValue = ORIG_TEXT_MAP.get(n);
  }
}

export async function translatePageContent(container, lang, forceOriginal = false) {
  if (!container) return;
  const runId = ++transRunId;
  let banner = document.getElementById('page-trans-banner');

  if (lang === 'en') {
    restoreOriginalPage(container);
    banner?.remove();
    return;
  }

  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'page-trans-banner';
    banner.className = 'no-translate';
    banner.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.5rem;padding:0.6rem 1rem;margin-bottom:0.9rem;border-radius:12px;background:var(--purple-soft);border:1px solid rgba(106,56,212,0.22);font-size:0.82rem;font-weight:600;color:var(--text-primary);';
    container.prepend(banner);
  }

  const langInfo = (State.languages && State.languages[lang]) || { native: lang.toUpperCase(), name: lang.toUpperCase() };
  if (forceOriginal) {
    restoreOriginalPage(container);
    banner.innerHTML = `<span>🌐 Viewing <strong>Original English</strong> (selected language: ${esc(langInfo.native)})</span><button type="button" class="btn btn-primary btn-sm" id="btn-toggle-trans">Translate to ${esc(langInfo.native)}</button>`;
    document.getElementById('btn-toggle-trans')?.addEventListener('click', () => translatePageContent(container, lang, false));
    return;
  }

  banner.innerHTML = `<span>🌐 Translating content to <strong>${esc(langInfo.native)} (${esc(langInfo.name)})</strong>...</span><button type="button" class="btn btn-outline btn-sm" id="btn-toggle-trans">Show Original</button>`;
  document.getElementById('btn-toggle-trans')?.addEventListener('click', () => translatePageContent(container, lang, true));

  const nodes = collectTranslatableNodes(container);
  const cache = readLocalTransCache(lang);

  // Immediately apply anything already in localStorage cache
  const misses = [];
  const missSet = new Set();
  nodes.forEach((node) => {
    const orig = ORIG_TEXT_MAP.get(node) || '';
    const trimmed = orig.trim();
    if (cache[trimmed]) {
      const lead = orig.match(/^\s*/)?.[0] || '';
      const trail = orig.match(/\s*$/)?.[0] || '';
      node.nodeValue = lead + cache[trimmed] + trail;
    } else if (!missSet.has(trimmed)) {
      missSet.add(trimmed);
      misses.push(trimmed);
    }
  });

  // Translate remaining visible strings in chunks of 20 via backend API
  const toFetch = misses.slice(0, 60);
  if (toFetch.length) {
    for (let i = 0; i < toFetch.length; i += 20) {
      if (runId !== transRunId) return;
      const chunk = toFetch.slice(i, i + 20);
      try {
        const res = await Api.post('/translate/batch', { texts: chunk, lang });
        if (runId !== transRunId) return;
        const map = res.data?.translations || {};
        Object.assign(cache, map);
        writeLocalTransCache(lang, cache);
        nodes.forEach((node) => {
          const orig = ORIG_TEXT_MAP.get(node) || '';
          const trimmed = orig.trim();
          if (map[trimmed]) {
            const lead = orig.match(/^\s*/)?.[0] || '';
            const trail = orig.match(/\s*$/)?.[0] || '';
            node.nodeValue = lead + map[trimmed] + trail;
          }
        });
      } catch {
        break;
      }
    }
  }

  if (runId !== transRunId) return;
  banner.innerHTML = `<span>🌐 Translated to <strong>${esc(langInfo.native)} (${esc(langInfo.name)})</strong> — <small style="font-weight:500;color:var(--text-secondary);">Formulas preserved • Verify scientific terms</small></span><button type="button" class="btn btn-outline btn-sm" id="btn-toggle-trans">Show Original English</button>`;
  document.getElementById('btn-toggle-trans')?.addEventListener('click', () => translatePageContent(container, lang, true));
}

export function iconSvg(name) {
  const icons = {
    'book-open': '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    flask: '<path d="M10 2v7.31"/><path d="M14 9.3V1.99"/><path d="M8.5 2h7"/><path d="M14 9.3a6.5 6.5 0 1 1-4 0"/><path d="M5.52 16h12.96"/>',
    'hard-hat': '<path d="M2 18a1 1 0 0 0 1 1h18a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v2z"/><path d="M10 10V5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5"/><path d="M4 15v-3a6 6 0 0 1 6-6"/><path d="M14 6a6 6 0 0 1 6 6v3"/>',
    cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M15 2v2M9 2v2M15 20v2M9 20v2M2 15h2M2 9h2M20 15h2M20 9h2"/>',
    train: '<rect width="16" height="16" x="4" y="3" rx="2"/><path d="M4 11h16"/><path d="M12 3v8"/><path d="m8 19-2 3"/><path d="m18 22-2-3"/>',
    landmark: '<line x1="3" x2="21" y1="22" y2="22"/><line x1="6" x2="6" y1="18" y2="11"/><line x1="10" x2="10" y1="18" y2="11"/><line x1="14" x2="14" y1="18" y2="11"/><line x1="18" x2="18" y1="18" y2="11"/><polygon points="12 2 20 7 4 7"/>',
  };
  return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[name] || icons['book-open']}</svg>`;
}

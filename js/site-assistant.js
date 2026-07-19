/* ===========================================================
   KONNI GRAMA PANCHAYAT — Site-wide AI Assistant Widget
   ---------------------------------------------------------
   A floating chat launcher (bottom-right, present on every page)
   that helps citizens quickly find the right page for their need
   — e.g. "I want to register a death" → redirects to the
   Certificates section on services.html.

   This is DIFFERENT from js/grievance-bot.js, which is the
   full grievance-filing conversation embedded on grievance.html.
   This widget is a lightweight site-wide concierge/navigator.

   DEMO MODE: uses keyword matching, no API key required. To
   connect a real LLM for smarter understanding, see the note
   near callSiteAssistantLLM() below and the README.
   =========================================================== */

/* ---------- Intents: keyword -> destination page ---------- */
const SITE_INTENTS = [
  {
    keywords: ['death certificate', 'register a death', 'death registration', 'died', 'demise'],
    label: 'Death Certificate',
    page: 'services.html#certificates',
    reply: "For registering a death and getting a death certificate, you'll want our Certificates service. Taking you there now."
  },
  {
    keywords: ['birth certificate', 'register a birth', 'birth registration', 'newborn'],
    label: 'Birth Certificate',
    page: 'services.html#certificates',
    reply: "For birth registration and certificates, here's our Certificates service page."
  },
  {
    keywords: ['marriage certificate', 'register marriage', 'wedding registration'],
    label: 'Marriage Certificate',
    page: 'services.html#certificates',
    reply: "For marriage registration and certificates, here's the right page."
  },
  {
    keywords: ['property tax', 'house tax', 'building tax', 'tax payment', 'pay tax'],
    label: 'Property Tax',
    page: 'services.html#certificates',
    reply: "For property tax payments and records, here's our Services page."
  },
  {
    keywords: ['building permit', 'construction permit', 'license', 'trade license'],
    label: 'Licenses & Permits',
    page: 'services.html#certificates',
    reply: "For building permits and licenses, here's our Services page."
  },
  {
    keywords: ['pension', 'social security', 'welfare scheme'],
    label: 'Pension & Welfare',
    page: 'services.html#certificates',
    reply: "For pensions and welfare schemes, here's our Services page."
  },
  {
    keywords: ['complaint', 'grievance', 'problem', 'water supply', 'garbage', 'waste',
               'streetlight', 'street light', 'pothole', 'road damage', 'no water', 'sewage'],
    label: 'File a Grievance',
    page: 'grievance.html',
    reply: "It sounds like you'd like to report an issue. Let's take you to our Grievance page where our assistant will log it for you."
  },
  {
    keywords: ['ward', 'ward member', 'who is my ward', 'which ward', 'councillor', 'representative'],
    label: 'Find My Ward',
    page: 'wards.html',
    reply: "Here's our Ward Directory — you can search by locality to find your Ward Member."
  },
  {
    keywords: ['president', 'vice president', 'leadership', 'panchayat members'],
    label: 'Leadership',
    page: 'leadership.html',
    reply: "Here's our Leadership page with the President, Vice President, and all Ward Members."
  },
  {
    keywords: ['news', 'announcement', 'notice', 'update', 'seminar', 'event'],
    label: 'News & Announcements',
    page: 'news.html',
    reply: "Here's our latest News & Announcements page."
  },
  {
    keywords: ['contact', 'phone number', 'email', 'address', 'office hours', 'location', 'map'],
    label: 'Contact Office',
    page: 'contact.html',
    reply: "Here's our Contact page with the office address, hours, and location map."
  },
  {
    keywords: ['about', 'vision', 'mission', 'history'],
    label: 'About Us',
    page: 'about.html',
    reply: "Here's our About page with more on the Panchayat's vision and structure."
  }
];

const QUICK_CHIPS = [
  'Register a death',
  'Register a birth',
  'File a grievance',
  'Find my ward',
  'Contact office'
];

/* ---------- DOM refs ---------- */
function saLogEl() { return document.getElementById('sa-log'); }

function saAddMessage(text, sender = 'bot') {
  const log = saLogEl();
  if (!log) return;
  const div = document.createElement('div');
  div.className = `msg msg-${sender}`;
  div.textContent = text;
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
}

function saAddChips(options, onPick) {
  const log = saLogEl();
  if (!log) return;
  const wrap = document.createElement('div');
  wrap.className = 'msg-options';
  options.forEach(opt => {
    const btn = document.createElement('button');
    btn.textContent = opt;
    btn.addEventListener('click', () => {
      wrap.remove();
      saAddMessage(opt, 'user');
      saHandleInput(opt);
    });
    wrap.appendChild(btn);
  });
  log.appendChild(wrap);
  log.scrollTop = log.scrollHeight;
}

/* ---------- Intent matching (DEMO MODE keyword search) ---------- */
function saMatchIntent(text) {
  const t = text.toLowerCase();
  for (const intent of SITE_INTENTS) {
    if (intent.keywords.some(k => t.includes(k))) return intent;
  }
  return null;
}

/* Resolve a page path relative to wherever the widget is currently loaded from,
   so redirects work correctly whether you're on index.html or a subpage. */
function saResolvePage(target) {
  return target; // all pages live at the same root level in this site
}

function saHandleInput(text) {
  const intent = saMatchIntent(text);
  if (intent) {
    saAddMessage(intent.reply);
    setTimeout(() => {
      window.location.href = saResolvePage(intent.page);
    }, 900);
    return;
  }
  saAddMessage(
    "I can help you find the right page — try things like \"register a death\", " +
    "\"file a grievance about garbage\", \"find my ward\", or \"contact office\"."
  );
  saAddChips(QUICK_CHIPS, saHandleInput);
}

/* ---------- OPTIONAL: real LLM call for smarter intent detection ----------
   To connect a real LLM here for more natural understanding (instead of
   keyword matching), point this at your own serverless proxy — never put
   an API key directly in this public file. See README for setup.
------------------------------------------------------------------------- */
async function callSiteAssistantLLM(userText) {
  const enabled = false; // flip to true once a proxy endpoint is ready
  if (!enabled) return null;
  try {
    const res = await fetch('https://your-serverless-proxy.example.com/site-assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: userText })
    });
    return await res.json(); // expect { page: '...', reply: '...' }
  } catch (err) {
    console.error('Site assistant LLM call failed:', err);
    return null;
  }
}

/* ---------- Widget open/close + wiring ---------- */
function saInit() {
  const launcher = document.getElementById('sa-launcher');
  const panel = document.getElementById('sa-panel');
  const closeBtn = document.getElementById('sa-close');
  const form = document.getElementById('sa-form');
  const input = document.getElementById('sa-input');
  if (!launcher || !panel) return;

  let started = false;

  function openPanel() {
    panel.classList.add('open');
    launcher.classList.add('hidden');
    if (!started) {
      started = true;
      saAddMessage("Hi! I'm the Konni Panchayat assistant. Tell me what you need help with, and I'll take you to the right page.");
      saAddChips(QUICK_CHIPS, saHandleInput);
    }
  }
  function closePanel() {
    panel.classList.remove('open');
    launcher.classList.remove('hidden');
  }

  launcher.addEventListener('click', openPanel);
  closeBtn.addEventListener('click', closePanel);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    saAddMessage(text, 'user');
    saHandleInput(text);
  });
}

document.addEventListener('DOMContentLoaded', saInit);

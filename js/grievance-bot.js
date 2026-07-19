/* ===========================================================
   KONNI GRAMA PANCHAYAT — AI Grievance Assistant
   ---------------------------------------------------------
   SETUP NOTE FOR PANCHAYAT IT STAFF:
   This widget calls an LLM API to hold a natural conversation
   with citizens and extract structured grievance data. Fill in
   API_CONFIG below with your own endpoint + key.

   ⚠️ SECURITY WARNING: Never ship a real API key inside this
   client-side file on a public GitHub Pages site — anyone can
   view it in the browser. For a real deployment, set up a small
   serverless proxy (e.g. a Cloudflare Worker or Netlify Function)
   that holds the key server-side, and point API_CONFIG.endpoint
   at that proxy instead of calling the LLM provider directly.

   Until a real API is connected, this file runs in DEMO MODE:
   a rule-based simulated assistant that still demonstrates the
   full flow (greeting → issue → ward → category → confirm →
   submit) using simple keyword matching, so the portal is fully
   testable before any API key is added.
   =========================================================== */

const API_CONFIG = {
  enabled: false, // set to true once you have a working proxy endpoint
  endpoint: 'https://your-serverless-proxy.example.com/chat', // replace with your proxy URL
  model: 'claude-sonnet-4-6'
};

/* ---------------------------------------------------------------
   OFFICE CONTACT — where complaint notifications get sent.
   Set "for now" per current setup; update these when a real office
   contact is available. See submitComplaint() below for how this
   is used (email notification via mailto:, phone as manual fallback).
   --------------------------------------------------------------- */
const OFFICE_CONTACT = {
  phone: '8547848301',
  email: 'koshysujo@gmail.com'
};

const CATEGORIES = ['Water Supply', 'Waste Management', 'Roads & Streetlights', 'Public Health', 'Other'];

const conversation = {
  stage: 'greet', // greet -> issue -> ward -> category -> name -> phone -> confirm -> done
  description: '',
  title: '',
  ward_number: null,
  ward_name: '',
  assigned_member: '',
  category: '',
  citizen_name: '',
  citizen_phone: ''
};

function chatLogEl() { return document.getElementById('chat-log'); }

function addMessage(text, sender = 'bot') {
  const log = chatLogEl();
  if (!log) return;
  const div = document.createElement('div');
  div.className = `msg msg-${sender}`;
  div.textContent = text;
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
}

function addOptions(options, onPick) {
  const log = chatLogEl();
  if (!log) return;
  const wrap = document.createElement('div');
  wrap.className = 'msg-options';
  options.forEach(opt => {
    const btn = document.createElement('button');
    btn.textContent = opt;
    btn.addEventListener('click', () => {
      wrap.remove();
      addMessage(opt, 'user');
      onPick(opt);
    });
    wrap.appendChild(btn);
  });
  log.appendChild(wrap);
  log.scrollTop = log.scrollHeight;
}

/* ---------- Ward lookup helpers ---------- */
function findWardByNumber(num) {
  const data = window.__wardData;
  if (!data) return null;
  return data.wards.find(w => w.ward_no === Number(num)) || null;
}

function findWardByLandmark(text) {
  const data = window.__wardData;
  if (!data) return null;
  const q = text.toLowerCase();
  return data.wards.find(w => q.includes(w.ward_name.toLowerCase())) || null;
}

/* ---------- Simple category classifier (DEMO MODE keyword matching) ---------- */
function classifyCategory(text) {
  const t = text.toLowerCase();
  if (/water|pipe|tap|borewell|tank|drink/.test(t)) return 'Water Supply';
  if (/waste|garbage|trash|dump|plastic|sewage/.test(t)) return 'Waste Management';
  if (/road|street ?light|pothole|lamp|footpath|drain/.test(t)) return 'Roads & Streetlights';
  if (/health|hospital|mosquito|dengue|disease|clinic/.test(t)) return 'Public Health';
  return 'Other';
}

function makeTitle(text) {
  const trimmed = text.trim();
  return trimmed.length > 60 ? trimmed.slice(0, 57) + '...' : trimmed;
}

/* ---------- Input validation ---------- */
/* Accepts a 10-digit Indian mobile number, optionally with a
   +91 / 91 prefix and common separators (spaces, dashes). Indian
   mobile numbers start with 6, 7, 8, or 9. Rejects names, short
   numbers, landline-style numbers, and anything non-numeric. */
function isValidPhone(text) {
  const digits = text.replace(/[\s\-()]/g, '');
  const match = digits.match(/^(?:\+?91)?([6-9]\d{9})$/);
  return !!match;
}

function extractPhone(text) {
  const digits = text.replace(/[\s\-()]/g, '');
  const match = digits.match(/^(?:\+?91)?([6-9]\d{9})$/);
  return match ? match[1] : text.trim();
}

/* A real name should have at least one letter and shouldn't be
   pure digits (catches someone accidentally typing a phone number
   or a single stray character into the name field). */
function isValidName(text) {
  const trimmed = text.trim();
  return trimmed.length >= 2 && /[A-Za-z]/.test(trimmed) && !/^\d+$/.test(trimmed);
}

/* ---------- Small talk / FAQ layer (so the assistant responds to
   side questions instead of going silent if they don't fit the
   current step) ---------- */
let lastPrompt = '';

function checkSideQuestion(text) {
  const t = text.toLowerCase();
  if (/escalat|president|vice president|5 day|five day|nobody respond|no one respond|no action|not respond|doesn't respond|does not respond|ignore/.test(t)) {
    return "Good question — your complaint goes to your Ward Member first. If there's no action within 5 days, it automatically escalates to Panchayat President Roji Abraham and Vice President Sobha Murali.";
  }
  if (/track|status|check.*complaint/.test(t)) {
    return "Once you've submitted, you can check its status anytime in the \"Track My Complaint\" section below this chat.";
  }
  if (/how long|when.*resolve|time.*take/.test(t)) {
    return "There's no fixed resolution time, but if your Ward Member hasn't acted within 5 days, it's automatically escalated to the President and Vice President for review.";
  }
  if (/^(hi|hello|hey|namaskaram)\b/.test(t) && conversation.stage !== 'issue') {
    return "Hello again! Let's continue where we left off.";
  }
  if (/restart|start over|start again/.test(t)) {
    resetConversation();
    return null; // resetConversation already sends its own message
  }
  return null;
}

function handleUserInput(text) {
  addMessage(text, 'user');

  const side = checkSideQuestion(text);
  if (side) {
    addMessage(side);
    if (lastPrompt) addMessage(lastPrompt);
    return;
  }
  if (/restart|start over|start again/.test(text.toLowerCase())) return; // handled above

  processStage(text);
}

function processStage(text) {
  switch (conversation.stage) {

    case 'issue':
      conversation.description = text;
      conversation.title = makeTitle(text);
      conversation.category = classifyCategory(text);
      lastPrompt = `Could you tell me your ward number (1–20), or a nearby landmark/area name?`;
      addMessage("Thank you for sharing that — I'm sorry you're dealing with this. It sounds like it falls under " +
        `"${conversation.category}". ${lastPrompt}`);
      conversation.stage = 'ward';
      break;

    case 'ward': {
      let ward = null;
      const num = text.match(/\d+/);
      if (num) ward = findWardByNumber(num[0]);
      if (!ward) ward = findWardByLandmark(text);

      if (!ward) {
        lastPrompt = "Could you give me the ward number (1–20), or mention the exact locality name?";
        addMessage(`I couldn't quite match that to one of our 20 wards. ${lastPrompt}`);
        return;
      }
      conversation.ward_number = ward.ward_no;
      conversation.ward_name = ward.ward_name;
      conversation.assigned_member = ward.member;
      lastPrompt = "What's your full name, so we can log this complaint?";
      addMessage(`Got it — Ward ${ward.ward_no} (${ward.ward_name}), represented by ${ward.member}. ${lastPrompt}`);
      conversation.stage = 'name';
      break;
    }

    case 'name':
      if (!isValidName(text)) {
        lastPrompt = "Could you share your full name (letters, not numbers)?";
        addMessage(`That doesn't look like a name I can log. ${lastPrompt}`);
        return;
      }
      conversation.citizen_name = text.trim();
      lastPrompt = "And a 10-digit mobile number where the Ward Member's office can reach you?";
      addMessage(`Thanks. ${lastPrompt}`);
      conversation.stage = 'phone';
      break;

    case 'phone':
      if (!isValidPhone(text)) {
        lastPrompt = "Could you share a valid 10-digit mobile number (e.g. 9876543210)?";
        addMessage(`That doesn't look like a valid phone number. ${lastPrompt}`);
        return;
      }
      conversation.citizen_phone = extractPhone(text);
      lastPrompt = '';
      showConfirmation();
      conversation.stage = 'confirm';
      break;

    case 'confirm':
      addMessage('Please use the buttons above to confirm or edit the details.');
      break;

    default:
      // Safety net: if we ever land here with no active stage
      // (e.g. the bot hadn't started yet), gently restart the flow
      // instead of silently ignoring the message.
      conversation.stage = 'issue';
      processStage(text);
      break;
  }
}

function showConfirmation() {
  addMessage(
    `Here's what I have — please confirm:\n` +
    `• Category: ${conversation.category}\n` +
    `• Ward: ${conversation.ward_number} (${conversation.ward_name})\n` +
    `• Assigned to: ${conversation.assigned_member}\n` +
    `• Name: ${conversation.citizen_name}\n` +
    `• Phone: ${conversation.citizen_phone}\n` +
    `• Issue: ${conversation.description}`
  );
  addOptions(['✅ Confirm & Submit', '✏️ Start over'], (choice) => {
    if (choice.startsWith('✅')) {
      submitComplaint();
    } else {
      resetConversation();
    }
  });
}

function submitComplaint() {
  const now = new Date();
  const deadline = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);

  const record = {
    ward_number: conversation.ward_number,
    ward_name: conversation.ward_name,
    assigned_member: conversation.assigned_member,
    category: conversation.category,
    title: conversation.title,
    description: conversation.description,
    citizen_name: conversation.citizen_name,
    citizen_phone: conversation.citizen_phone,
    date_filed: now.toISOString(),
    status: 'Pending',
    escalation_deadline: deadline.toISOString()
  };

  // Persist locally for the "Track My Complaint" demo page.
  if (typeof saveComplaint === 'function') saveComplaint(record);

  addMessage(
    `Your complaint has been filed and routed directly to ${record.assigned_member}, ` +
    `your Ward ${record.ward_number} Member. If there's no action within 5 days, it will ` +
    `automatically escalate to Panchayat President Roji Abraham and Vice President Sobha Murali. ` +
    `You can check its status anytime on the "Track My Complaint" page.`
  );

  /* ---------------------------------------------------------
     EMAIL NOTIFICATION — sent automatically via Formspree's
     no-signup email endpoint, straight to OFFICE_CONTACT.email.

     How this works: Formspree lets you POST form data straight to
     "https://formspree.io/{email}" with no account needed. The
     FIRST time this runs, Formspree emails a one-time confirmation
     link to that address — someone needs to click it once to
     activate delivery. After that, every submission arrives by
     email automatically, no tap required.

     Note: automatically texting a phone number (SMS) isn't
     possible from a public static site without a paid SMS gateway
     (e.g. Twilio) and a server to hold its secret key — so
     OFFICE_CONTACT.phone is shown to the citizen as a manual
     call/WhatsApp fallback instead.
     --------------------------------------------------------- */

  const mailSubject = `New Grievance — Ward ${record.ward_number} — ${record.category}`;
  const mailBodyText =
    `Ward: ${record.ward_number} (${record.ward_name})\n` +
    `Assigned Ward Member: ${record.assigned_member}\n` +
    `Category: ${record.category}\n` +
    `Citizen Name: ${record.citizen_name}\n` +
    `Citizen Phone: ${record.citizen_phone}\n` +
    `Filed: ${new Date(record.date_filed).toLocaleString()}\n\n` +
    `Issue Description:\n${record.description}`;

  fetch(`https://formspree.io/${OFFICE_CONTACT.email}`, {
    method: 'POST',
    headers: { 'Accept': 'application/json' },
    body: new URLSearchParams({
      _subject: mailSubject,
      message: mailBodyText,
      ward_number: record.ward_number,
      ward_name: record.ward_name,
      assigned_member: record.assigned_member,
      category: record.category,
      citizen_name: record.citizen_name,
      citizen_phone: record.citizen_phone,
      description: record.description,
      _replyto: OFFICE_CONTACT.email
    })
  }).then(res => {
    if (res.ok) {
      addMessage(`✅ This has also been emailed to our office (${OFFICE_CONTACT.email}).`);
    } else {
      // Falls back to the manual mailto: draft below if the email service
      // hasn't been activated yet (see the setup note in the code comment above).
      offerMailtoFallback(record, mailSubject, mailBodyText);
    }
  }).catch(() => {
    offerMailtoFallback(record, mailSubject, mailBodyText);
  });

  addMessage(`For urgent issues, you can also call or WhatsApp our office directly at ${OFFICE_CONTACT.phone}.`);

  // OPTION B: Google Form pre-fill redirect (replace entry IDs with your form's)
  // const gform = 'https://docs.google.com/forms/d/e/YOUR_FORM_ID/formResponse' +
  //   `?entry.111=${encodeURIComponent(record.ward_number)}` +
  //   `&entry.222=${encodeURIComponent(record.category)}` +
  //   `&entry.333=${encodeURIComponent(record.description)}`;
  // fetch(gform, { mode: 'no-cors' });

  conversation.stage = 'done';
}

/* Backup path if Formspree isn't activated yet (first-time setup) or the
   request fails for any reason — gives the citizen a one-tap way to send
   the same details from their own email app instead of losing the report. */
function offerMailtoFallback(record, subject, bodyText) {
  const mailtoLink = `mailto:${OFFICE_CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyText)}`;
  addMessage(`I couldn't confirm automatic email delivery yet — as a backup, tap below to send it from your own email app.`);
  addOptions(['📧 Open email to send'], () => {
    window.open(mailtoLink, '_blank');
  });
}

function resetConversation() {
  Object.assign(conversation, {
    stage: 'issue', description: '', title: '', ward_number: null,
    ward_name: '', assigned_member: '', category: '',
    citizen_name: '', citizen_phone: ''
  });
  lastPrompt = '';
  addMessage("No problem — let's start again. Please describe the issue you're facing.");
}

/* ---------- OPTIONAL: real LLM call (used only if API_CONFIG.enabled = true) ---------- */
async function callLLM(userText) {
  if (!API_CONFIG.enabled) return null;
  try {
    const res = await fetch(API_CONFIG.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: API_CONFIG.model,
        messages: [{ role: 'user', content: userText }]
      })
    });
    const data = await res.json();
    return data?.content?.[0]?.text || null;
  } catch (err) {
    console.error('LLM call failed:', err);
    return null;
  }
}

/* ---------- Wire up the chat input box ---------- */
function initGrievanceBot() {
  const form = document.getElementById('chat-form');
  const input = document.getElementById('chat-input');
  if (!form || !input) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    handleUserInput(text);
  });

  const start = () => {
    addMessage(
      "Namaskaram! I'm here to help you file a grievance with Konni Grama Panchayat. " +
      "I understand civic issues can be frustrating — please tell me what's going on, in your own words."
    );
    conversation.stage = 'issue';
  };

  // script.js (loaded before this file) creates window.wardDataReady as a
  // promise the moment the page starts loading — awaiting it here is
  // reliable regardless of script load order or how long the fetch takes.
  // Fallback: if for any reason it's missing, start anyway after a short
  // delay so the assistant never just sits there silently.
  if (window.wardDataReady && typeof window.wardDataReady.then === 'function') {
    window.wardDataReady.then(start).catch(start);
  } else {
    setTimeout(start, 500);
  }
}

document.addEventListener('DOMContentLoaded', initGrievanceBot);

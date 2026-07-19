# Konni Grama Panchayat — Civic Portal

A static website for Konni Grama Panchayat (LSGI Code: G03035, Pathanamthitta
District, Kerala) with an AI-assisted grievance filing system. Built with
plain HTML, CSS, and JavaScript — no build step, no server required.

## What's included

- `index.html` — Home page
- `about.html` — About the Panchayat
- `wards.html` — Searchable directory of all 20 wards
- `leadership.html` — President, Vice President, and all ward members
- `services.html` — e-Services + FAQ
- `grievance.html` — AI grievance assistant + complaint tracker
- `news.html` — Announcements
- `contact.html` — Office address, hours, map
- `data/wards.json` — All ward, member, and leadership data
- `css/style.css` — Site-wide styling
- `js/script.js` — Navigation, tables, FAQ, complaint tracking
- `js/grievance-bot.js` — AI grievance assistant chat logic (full complaint-filing flow, embedded on grievance.html)
- `js/site-assistant.js` — Floating "Need help?" assistant present on every page. Understands things
  like "register a death" or "find my ward" and automatically redirects the citizen to the right page

---

## 1. Push this to GitHub

If you haven't already, from inside this folder:

```bash
git init
git add .
git commit -m "Initial commit: Konni Grama Panchayat civic portal"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
git push -u origin main
```

Replace `YOUR_USERNAME` and `YOUR_REPO_NAME` with your actual GitHub username
and the repository you created on github.com (create an empty repo there
first, without a README, so there's no merge conflict).

## 2. Enable GitHub Pages

1. Go to your repository on GitHub
2. Click **Settings → Pages**
3. Under "Source", choose the **main** branch and **/ (root)** folder
4. Click **Save**
5. After a minute or two, your site will be live at:
   `https://YOUR_USERNAME.github.io/YOUR_REPO_NAME/`

## 3. Update ward, leadership, or news data

- **Ward members / President / VP:** edit `data/wards.json`. The
  `president_name`, `president_ward`, `vice_president_name`, and
  `vice_president_ward` fields control the leadership highlight cards
  automatically across the site.
- **News/announcements:** edit the cards directly inside `news.html`.
  Check the official [Kerala LSGD portal](https://lsgkerala.gov.in) for
  the latest verified announcements before publishing updates.
- **Contact details:** edit `contact.html` — replace the placeholder phone
  number and email with the Panchayat office's real contact details.

## 4. Connect the AI Grievance Assistant to a real LLM API

Right now, `js/grievance-bot.js` runs in **demo mode**: a simple keyword-based
simulated assistant that still walks through the full flow (issue → ward →
category → confirm → submit), so you can test everything before wiring up
a real AI model.

To connect a real LLM (e.g. Claude or another provider):

1. **Do NOT put your API key directly in `grievance-bot.js`.** Since this is
   a public static site, anyone can view your JavaScript source and steal
   the key.
2. Instead, set up a small **serverless proxy** that holds the API key on
   the server side and forwards chat requests. Good free/cheap options:
   - [Cloudflare Workers](https://workers.cloudflare.com/)
   - [Netlify Functions](https://www.netlify.com/products/functions/)
   - [Vercel Serverless Functions](https://vercel.com/docs/functions)
3. In `js/grievance-bot.js`, update:
   ```js
   const API_CONFIG = {
     enabled: true,
     endpoint: 'https://your-proxy-url.example.com/chat',
     model: 'claude-sonnet-4-6'
   };
   ```
4. Your proxy function should accept the citizen's message, call the LLM
   API with your server-side key, and return the reply as JSON.

## 5. How grievance notifications reach you right now

`OFFICE_CONTACT` in `js/grievance-bot.js` is currently set to:
- Phone: `8547848301`
- Email: `koshysujo@gmail.com`

**Email**: every confirmed complaint is automatically POSTed to Formspree's
no-signup endpoint (`https://formspree.io/koshysujo@gmail.com`), which
forwards it straight to that inbox — no Formspree account needed.

⚠️ **One-time activation step:** the very first time a complaint is
submitted on the live site, Formspree will send a confirmation email to
`koshysujo@gmail.com` asking to confirm this address wants to receive
submissions. **Someone needs to click that link once** — after that,
every future submission arrives by email automatically, no further action
needed. Until it's confirmed, the assistant automatically falls back to a
one-tap "Open email to send" button instead, so no complaint is lost.

**Phone/SMS**: there's no way to automatically text a phone number from a
free static GitHub Pages site — that requires a paid SMS gateway (like
Twilio) plus a small server to hold its secret key. For now, the phone
number is shown to citizens as a manual call/WhatsApp fallback for urgent
issues. If you want real SMS alerts later, that's a small serverless
function using a service like Twilio, MSG91, or Fast2SMS.

To change the notification phone/email later, just update the two values
in `OFFICE_CONTACT` near the top of `js/grievance-bot.js`.

## 6. Connect the AI Grievance Assistant to a real LLM API

Every page has a small floating button (bottom-right, like a typical site chat
launcher). A citizen can type something like *"I want to register a death"*
or *"where is my ward"*, and the assistant automatically redirects them to
the right page (`services.html`, `grievance.html`, `wards.html`, etc.).

This is powered by `js/site-assistant.js` and currently runs in **demo mode**
using keyword matching (see the `SITE_INTENTS` list near the top of that
file — add more keyword/page pairs there as needed). To connect a real LLM
for smarter understanding instead of keyword matching, see the
`callSiteAssistantLLM()` function in that file and follow the same
serverless-proxy approach described in section 4 above — never put an API
key directly in this public file.

## 7. Escalation logic (how it works today vs. in production)

- **Today (GitHub Pages demo):** each complaint stores an `escalation_deadline`
  (5 days after filing) in the browser's `localStorage`. The "Track My
  Complaint" page checks this on load and visually marks overdue complaints
  as "Escalated" — but this only happens when the citizen revisits the page
  on the same device/browser.
- **In production:** true automatic escalation (with real email/SMS alerts
  sent to the President and Vice President after 5 days) requires a real
  backend — e.g. Firebase, a Google Sheet + Apps Script, or a small
  Node/Express server with a scheduled job — since GitHub Pages cannot run
  server-side code or timers on its own.

## 8. Update escalation contacts

President and Vice President names/wards are pulled from `data/wards.json`
(`president_name`, `vice_president_name`, etc.), so updating those two
fields updates the escalation notice text everywhere automatically —
except inside the hard-coded escalation message in `grievance.html` and
`grievance-bot.js`, which should also be updated to match after any
leadership change.

---

## Data accuracy note

Ward and member data reflects LSGI Code G03035 records as provided. Please
verify current details with the Panchayat office before relying on this
site for official purposes, especially after any future local body election.

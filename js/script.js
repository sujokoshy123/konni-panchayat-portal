/* ===========================================================
   KONNI GRAMA PANCHAYAT — shared front-end logic
   Handles: mobile nav toggle, loading ward data from
   data/wards.json, rendering ward/leadership tables with
   search + sort, FAQ accordion, and generic form validation.
   =========================================================== */

/* ---------- Mobile nav toggle ---------- */
function initNav() {
  const toggle = document.querySelector('.nav-toggle');
  const links = document.querySelector('.nav-links');
  if (!toggle || !links) return;
  toggle.addEventListener('click', () => {
    links.classList.toggle('open');
  });
}

/* ---------- Load ward data (used by wards.html, leadership.html, grievance-bot.js) ---------- */
async function loadWardData() {
  try {
    const res = await fetch('data/wards.json');
    if (!res.ok) throw new Error('Failed to load ward data');
    return await res.json();
  } catch (err) {
    console.error('Ward data load error:', err);
    return null;
  }
}

/* ---------- Render the full ward table (wards.html) ---------- */
function renderWardTable(data, tbodyEl) {
  tbodyEl.innerHTML = '';
  data.wards.forEach(w => {
    const tr = document.createElement('tr');
    let badge = '<span class="badge badge-member">Member</span>';
    if (w.role === 'President') badge = '<span class="badge badge-president">President</span>';
    if (w.role === 'Vice President') badge = '<span class="badge badge-vp">Vice President</span>';
    tr.innerHTML = `
      <td>${w.ward_no}</td>
      <td>${w.ward_name}</td>
      <td>${w.member}</td>
      <td>${badge}</td>
    `;
    tbodyEl.appendChild(tr);
  });
}

/* ---------- Searchable/sortable ward table wiring ---------- */
function wireWardTable(data) {
  const tbody = document.getElementById('ward-tbody');
  const search = document.getElementById('ward-search');
  if (!tbody) return;

  let currentData = [...data.wards];
  renderWardTable({ wards: currentData }, tbody);

  if (search) {
    search.addEventListener('input', () => {
      const q = search.value.trim().toLowerCase();
      const filtered = data.wards.filter(w =>
        String(w.ward_no).includes(q) ||
        w.ward_name.toLowerCase().includes(q) ||
        w.member.toLowerCase().includes(q)
      );
      renderWardTable({ wards: filtered }, tbody);
    });
  }

  // Sortable column headers
  document.querySelectorAll('th[data-sort]').forEach(th => {
    let asc = true;
    th.addEventListener('click', () => {
      const key = th.getAttribute('data-sort');
      currentData = [...currentData].sort((a, b) => {
        let av = a[key], bv = b[key];
        if (typeof av === 'string') { av = av.toLowerCase(); bv = bv.toLowerCase(); }
        if (av < bv) return asc ? -1 : 1;
        if (av > bv) return asc ? 1 : -1;
        return 0;
      });
      asc = !asc;
      renderWardTable({ wards: currentData }, tbody);
    });
  });
}

/* ---------- Render leadership highlight cards ---------- */
function renderLeadership(data) {
  const presEl = document.getElementById('president-card');
  const vpEl = document.getElementById('vp-card');
  if (presEl) {
    presEl.querySelector('.leader-name').textContent = data.president_name;
    presEl.querySelector('.ward-tag').textContent =
      `Ward ${data.president_ward} — ${data.wards.find(w => w.ward_no === data.president_ward)?.ward_name || ''}`;
    presEl.querySelector('.leader-avatar').textContent = initials(data.president_name);
  }
  if (vpEl) {
    vpEl.querySelector('.leader-name').textContent = data.vice_president_name;
    vpEl.querySelector('.ward-tag').textContent =
      `Ward ${data.vice_president_ward} — ${data.wards.find(w => w.ward_no === data.vice_president_ward)?.ward_name || ''}`;
    vpEl.querySelector('.leader-avatar').textContent = initials(data.vice_president_name);
  }

  const tbody = document.getElementById('member-tbody');
  if (tbody) {
    const members = data.wards.filter(w => w.role === 'Member');
    tbody.innerHTML = '';
    members.forEach(w => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${w.ward_no}</td><td>${w.ward_name}</td><td>${w.member}</td>`;
      tbody.appendChild(tr);
    });
  }
}

function initials(name) {
  return name.split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase();
}

/* ---------- FAQ accordion ---------- */
function initFaq() {
  document.querySelectorAll('.faq-item').forEach(item => {
    const q = item.querySelector('.faq-question');
    q.addEventListener('click', () => {
      const isOpen = item.classList.contains('open');
      document.querySelectorAll('.faq-item.open').forEach(i => i.classList.remove('open'));
      if (!isOpen) item.classList.add('open');
    });
  });
}

/* ---------- Generic form validation ---------- */
function validateForm(form) {
  let valid = true;
  form.querySelectorAll('[required]').forEach(field => {
    const errorEl = form.querySelector(`[data-error-for="${field.id}"]`);
    if (!field.value || !field.value.trim()) {
      valid = false;
      if (errorEl) errorEl.classList.add('show');
      field.style.borderColor = 'var(--color-danger)';
    } else {
      if (errorEl) errorEl.classList.remove('show');
      field.style.borderColor = '';
    }
  });
  return valid;
}

/* ---------- Complaint tracking (localStorage demo) ---------- */
const COMPLAINTS_KEY = 'konni_complaints';

function saveComplaint(record) {
  const all = JSON.parse(localStorage.getItem(COMPLAINTS_KEY) || '[]');
  all.push(record);
  localStorage.setItem(COMPLAINTS_KEY, JSON.stringify(all));
  return record;
}

function getComplaints() {
  const all = JSON.parse(localStorage.getItem(COMPLAINTS_KEY) || '[]');
  const now = new Date();
  return all.map(c => {
    const deadline = new Date(c.escalation_deadline);
    if (c.status === 'Pending' && now > deadline) {
      c.status = 'Escalated';
    }
    return c;
  });
}

function renderComplaintTracker() {
  const wrap = document.getElementById('complaint-list');
  if (!wrap) return;
  const complaints = getComplaints();
  if (complaints.length === 0) {
    wrap.innerHTML = '<p class="muted">No complaints filed yet on this device. Submit one via the Grievance page.</p>';
    return;
  }
  wrap.innerHTML = '';
  complaints.slice().reverse().forEach(c => {
    const pillClass = c.status === 'Escalated' ? 'status-escalated'
      : c.status === 'Resolved' ? 'status-resolved' : 'status-pending';
    const div = document.createElement('div');
    div.className = 'card';
    div.style.marginBottom = '14px';
    div.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
        <div>
          <strong>${c.title}</strong>
          <div class="small muted">Ward ${c.ward_number} (${c.ward_name}) · ${c.category} · Filed ${new Date(c.date_filed).toLocaleDateString()}</div>
        </div>
        <span class="status-pill ${pillClass}">${c.status}</span>
      </div>
      <p class="small" style="margin:10px 0 0;">${c.description}</p>
      <p class="small muted" style="margin:6px 0 0;">Assigned to: ${c.assigned_member}</p>
    `;
    wrap.appendChild(div);
  });
}

/* ---------- Init on load ---------- */
/* IMPORTANT: this promise is created immediately (not inside
   DOMContentLoaded) so that other scripts loaded after this one
   (grievance-bot.js, site-assistant.js) can reliably await it,
   even if the DOMContentLoaded event has already fired by the
   time they check for it. */
window.wardDataReady = loadWardData().then(data => {
  window.__wardData = data;
  return data;
});

document.addEventListener('DOMContentLoaded', () => {
  initNav();
  initFaq();
  renderComplaintTracker();

  window.wardDataReady.then(data => {
    if (!data) return;
    wireWardTable(data);
    renderLeadership(data);
  });
});

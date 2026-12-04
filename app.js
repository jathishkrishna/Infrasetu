// ============================================================
// InfraSetu — PROFESSIONAL CIVIC TECH PLATFORM
// Complete Frontend Application & Single Page Router
// ============================================================

const API = '';

// Category Configuration & Colors (matching exact specification)
const CATEGORIES = {
  'Road damage and potholes': {
    emoji: '🛣️',
    color: '#e03131', // Red
    dept: 'PWD (Roads & Infrastructure)',
    sla: '7 days',
    desc: 'Potholes, cracks, broken bitumen, and road cave-ins'
  },
  'Garbage and waste management': {
    emoji: '🗑️',
    color: '#f08c00', // Orange
    dept: 'Health & Sanitation Section',
    sla: '24 hours',
    desc: 'Overflowing bins, illegal garbage dumping, and street litter'
  },
  'Water leakage': {
    emoji: '💧',
    color: '#1971c2', // Blue
    dept: 'Mangaluru City Water Supply Board',
    sla: '48 hours',
    desc: 'Burst pipelines, leaking valves, and low water pressure'
  },
  'Drainage and sewage': {
    emoji: '🌊',
    color: '#9c36b5', // Purple
    dept: 'Engineering Section (Drainage & Sewage)',
    sla: '72 hours',
    desc: 'Blocked stormwater drains, overflowing manholes, and sewage'
  },
  'Streetlight failure': {
    emoji: '💡',
    color: '#f59f00', // Yellow
    dept: 'MESCOM (Electrical Division)',
    sla: '48 hours',
    desc: 'Dark streetlights, flickering lamps, and broken poles'
  },
  'Electricity and exposed wires': {
    emoji: '⚡',
    color: '#e8590c', // Amber
    dept: 'MESCOM (Electrical Division)',
    sla: '12 hours',
    desc: 'Hanging live wires, damaged transformer, and electrocution hazards'
  },
  'Public safety': {
    emoji: '🚨',
    color: '#c92a2a', // Dark red
    dept: 'Mangaluru City Traffic Police',
    sla: '12 hours',
    desc: 'Unsafe crossings, open construction pits, and missing railings'
  },
  'Traffic problems': {
    emoji: '🚦',
    color: '#d9480f', // Orange-red
    dept: 'Mangaluru City Traffic Police',
    sla: '12 hours',
    desc: 'Illegal parking, broken signals, and severe bottlenecks'
  },
  'Park and public-space maintenance': {
    emoji: '🌳',
    color: '#2f9e44', // Green
    dept: 'Parks & Public Spaces Department',
    sla: '4 days',
    desc: 'Damaged playground equipment, overgrown weeds, broken benches'
  },
  'Other civic issues': {
    emoji: '📌',
    color: '#868e96', // Gray
    dept: 'Ward Office / General Administration',
    sla: '5 days',
    desc: 'Encroachments, stray animal menace, noise pollution, etc.'
  }
};

// Aliases for legacy categories
const CATEGORY_ALIASES = {
  'Garbage / Illegal Dumping': 'Garbage and waste management',
  'Pothole / Road Damage': 'Road damage and potholes',
  'Broken Streetlight': 'Streetlight failure',
  'Drainage / Waterlogging': 'Drainage and sewage',
  'Beach / Public Space Litter': 'Garbage and waste management',
  'Traffic / Parking': 'Traffic problems',
  'Other': 'Other civic issues'
};

const REPORT_LANGUAGES = [
  { code: 'en-IN', name: 'English' },
  { code: 'kn-IN', name: 'Kannada · ಕನ್ನಡ' },
  { code: 'tcy-IN', name: 'Tulu · ತುಳು' },
  { code: 'ml-IN', name: 'Malayalam · മലയാളം' },
  { code: 'hi-IN', name: 'Hindi · हिन्दी' },
  { code: 'kok-IN', name: 'Konkani · कोंकणी' }
];

function reportLanguageName(code) {
  return REPORT_LANGUAGES.find(language => language.code === code)?.name || 'English';
}

function getCategoryConfig(cat) {
  const normalized = CATEGORY_ALIASES[cat] || cat;
  return CATEGORIES[normalized] || CATEGORIES['Other civic issues'];
}

// Mangaluru Map Constants
const MANGALURU_CENTER = [12.9141, 74.8560];
const MANGALURU_ZOOM = 13;

const AREA_COORDS = {
  'Hampankatta':     [12.8698, 74.8426],
  'Kadri':           [12.8950, 74.8550],
  'Kottara':         [12.9160, 74.8320],
  'Bejai':           [12.8870, 74.8430],
  'Balmatta':        [12.8750, 74.8480],
  'Surathkal':       [13.0068, 74.7944],
  'Kankanady':       [12.8760, 74.8620],
  'Ullal':           [12.8050, 74.8500],
  'Panambur':        [12.9450, 74.8020],
  'Other Mangaluru': [12.9141, 74.8560]
};

// ============================================================
// State Store
// ============================================================
const state = {
  user: null,
  token: localStorage.getItem('Dhwani_token') || null,
  notifications: [],
  complaintsCache: [],
  currentRoute: '/',
  pendingLocation: null,
  postLoginRedirect: null,
  trackRefreshTimer: null,
  trackComplaintId: null,
  trackInFlightComplaintId: null,
  trackLastFingerprint: null,
  trackMiniMap: null,
  trackRenderToken: 0,
  activeMap: null,
  activeCluster: null,
  activeHeat: null,
  heatEnabled: false,
  navIdx: 0
};

// ============================================================
// API Helpers
// ============================================================
async function apiRequest(endpoint, options = {}) {
  const { noAuth, ...fetchOptions } = options;
  const headers = { ...fetchOptions.headers };
  if (state.token && !noAuth) {
    headers['Authorization'] = `Bearer ${state.token}`;
  }
  headers['X-Device-Id'] = getDeviceId();
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API}${endpoint}`, { ...fetchOptions, headers });
  if (res.status === 401 && !noAuth) {
    // Session expired
    state.user = null;
    state.token = null;
    localStorage.removeItem('Dhwani_token');
    updateHeaderAuthUI();
  }
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error || `HTTP ${res.status}: Failed request`);
  }
  return res.json();
}

async function fetchComplaints(query = {}) {
  const q = new URLSearchParams(query).toString();
  return apiRequest(`/api/complaints${q ? '?' + q : ''}`);
}

async function fetchComplaint(id) {
  return apiRequest(`/api/complaints/${encodeURIComponent(id)}`, { cache: 'no-store' });
}

async function fetchSummaryStats() {
  return apiRequest('/api/stats/summary');
}

async function fetchAnalytics() {
  return apiRequest('/api/stats/analytics');
}

async function fetchDepartments() {
  return apiRequest('/api/departments');
}

async function fetchUserNotifications() {
  if (!state.token) return [];
  return apiRequest('/api/notifications');
}


// ============================================================
// Device identity, report ownership & community voting helpers
// ============================================================
// Statuses in which the person who filed a report may still delete it.
// Once officials start work, the report is part of the public audit trail.
// Set to null to allow deletion at any status.
const DELETABLE_STATUSES = ['Submitted', 'Verified', 'Rejected'];

function getDeviceId() {
  try {
    let id = localStorage.getItem('Dhwani_device');
    if (!id) {
      id = (window.crypto && crypto.randomUUID)
        ? crypto.randomUUID()
        : 'dev-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      localStorage.setItem('Dhwani_device', id);
    }
    return id;
  } catch (e) {
    return 'dev-session-' + (window.__dhwaniTmpDevice = window.__dhwaniTmpDevice || Math.random().toString(36).slice(2, 12));
  }
}

// Delete tokens are issued by the server when a report is created. They let
// anonymous / guest reporters prove ownership later without any account.
function getOwnedTokens() {
  try { return JSON.parse(localStorage.getItem('Dhwani_owned') || '{}'); } catch (e) { return {}; }
}
function saveOwnedToken(id, token) {
  if (!id || !token) return;
  const all = getOwnedTokens();
  all[id] = token;
  try { localStorage.setItem('Dhwani_owned', JSON.stringify(all)); } catch (e) {}
}
function removeOwnedToken(id) {
  const all = getOwnedTokens();
  delete all[id];
  try { localStorage.setItem('Dhwani_owned', JSON.stringify(all)); } catch (e) {}
}

function isComplaintOwner(c) {
  if (!c) return false;
  if (getOwnedTokens()[c.id]) return true;
  return !!(state.user && c.reporterId && c.reporterId === state.user.id) || !!c.isOwner;
}
function canDeleteComplaint(c) {
  if (!isComplaintOwner(c)) return false;
  return !DELETABLE_STATUSES || DELETABLE_STATUSES.includes(c.status);
}

async function deleteComplaint(id, { redirect = '/my-complaints', onDone } = {}) {
  if (!confirm(`Delete report ${id}?\n\nThis permanently removes the report, its photos and its votes. This cannot be undone.`)) return;
  try {
    await apiRequest(`/api/complaints/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: JSON.stringify({ deleteToken: getOwnedTokens()[id] || null })
    });
    removeOwnedToken(id);
    showToast(`Report ${id} deleted`, 'success');
    if (onDone) onDone();
    else navigate(redirect);
  } catch (err) {
    showToast(err.message || 'Could not delete this report', 'error');
  }
}
window.deleteComplaint = deleteComplaint;

// ---- Community voting ("I'm affected too") ----
function voteButtonHtml(c, { large = false } = {}) {
  const voted = !!c.hasVoted;
  const votes = Number(c.votes) || 0;
  return `
    <button type="button" class="vote-btn ${voted ? 'voted' : ''} ${large ? 'vote-btn-lg' : ''}"
            data-vote-id="${escapeHtml(c.id)}" aria-pressed="${voted}"
            title="${voted ? 'Remove your vote' : 'I am affected too: upvote this issue'}"
            onclick="toggleVote('${escapeHtml(c.id)}', event)">
      <span class="vote-arrow">▲</span>
      <span class="vote-count">${votes}</span>
      ${large ? `<span class="vote-label">${voted ? 'You upvoted this' : 'Upvote this issue'}</span>` : ''}
    </button>
  `;
}

async function toggleVote(id, ev) {
  if (ev) { ev.stopPropagation(); ev.preventDefault(); }
  const buttons = document.querySelectorAll(`[data-vote-id="${CSS.escape(id)}"]`);
  buttons.forEach(b => b.disabled = true);
  try {
    const res = await apiRequest(`/api/complaints/${encodeURIComponent(id)}/vote`, { method: 'POST' });
    buttons.forEach(b => {
      b.classList.toggle('voted', !!res.voted);
      b.setAttribute('aria-pressed', String(!!res.voted));
      b.querySelector('.vote-count').textContent = res.votes;
      const label = b.querySelector('.vote-label');
      if (label) label.textContent = res.voted ? 'You upvoted this' : 'Upvote this issue';
    });
    const summary = document.getElementById('voteSummaryText');
    if (summary) summary.textContent = voteSummaryText(res.votes);
  } catch (err) {
    showToast(err.message || 'Could not record your vote', 'error');
  } finally {
    buttons.forEach(b => b.disabled = false);
  }
}
window.toggleVote = toggleVote;

function voteSummaryText(n) {
  n = Number(n) || 0;
  if (n === 0) return 'Be the first to confirm this issue affects you.';
  return n === 1 ? '1 citizen says this affects them.' : `${n} citizens say this affects them.`;
}

let voteRefreshInFlight = false;
async function refreshVisibleVoteCounts() {
  if (voteRefreshInFlight || document.visibilityState === 'hidden') return;
  const buttons = [...document.querySelectorAll('[data-vote-id]')];
  const ids = [...new Set(buttons.map(button => button.dataset.voteId).filter(Boolean))].slice(0, 100);
  if (!ids.length) return;

  voteRefreshInFlight = true;
  try {
    const query = new URLSearchParams({ ids: ids.join(',') });
    const result = await apiRequest(`/api/votes?${query}`, { cache: 'no-store' });
    buttons.forEach(button => {
      const count = result.votes && result.votes[button.dataset.voteId];
      const countEl = button.querySelector('.vote-count');
      if (count !== undefined && countEl) countEl.textContent = count;
    });
    const detailId = document.querySelector('[data-vote-id].vote-btn-lg')?.dataset.voteId;
    if (detailId && result.votes && result.votes[detailId] !== undefined) {
      const summary = document.getElementById('voteSummaryText');
      if (summary) summary.textContent = voteSummaryText(result.votes[detailId]);
    }
  } catch (_) {
    // Keep the last displayed totals during transient network errors.
  } finally {
    voteRefreshInFlight = false;
  }
}

// Toast
function showToast(message, type = 'info') {
  const toast = document.getElementById('toast');
  if (!toast) return;
  const icons = { info: 'ℹ️', success: '✓', error: '⚠️' };
  toast.innerHTML = `<span>${icons[type] || 'ℹ️'}</span><span>${message}</span>`;
  toast.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('show'), 3000);
}

// ============================================================
// Auth Management
// ============================================================
async function initAuth() {
  if (!state.token) {
    updateHeaderAuthUI();
    return;
  }
  try {
    const res = await apiRequest('/api/auth/me');
    state.user = res.user;
    updateHeaderAuthUI();
    loadNotifications();
  } catch (err) {
    state.token = null;
    state.user = null;
    localStorage.removeItem('Dhwani_token');
    updateHeaderAuthUI();
  }
}

function updateHeaderAuthUI() {
  const container = document.getElementById('authNavContainer');
  const mobileContainer = document.getElementById('mobileAuthSection');
  if (!container) return;

  if (state.user) {
    const initials = state.user.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
    const isAdmin = state.user.role === 'admin';

    container.innerHTML = `
      <button id="userProfileBtn" class="user-menu-btn" type="button">
        <span class="user-avatar-sm">${initials}</span>
        <span class="user-menu-name">${state.user.name.split(' ')[0]}</span>
        <span class="user-role-badge ${isAdmin ? 'admin' : ''}">${isAdmin ? 'Officer' : 'Citizen'}</span>
        <span style="font-size: 10px; color: var(--ink-400);">▼</span>
      </button>
      <div id="userDropdown" class="dropdown-menu">
        <div style="padding: 10px 14px; border-bottom: 1px solid var(--ink-100);">
          <div style="font-weight: 800; font-size: 13px; color: var(--ink-900);">${state.user.name}</div>
          <div style="font-size: 11px; color: var(--ink-400);">${state.user.email}</div>
        </div>
        <a class="dropdown-item" href="/profile" data-link>👤 Profile & Settings</a>
        <a class="dropdown-item" href="/my-complaints" data-link>📁 My Complaints</a>
        ${isAdmin ? `
          <div class="dropdown-divider"></div>
          <div style="padding: 4px 14px; font-size: 10px; font-weight: 800; color: var(--ink-400); text-transform: uppercase;">Admin Console</div>
          <a class="dropdown-item" href="/admin" data-link>📊 Dashboard</a>
          <a class="dropdown-item" href="/admin/complaints" data-link>⚙️ Manage Complaints</a>
          <a class="dropdown-item" href="/admin/analytics" data-link>📈 Analytics</a>
        ` : ''}
        <div class="dropdown-divider"></div>
        <button id="logoutBtn" class="dropdown-item" style="width: 100%; border: 0; background: none; color: #e03131;">
          🚪 Sign Out
        </button>
      </div>
    `;

    document.getElementById('userProfileBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('userDropdown')?.classList.toggle('show');
    });

    document.getElementById('logoutBtn')?.addEventListener('click', () => {
      logout();
    });

    if (mobileContainer) {
      mobileContainer.innerHTML = `
        <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 14px;">
          <span class="user-avatar-sm">${initials}</span>
          <div>
            <div style="font-weight: 700; font-size: 13px;">${state.user.name}</div>
            <div style="font-size: 11px; color: var(--ink-500);">${state.user.role}</div>
          </div>
        </div>
        <button id="mobileLogoutBtn" class="btn btn-ghost btn-sm" style="width: 100%;">Sign Out</button>
      `;
      document.getElementById('mobileLogoutBtn')?.addEventListener('click', () => logout());
    }
  } else {
    container.innerHTML = `
      <a class="btn btn-ghost btn-sm" href="/login" data-link>Sign In</a>
    `;
    if (mobileContainer) {
      mobileContainer.innerHTML = `
        <div style="display: flex; gap: 10px;">
          <a class="btn btn-primary btn-sm" style="flex: 1;" href="/login" data-link>Sign In</a>
          <a class="btn btn-ghost btn-sm" style="flex: 1;" href="/register" data-link>Register</a>
        </div>
      `;
    }
  }
}

async function logout() {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' });
  } catch (e) {}
  state.token = null;
  state.user = null;
  localStorage.removeItem('Dhwani_token');
  updateHeaderAuthUI();
  showToast('Signed out successfully');
  navigate('/');
}

async function loadNotifications() {
  if (!state.user) return;
  try {
    const list = await fetchUserNotifications();
    state.notifications = list;
    const unread = list.filter(n => !n.read).length;

    const badge = document.getElementById('notifBadge');
    if (badge) {
      badge.textContent = unread;
      badge.style.display = unread > 0 ? 'inline-block' : 'none';
    }

    const listEl = document.getElementById('notifList');
    if (listEl) {
      if (list.length === 0) {
        listEl.innerHTML = '<div style="padding: 16px; text-align: center; color: var(--ink-400); font-size: 12px;">No notifications</div>';
      } else {
        listEl.innerHTML = list.slice(0, 6).map(n => `
          <div class="notif-dropdown-item" data-id="${n.id}" data-complaint-id="${n.complaintId || ''}" style="
            padding: 10px 14px; border-bottom: 1px solid var(--ink-100); cursor: pointer;
            background: ${n.read ? 'transparent' : 'var(--brand-50)'};
            transition: background .2s ease;
          ">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <strong style="font-size: 12px; color: var(--ink-900);">${escapeHtml(n.title)}</strong>
              <small style="font-size: 10px; color: var(--ink-400);">${timeAgo(n.createdAt)}</small>
            </div>
            <p style="margin: 4px 0 0; font-size: 11px; color: var(--ink-600); line-height: 1.4;">${escapeHtml(n.message)}</p>
          </div>
        `).join('');

        listEl.querySelectorAll('.notif-dropdown-item').forEach(el => {
          el.addEventListener('click', async () => {
            const notifId = el.getAttribute('data-id');
            const compId = el.getAttribute('data-complaint-id');
            try {
              await apiRequest(`/api/notifications/${notifId}/read`, { method: 'PATCH' });
            } catch (e) {}
            document.getElementById('notifDropdown')?.classList.remove('show');
            if (compId) {
              navigate(`/track?id=${compId}`);
            } else {
              navigate('/notifications');
            }
          });
        });
      }
    }
  } catch (err) {
    console.warn('Could not load notifications', err);
  }
}

// ============================================================
// Client-Side Router
// ============================================================
function navigate(url, pushState = true) {
  // Officers have their own console: keep them off the citizen-only pages
  if (state.user?.role === 'admin') {
    const p0 = url.split('?')[0];
    if (p0 === '/map') {
      url = '/admin/map' + (url.includes('?') ? '?' + url.split('?')[1] : '');
      pushState = false;
      window.history.replaceState({ idx: state.navIdx }, '', url);
    } else if (['/', '/home', '/report', '/complaints', '/my-complaints'].includes(p0)) {
      url = '/admin';
      pushState = false;
      window.history.replaceState({ idx: state.navIdx }, '', url);
    }
  }
  if (!url.split('?')[0].startsWith('/track')) stopTrackAutoRefresh();
  if (pushState) {
    state.navIdx += 1;
    window.history.pushState({ idx: state.navIdx }, '', url);
  }
  state.currentRoute = url;

  // Close mobile drawer and dropdowns
  document.getElementById('mobileDrawerOverlay')?.classList.remove('open');
  document.getElementById('userDropdown')?.classList.remove('show');
  document.getElementById('notifDropdown')?.classList.remove('show');

  // Update navbar active link
  updateNavActiveState(url);

  // Parse path and query
  const [path, queryString] = url.split('?');
  const params = new URLSearchParams(queryString || '');

  document.body.classList.toggle('admin-mode', state.user?.role === 'admin' && !['/login', '/citizen-login', '/admin-login', '/register'].includes(path));

  // Route dispatcher
  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (path === '/' || path === '/home') {
    renderHomePage();
  } else if (path === '/report') {
    renderReportPage();
  } else if (path === '/track') {
    const id = params.get('id');
    renderTrackPage(id);
  } else if (path.startsWith('/track/')) {
    const id = path.split('/')[2];
    renderTrackPage(id);
  } else if (path === '/complaints') {
    renderComplaintsPage(params);
  } else if (path === '/map') {
    renderMapPage(params);
  } else if (path === '/my-complaints') {
    renderMyComplaintsPage();
  } else if (path === '/notifications') {
    renderNotificationsPage();
  } else if (path === '/profile') {
    renderProfilePage();
  } else if (['/login', '/citizen-login', '/admin-login'].includes(path)) {
    renderLoginPage(path === '/admin-login' ? 'admin' : 'citizen');
  } else if (path === '/register') {
    renderRegisterPage();
  } else if (path === '/admin/map') {
    renderMapPage(params);
  } else if (path === '/admin') {
    renderAdminDashboardPage();
  } else if (path === '/admin/complaints') {
    renderAdminComplaintsPage();
  } else if (path === '/admin/analytics') {
    renderAdminAnalyticsPage();
  } else {
    render404Page();
  }

  // Shared pages (map, tracking, notifications, profile) get the officer layout too
  if (state.user?.role === 'admin') {
    const sharedKey = { '/admin/map': 'map', '/notifications': 'notifications', '/profile': 'profile' }[path]
      || (path.startsWith('/track') ? 'complaints' : null);
    if (sharedKey) mountAdminShell(sharedKey);
  }
}

function updateNavActiveState(url) {
  const [cleanPath] = url.split('?');
  document.querySelectorAll('#desktopNav a, #mobileNavLinks a').forEach(a => {
    const href = a.getAttribute('href');
    if (href === cleanPath || (cleanPath.startsWith(href) && href !== '/')) {
      a.classList.add('active');
    } else {
      a.classList.remove('active');
    }
  });
}

// Global click delegation for internal routing
document.addEventListener('click', (e) => {
  const aboutLink = e.target.closest('a[href="#why-infrasetu"]');
  if (aboutLink) {
    const currentPath = window.location.pathname;
    if (currentPath !== '/' && currentPath !== '/home') {
      e.preventDefault();
      navigate('/');
      setTimeout(() => {
        document.getElementById('why-infrasetu')?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    }
    return;
  }
  const link = e.target.closest('a[data-link]') || e.target.closest('a[href^="/"]');
  if (link && !link.hasAttribute('target') && !link.hasAttribute('download')) {
    const href = link.getAttribute('href');
    if (href && href.startsWith('/') && !href.startsWith('/api') && !href.startsWith('/uploads')) {
      e.preventDefault();
      navigate(href);
    }
  }
});

window.addEventListener('popstate', (e) => {
  state.navIdx = (e.state && typeof e.state.idx === 'number') ? e.state.idx : 0;
  navigate(window.location.pathname + window.location.search, false);
});

window.goBack = (fallback = '/') => {
  if (state.navIdx > 0) {
    window.history.back();
    return;
  }
  const target = (state.user?.role === 'admin' && fallback === '/') ? '/admin' : fallback;
  navigate(target);
};

function renderBackBar(fallback = '/', label = 'Back') {
  return `
    <div class="page-back-bar">
      <button type="button" class="page-back-btn" onclick="goBack('${fallback}')" aria-label="Go back">
        <span aria-hidden="true">←</span> ${escapeHtml(label)}
      </button>
    </div>
  `;
}

// Close dropdowns on outside click
document.addEventListener('click', (e) => {
  if (!e.target.closest('#userProfileBtn') && !e.target.closest('#userDropdown')) {
    document.getElementById('userDropdown')?.classList.remove('show');
  }
  if (!e.target.closest('#notifBellBtn') && !e.target.closest('#notifDropdown')) {
    document.getElementById('notifDropdown')?.classList.remove('show');
  }
});

// ============================================================
// MAP GENERATION HELPERS
// ============================================================
function getCategoryColor(category) {
  return getCategoryConfig(category).color;
}

function getCategoryEmoji(category) {
  return getCategoryConfig(category).emoji;
}

function createMapMarker(complaint) {
  const cat = getCategoryConfig(complaint.category);
  const color = cat.color;
  const emoji = cat.emoji;
  const coords = complaint.coords || AREA_COORDS[complaint.area] || MANGALURU_CENTER;

  // Status border color
  const statusColor = {
    'Submitted':   '#ef9c46',
    'Verified':    '#3b82f6',
    'Assigned':    '#6366f1',
    'In Progress': '#087f5b',
    'Resolved':    '#10b981',
    'Rejected':    '#ef4444'
  }[complaint.status] || '#087f5b';

  const icon = L.divIcon({
    className: 'custom-pin-wrapper',
    html: `
      <div class="custom-pin-marker" style="background:${color};">
        <div class="status-ring" style="border-color:${statusColor};"></div>
        <span>${emoji}</span>
      </div>
    `,
    iconSize: [34, 34],
    iconAnchor: [17, 34],
    popupAnchor: [0, -34]
  });

  const marker = L.marker(coords, { icon });
  marker.complaintData = complaint;

  const photoHtml = (complaint.photos && complaint.photos.length > 0)
    ? `<img src="${complaint.photos[0]}" style="width: 100%; height: 110px; object-fit: cover; border-radius: 8px; margin: 8px 0;" alt="evidence">`
    : (complaint.photo ? `<img src="${complaint.photo}" style="width: 100%; height: 110px; object-fit: cover; border-radius: 8px; margin: 8px 0;" alt="evidence">` : '');

  const popupHtml = `
    <div>
      <div class="popup-cat">${emoji} ${complaint.category}</div>
      <div class="popup-id">${complaint.id}</div>
      <div class="popup-title">${escapeHtml(complaint.title)}</div>
      ${photoHtml}
      <div class="popup-meta">📍 <b>${complaint.area || 'Mangaluru'}</b>${complaint.landmark ? ' · ' + escapeHtml(complaint.landmark) : ''}</div>
      <div class="popup-meta">🏛️ ${complaint.department || 'Ward Office'}</div>
      <div class="popup-meta">📅 ${formatDate(complaint.createdAt)}</div>
      <div class="popup-footer">
        <span class="status-badge ${getStatusBadgeClass(complaint.status)}">${complaint.status}</span>
        <a href="/track?id=${complaint.id}" data-link style="font-size: 11px; font-weight: 800; color: var(--brand-700);">Track Details →</a>
      </div>
    </div>
  `;

  marker.bindPopup(popupHtml, { maxWidth: 280 });
  return marker;
}

// ============================================================
// PAGE: HOME (/)
// ============================================================
async function renderHomePage() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <section class="hero home-hero">
      <div class="hero-scene" aria-hidden="true">
        <img id="homeBackgroundImage" src="/uploads/infrasetu-coast-background.jpg?v=1" alt="" fetchpriority="high">
      </div>
      <div class="container hero-layout">
        <div class="hero-copy">
          <div class="hero-kicker"><span></span> OUR CITY&nbsp; · &nbsp;OUR VOICE&nbsp; · &nbsp;OUR MANGALURU</div>
          <h1>Report. Resolve.<br>Build a better <em>Mangaluru.</em></h1>
          <p class="hero-text">Report civic issues, track progress and help build a cleaner, safer, more connected city.</p>
          <div class="hero-actions">
            <a class="btn btn-primary btn-lg" href="/report" data-link><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21 3-7.2 18-3.6-7.2L3 10.2 21 3Z"/><path d="m10.2 13.8 4.5-4.5"/></svg>Report an issue <span>→</span></a>
            <a class="btn btn-ghost btn-lg" href="/map" data-link><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>Explore the map</a>
          </div>
          <a class="hero-track-link" href="/track" data-link>Already reported an issue? <b>Track its progress →</b></a>
        </div>
      </div>
      <svg class="hero-wave" viewBox="0 0 1440 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path d="M0 38C150 40 282 66 452 63c178-3 270-34 438-27 184 8 324 35 550-8v72H0Z"/>
      </svg>
    </section>

    <section class="home-impact-section" aria-label="How InfraSetu helps and report statistics">
      <svg class="home-nature-watermark home-impact-watermark" viewBox="0 0 600 260" aria-hidden="true" focusable="false">
        <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
          <path d="M174 258c9-43 16-86 20-134M194 126c-35-37-61-44-87-41 29 10 57 27 85 49M194 126c-17-41-15-63-6-79 12 26 16 52 10 81M196 126c11-43 29-62 48-72-5 30-21 54-43 77M197 128c37-27 65-29 90-23-25 19-56 28-87 33M198 132c40 3 65 18 81 38-31-7-59-19-86-30"/>
          <path d="M424 258c11-58 20-111 25-166M449 99c-36-40-67-48-94-46 32 11 63 29 92 54M450 98c-18-44-15-68-6-86 13 29 16 57 10 87M452 98c11-46 32-67 53-77-5 32-24 59-48 83M453 101c39-29 70-31 97-24-27 21-60 30-94 35M454 104c42 3 68 19 86 41-33-7-63-21-90-33"/>
          <path d="M20 218c81-24 152-24 232-2 79 22 151 22 229-2 38-11 73-15 109-11M24 241c78-19 151-18 228 2 78 20 151 18 227-4 39-11 74-13 106-9"/>
          <path d="M290 100c8-8 16-8 24 0 8-8 16-8 24 0M334 74c6-6 12-6 18 0 6-6 12-6 18 0"/>
        </g>
      </svg>
      <div class="container home-impact-layout">
        <div class="home-benefit-list">
          <article class="home-benefit"><span class="home-benefit-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 20 6v5c0 5-3.3 8.5-8 10-4.7-1.5-8-5-8-10V6l8-3Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></svg></span><div><strong>Report issues</strong><small>Share a clear location and description.</small></div></article>
          <article class="home-benefit"><span class="home-benefit-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span><div><strong>Track progress</strong><small>Follow updates as the report moves forward.</small></div></article>
          <article class="home-benefit"><span class="home-benefit-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="3.5"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.2a3.5 3.5 0 0 1 0 6.8"/></svg></span><div><strong>Build a better city</strong><small>Help civic teams see what needs attention.</small></div></article>
        </div>
        <aside class="home-stats-card" aria-label="Live report statistics">
          <div class="home-stats-heading"><span>INFRASETU AT A GLANCE</span><strong>City reports</strong></div>
          <div class="home-stats-primary">
            <div><strong id="heroStatTotal">--</strong><small>Total reports</small></div>
            <div><strong id="heroStatResolved">--</strong><small>Resolved</small></div>
          </div>
          <div class="home-stats-secondary">
            <span>Awaiting review <b id="heroStatPending">--</b></span>
            <span>Being handled <b id="heroStatProgress">--</b></span>
          </div>
        </aside>
      </div>
    </section>

    <section class="home-resolved-section" aria-labelledby="homeResolvedHeading">
      <div class="container home-resolved-container">
        <div class="home-resolved-heading">
          <div>
            <span class="eyebrow">VISIBLE CITY PROGRESS</span>
            <h2 id="homeResolvedHeading">Resolved in Mangaluru</h2>
            <p>See what changed, when work was completed, and whether a resolution photo was shared.</p>
          </div>
          <a class="home-resolved-all-link" href="/complaints" data-link>Explore all reports <span>→</span></a>
        </div>
        <div id="homeResolvedGrid" class="home-resolved-grid" aria-live="polite">
          <div class="home-loading-message" role="status">Loading resolved reports…</div>
        </div>
      </div>
    </section>

    <section class="home-feature-section" id="why-infrasetu">
      <svg class="home-nature-watermark" viewBox="0 0 520 340" aria-hidden="true" focusable="false">
        <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
          <path class="watermark-trunk" d="M348 336c14-76 27-151 34-230"/>
          <path d="M382 108c-43-46-77-56-111-53 38 12 75 32 109 63M382 107c-22-54-19-82-8-103 16 34 20 67 13 105M384 107c13-55 37-79 61-91-6 38-28 69-55 97M385 109c47-35 82-38 114-31-32 25-70 36-111 43M386 115c51 4 83 23 104 49-40-8-76-24-110-39M379 109c-43-15-77-7-108 13 39 1 76-7 111-18M379 106c-32-42-44-75-45-101 27 32 44 63 52 98M379 115c-39 24-57 53-65 84 31-24 55-50 74-79"/>
          <circle cx="380" cy="111" r="6"/><circle cx="389" cy="113" r="5"/>
          <path d="M20 286c67-22 127-22 194-2 67 20 127 20 194-1 38-12 72-16 108-13M20 310c67-20 127-20 194-1 67 19 127 19 194-1 38-11 72-14 108-11"/>
          <path d="M74 129c10-10 20-10 30 0 10-10 20-10 30 0M148 92c8-8 16-8 24 0 8-8 16-8 24 0"/>
        </g>
      </svg>
      <svg class="home-city-watermark home-feature-city-watermark" viewBox="0 0 720 300" aria-hidden="true" focusable="false">
        <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
          <path d="M18 263c74-24 130-23 198-5 69 18 123 17 187-7 79-30 160-40 299-13M24 284c66-17 117-16 177 1m326-24c60-19 112-25 169-16"/>
          <path d="M47 230h345m-320 0v-37m34 37v-57m35 57v-42m38 42v-67m39 67v-49m38 49v-35m40 35v-56m48 56v-39M57 194 174 148l120 46m-89-46v-57m-34 57 34-57 42 57m-42-57 108 57m-108-57 88 57"/>
          <path d="M418 230h91v-48h-91zm14-48v-30h27v30m-19-30V126h12v26m-7-26 7-17 8 17m7 56v-23h24v23"/>
          <path d="M534 230V112h19V87h13V63h13V41h17v22h13v24h14v25h20v118m-98-95h98m-88 22h78m-69 21h60m-76 21h90"/>
          <path d="M452 230c0-30 13-49 28-49s28 19 28 49m-45-39c-20-20-25-35-20-49 18 8 30 21 38 40m-1-5c-2-26 4-42 18-52 6 21 4 39-7 56m-12 22c16-22 32-30 50-27-11 17-27 28-48 34M656 230c0-25 11-42 24-42s24 17 24 42m-38-36c-17-18-21-32-17-45 15 8 26 20 32 36m0-3c-1-23 4-37 16-47 6 19 4 36-6 51"/>
        </g>
      </svg>
      <div class="container home-feature-grid">
        <article class="why-infrasetu-card">
          <div class="why-infrasetu-copy">
            <span class="section-eyebrow">WHY INFRASETU</span>
            <h2>Every report brings us closer to a better Mangaluru.</h2>
            <p>A shared place for residents to report local issues and follow the work being done to resolve them.</p>
            <a class="btn btn-dark" href="/report" data-link>Start a report <span>→</span></a>
          </div>
          <figure class="why-infrasetu-photo"><img src="/uploads/infrasetu-coast-background.jpg?v=1" alt="The Mangaluru coastline in the evening" loading="lazy"></figure>
        </article>
        <article class="home-explore-card">
          <div class="home-explore-copy">
            <span class="home-explore-pin"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg></span>
            <h2>Explore Mangaluru</h2>
            <p>View civic issues across different areas of the city.</p>
            <a class="btn btn-light" href="/map" data-link>Open map <span>→</span></a>
          </div>
          <div class="home-explore-map-wrap">
            <div class="home-city-map-fallback" aria-hidden="true">
              <svg viewBox="0 0 720 300" focusable="false">
                <path class="city-coast" d="M20 274c92-54 139-52 214-27 68 23 111 20 176-15 81-44 164-52 290-8"/>
                <path class="city-water" d="M16 253c75-24 130-23 199-5m-184 35c65-15 111-13 163 2m299-48c72-24 127-28 199-13m-180 39c63-18 114-20 184-8"/>
                <g class="city-line">
                  <path d="M58 224h299M75 224v-28m28 28v-45m34 45v-32m35 32v-55m38 55v-39m34 39v-28m42 28v-48m43 48v-34"/>
                  <path d="M76 197 178 157l111 40m-83-40v-49m-31 49 31-49 37 49m-37-49 103 49m-103-49 83 49"/>
                  <path d="M367 224h113v-44h-113zm13-44v-30h28v30m-20-30v-28h13v28m-8-28 8-18 8 18m4 58v-22h22v22m-11-22v-15"/>
                </g>
                <g class="city-landmark">
                  <path d="M523 224V111h18V88h12V66h12V45h16v21h12v22h13v23h18v113m-98-94h98m-88 22h78m-69 21h60m-76 22h90"/>
                  <path d="M548 224v-18h50v18m-25-111v17m0 23v15m0 23v14"/>
                </g>
                <g class="city-line">
                  <path d="M444 224c0-27 13-45 27-45s27 18 27 45m-44-35c-19-19-24-34-19-48 17 8 29 21 36 39m0-3c-2-25 4-40 17-50 6 20 4 38-6 55m-12 20c15-21 31-29 48-26-10 16-25 27-46 33"/>
                  <path d="M648 224c0-24 11-40 23-40s23 16 23 40m-37-34c-17-17-21-30-17-42 15 7 25 19 31 34m0-2c-1-22 4-35 15-44 6 18 4 34-5 48"/>
                </g>
              </svg>
              <span>Mangaluru <i>•</i> Karnataka coast</span>
            </div>
            <div id="heroMapPreview" class="hero-map-preview home-explore-map" role="region" aria-label="Interactive map of recent civic issues in Mangaluru"></div>
            <span class="home-map-live"><i></i> Live issue map</span>
          </div>
        </article>
      </div>
    </section>

    <!-- Categories Section -->
    <section class="category-section">
      <svg class="home-city-watermark home-category-city-watermark" viewBox="0 0 720 300" aria-hidden="true" focusable="false">
        <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
          <path d="M18 263c74-24 130-23 198-5 69 18 123 17 187-7 79-30 160-40 299-13M24 284c66-17 117-16 177 1m326-24c60-19 112-25 169-16"/>
          <path d="M47 230h345m-320 0v-37m34 37v-57m35 57v-42m38 42v-67m39 67v-49m38 49v-35m40 35v-56m48 56v-39M57 194 174 148l120 46m-89-46v-57m-34 57 34-57 42 57m-42-57 108 57m-108-57 88 57"/>
          <path d="M418 230h91v-48h-91zm14-48v-30h27v30m-19-30V126h12v26m-7-26 7-17 8 17m7 56v-23h24v23M534 230V112h19V87h13V63h13V41h17v22h13v24h14v25h20v118m-98-95h98m-88 22h78m-69 21h60m-76 21h90"/>
          <path d="M452 230c0-30 13-49 28-49s28 19 28 49m-45-39c-20-20-25-35-20-49 18 8 30 21 38 40m-1-5c-2-26 4-42 18-52 6 21 4 39-7 56m-12 22c16-22 32-30 50-27-11 17-27 28-48 34M656 230c0-25 11-42 24-42s24 17 24 42m-38-36c-17-18-21-32-17-45 15 8 26 20 32 36m0-3c-1-23 4-37 16-47 6 19 4 36-6 51"/>
        </g>
      </svg>
      <div class="container">
        <div class="home-section-heading">
          <span class="eyebrow">WHAT TO REPORT</span>
          <h2>
            What needs attention in your neighbourhood?
          </h2>
          <p>
            Choose the closest issue type. InfraSetu shares the report with the relevant civic team.
          </p>
        </div>

        <div class="category-cards">
          ${Object.entries(CATEGORIES).map(([name, cat]) => `
            <a class="cat-card" href="/report?category=${encodeURIComponent(name)}" data-link>
              <div class="cat-icon-wrap" style="background: ${cat.color}15; color: ${cat.color};">
                ${cat.emoji}
              </div>
              <h4>${name}</h4>
              <p>${cat.desc}</p>
              <div class="cat-card-meta">
                <span>SLA: <b>${cat.sla}</b></span>
                <strong>Report <span>→</span></strong>
              </div>
            </a>
          `).join('')}
        </div>
      </div>
    </section>

    <!-- Recent Complaints Feed -->
    <section class="home-recent-section">
      <div class="container">
        <div class="home-recent-heading">
          <div>
            <span class="eyebrow">COMMUNITY ACTIVITY</span>
            <h2 class="home-section-title">
              Recently Reported Civic Issues
            </h2>
          </div>
          <a class="btn btn-ghost" href="/complaints" data-link>View All Issues →</a>
        </div>

        <div id="homeRecentComplaintsGrid" class="complaint-grid" aria-live="polite">
          <div class="home-loading-message">Loading civic issues...</div>
        </div>
      </div>
    </section>

    <section class="home-cta-band">
      <div class="container home-cta-inner">
        <div>
          <span class="eyebrow">YOUR CITY, YOUR VOICE</span>
          <h2>Small details help the right team act.</h2>
          <p>Add a nearby landmark, a map pin, and a clear photo when you report an issue.</p>
        </div>
        <a class="btn btn-primary btn-lg" href="/report" data-link>Start a report <span>→</span></a>
      </div>
    </section>
  `;

  const backgroundImage = document.getElementById('homeBackgroundImage');
  if (backgroundImage) {
    backgroundImage.addEventListener('error', () => {
      if (backgroundImage.dataset.rootFallback) return;
      backgroundImage.dataset.rootFallback = 'true';
      backgroundImage.src = '/ChatGPT%20Image%20Dec%204%2C%202026%2C%2006_04_17%20PM.jpg?v=1';
    });
  }

  // Initialize stats and mini map preview
  try {
    const stats = await fetchSummaryStats();
    document.getElementById('heroStatTotal').textContent = stats.total;
    document.getElementById('heroStatPending').textContent = stats.pending;
    document.getElementById('heroStatProgress').textContent = stats.inProgress + stats.assigned;
    document.getElementById('heroStatResolved').textContent = stats.resolved;

    // Load recent complaints
    const recent = await fetchComplaints({ sort: 'newest' });
    const grid = document.getElementById('homeRecentComplaintsGrid');
    if (grid) {
      if (recent.length === 0) {
        grid.innerHTML = '<div class="home-loading-message" role="status">No reports submitted yet. Be the first to report one.</div>';
      } else {
        grid.innerHTML = recent.slice(0, 3).map(c => renderComplaintCard(c)).join('');
      }
    }

    const resolvedGrid = document.getElementById('homeResolvedGrid');
    if (resolvedGrid) {
      const resolvedReports = recent
        .filter(c => c.status === 'Resolved' && c.isPublic !== false && c.reviewStatus !== 'held')
        .sort((a, b) => new Date(b.resolvedAt || b.updatedAt || b.createdAt) - new Date(a.resolvedAt || a.updatedAt || a.createdAt));
      resolvedGrid.innerHTML = resolvedReports.length
        ? resolvedReports.slice(0, 3).map(renderResolvedReportCard).join('')
        : `<div class="home-resolved-empty">
            <span class="home-resolved-empty-icon" aria-hidden="true">✓</span>
            <div><strong>The first resolution will appear here.</strong><p>Once a civic team completes a report, its update and any shared proof photo will be shown here.</p></div>
            <a href="/complaints" data-link>View current reports <span>→</span></a>
          </div>`;
    }

    // Initialize Hero Leaflet Map Preview
    const previewEl = document.getElementById('heroMapPreview');
    if (previewEl && typeof L !== 'undefined') {
      const isTouch = L.Browser.mobile || L.Browser.touch;
      const heroMap = L.map('heroMapPreview', {
        center: MANGALURU_CENTER,
        zoom: 12,
        minZoom: 10,
        maxZoom: 18,
        zoomControl: false,
        attributionControl: true,
        dragging: true,              // drag to pan
        touchZoom: true,             // pinch to zoom
        doubleClickZoom: true,
        scrollWheelZoom: false,      // enabled only after the map is clicked (see below)
        boxZoom: false,
        keyboard: true,
        tap: false                   // avoids ghost-click issues on iOS
      });
      L.control.zoom({ position: 'bottomright' }).addTo(heroMap);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(heroMap);

      // Wheel zoom only once the user focuses the map, so the page can still scroll past it
      heroMap.on('focus click', () => heroMap.scrollWheelZoom.enable());
      heroMap.on('blur mouseout', () => heroMap.scrollWheelZoom.disable());

      const bounds = [];
      recent.slice(0, 10).forEach(c => {
        if (c.coords) {
          createMapMarker(c).addTo(heroMap);
          bounds.push(c.coords);
        }
      });

      // Fit all pins in view (with room for marker height), then fix sizing after layout
      if (bounds.length > 1) {
        heroMap.fitBounds(bounds, { paddingTopLeft: [30, 50], paddingBottomRight: [30, 20], maxZoom: 14 });
      }
      setTimeout(() => heroMap.invalidateSize(), 200);
    }
  } catch (err) {
    console.warn('Error loading home stats', err);
  }
}

// Complaint Card Component
function renderComplaintCard(c) {
  const cat = getCategoryConfig(c.category);
  const photoUrl = (c.photos && c.photos[0]) || c.photo || null;
  const imageMarkup = photoUrl
    ? `<img src="${photoUrl}" alt="${escapeHtml(c.title)}" loading="lazy">`
    : `<div style="height: 100%; display: grid; place-items: center; font-size: 40px; background: ${cat.color}10;">${cat.emoji}</div>`;

  return `
    <article class="complaint-card" onclick="navigate('/track?id=' + '${c.id}')" style="cursor: pointer;">
      <div class="complaint-card-image">
        ${imageMarkup}
        <span class="status-badge ${getStatusBadgeClass(c.status)}" style="position: absolute; top: 12px; left: 12px; box-shadow: 0 2px 8px rgba(0,0,0,.2);">
          ${c.status}
        </span>
        <span class="priority-badge priority-${(c.priority || 'medium').toLowerCase()}" style="position: absolute; top: 12px; right: 12px;">
          ${c.priority || 'Medium'}
        </span>
      </div>
      <div class="complaint-card-body">
        <div class="complaint-card-meta">
          <span class="category-pill" style="border-left: 3px solid ${cat.color};">
            ${cat.emoji} ${c.category}
          </span>
          <small style="font-size: 11px; color: var(--ink-400);">${timeAgo(c.createdAt)}</small>
        </div>
        <h3 class="complaint-card-title">${escapeHtml(c.title)}</h3>
        <p class="complaint-card-desc">${escapeHtml(c.description)}</p>
        <div class="complaint-card-footer">
          <span style="font-size: 12px; color: var(--ink-600); font-weight: 600;">
            📍 ${c.area || 'Mangaluru'}
          </span>
          ${voteButtonHtml(c)}
          <span style="font-size: 12px; font-weight: 800; color: var(--brand-700);">
            Track ${c.id} →
          </span>
        </div>
      </div>
    </article>
  `;
}

function renderResolvedReportCard(c) {
  const category = getCategoryConfig(c.category);
  const resolvedAt = c.resolvedAt || c.updatedAt || c.createdAt;
  const resolutionEntry = Array.isArray(c.statusHistory)
    ? [...c.statusHistory].reverse().find(entry => entry.status === 'Resolved')
    : null;
  const note = String(c.resolutionRemarks || resolutionEntry?.remarks || 'The civic team marked this report as resolved.').trim();
  const proofMarkup = c.resolutionPhoto
    ? `<img src="${escapeHtml(c.resolutionPhoto)}" alt="Resolution photo for ${escapeHtml(c.title)}" loading="lazy"><span class="resolved-proof-label">Resolution photo</span>`
    : `<div class="home-resolved-no-photo"><span aria-hidden="true">${category.emoji}</span><small>No resolution photo shared</small></div>`;

  return `
    <a class="home-resolved-card" href="/track?id=${encodeURIComponent(c.id)}" data-link aria-label="View resolved report ${escapeHtml(c.title)}">
      <div class="home-resolved-photo">${proofMarkup}</div>
      <div class="home-resolved-card-body">
        <div class="home-resolved-meta">
          <span class="home-resolved-badge"><span aria-hidden="true">✓</span> Resolved</span>
          <time datetime="${escapeHtml(resolvedAt || '')}">${escapeHtml(formatDate(resolvedAt))}</time>
        </div>
        <span class="home-resolved-category" style="--resolved-category:${category.color}">${category.emoji} ${escapeHtml(c.category)}</span>
        <h3>${escapeHtml(c.title)}</h3>
        <p class="home-resolved-area">⌖ ${escapeHtml(c.area || 'Mangaluru')}</p>
        <p class="home-resolved-note">${escapeHtml(note.length > 150 ? `${note.slice(0, 147).trimEnd()}…` : note)}</p>
        <span class="home-resolved-link">View progress <span aria-hidden="true">→</span></span>
      </div>
    </a>
  `;
}

// ============================================================
// WARD / ZONE ASSIGNMENT + DUPLICATE DETECTION helpers
// ============================================================
// Zonal offices (contact details from the MCC "Contact Us" page).
// NOTE: the area -> zone mapping below is an approximation. Edit it to match
// the official MCC ward/zone boundaries when you have them.
const ZONAL_OFFICES = {
  1: { name: 'Surathkal Zonal Office – Zone 1', phone: '0824-2220360' },
  2: { name: 'Lalbagh Zonal Office – Zone 2',   phone: '0824-2220313' },
  3: { name: 'Kadri Zonal Office – Zone 3',     phone: '0824-2951144' }
};
const AREA_ZONE = {
  'Surathkal': 1, 'Panambur': 1,
  'Hampankatta': 2, 'Balmatta': 2, 'Kankanady': 2, 'Ullal': 2, 'Other Mangaluru': 2,
  'Kadri': 3, 'Kottara': 3, 'Bejai': 3
};

// Duplicate detection tuning
const DUP_RADIUS_M = 150;        // same category within this distance = likely duplicate
const DUP_WIDE_RADIUS_M = 400;   // wider radius, but the titles must also be similar
const DUP_TITLE_SIMILARITY = 0.4;
const DUP_CLOSED_STATUSES = ['Resolved', 'Rejected'];

function distanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000, toRad = d => d * Math.PI / 180;
  const dLat = toRad(lat2 - lat1), dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// ---- Official MCC ward boundaries (optional) ----
// Drop a GeoJSON file named mcc-wards.geojson next to app.js. Each feature should be a
// Polygon/MultiPolygon with a ward number and name in its properties (ward_no / ward_name
// or similar). When present, pins are matched to the real MCC ward by point-in-polygon.
const MCC_WARDS = { features: null };

function loadWardBoundaries() {
  fetch('/mcc-wards.geojson')
    .then(r => (r.ok ? r.json() : null))
    .then(j => { if (j && Array.isArray(j.features) && j.features.length) MCC_WARDS.features = j.features; })
    .catch(() => {});
}

function pointInRing(lng, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function pointInPolygon(lng, lat, rings) {
  if (!rings.length || !pointInRing(lng, lat, rings[0])) return false;
  for (let k = 1; k < rings.length; k++) if (pointInRing(lng, lat, rings[k])) return false; // hole
  return true;
}
function findMccWard(lat, lng) {
  if (!MCC_WARDS.features) return null;
  for (const f of MCC_WARDS.features) {
    const g = f.geometry;
    if (!g) continue;
    const polys = g.type === 'Polygon' ? [g.coordinates] : (g.type === 'MultiPolygon' ? g.coordinates : []);
    if (polys.some(rings => pointInPolygon(lng, lat, rings))) {
      const p = f.properties || {};
      const no = p.ward_no ?? p.WARD_NO ?? p.wardNo ?? p.WardNo ?? p.ward_number ?? p.WARD_NUM ?? p.WARDNO ?? null;
      const name = p.ward_name ?? p.WARD_NAME ?? p.wardName ?? p.WardName ?? p.name ?? p.NAME ?? '';
      return { no, name };
    }
  }
  return null;
}

// Assigns the nearest Mangaluru ward/area (and its zonal office) to a map pin
function assignWard(lat, lng) {
  if (typeof lat !== 'number' || typeof lng !== 'number' || isNaN(lat) || isNaN(lng)) return null;
  let best = null, bestDist = Infinity;
  Object.entries(AREA_COORDS).forEach(([area, c]) => {
    if (area === 'Other Mangaluru') return;
    const d = distanceMeters(lat, lng, c[0], c[1]);
    if (d < bestDist) { bestDist = d; best = area; }
  });
  // Pin is far from every known area: fall back to the general bucket
  if (!best || bestDist > 9000) best = 'Other Mangaluru';
  const zoneNo = AREA_ZONE[best] || 2;
  const mcc = findMccWard(lat, lng);
  return {
    area: best, zone: zoneNo, office: ZONAL_OFFICES[zoneNo].name, phone: ZONAL_OFFICES[zoneNo].phone,
    wardNo: mcc ? mcc.no : null, wardName: mcc ? mcc.name : ''
  };
}

function wardLabelForComplaint(c) {
  const lat = c.lat ?? (c.coords && c.coords[0]);
  const lng = c.lng ?? (c.coords && c.coords[1]);
  const w = assignWard(Number(lat), Number(lng)) || (AREA_ZONE[c.area] ? assignWard(...AREA_COORDS[c.area]) : null);
  if (!w) return 'Not assigned';
  const wardTxt = w.wardNo != null ? `Ward ${escapeHtml(w.wardNo)}${w.wardName ? ' – ' + escapeHtml(w.wardName) : ''}` : escapeHtml(w.area);
  return `${wardTxt} · ${escapeHtml(w.office)}`;
}

function titleWords(str) {
  const stop = new Set(['the', 'and', 'near', 'opp', 'opposite', 'road', 'street', 'with', 'for', 'this', 'that', 'from', 'has', 'have', 'are', 'not']);
  return new Set(String(str || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !stop.has(w)));
}
function titleSimilarity(a, b) {
  const A = titleWords(a), B = titleWords(b);
  if (!A.size || !B.size) return 0;
  let common = 0;
  A.forEach(w => { if (B.has(w)) common++; });
  return common / (A.size + B.size - common);
}

// Returns open complaints that look like the one being filed, best match first
async function findDuplicateComplaints({ category, lat, lng, title, complaints }) {
  if (!category || typeof lat !== 'number') return [];
  const list = Array.isArray(complaints) ? complaints : await fetchComplaints({ category, limit: 500 });
  const matches = [];
  list.forEach(c => {
    if (DUP_CLOSED_STATUSES.includes(c.status)) return;
    const cLat = c.lat ?? (c.coords && c.coords[0]);
    const cLng = c.lng ?? (c.coords && c.coords[1]);
    if (typeof cLat !== 'number' || typeof cLng !== 'number') return;
    const dist = distanceMeters(lat, lng, cLat, cLng);
    const sim = titleSimilarity(title, c.title);
    if (dist <= DUP_RADIUS_M || (dist <= DUP_WIDE_RADIUS_M && sim >= DUP_TITLE_SIMILARITY)) {
      matches.push({ c, dist, sim });
    }
  });
  matches.sort((a, b) => (a.dist - b.dist) || (b.sim - a.sim));
  return matches.slice(0, 3);
}

// ============================================================
// FAKE-REPORT CHECKS: photo fingerprinting (pHash) + resolved-location rule
// ============================================================
// These quick browser checks are advisory; the server repeats fraud scoring and
// checks the full photo history before it accepts a report.
const PHASH_MAX_DIST = 10;         // Hamming distance (of 64 bits) at or below which photos count as the same picture
const PHASH_EXACT_DIST = 3;        // practically identical
const PHASH_SCAN_LIMIT = 30;       // quick browser warning scan; the server still checks all stored photo hashes
const PHASH_SCAN_BUDGET_MS = 3200;
const RESOLVED_RADIUS_M = 100;     // a new report this close to a resolved one is suspicious...
const RESOLVED_WINDOW_DAYS = 30;   // ...if the earlier one was resolved within this many days
const PHASH_CACHE_KEY = 'Dhwani_phash_cache';
const phashMem = new Map();

function loadPhashCache() {
  try { Object.entries(JSON.parse(localStorage.getItem(PHASH_CACHE_KEY) || '{}')).forEach(([k, v]) => phashMem.set(k, v)); } catch (e) {}
}
function savePhashCache() {
  try {
    const o = {};
    Array.from(phashMem.entries()).slice(-600).forEach(([k, v]) => { o[k] = v; });
    localStorage.setItem(PHASH_CACHE_KEY, JSON.stringify(o));
  } catch (e) {}
}

function loadImageEl(src, timeoutMs = 2500) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const timer = setTimeout(() => {
      img.onload = null;
      img.onerror = null;
      reject(new Error('Image check timed out'));
    }, timeoutMs);
    img.onload = () => { clearTimeout(timer); resolve(img); };
    img.onerror = (error) => { clearTimeout(timer); reject(error); };
    img.src = src;
  });
}

// DCT-based perceptual hash: 32x32 grayscale -> 8x8 low-frequency block -> 64 bits (16 hex chars)
const PHASH_COS = (() => {
  const N = 32, t = [];
  for (let u = 0; u < 8; u++) {
    t.push(Array.from({ length: N }, (_, x) => Math.cos(((2 * x + 1) * u * Math.PI) / (2 * N))));
  }
  return t;
})();
function imageToPhash(img) {
  const N = 32;
  const canvas = document.createElement('canvas');
  canvas.width = N; canvas.height = N;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, N, N);
  const d = ctx.getImageData(0, 0, N, N).data;
  const gray = [];
  for (let y = 0; y < N; y++) {
    const row = [];
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      row.push(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    }
    gray.push(row);
  }
  const coeffs = [];
  for (let v = 0; v < 8; v++) {
    for (let u = 0; u < 8; u++) {
      let sum = 0;
      for (let y = 0; y < N; y++) {
        const cy = PHASH_COS[v][y];
        for (let x = 0; x < N; x++) sum += gray[y][x] * cy * PHASH_COS[u][x];
      }
      coeffs.push(sum);
    }
  }
  const sorted = coeffs.slice(1).sort((a, b) => a - b);   // ignore the DC term when taking the median
  const median = sorted[Math.floor(sorted.length / 2)];
  let hex = '';
  for (let i = 0; i < 64; i += 4) {
    let nib = 0;
    for (let b = 0; b < 4; b++) nib = (nib << 1) | (coeffs[i + b] > median ? 1 : 0);
    hex += nib.toString(16);
  }
  return hex;
}
function phashDistance(a, b) {
  let dist = 0;
  for (let i = 0; i < a.length && i < b.length; i++) {
    let x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (x) { dist += x & 1; x >>= 1; }
  }
  return dist;
}
async function phashOfUrl(url) {
  if (phashMem.has(url)) return phashMem.get(url);
  const h = imageToPhash(await loadImageEl(url));
  phashMem.set(url, h);
  return h;
}

// Compares the photos being uploaded with every earlier report photo AND officer resolution photo
async function findPhotoMatches(files, complaints) {
  const imgs = (files || []).filter(f => f.type && f.type.startsWith('image/'));
  if (!imgs.length) return [];
  if (!phashMem.size) loadPhashCache();

  const mine = (await Promise.all(imgs.map(async (f) => {
    const objUrl = URL.createObjectURL(f);
    try { return { name: f.name, hash: imageToPhash(await loadImageEl(objUrl)) }; }
    catch (e) { return null; /* unreadable image: skip */ }
    finally { URL.revokeObjectURL(objUrl); }
  }))).filter(Boolean);
  if (!mine.length) return [];

  const list = Array.isArray(complaints) ? complaints : await fetchComplaints({ limit: PHASH_SCAN_LIMIT });
  const recent = [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, PHASH_SCAN_LIMIT);
  const targets = [];
  recent.forEach(c => {
    const primaryPhotos = c.photo ? [c.photo] : (c.photos || []).slice(0, 1);
    const urls = new Set([...primaryPhotos, ...(c.resolutionPhoto ? [c.resolutionPhoto] : [])]);
    urls.forEach(u => {
      if (!u || /\.(mp4|webm|mov)(\?|$)/i.test(u)) return;
      targets.push({ c, url: u, kind: u === c.resolutionPhoto ? 'resolution' : 'report' });
    });
  });

  let idx = 0;
  const deadline = Date.now() + PHASH_SCAN_BUDGET_MS;
  const worker = async () => {
    while (idx < targets.length && Date.now() < deadline) {
      const t = targets[idx++];
      try { t.hash = await phashOfUrl(t.url); } catch (e) { /* photo not loadable: skip */ }
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  savePhashCache();

  const best = new Map();
  targets.forEach(t => {
    if (!t.hash) return;
    mine.forEach(m => {
      const dist = phashDistance(m.hash, t.hash);
      if (dist <= PHASH_MAX_DIST && (!best.has(t.c.id) || dist < best.get(t.c.id).dist)) {
        best.set(t.c.id, { c: t.c, url: t.url, kind: t.kind, dist, fileName: m.name });
      }
    });
  });
  return Array.from(best.values()).sort((a, b) => a.dist - b.dist).slice(0, 3);
}

// Same category, very close, and resolved recently: the issue was just fixed here
async function findNearbyResolved({ category, lat, lng, complaints }) {
  if (!category || typeof lat !== 'number') return [];
  const cutoff = Date.now() - RESOLVED_WINDOW_DAYS * 86400000;
  const list = Array.isArray(complaints) ? complaints : await fetchComplaints({ category, limit: 500 });
  const out = [];
  list.forEach(c => {
    if (c.status !== 'Resolved') return;
    const cLat = c.lat ?? (c.coords && c.coords[0]);
    const cLng = c.lng ?? (c.coords && c.coords[1]);
    if (typeof cLat !== 'number' || typeof cLng !== 'number') return;
    const when = new Date(c.resolvedAt || c.updatedAt || c.createdAt).getTime();
    if (!(when >= cutoff)) return;
    const dist = distanceMeters(lat, lng, cLat, cLng);
    if (dist <= RESOLVED_RADIUS_M) out.push({ c, dist, when });
  });
  return out.sort((a, b) => a.dist - b.dist).slice(0, 3);
}

// Reduce large photo uploads on-device; keep smaller images and videos untouched.
async function optimizeReportPhoto(file) {
  const compressibleTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
  if (!file || !compressibleTypes.has((file.type || '').toLowerCase()) || file.size <= 2.5 * 1024 * 1024 || typeof createImageBitmap !== 'function') {
    return file;
  }

  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.86));
    if (!blob || blob.type !== 'image/webp' || blob.size >= file.size) return file;
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'photo';
    return new File([blob], `${baseName}.webp`, { type: 'image/webp', lastModified: file.lastModified });
  } catch (e) {
    return file;
  } finally {
    bitmap?.close?.();
  }
}

function flagBadgeHtml(c) {
  const overdue = c.overdue && c.status !== 'Resolved' && c.status !== 'Rejected'
    ? `<span class="anon-chip" style="background:#fee2e2; color:#991b1b; margin-left:6px;" title="SLA deadline passed; escalated automatically">⏰ Overdue</span>` : '';
  if (!Array.isArray(c.flags) || !c.flags.length) return overdue;
  return overdue + `<span class="anon-chip" style="background:#fef3c7; color:#92400e; margin-left:6px;" title="${escapeHtml(c.flags.join(', '))}">⚠ Flagged</span>`;
}

// ============================================================
// PAGE: REPORT ISSUE (/report)
// ============================================================
function renderReportPage() {
  const app = document.getElementById('app');
  const queryParams = new URLSearchParams(window.location.search);
  const preselectedCat = queryParams.get('category') || 'Road damage and potholes';

  // Sign-in required: citizens cannot file a report without an account
  if (!state.user) {
    state.postLoginRedirect = '/report' + window.location.search;
    app.innerHTML = `
      <div class="container narrow" style="padding: 24px 0 60px;">
        ${renderBackBar('/')}
        <div class="card" style="text-align: center; padding: 48px 28px; border-radius: var(--radius-xl); margin-top: 16px;">
          <div style="font-size: 40px; margin-bottom: 12px;">🔐</div>
          <span class="eyebrow">SIGN IN REQUIRED</span>
          <h1 style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 28px; font-weight: 800; margin: 10px 0;">
            Please sign in to report an issue
          </h1>
          <p style="color: var(--ink-500); max-width: 460px; margin: 0 auto 26px;">
            Reports are linked to a verified citizen account so officers can follow up and you can track every update from your dashboard.
          </p>
          <div style="display: flex; justify-content: center; gap: 12px; flex-wrap: wrap;">
            <a class="btn btn-primary btn-lg" href="/login" data-link>Sign In →</a>
            <a class="btn btn-ghost btn-lg" href="/register" data-link>Create Account</a>
          </div>
          <div style="margin-top: 22px; font-size: 13px;">
            <a href="/track" data-link style="font-weight: 800; color: var(--brand-700);">Just want to track a complaint? No sign-in needed →</a>
          </div>
        </div>
      </div>
    `;
    return;
  }

  app.innerHTML = `
    <div class="container narrow">
      ${renderBackBar('/')}
      <div class="page-header">
        <span class="eyebrow">NEW CIVIC COMPLAINT</span>
        <h1 class="page-title">Report an Issue</h1>
        <p class="page-subtitle">
          Your report will generate an official reference ID and be assigned to the concerned municipal department with a resolution timeframe.
        </p>
      </div>

      <div class="report-form-container">
        <form id="reportIssueForm">
          <!-- Step 1: Issue Title & Category -->
          <div class="form-section-title">
            <span class="user-avatar-sm" style="width: 24px; height: 24px; font-size: 11px;">1</span>
            Issue Details
          </div>

          <div style="margin-bottom: 20px;">
            <label style="display: block; font-weight: 800; font-size: 13px; margin-bottom: 8px;">
              Issue Title <sup>*</sup>
            </label>
            <input id="reportTitle" class="form-input" placeholder="e.g. Dangerous crater pothole outside Kadri primary school" maxlength="120">
          </div>

          <div style="margin-bottom: 24px;">
            <label style="display: block; font-weight: 800; font-size: 13px; margin-bottom: 8px;">
              Select Category <sup>*</sup>
            </label>
            <div class="category-selector-grid">
              ${Object.entries(CATEGORIES).map(([name, cat]) => `
                <div class="category-radio-card ${name === preselectedCat ? 'selected' : ''}" data-category="${name}">
                  <span style="font-size: 18px;">${cat.emoji}</span>
                  <span>${name}</span>
                </div>
              `).join('')}
            </div>
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px;">
            <div>
              <label style="display: block; font-weight: 800; font-size: 13px; margin-bottom: 8px;">
                Assigned Department Preview
              </label>
              <div id="deptPreviewBox" style="background: var(--ink-50); border: 1px solid var(--ink-100); border-radius: 10px; padding: 12px 14px; font-size: 13px; font-weight: 700; color: var(--brand-800);">
                PWD (Roads & Infrastructure)
              </div>
            </div>

            <div>
              <label style="display: block; font-weight: 800; font-size: 13px; margin-bottom: 8px;">
                Priority / Severity
              </label>
              <select id="reportPriority" class="form-select">
                <option value="Low">Low (Minor annoyance)</option>
                <option value="Medium" selected>Medium (Standard civic issue)</option>
                <option value="High">High (Impacting daily life)</option>
                <option value="Critical">Critical (Immediate safety hazard)</option>
              </select>
            </div>
          </div>

          <!-- Step 2: Location -->
          <div class="form-section-title">
            <span class="user-avatar-sm" style="width: 24px; height: 24px; font-size: 11px;">2</span>
            Location & Landmark
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px;">
            <div>
              <label style="display: block; font-weight: 800; font-size: 13px; margin-bottom: 8px;">
                Area / Ward <small style="font-weight:500;color:var(--ink-400);">(auto-detected)</small>
              </label>
              <select id="reportArea" class="form-select">
                <option value="">Select Mangaluru area...</option>
                <option value="Kadri" selected>Kadri</option>
                <option value="Hampankatta">Hampankatta</option>
                <option value="Kottara">Kottara</option>
                <option value="Bejai">Bejai</option>
                <option value="Balmatta">Balmatta</option>
                <option value="Surathkal">Surathkal</option>
                <option value="Kankanady">Kankanady</option>
                <option value="Ullal">Ullal</option>
                <option value="Panambur">Panambur</option>
                <option value="Other Mangaluru">Other Mangaluru</option>
              </select>
            </div>

            <div>
              <label style="display: block; font-weight: 800; font-size: 13px; margin-bottom: 8px;">
                Nearby Landmark / Street Name
              </label>
              <input id="reportLandmark" class="form-input" placeholder="e.g. Near Kadri Park South Gate, Opp KMC Hospital">
            </div>
          </div>

          <!-- Interactive Mini Map Location Picker -->
          <div class="location-picker-box">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
              <div>
                <strong style="font-size: 13px; color: var(--ink-800);">📍 Exact Map Coordinates</strong>
                <span id="reportLocationLabel" style="display: block; font-size: 11px; color: var(--ink-500); margin-top: 2px;">
                  Click anywhere on the map below or use your device GPS.
                </span>
              </div>
              <button id="reportGpsBtn" type="button" class="btn btn-ghost btn-sm">
                ⌖ Detect My GPS Location
              </button>
            </div>
            <div id="reportMiniMap" class="location-mini-map"></div>
          </div>

          <!-- Step 3: Description & Evidence -->
          <div class="form-section-title">
            <span class="user-avatar-sm" style="width: 24px; height: 24px; font-size: 11px;">3</span>
            Description & Photographic Proof
          </div>

          <div style="margin-bottom: 20px;">
            <label style="display: block; font-weight: 800; font-size: 13px; margin-bottom: 8px;">
              Detailed Description <sup>*</sup>
            </label>
            <div style="margin-bottom: 10px;">
              <label for="reportLanguage" style="display: block; font-weight: 700; font-size: 12px; margin-bottom: 6px;">Report language</label>
              <select id="reportLanguage" class="form-select" aria-describedby="reportLanguageHelp">
                ${REPORT_LANGUAGES.map(language => `<option value="${language.code}">${language.name}</option>`).join('')}
              </select>
            </div>
            <textarea id="reportDescription" class="form-textarea" rows="4" maxlength="500" placeholder="Describe what happened, how long the issue has existed, and any specific hazards..." required></textarea>
            <div class="report-voice-controls">
              <button id="reportVoiceButton" class="btn btn-ghost btn-sm" type="button" aria-pressed="false">🎙️ Start voice typing</button>
              <span id="reportVoiceStatus" role="status" aria-live="polite">Type in your selected language or use voice typing.</span>
            </div>
            <small id="reportLanguageHelp" class="report-language-help">Voice typing depends on your browser and its support for the selected language. When started, your browser may send audio to its speech service; InfraSetu receives only the text you submit. You can always type instead.</small>
            <div style="text-align: right; font-size: 11px; color: var(--ink-400); margin-top: 4px;">
              <span id="reportCharCount">0</span>/500 characters
            </div>
          </div>

          <!-- Separate camera capture and file picker -->
          <div style="margin-bottom: 24px;">
            <label style="display: block; font-weight: 800; font-size: 13px; margin-bottom: 8px;">
              Photo Evidence <span style="color:#dc2626;">*</span> (at least 1 photo; max 5 files, 15MB each)
            </label>
            <small style="display:block; margin:-2px 0 10px; color:var(--ink-500);">Large JPG, PNG, and WebP photos are optimized for faster upload.</small>
            <div class="report-upload-actions">
              <label class="report-upload-option" for="reportCameraInput">
                <input id="reportCameraInput" type="file" accept="image/*" capture="environment">
                <span class="report-upload-icon" aria-hidden="true">📷</span>
                <strong>Take a photo</strong>
                <small>Open your camera</small>
              </label>
              <label class="report-upload-option" for="reportFileInput">
                <input id="reportFileInput" type="file" multiple accept="image/*,video/mp4">
                <span class="report-upload-icon" aria-hidden="true">📁</span>
                <strong>Upload files</strong>
                <small>Choose photos or MP4 videos</small>
              </label>
            </div>
            <div id="reportUploadPreviews" class="upload-previews"></div>
          </div>

          <!-- Step 4: Citizen Contact Info -->
          <div class="form-section-title">
            <span class="user-avatar-sm" style="width: 24px; height: 24px; font-size: 11px;">4</span>
            Citizen Information
          </div>

          <div id="reportIdentityFields" style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
            <div>
              <label style="display: block; font-weight: 800; font-size: 13px; margin-bottom: 8px;">
                Reporting Account
              </label>
              <input class="form-input" value="${escapeHtml(state.user?.name || '')}" readonly>
            </div>
            <div>
              <label style="display: block; font-weight: 800; font-size: 13px; margin-bottom: 8px;">
                Phone Number <span style="font-size: 11px; color: var(--ink-400); font-weight: 500;">(for status SMS)</span>
              </label>
              <input id="reportPhone" class="form-input" type="tel" placeholder="10-digit mobile number" value="${state.user ? state.user.phone : ''}">
            </div>
          </div>

          <div style="background: var(--ink-50); border: 1px solid var(--ink-100); border-radius: 10px; padding: 12px 14px; font-size: 11px; color: var(--ink-600); margin-bottom: 24px;">
            🔒 <b>Privacy:</b> Your name and report are linked to your signed-in account so municipal staff can follow up. Your phone number and email are hidden from public views.
          </div>

          <div id="wardAssignBox" style="margin-bottom: 16px;"></div>
          <div id="duplicateBox" style="margin-bottom: 16px;"></div>
          <div id="integrityBox" style="margin-bottom: 16px;"></div>

          <button id="reportSubmitBtn" class="btn btn-primary btn-lg" style="width: 100%;" type="submit">
            Submit Civic Complaint →
          </button>
        </form>
      </div>
    </div>
  `;

  // Mini Map Initialization
  let chosenLat = 12.8950;
  let chosenLng = 74.8550;
  let miniMapMarker = null;

  setTimeout(() => {
    const miniMapEl = document.getElementById('reportMiniMap');
    if (miniMapEl && typeof L !== 'undefined') {
      const miniMap = L.map('reportMiniMap', {
        center: [chosenLat, chosenLng],
        zoom: 14,
        zoomControl: true
      });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(miniMap);

      miniMapMarker = L.marker([chosenLat, chosenLng], { draggable: true }).addTo(miniMap);
      miniMapMarker.on('dragend', (e) => {
        const { lat, lng } = e.target.getLatLng();
        chosenLat = lat;
        chosenLng = lng;
        document.getElementById('reportLocationLabel').textContent = `Location set: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        onLocationChanged(true);
      });

      miniMap.on('click', (e) => {
        const { lat, lng } = e.latlng;
        chosenLat = lat;
        chosenLng = lng;
        miniMapMarker.setLatLng([lat, lng]);
        document.getElementById('reportLocationLabel').textContent = `Location set: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        onLocationChanged(true);
      });

      // Area selector change
      document.getElementById('reportArea')?.addEventListener('change', (e) => {
        const area = e.target.value;
        if (AREA_COORDS[area]) {
          const coords = AREA_COORDS[area];
          chosenLat = coords[0];
          chosenLng = coords[1];
          miniMap.setView(coords, 14);
          miniMapMarker.setLatLng(coords);
          document.getElementById('reportLocationLabel').textContent = `Location centered at ${area}`;
          onLocationChanged(false);
        }
      });
      onLocationChanged(true);
    }
  }, 100);

  // Category Selector Cards
  let selectedCategory = preselectedCat;
  document.querySelectorAll('.category-radio-card').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.category-radio-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      selectedCategory = card.getAttribute('data-category');
      const catConfig = getCategoryConfig(selectedCategory);
      document.getElementById('deptPreviewBox').textContent = `${catConfig.dept} (SLA: ${catConfig.sla})`;
      scheduleDuplicateCheck();
    });
  });

  // ---- Ward assignment + duplicate detection (live, as the form is filled) ----
  let dupTimer = null;
  let dupAckKey = null;   // set when the citizen chooses "Submit anyway" for a given set of matches
  let integAckKey = null; // set when the citizen confirms a flagged photo / recently-resolved-location report

  function renderIntegrityBox(res) {
    const box = document.getElementById('integrityBox');
    if (!box) return;
    if (!res.photoMatches.length && !res.resolvedNear.length) { box.innerHTML = ''; return; }
    const key = res.photoMatches.map(m => m.c.id).join(',') + '|' + res.resolvedNear.map(m => m.c.id).join(',');
    const acked = integAckKey === key;
    box.innerHTML = `
      <div style="background:#fef2f2; border:1.5px solid #fecaca; border-radius:12px; padding:16px;">
        <strong style="display:block; font-size:14px; color:#991b1b;">🛡️ Please double-check before submitting</strong>
        ${res.photoMatches.length ? `
          <p style="margin:6px 0 8px; font-size:12px; color:#991b1b;">
            ${res.photoMatches.length === 1 ? 'A photo you uploaded matches' : 'Photos you uploaded match'} a picture already on the platform. Reusing an old photo is treated as a false report.
          </p>
          ${res.photoMatches.map(m => `
            <div style="background:#fff; border:1px solid #fecaca; border-radius:10px; padding:8px 12px; margin-bottom:8px; font-size:12px; color:var(--ink-700);">
              <b>${escapeHtml(m.fileName)}</b> looks like ${m.kind === 'resolution' ? 'the officer resolution photo' : 'a photo'} on
              <a href="/track?id=${encodeURIComponent(m.c.id)}" data-link style="font-weight:800; color:var(--brand-700);">${escapeHtml(m.c.id)}</a>
              (${escapeHtml(m.c.status)}) · ${m.dist <= PHASH_EXACT_DIST ? 'same image' : 'very similar image'}
            </div>`).join('')}` : ''}
        ${res.resolvedNear.length ? `
          <p style="margin:6px 0 8px; font-size:12px; color:#991b1b;">
            An issue of this type was marked <b>Resolved</b> within ${RESOLVED_RADIUS_M} m of this spot in the last ${RESOLVED_WINDOW_DAYS} days.
          </p>
          ${res.resolvedNear.map(m => `
            <div style="background:#fff; border:1px solid #fecaca; border-radius:10px; padding:8px 12px; margin-bottom:8px; font-size:12px; color:var(--ink-700);">
              <a href="/track?id=${encodeURIComponent(m.c.id)}" data-link style="font-weight:800; color:var(--brand-700);">${escapeHtml(m.c.id)}</a>
              · ${escapeHtml(m.c.title)} · resolved ${formatDate(new Date(m.when).toISOString())} · ${Math.round(m.dist)} m away
            </div>`).join('')}` : ''}
        <p style="margin:6px 0 10px; font-size:12px; color:var(--ink-600);">
          If the problem is genuinely new or the repair failed, you can continue. The report will be marked for officer verification.
          Use a fresh photo taken at the spot.
        </p>
        <button type="button" id="integSubmitBtn" class="btn btn-ghost btn-sm" ${acked ? 'disabled' : ''}>
          ${acked ? '✓ Submitting for officer review' : 'This is a new, real issue — submit for officer review'}
        </button>
      </div>`;
    document.getElementById('integSubmitBtn')?.addEventListener('click', () => {
      integAckKey = key;
      document.getElementById('reportIssueForm')?.requestSubmit();
    });
  }

  async function runIntegrityChecks() {
    const cacheKey = [
      state.user?.id || '',
      selectedCategory || '',
      chosenLat ?? '',
      chosenLng ?? '',
      ...selectedFiles.map(file => `${file.name}:${file.size}:${file.lastModified}`)
    ].join('|');
    if (integrityResultCache && integrityResultCache.key === cacheKey && Date.now() - integrityResultCache.at < 20000) {
      renderIntegrityBox(integrityResultCache.result);
      return integrityResultCache.result;
    }

    const res = { photoMatches: [], resolvedNear: [] };
    try {
      const [recentComplaints, categoryComplaints] = await Promise.all([
        getReportCheckComplaints({ limit: PHASH_SCAN_LIMIT }),
        selectedCategory ? getReportCheckComplaints({ category: selectedCategory, limit: 500 }) : Promise.resolve([])
      ]);
      [res.photoMatches, res.resolvedNear] = await Promise.all([
        findPhotoMatches(selectedFiles, recentComplaints),
        findNearbyResolved({ category: selectedCategory, lat: chosenLat, lng: chosenLng, complaints: categoryComplaints })
      ]);
    } catch (e) { /* pre-checks are advisory; server-side checks still run on submission */ }
    renderIntegrityBox(res);
    integrityResultCache = { key: cacheKey, at: Date.now(), result: res };
    return res;
  }

  function renderWardBox(w) {
    const box = document.getElementById('wardAssignBox');
    if (!box) return;
    if (!w) { box.innerHTML = ''; return; }
    box.innerHTML = `
      <div style="display:flex; gap:12px; align-items:center; flex-wrap:wrap; background: var(--brand-50); border: 1px solid var(--brand-200); border-radius: 10px; padding: 12px 14px; font-size: 12px; color: var(--ink-700);">
        <span style="font-size:20px;">🏛️</span>
        <div style="flex:1; min-width:200px;">
          <strong style="display:block; font-size:13px; color: var(--brand-800);">${w.wardNo != null ? `MCC Ward ${escapeHtml(w.wardNo)}${w.wardName ? ' – ' + escapeHtml(w.wardName) : ''} (${escapeHtml(w.area)})` : `Auto-assigned area: ${escapeHtml(w.area)}`}</strong>
          <span>${escapeHtml(w.office)} · Helpdesk ${escapeHtml(w.phone)}</span>
        </div>
      </div>`;
  }

  function onLocationChanged(fromPin) {
    const w = assignWard(chosenLat, chosenLng);
    if (fromPin && w) {
      const sel = document.getElementById('reportArea');
      if (sel) sel.value = w.area;   // pin moved: keep the Area/Ward dropdown in sync
    }
    renderWardBox(w);
    scheduleDuplicateCheck();
  }

  function renderDuplicateBox(matches) {
    const box = document.getElementById('duplicateBox');
    if (!box) return;
    if (!matches.length) { box.innerHTML = ''; return; }
    const key = matches.map(m => m.c.id).join(',');
    const acked = dupAckKey === key;
    box.innerHTML = `
      <div style="background:#fffbeb; border:1.5px solid #fde68a; border-radius:12px; padding:16px;">
        <strong style="display:block; font-size:14px; color:#92400e;">⚠️ This looks like an issue that is already reported</strong>
        <p style="margin:4px 0 12px; font-size:12px; color:#92400e;">
          ${matches.length === 1 ? 'An open report' : 'Open reports'} of the same type ${matches.length === 1 ? 'was' : 'were'} found close to this spot.
          Upvoting the existing report helps officers prioritise it faster than filing a duplicate.
        </p>
        <div style="display:flex; flex-direction:column; gap:10px;">
          ${matches.map(m => `
            <div style="display:flex; gap:12px; align-items:center; justify-content:space-between; flex-wrap:wrap; background:#fff; border:1px solid #fde68a; border-radius:10px; padding:10px 12px;">
              <div style="min-width:180px; flex:1;">
                <div style="font-weight:800; font-size:13px; color:var(--ink-900);">${escapeHtml(m.c.title)}</div>
                <div style="font-size:11px; color:var(--ink-500);">
                  ${escapeHtml(m.c.id)} · <span class="status-badge ${getStatusBadgeClass(m.c.status)}">${escapeHtml(m.c.status)}</span>
                  · ${Math.round(m.dist)} m away · ${timeAgo(m.c.createdAt)}
                </div>
              </div>
              <div style="display:flex; gap:8px; align-items:center;">
                ${voteButtonHtml(m.c)}
                <a class="btn btn-ghost btn-sm" href="/track?id=${encodeURIComponent(m.c.id)}" data-link>View</a>
              </div>
            </div>`).join('')}
        </div>
        <div style="margin-top:12px; display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <button type="button" id="dupSubmitAnywayBtn" class="btn btn-ghost btn-sm" ${acked ? 'disabled' : ''}>
            ${acked ? '✓ Submitting as a separate report' : 'This is a different issue — submit anyway'}
          </button>
        </div>
      </div>`;
    document.getElementById('dupSubmitAnywayBtn')?.addEventListener('click', () => {
      dupAckKey = key;
      document.getElementById('reportIssueForm')?.requestSubmit();
    });
  }

  const reportCheckComplaints = new Map();
  const reportCheckPromises = new Map();
  let integrityResultCache = null;

  async function getReportCheckComplaints(query = {}) {
    const key = `${state.user?.id || 'public'}:${JSON.stringify(query)}`;
    const cached = reportCheckComplaints.get(key);
    if (cached && Date.now() - cached.at < 15000) return cached.list;
    if (!reportCheckPromises.has(key)) {
      const request = fetchComplaints(query)
        .then(list => {
          reportCheckComplaints.set(key, { list, at: Date.now() });
          return list;
        })
        .finally(() => { reportCheckPromises.delete(key); });
      reportCheckPromises.set(key, request);
    }
    return reportCheckPromises.get(key);
  }

  async function runDuplicateCheck() {
    const title = document.getElementById('reportTitle')?.value || '';
    let matches = [];
    try {
      const complaints = await getReportCheckComplaints({ category: selectedCategory, limit: 500 });
      matches = await findDuplicateComplaints({ category: selectedCategory, lat: chosenLat, lng: chosenLng, title, complaints });
    } catch (e) { /* if the lookup fails, never block the citizen from reporting */ }
    renderDuplicateBox(matches);
    return matches;
  }

  function scheduleDuplicateCheck() {
    clearTimeout(dupTimer);
    dupTimer = setTimeout(runDuplicateCheck, 450);
  }

  document.getElementById('reportTitle')?.addEventListener('input', scheduleDuplicateCheck);

  document.getElementById('reportDescription')?.addEventListener('input', (event) => {
    const counter = document.getElementById('reportCharCount');
    if (counter) counter.textContent = String(event.target.value.length);
  });

  const reportDescriptionInput = document.getElementById('reportDescription');
  const reportLanguageInput = document.getElementById('reportLanguage');
  const reportVoiceButton = document.getElementById('reportVoiceButton');
  const reportVoiceStatus = document.getElementById('reportVoiceStatus');
  const SpeechRecognitionApi = window.SpeechRecognition || window.webkitSpeechRecognition;
  let reportVoiceRecognition = null;
  reportDescriptionInput.lang = reportLanguageInput.value;
  reportLanguageInput.addEventListener('change', () => {
    reportDescriptionInput.lang = reportLanguageInput.value;
    if (reportVoiceRecognition) {
      reportVoiceRecognition.stop();
      reportVoiceStatus.textContent = 'Language changed. Voice typing stopped; start it again to use the new language.';
    }
  });

  if (!SpeechRecognitionApi) {
    reportVoiceButton.disabled = true;
    reportVoiceStatus.textContent = 'Voice typing is not supported in this browser. Please type your report.';
  } else {
    reportVoiceButton.addEventListener('click', () => {
      if (reportVoiceRecognition) {
        reportVoiceRecognition.stop();
        reportVoiceStatus.textContent = 'Stopping voice typing…';
        return;
      }

      const recognition = new SpeechRecognitionApi();
      const startingText = reportDescriptionInput.value.trim();
      recognition.lang = reportLanguageInput.value;
      recognition.continuous = true;
      recognition.interimResults = true;
      reportVoiceRecognition = recognition;
      reportVoiceStatus.dataset.error = '';

      recognition.onstart = () => {
        reportVoiceButton.textContent = '⏹ Stop voice typing';
        reportVoiceButton.setAttribute('aria-pressed', 'true');
        reportVoiceStatus.textContent = `Listening in ${reportLanguageName(reportLanguageInput.value)}…`;
      };

      recognition.onresult = (event) => {
        if (!reportDescriptionInput.isConnected) {
          recognition.abort();
          return;
        }
        const spokenText = Array.from(event.results)
          .map(result => result[0]?.transcript || '')
          .join(' ')
          .trim();
        reportDescriptionInput.value = [startingText, spokenText].filter(Boolean).join(' ').slice(0, 500);
        reportDescriptionInput.dispatchEvent(new Event('input', { bubbles: true }));
        reportVoiceStatus.textContent = 'Listening… review the transcribed text before submitting.';
      };

      recognition.onerror = (event) => {
        const messages = {
          'not-allowed': 'Microphone access was denied. You can type the report instead.',
          'language-not-supported': `Voice typing is unavailable for ${reportLanguageName(reportLanguageInput.value)} in this browser. Choose another language or type.`,
          'no-speech': 'No speech was detected. Try again or type the report.',
          network: 'The browser speech service could not be reached. You can type the report instead.',
          'service-not-allowed': 'Voice typing is unavailable. You can type the report instead.'
        };
        reportVoiceStatus.dataset.error = 'true';
        reportVoiceStatus.textContent = messages[event.error] || 'Voice typing stopped. You can continue by typing.';
      };

      recognition.onend = () => {
        if (reportVoiceRecognition === recognition) reportVoiceRecognition = null;
        reportVoiceButton.textContent = '🎙️ Start voice typing';
        reportVoiceButton.setAttribute('aria-pressed', 'false');
        if (!reportVoiceStatus.dataset.error) reportVoiceStatus.textContent = 'Voice typing stopped. Review and edit the text before submitting.';
      };

      try {
        recognition.start();
      } catch (_error) {
        reportVoiceRecognition = null;
        reportVoiceStatus.textContent = 'Could not start voice typing. Check microphone access or type the report.';
      }
    });

    const reportVoiceObserver = new MutationObserver(() => {
      if (!reportDescriptionInput.isConnected) {
        if (reportVoiceRecognition) reportVoiceRecognition.abort();
        reportVoiceObserver.disconnect();
      }
    });
    reportVoiceObserver.observe(document.getElementById('app'), { childList: true });
  }

  // GPS Locate Button
  document.getElementById('reportGpsBtn')?.addEventListener('click', () => {
    if (!navigator.geolocation) return showToast('Geolocation not supported by your browser', 'error');
    document.getElementById('reportLocationLabel').textContent = 'Locating GPS position...';
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        chosenLat = pos.coords.latitude;
        chosenLng = pos.coords.longitude;
        if (miniMapMarker) miniMapMarker.setLatLng([chosenLat, chosenLng]);
        document.getElementById('reportLocationLabel').textContent = `GPS Located (${chosenLat.toFixed(5)}, ${chosenLng.toFixed(5)})`;
        onLocationChanged(true);
        showToast('GPS location pinned', 'success');
      },
      () => {
        document.getElementById('reportLocationLabel').textContent = 'Could not retrieve GPS. Please tap map manually.';
        showToast('Could not access GPS', 'error');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  });

  // Multi-file Upload State
  const selectedFiles = [];
  const fileInput = document.getElementById('reportFileInput');
  const cameraInput = document.getElementById('reportCameraInput');
  function addSelectedFiles(e) {
    const files = Array.from(e.target.files);
    files.forEach(f => {
      if (selectedFiles.length >= 5) {
        showToast('Maximum 5 files allowed', 'error');
        return;
      }
      if (f.size > 15 * 1024 * 1024) {
        showToast(`File "${f.name}" exceeds 15MB limit`, 'error');
        return;
      }
      selectedFiles.push(f);
    });
    renderUploadPreviews();
    e.target.value = '';
  }
  fileInput?.addEventListener('change', addSelectedFiles);
  cameraInput?.addEventListener('change', addSelectedFiles);

  function renderUploadPreviews() {
    const container = document.getElementById('reportUploadPreviews');
    if (!container) return;
    container.innerHTML = selectedFiles.map((file, idx) => {
      const isVideo = file.type.startsWith('video/');
      const src = URL.createObjectURL(file);
      return `
        <div class="preview-item">
          ${isVideo ? `<video src="${src}" muted></video>` : `<img src="${src}" alt="preview">`}
          <button type="button" class="preview-remove-btn" onclick="removeSelectedFile(${idx})">✕</button>
        </div>
      `;
    }).join('');
  }

  window.removeSelectedFile = (idx) => {
    selectedFiles.splice(idx, 1);
    renderUploadPreviews();
  };

  // Form Submit
  const form = document.getElementById('reportIssueForm');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (reportVoiceRecognition) {
      reportVoiceRecognition.stop();
      showToast('Voice typing stopped. Review the text, then submit again.', 'info');
      return;
    }
    const submitBtn = document.getElementById('reportSubmitBtn');
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span>Preparing report...</span>`;

    const title = document.getElementById('reportTitle')?.value.trim();
    const detectedWard = assignWard(chosenLat, chosenLng);
    const area = document.getElementById('reportArea')?.value || (detectedWard && detectedWard.area) || '';
    const landmark = document.getElementById('reportLandmark')?.value.trim();
    const description = document.getElementById('reportDescription')?.value.trim();
    const descriptionLanguage = document.getElementById('reportLanguage')?.value || 'en-IN';
    const priority = document.getElementById('reportPriority')?.value;
    const phone = document.getElementById('reportPhone')?.value.trim();

    if (!selectedCategory || !description) {
      showToast('Please choose a category and describe the issue', 'error');
      submitBtn.disabled = false;
      submitBtn.innerHTML = `Submit Civic Complaint →`;
      return;
    }

    if (!selectedFiles.some(f => f.type && f.type.startsWith('image/'))) {
      showToast('Please add at least one photo of the issue. Reports without a photo are not accepted.', 'error');
      document.getElementById('reportFileInput')?.closest('label')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      submitBtn.disabled = false;
      submitBtn.innerHTML = `Submit Civic Complaint →`;
      return;
    }

    // Duplicate detection: pause and show matches unless the citizen already chose "submit anyway"
    clearTimeout(dupTimer);
    submitBtn.innerHTML = `<span>Checking nearby reports...</span>`;
    const dups = await runDuplicateCheck();
    const dupKey = dups.map(m => m.c.id).join(',');
    if (dups.length && dupAckKey !== dupKey) {
      showToast('Similar open reports found nearby. Please review them first.', 'info');
      document.getElementById('duplicateBox')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      submitBtn.disabled = false;
      submitBtn.innerHTML = `Submit Civic Complaint →`;
      return;
    }

    // Fake-report checks: photo fingerprint match + recently-resolved location
    submitBtn.innerHTML = `<span>Checking photos...</span>`;
    const integrity = await runIntegrityChecks();
    const integKey = integrity.photoMatches.map(m => m.c.id).join(',') + '|' + integrity.resolvedNear.map(m => m.c.id).join(',');
    const integFlagged = integrity.photoMatches.length > 0 || integrity.resolvedNear.length > 0;
    if (integFlagged && integAckKey !== integKey) {
      showToast('Please review the warning before submitting.', 'error');
      document.getElementById('integrityBox')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      submitBtn.disabled = false;
      submitBtn.innerHTML = `Submit Civic Complaint →`;
      return;
    }
    submitBtn.innerHTML = `<span>Uploading photos and submitting...</span>`;
    // Flags, trust score, ward and zone are computed by the server; the browser checks above only warn the citizen.

    try {
      const ward = assignWard(chosenLat, chosenLng);
      const payload = {
        title,
        category: selectedCategory,
        area,
        ward: ward ? (ward.wardNo != null ? `Ward ${ward.wardNo}${ward.wardName ? ' - ' + ward.wardName : ''}` : ward.area) : area,
        wardNo: ward && ward.wardNo != null ? ward.wardNo : null,
        zone: ward ? ward.office : '',
        landmark,
        description,
        descriptionLanguage,
        priority,
        phone,
        lat: chosenLat,
        lng: chosenLng
      };

      if (!state.user || !state.token) {
        showToast('Please sign in to submit a report', 'error');
        navigate('/report');
        return;
      }

      // Sent as one multipart request together with the photos: the server rejects reports with no image.
      const formData = new FormData();
      Object.entries(payload).forEach(([k, v]) => {
        if (v !== null && v !== undefined) formData.append(k, String(v));
      });
      submitBtn.innerHTML = `<span>Preparing photo uploads...</span>`;
      const uploadFiles = await Promise.all(selectedFiles.map(optimizeReportPhoto));
      uploadFiles.forEach(file => formData.append('files', file, file.name));
      submitBtn.innerHTML = `<span>Uploading photos and submitting...</span>`;
      const created = await apiRequest('/api/complaints', { method: 'POST', body: formData });

      // Remember the server-issued delete token so this device can delete the report later
      if (created.deleteToken) saveOwnedToken(created.id, created.deleteToken);

      showToast(`Complaint ${created.id} submitted successfully!`, 'success');

      // Render submission success view with direct tracking button
      renderSubmissionSuccess(created);
    } catch (err) {
      showToast(err.message || 'Submission failed. Please check network.', 'error');
      submitBtn.disabled = false;
      submitBtn.innerHTML = `Submit Civic Complaint →`;
    }
  });
}

// ============================================================
// QR CODE + SHARE helpers for the tracking ID
// ============================================================
function getTrackUrl(id) {
  return `${window.location.origin}/track?id=${encodeURIComponent(id)}`;
}

// Markup for the QR + share block. Call initTrackShare(id) after inserting it.
function trackShareBlockHtml(id) {
  return `
    <div class="track-share-block" style="display:flex; gap:20px; align-items:center; justify-content:center; flex-wrap:wrap; background: var(--ink-50); border: 1px solid var(--ink-100); border-radius: var(--radius); padding: 18px; margin: 20px auto; max-width: 520px; text-align:left;">
      <div id="trackQrBox" style="background:#fff; padding:10px; border-radius:12px; border:1px solid var(--border); width:156px; height:156px; display:grid; place-items:center;"></div>
      <div style="flex:1; min-width:200px;">
        <small style="display:block; font-size:10px; font-weight:800; color:var(--ink-400); text-transform:uppercase; letter-spacing:.1em;">SCAN TO TRACK</small>
        <p style="margin:6px 0 12px; font-size:13px; color:var(--ink-500);">Scan this QR or send the link to follow <b>${escapeHtml(id)}</b> on any device.</p>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn btn-primary btn-sm" id="shareNativeBtn">📤 Send</button>
          <button type="button" class="btn btn-ghost btn-sm" id="shareWhatsappBtn">WhatsApp</button>
          <button type="button" class="btn btn-ghost btn-sm" id="shareEmailBtn">Email</button>
          <button type="button" class="btn btn-ghost btn-sm" id="shareCopyLinkBtn">🔗 Copy link</button>
          <button type="button" class="btn btn-ghost btn-sm" id="downloadQrBtn">⬇ QR</button>
        </div>
      </div>
    </div>
  `;
}

function initTrackShare(id) {
  const url = getTrackUrl(id);
  const message = `Track my civic complaint ${id} with InfraSetu, Mangaluru: ${url}`;

  // Generate QR (qrcodejs, loaded in index.html)
  const box = document.getElementById('trackQrBox');
  if (box) {
    box.innerHTML = '';
    if (typeof QRCode !== 'undefined') {
      new QRCode(box, { text: url, width: 136, height: 136, colorDark: '#0b3d2e', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
    } else {
      box.innerHTML = '<small style="color:var(--ink-400); text-align:center;">QR unavailable offline</small>';
    }
  }

  const on = (elId, fn) => document.getElementById(elId)?.addEventListener('click', fn);

  on('shareNativeBtn', async () => {
    if (navigator.share) {
      try { await navigator.share({ title: `Complaint ${id}`, text: message, url }); } catch (e) { /* user cancelled */ }
    } else {
      navigator.clipboard?.writeText(message).then(() => showToast('Link copied. Paste it in any app to send', 'success'));
    }
  });
  on('shareWhatsappBtn', () => window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener'));
  on('shareEmailBtn', () => {
    window.location.href = `mailto:?subject=${encodeURIComponent('Complaint ' + id + ' - tracking link')}&body=${encodeURIComponent(message)}`;
  });
  on('shareCopyLinkBtn', () => navigator.clipboard?.writeText(url).then(() => showToast('Tracking link copied', 'success')));
  on('downloadQrBtn', () => {
    const canvas = box?.querySelector('canvas');
    const img = box?.querySelector('img');
    const href = canvas ? canvas.toDataURL('image/png') : img?.src;
    if (!href) return showToast('QR not ready yet', 'error');
    const a = document.createElement('a');
    a.href = href; a.download = `${id}-qr.png`;
    document.body.appendChild(a); a.click(); a.remove();
  });
}

function renderSubmissionSuccess(complaint) {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="container narrow" style="padding: 60px 0;">
      <div class="card" style="text-align: center; padding: 48px 32px; border-radius: var(--radius-xl);">
        <div style="width: 64px; height: 64px; border-radius: 50%; background: var(--brand-100); color: var(--brand-700); font-size: 30px; font-weight: 800; display: grid; place-items: center; margin: 0 auto 20px;">
          ✓
        </div>
        <span class="eyebrow">SUBMISSION CONFIRMED</span>
        <h1 style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 32px; font-weight: 800; margin: 10px 0;">
          Your Civic Complaint Has Been Filed
        </h1>
        <p style="color: var(--ink-500); max-width: 500px; margin: 0 auto 28px;">
          Your complaint has been assigned a permanent unique reference number and automatically forwarded to <b>${complaint.department}</b>.
        </p>

        <div style="background: var(--ink-50); border: 2px dashed var(--brand-300); border-radius: var(--radius); padding: 18px; max-width: 440px; margin: 0 auto 28px;">
          <small style="display: block; font-size: 10px; font-weight: 800; color: var(--ink-400); text-transform: uppercase; letter-spacing: .1em;">
            COMPLAINT REFERENCE ID
          </small>
          <strong id="createdIdVal" style="display: block; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 24px; color: var(--brand-700); margin: 6px 0;">
            ${complaint.id}
          </strong>
          <button id="copyRefIdBtn" class="btn btn-ghost btn-sm" type="button">
            📋 Copy Reference ID
          </button>
        </div>

        ${complaint.anonymous ? `
          <div style="background: var(--ink-50); border: 1px solid var(--ink-100); border-radius: 10px; padding: 12px 14px; font-size: 12px; color: var(--ink-600); max-width: 520px; margin: 0 auto 20px; text-align: left;">
            🕶️ <b>Anonymous report.</b> Save the reference ID above. You can delete this report later from this same browser/device, but it won't appear under "My Complaints".
          </div>` : ''}

        ${trackShareBlockHtml(complaint.id)}

        <div style="display: flex; justify-content: center; gap: 12px; flex-wrap: wrap;">
          <a class="btn btn-primary btn-lg" href="/track?id=${complaint.id}" data-link>
            Track This Complaint Now →
          </a>
          <a class="btn btn-ghost btn-lg" href="/report" data-link>
            Report Another Issue
          </a>
          <a class="btn btn-outline btn-lg" href="/my-complaints" data-link>
            My Complaints
          </a>
        </div>
      </div>
    </div>
  `;

  initTrackShare(complaint.id);

  document.getElementById('copyRefIdBtn')?.addEventListener('click', () => {
    navigator.clipboard?.writeText(complaint.id).then(() => {
      showToast('Reference ID copied to clipboard', 'success');
    });
  });
}

// ============================================================
// PAGE: TRACK COMPLAINT (/track) — Highest Priority
// ============================================================
function stopTrackAutoRefresh() {
  if (state.trackRefreshTimer) clearInterval(state.trackRefreshTimer);
  state.trackRefreshTimer = null;
  state.trackComplaintId = null;
  state.trackLastFingerprint = null;
  state.trackRenderToken++;
  if (state.trackMiniMap) {
    state.trackMiniMap.remove();
    state.trackMiniMap = null;
  }
}

async function renderTrackPage(complaintId) {
  stopTrackAutoRefresh();
  state.trackComplaintId = complaintId || null;
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="container narrow">
      ${renderBackBar(state.user?.role === 'admin' ? '/admin' : '/')}
      <div class="page-header">
        <span class="eyebrow">REAL-TIME CIVIC TRACKING</span>
        <h1 class="page-title">Track Complaint Status</h1>
        <p class="page-subtitle">
          Enter your unique reference ID (e.g. CP-2026-00001) to view the live investigation timeline, department assigned, officer remarks, and resolution verification.
        </p>
      </div>

      <!-- Search Box -->
      <form id="trackSearchForm" class="track-search-bar">
        <span style="display: grid; place-items: center; padding-left: 12px; font-size: 18px; color: var(--ink-400);">🔍</span>
        <input id="trackSearchInput" class="track-search-input" placeholder="e.g. CP-2026-00001 or CP-MNG-..." value="${complaintId || ''}" autocomplete="off" required>
        <button class="btn btn-primary" type="submit">Track Complaint</button>
      </form>

      <!-- Results Container -->
      <div id="trackResultContainer" aria-live="polite">
        ${complaintId ? `<div style="padding: 40px; text-align: center; color: var(--ink-400);">Retrieving complaint details from municipal database...</div>` : `
          <div style="text-align: center; padding: 48px 20px; background: var(--surface); border: 1px dashed var(--ink-200); border-radius: var(--radius-lg); color: var(--ink-500);">
            <div style="font-size: 36px; margin-bottom: 12px;">🪪</div>
            <strong style="display: block; font-size: 16px; color: var(--ink-800);">Enter a Complaint Reference ID Above</strong>
            <p style="font-size: 13px; max-width: 440px; margin: 6px auto 0;">
              Every report submitted through InfraSetu receives a permanent ID for transparent public tracking.
            </p>
            <div style="margin-top: 18px; display: flex; justify-content: center; gap: 8px;">
              <span style="font-size: 11px; color: var(--ink-400);">Try sample:</span>
              <button class="btn btn-ghost btn-sm" onclick="navigate('/track?id=CP-2026-00001')">CP-2026-00001</button>
              <button class="btn btn-ghost btn-sm" onclick="navigate('/track?id=CP-2026-00002')">CP-2026-00002</button>
            </div>
          </div>
        `}
      </div>
    </div>
  `;

  document.getElementById('trackSearchForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('trackSearchInput')?.value.trim();
    if (id) {
      navigate(`/track?id=${encodeURIComponent(id)}`);
    }
  });

  if (complaintId) {
    loadAndRenderTrackingDetails(complaintId);
    state.trackRefreshTimer = setInterval(() => {
      if (state.trackComplaintId === complaintId) {
        loadAndRenderTrackingDetails(complaintId, { silent: true });
      }
    }, 15000);
  }
}

async function loadAndRenderTrackingDetails(id, { silent = false } = {}) {
  const container = document.getElementById('trackResultContainer');
  if (!container || state.trackInFlightComplaintId === id) return;
  state.trackInFlightComplaintId = id;

  try {
    const c = await fetchComplaint(id);
    if (state.trackComplaintId !== id) return;
    if (!c) {
      if (silent) return;
      container.innerHTML = `
        <div class="card" style="text-align: center; padding: 40px; border-color: #fecaca; background: #fff5f5;">
          <div style="font-size: 32px; margin-bottom: 10px;">⚠️</div>
          <h3 style="margin: 0 0 6px; color: #991b1b;">Complaint Not Found</h3>
          <p style="color: #b91c1c; font-size: 14px; margin: 0 0 16px;">
            No record matches complaint reference <b>"${escapeHtml(id)}"</b>. Please verify the ID from your submission receipt.
          </p>
          <a class="btn btn-ghost btn-sm" href="/complaints" data-link>Browse Public Issues Board →</a>
        </div>
      `;
      return;
    }

    const history = Array.isArray(c.statusHistory) ? c.statusHistory : [];
    const lastHistory = history[history.length - 1];
    const fingerprint = [c.updatedAt, c.status, history.length, lastHistory?.timestamp, lastHistory?.remarks].join('|');
    if (silent && fingerprint === state.trackLastFingerprint) return;
    state.trackLastFingerprint = fingerprint;
    if (state.trackMiniMap) {
      state.trackMiniMap.remove();
      state.trackMiniMap = null;
    }
    const renderToken = ++state.trackRenderToken;

    const cat = getCategoryConfig(c.category);
    const isResolved = c.status === 'Resolved';
    const isRejected = c.status === 'Rejected';
    const isReopened = c.status === 'Reopened';

    // Standard 5-step visual timeline
    const steps = ['Submitted', 'Verified', 'Assigned', 'In Progress', 'Resolved'];
    const currentStepIndex = isReopened ? steps.indexOf('In Progress') : steps.indexOf(c.status);

    let timelineHtml = '';
    if (isRejected) {
      timelineHtml = `
        <div class="progress-timeline" style="grid-template-columns: 1fr 1fr;">
          <div class="timeline-step completed">
            <div class="timeline-circle">✓</div>
            <div class="timeline-label">Submitted</div>
            <div class="timeline-time">${formatDate(c.createdAt)}</div>
          </div>
          <div class="timeline-step rejected-step active">
            <div class="timeline-circle">✕</div>
            <div class="timeline-label" style="color: #ef4444;">Rejected</div>
            <div class="timeline-time">${formatDate(c.updatedAt)}</div>
          </div>
        </div>
      `;
    } else {
      timelineHtml = `
        <div class="progress-timeline">
          ${steps.map((st, i) => {
            const isCompleted = currentStepIndex >= i;
            const isActive = currentStepIndex === i;
            // Find timestamp from status history if exists
            const hist = (c.statusHistory || []).find(h => h.status === st);
            const timeStr = hist ? formatDate(hist.timestamp) : (isCompleted ? 'Completed' : 'Pending');

            return `
              <div class="timeline-step ${isCompleted ? 'completed' : ''} ${isActive ? 'active' : ''}">
                <div class="timeline-circle">${isCompleted ? '✓' : (i + 1)}</div>
                <div class="timeline-label">${st}</div>
                <div class="timeline-time">${timeStr}</div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }

    // Media gallery
    const allPhotos = Array.from(new Set([...(c.photos || []), ...(c.photo ? [c.photo] : [])]));
    const galleryHtml = allPhotos.length > 0 ? `
      <div style="margin: 24px 0;">
        <label style="display: block; font-size: 11px; font-weight: 800; text-transform: uppercase; color: var(--ink-400); margin-bottom: 8px;">
          Citizen Photo Evidence (${allPhotos.length})
        </label>
        <div class="media-gallery">
          ${allPhotos.map(url => `
            <div class="media-thumb" onclick="openLightbox('${url}', '${escapeHtml(c.title)}')">
              <img src="${url}" alt="evidence" loading="lazy">
            </div>
          `).join('')}
        </div>
      </div>
    ` : '';

    // Resolution evidence
    const resolutionHtml = isResolved ? `
      <div class="resolution-banner">
        <div style="font-size: 32px;">🏆</div>
        <div style="flex: 1;">
          <strong style="display: block; font-size: 15px; color: #065f46;">Officially Resolved & Verified</strong>
          <p style="margin: 4px 0 0; font-size: 13px; color: #047857;">
            ${escapeHtml(c.resolutionRemarks || 'Site work verified and closed according to municipal standard operating procedures.')}
          </p>
          <small style="display: block; font-size: 11px; color: #059669; margin-top: 4px;">
            Resolved at: ${formatDateTime(c.resolvedAt || c.updatedAt)} by ${escapeHtml(c.officer || c.department)}
          </small>
        </div>
        ${c.resolutionPhoto ? `
          <div class="media-thumb" onclick="openLightbox('${c.resolutionPhoto}', 'Resolution Evidence')" style="border-color: #34d399;">
            <img src="${c.resolutionPhoto}" alt="resolution proof">
          </div>
        ` : ''}
      </div>
    ` : '';

    // Rejection banner
    const rejectionHtml = isRejected ? `
      <div style="background: #fef2f2; border: 1.5px solid #fecaca; border-radius: var(--radius-lg); padding: 18px; margin: 20px 0; display: flex; gap: 16px;">
        <div style="font-size: 26px;">❌</div>
        <div>
          <strong style="display: block; font-size: 14px; color: #991b1b;">Report Rejected</strong>
          <p style="margin: 4px 0 0; font-size: 13px; color: #b91c1c;">
            <b>Reason:</b> ${escapeHtml(c.rejectionReason || 'Duplicate or out-of-jurisdiction report.')}
          </p>
        </div>
      </div>
    ` : '';

    // Audit / Remarks Timeline
    const historyHtml = (c.statusHistory && c.statusHistory.length > 0) ? `
      <div style="margin-top: 28px; border-top: 1px solid var(--ink-100); padding-top: 24px;">
        <label style="display: block; font-size: 11px; font-weight: 800; text-transform: uppercase; color: var(--ink-400); margin-bottom: 12px;">
          Detailed Progress History
        </label>
        <div class="audit-history-list">
          ${c.statusHistory.map(h => `
            <div class="audit-item">
              <span class="audit-dot"></span>
              <div class="audit-body">
                <div class="audit-header">
                  <span class="status-badge ${getStatusBadgeClass(h.status)}">${h.status}</span>
                  <span style="font-size: 11px; color: var(--ink-400);">${formatDateTime(h.timestamp)}</span>
                </div>
                <div class="audit-remarks">${escapeHtml(h.remarks || 'Status updated.')}</div>
                <div style="font-size: 11px; color: var(--ink-500);">
                  Action by: <b>${escapeHtml(h.changedBy)}</b> (${h.role || 'Officer'})
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    ` : '';

    container.innerHTML = `
      <div class="track-detail-card">
        <!-- Card Top Header -->
        <div class="track-hero-header">
          <div>
            <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
              <span class="track-id-badge">
                ${c.id}
                <button class="track-copy-btn" onclick="copyText('${c.id}')">Copy</button>
              </span>
              <span class="category-pill" style="border-left: 3px solid ${cat.color};">
                ${cat.emoji} ${c.category}
              </span>
              <span class="priority-badge priority-${(c.priority || 'medium').toLowerCase()}">
                ${c.priority || 'Medium'} Priority
              </span>
              ${c.anonymous ? '<span class="anon-chip">🕶️ Anonymous report</span>' : ''}
            </div>
            <h2 style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 22px; font-weight: 800; margin: 12px 0 6px; color: var(--ink-900);">
              ${escapeHtml(c.title)}
            </h2>
            <div style="font-size: 13px; color: var(--ink-500);">
              📍 <b>${c.area || 'Mangaluru'}</b>${c.landmark ? ' · ' + escapeHtml(c.landmark) : ''}
              ${c.lat ? ` (${c.lat.toFixed(4)}, ${c.lng.toFixed(4)})` : ''}
            </div>
          </div>
          <span class="status-badge ${getStatusBadgeClass(c.status)}" style="font-size: 13px; padding: 6px 14px;">
            ${c.status}
          </span>
        </div>

        <!-- Visual Milestone Timeline -->
        ${timelineHtml}
        <div style="font-size: 11px; color: var(--ink-400); text-align: right; margin-top: -12px;">
          ● Updates automatically every 15 seconds while this page is open
        </div>

        <!-- Resolution / Rejection Callout -->
        ${resolutionHtml}
        ${rejectionHtml}

        <!-- Description Box -->
        <div style="background: var(--ink-50); border: 1px solid var(--ink-100); border-radius: var(--radius); padding: 18px; margin: 20px 0;">
          <label style="display: block; font-size: 10px; font-weight: 800; text-transform: uppercase; color: var(--ink-400); margin-bottom: 6px;">
            Citizen Description
          </label>
          ${c.descriptionLanguage ? `<small style="display:block; color:var(--ink-500); font-size:11px; margin-bottom:8px;">Submitted in ${escapeHtml(reportLanguageName(c.descriptionLanguage))}</small>` : ''}
          <p style="margin: 0; font-size: 14px; line-height: 1.6; color: var(--ink-800);">
            ${escapeHtml(c.description)}
          </p>
          ${c.descriptionEnglish ? `
            <div style="border-top:1px solid var(--ink-200); margin-top:12px; padding-top:10px;">
              <label style="display:block; font-size:10px; font-weight:800; text-transform:uppercase; color:var(--ink-400); margin-bottom:6px;">AI English translation for staff · review for accuracy</label>
              <p style="margin:0; font-size:13px; line-height:1.6; color:var(--ink-700);">${escapeHtml(c.descriptionEnglish)}</p>
            </div>` : ''}
        </div>

        <!-- Evidence Gallery -->
        ${galleryHtml}

        <!-- Community Voting -->
        <div class="vote-panel">
          ${voteButtonHtml(c, { large: true })}
          <div>
            <strong style="display: block; font-size: 13px; color: var(--ink-800);">Community support</strong>
            <span id="voteSummaryText" style="font-size: 12px; color: var(--ink-500);">${voteSummaryText(c.votes)}</span>
          </div>
        </div>

        <!-- Key Metadata Grid -->
        <div class="meta-grid-3">
          <div class="meta-tile">
            <small>Assigned Department</small>
            <strong>${c.department || 'Ward Office'}</strong>
            <div style="font-size: 11px; color: var(--ink-500); margin-top: 4px;">🏛️ ${wardLabelForComplaint(c)}</div>
          </div>
          <div class="meta-tile">
            <small>Assigned Officer</small>
            <strong>${c.officer || 'Pending allocation'}</strong>
          </div>
          <div class="meta-tile">
            <small>SLA Target Duration</small>
            <strong>${c.slaHours || '5 days'}</strong>
          </div>
        </div>

        <div class="meta-grid-3">
          <div class="meta-tile">
            <small>Date Reported</small>
            <strong>${formatDateTime(c.createdAt)}</strong>
          </div>
          <div class="meta-tile">
            <small>Last Audit Update</small>
            <strong>${formatDateTime(c.updatedAt)}</strong>
          </div>
          <div class="meta-tile">
            <small>Expected Resolution</small>
            <strong style="color: var(--brand-700);">${c.expectedResolutionDate ? formatDate(c.expectedResolutionDate) : 'Within SLA'}</strong>
          </div>
        </div>

        <!-- QR + Share -->
        ${trackShareBlockHtml(c.id)}

        <!-- Mini Pinned Map of the Location -->
        <div style="margin: 24px 0;">
          <label style="display: block; font-size: 11px; font-weight: 800; text-transform: uppercase; color: var(--ink-400); margin-bottom: 8px;">
            Pinned Location
          </label>
          <div id="trackMiniMap" style="height: 220px; border-radius: var(--radius); overflow: hidden; border: 1px solid var(--border);"></div>
        </div>

        <!-- Audit History -->
        ${historyHtml}

        <!-- Actions Footer -->
        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 32px; border-top: 1px solid var(--ink-100); padding-top: 20px; flex-wrap: wrap; gap: 12px;">
          <div style="font-size: 12px; color: var(--ink-400);">
            Need assistance? Call MCC Helpline: <b>0824-2220300</b>
          </div>
          <div style="display: flex; gap: 10px;">
            <button class="btn btn-ghost btn-sm" onclick="window.print()">🖨️ Print Summary</button>
            ${canDeleteComplaint(c) ? `<button class="btn btn-danger btn-sm" id="deleteReportBtn" type="button">🗑 Delete Report</button>` : ''}
            <a class="btn btn-primary btn-sm" href="/report" data-link>Report Another Issue →</a>
          </div>
        </div>
      </div>
    `;

    initTrackShare(c.id);
    document.getElementById('deleteReportBtn')?.addEventListener('click', () => {
      deleteComplaint(c.id, { redirect: state.user ? '/my-complaints' : '/complaints' });
    });

    // Render Mini Map for tracking
    setTimeout(() => {
      const mapEl = document.getElementById('trackMiniMap');
      if (mapEl && typeof L !== 'undefined' && state.trackComplaintId === id && state.trackRenderToken === renderToken) {
        const coords = c.coords || AREA_COORDS[c.area] || MANGALURU_CENTER;
        state.trackMiniMap = L.map('trackMiniMap', {
          center: coords,
          zoom: 15,
          zoomControl: true,
          attributionControl: true
        });
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(state.trackMiniMap);
        createMapMarker(c).addTo(state.trackMiniMap);
      }
    }, 100);

  } catch (err) {
    if (silent) return;
    container.innerHTML = `
      <div class="card" style="text-align: center; padding: 40px; color: #ef4444;">
        Failed to fetch tracking details. Please verify your connection.
      </div>
    `;
  } finally {
    if (state.trackInFlightComplaintId === id) state.trackInFlightComplaintId = null;
  }
}

// ============================================================
// PAGE: COMPLAINTS / EXPLORE ISSUES (/complaints)
// ============================================================
async function renderComplaintsPage(queryParams = new URLSearchParams()) {
  const app = document.getElementById('app');
  const search = queryParams.get('search') || '';
  const status = queryParams.get('status') || 'all';
  const category = queryParams.get('category') || 'all';
  const priority = queryParams.get('priority') || 'all';
  const sort = queryParams.get('sort') || 'newest';

  app.innerHTML = `
    <div class="container">
      ${renderBackBar('/')}
      <div class="page-header" style="display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px;">
        <div>
          <span class="eyebrow">MANGALURU PUBLIC BOARD</span>
          <h1 class="page-title">Explore Civic Issues</h1>
          <p class="page-subtitle">
            Browse and monitor active infrastructure reports across all 60 wards of Mangaluru.
          </p>
        </div>
        <a class="btn btn-primary" href="/report" data-link>Report New Issue <span>＋</span></a>
      </div>

      <!-- Filter Controls -->
      <div class="filter-bar">
        <div style="flex: 1; min-width: 220px;">
          <input id="filterSearch" class="form-input" placeholder="Search by title, locality, or CP reference..." value="${escapeHtml(search)}">
        </div>

        <div>
          <select id="filterStatus" class="form-select">
            <option value="all" ${status === 'all' ? 'selected' : ''}>All Statuses</option>
            <option value="Submitted" ${status === 'Submitted' ? 'selected' : ''}>Submitted</option>
            <option value="Verified" ${status === 'Verified' ? 'selected' : ''}>Verified</option>
            <option value="In Progress" ${status === 'In Progress' ? 'selected' : ''}>In Progress</option>
            <option value="Resolved" ${status === 'Resolved' ? 'selected' : ''}>Resolved</option>
            <option value="Rejected" ${status === 'Rejected' ? 'selected' : ''}>Rejected</option>
          </select>
        </div>

        <div>
          <select id="filterCategory" class="form-select">
            <option value="all" ${category === 'all' ? 'selected' : ''}>All Categories</option>
            ${Object.keys(CATEGORIES).map(catName => `
              <option value="${catName}" ${category === catName ? 'selected' : ''}>${catName}</option>
            `).join('')}
          </select>
        </div>

        <div>
          <select id="filterPriority" class="form-select">
            <option value="all" ${priority === 'all' ? 'selected' : ''}>All Priorities</option>
            <option value="Critical" ${priority === 'Critical' ? 'selected' : ''}>Critical</option>
            <option value="High" ${priority === 'High' ? 'selected' : ''}>High</option>
            <option value="Medium" ${priority === 'Medium' ? 'selected' : ''}>Medium</option>
            <option value="Low" ${priority === 'Low' ? 'selected' : ''}>Low</option>
          </select>
        </div>

        <div>
          <select id="filterSort" class="form-select">
            <option value="newest" ${sort === 'newest' ? 'selected' : ''}>Newest First</option>
            <option value="oldest" ${sort === 'oldest' ? 'selected' : ''}>Oldest First</option>
            <option value="priority" ${sort === 'priority' ? 'selected' : ''}>Highest Priority</option>
            <option value="votes" ${sort === 'votes' ? 'selected' : ''}>Most Voted</option>
          </select>
        </div>

        <button id="applyFiltersBtn" class="btn btn-ghost btn-sm">Filter</button>
      </div>

      <!-- Complaint Cards Grid -->
      <div id="complaintsListGrid" class="complaint-grid">
        <div style="grid-column: 1 / -1; padding: 40px; text-align: center; color: var(--ink-400);">Loading complaints...</div>
      </div>
    </div>
  `;

  const loadComplaints = async () => {
    try {
      const q = {};
      if (search) q.search = search;
      if (status !== 'all') q.status = status;
      if (category !== 'all') q.category = category;
      if (priority !== 'all') q.priority = priority;
      if (sort && sort !== 'votes') q.sort = sort;

      const list = await fetchComplaints(q);
      if (sort === 'votes') {
        list.sort((a, b) => (Number(b.votes) || 0) - (Number(a.votes) || 0) || new Date(b.createdAt) - new Date(a.createdAt));
      }
      const grid = document.getElementById('complaintsListGrid');
      if (!grid) return;

      if (list.length === 0) {
        grid.innerHTML = `
          <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; background: var(--surface); border: 1px dashed var(--ink-200); border-radius: var(--radius-lg);">
            <div style="font-size: 32px; margin-bottom: 10px;">🔍</div>
            <strong style="display: block; font-size: 16px; color: var(--ink-800);">No complaints matched your filter criteria</strong>
            <p style="font-size: 13px; color: var(--ink-500); margin: 6px 0 16px;">Try adjusting your search terms or clearing the status filter.</p>
            <button class="btn btn-ghost btn-sm" onclick="navigate('/complaints')">Reset All Filters</button>
          </div>
        `;
      } else {
        grid.innerHTML = list.map(c => renderComplaintCard(c)).join('');
      }
    } catch (e) {
      console.error(e);
    }
  };

  loadComplaints();

  // Attach filter event listeners
  const triggerFilter = () => {
    const s = document.getElementById('filterSearch')?.value.trim();
    const st = document.getElementById('filterStatus')?.value;
    const cat = document.getElementById('filterCategory')?.value;
    const pr = document.getElementById('filterPriority')?.value;
    const so = document.getElementById('filterSort')?.value;

    const params = new URLSearchParams();
    if (s) params.set('search', s);
    if (st && st !== 'all') params.set('status', st);
    if (cat && cat !== 'all') params.set('category', cat);
    if (pr && pr !== 'all') params.set('priority', pr);
    if (so) params.set('sort', so);

    navigate(`/complaints?${params.toString()}`);
  };

  document.getElementById('applyFiltersBtn')?.addEventListener('click', triggerFilter);
  document.getElementById('filterStatus')?.addEventListener('change', triggerFilter);
  document.getElementById('filterCategory')?.addEventListener('change', triggerFilter);
  document.getElementById('filterPriority')?.addEventListener('change', triggerFilter);
  document.getElementById('filterSort')?.addEventListener('change', triggerFilter);
  document.getElementById('filterSearch')?.addEventListener('keyup', (e) => {
    if (e.key === 'Enter') triggerFilter();
  });
}

// ============================================================
// PAGE: INTERACTIVE MAP (/map)
// Preserves Leaflet, OpenStreetMap, Cluster, and Heatmap
// ============================================================
async function renderMapPage(queryParams = new URLSearchParams()) {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="container wide">
      ${renderBackBar(state.user?.role === 'admin' ? '/admin' : '/')}
      <div class="page-header" style="display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 14px;">
        <div>
          <span class="eyebrow">GEOSPATIAL INFRASTRUCTURE INTELLIGENCE</span>
          <h1 class="page-title">Interactive Civic Map</h1>
          <p class="page-subtitle">
            Color-coded civic reports across Mangaluru with marker clustering, density heatmap, and click-to-report.
          </p>
        </div>
        <div style="display: flex; gap: 10px;">
          <a class="btn btn-primary btn-sm" href="/report" data-link>Report at Location <span>＋</span></a>
        </div>
      </div>

      <div class="map-page-layout">
        <!-- Map Sidebar Filters -->
        <aside class="map-sidebar">
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--ink-100); padding-bottom: 12px;">
            <strong style="font-size: 14px; font-family: 'Plus Jakarta Sans', sans-serif;">Map Filters</strong>
            <button id="mapResetFiltersBtn" class="btn btn-ghost btn-sm" style="padding: 2px 8px; font-size: 10px;">Reset</button>
          </div>

          <div class="map-filter-group">
            <label>Search Issue / Location</label>
            <input id="mapSearchInput" class="form-input" placeholder="Kadri, pothole, street...">
          </div>

          <div class="map-filter-group">
            <label>Status Filter</label>
            <select id="mapStatusFilter" class="map-filter-select">
              <option value="all">All Statuses</option>
              <option value="Submitted">Submitted (Pending)</option>
              <option value="Verified">Verified</option>
              <option value="Assigned">Assigned</option>
              <option value="In Progress">In Progress</option>
              <option value="Resolved">Resolved</option>
            </select>
          </div>

          <div class="map-filter-group">
            <label>Category Filter</label>
            <select id="mapCategoryFilter" class="map-filter-select">
              <option value="all">All Categories</option>
              ${Object.keys(CATEGORIES).map(c => `<option value="${c}">${c}</option>`).join('')}
            </select>
          </div>

          <div class="map-filter-group">
            <label>Priority Filter</label>
            <select id="mapPriorityFilter" class="map-filter-select">
              <option value="all">All Priorities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <div style="border-top: 1px solid var(--ink-100); padding-top: 14px;">
            <label style="display: block; font-size: 11px; font-weight: 800; text-transform: uppercase; color: var(--ink-400); margin-bottom: 8px;">
              Active Map Metrics
            </label>
            <div style="font-size: 12px; color: var(--ink-600); line-height: 1.8;">
              • Visible Markers: <b id="mapMarkerCount">0</b><br>
              • Heatmap Radius: <b>30px</b><br>
              • City: <b>Mangaluru, Karnataka</b>
            </div>
          </div>
        </aside>

        <!-- Main Map Area -->
        <div class="map-view-wrapper">
          <div id="fullInteractiveMap" class="interactive-leaflet-map" style="height: 640px;"></div>

          <!-- Floating Map Controls -->
          <div class="map-controls-floating">
            <button id="mapLocateBtn" class="map-ctrl-btn" title="Locate My GPS Position">
              ⌖ My Location
            </button>
            <button id="mapToggleHeatBtn" class="map-ctrl-btn" title="Toggle Incident Heatmap">
              🔥 Heatmap View
            </button>
            <button id="mapRefreshBtn" class="map-ctrl-btn" title="Refresh Map Data">
              ↻ Refresh
            </button>
          </div>

          <!-- Floating Color Legend -->
          <div class="map-legend-floating">
            <strong style="font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: var(--ink-400);">Category Marker Colors</strong>
            <div class="legend-grid">
              <div class="legend-item"><span class="legend-dot" style="background: var(--cat-road);"></span> Road / Pothole</div>
              <div class="legend-item"><span class="legend-dot" style="background: var(--cat-garbage);"></span> Garbage / Waste</div>
              <div class="legend-item"><span class="legend-dot" style="background: var(--cat-water);"></span> Water Leakage</div>
              <div class="legend-item"><span class="legend-dot" style="background: var(--cat-drainage);"></span> Drainage / Sewage</div>
              <div class="legend-item"><span class="legend-dot" style="background: var(--cat-light);"></span> Streetlight</div>
              <div class="legend-item"><span class="legend-dot" style="background: var(--cat-safety);"></span> Public Safety</div>
              <div class="legend-item"><span class="legend-dot" style="background: var(--cat-park);"></span> Parks / Spaces</div>
              <div class="legend-item"><span class="legend-dot" style="background: var(--cat-other);"></span> Other Civic</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  // Initialize Full Leaflet Map
  let mapInstance = null;
  let clusterGroup = null;
  let heatLayer = null;
  let heatOn = false;
  let userLocationMarker = null;

  setTimeout(async () => {
    const mapEl = document.getElementById('fullInteractiveMap');
    if (!mapEl || typeof L === 'undefined') return;

    mapInstance = L.map('fullInteractiveMap', {
      center: MANGALURU_CENTER,
      zoom: MANGALURU_ZOOM,
      zoomControl: true,
      scrollWheelZoom: true
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(mapInstance);

    // Marker Clustering
    clusterGroup = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 45,
      spiderfyOnMaxZoom: true,
      iconCreateFunction: (cluster) => {
        const count = cluster.getChildCount();
        const sizeClass = count < 10 ? 'cluster-small' : (count < 30 ? 'cluster-medium' : 'cluster-large');
        return L.divIcon({
          html: `<div class="cluster-icon ${sizeClass}">${count}</div>`,
          className: 'custom-cluster',
          iconSize: L.point(40, 40)
        });
      }
    }).addTo(mapInstance);

    // Add Area Labels for Mangaluru Wards
    Object.entries(AREA_COORDS).forEach(([name, coords]) => {
      if (name === 'Other Mangaluru') return;
      L.marker(coords, {
        icon: L.divIcon({
          className: 'area-label',
          html: `<span style="background:rgba(255,255,255,0.88);padding:3px 8px;border-radius:6px;font-size:10px;font-weight:800;color:#25322d;border:1px solid #d6e6df;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,0.1);">📍 ${name}</span>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0]
        }),
        interactive: false
      }).addTo(mapInstance);
    });

    // Click anywhere on map to report issue at that spot
    mapInstance.on('click', (e) => {
      const { lat, lng } = e.latlng;
      let nearestArea = 'Mangaluru';
      let minDist = Infinity;
      Object.entries(AREA_COORDS).forEach(([area, coords]) => {
        const dist = (coords[0] - lat) ** 2 + (coords[1] - lng) ** 2;
        if (dist < minDist) { minDist = dist; nearestArea = area; }
      });

      L.popup({ maxWidth: 260 })
        .setLatLng(e.latlng)
        .setContent(`
          <div style="font-family:'DM Sans',sans-serif; padding: 4px;">
            <div style="font-weight:800;font-family:'Plus Jakarta Sans',sans-serif;font-size:13px;margin-bottom:4px;">
              📍 Report Civic Issue Here?
            </div>
            <div style="font-size:11px;color:var(--ink-500);margin-bottom:10px;">
              ${lat.toFixed(5)}, ${lng.toFixed(5)}<br>
              Near <b>${nearestArea}</b>
            </div>
            <button id="mapPopupReportBtn" style="
              background:linear-gradient(135deg,var(--brand-600),var(--brand-700));
              color:#fff;border:0;border-radius:8px;padding:8px 12px;
              font-weight:800;font-size:11px;cursor:pointer;width:100%;
            ">Report issue at this spot →</button>
          </div>
        `)
        .openOn(mapInstance);

      setTimeout(() => {
        document.getElementById('mapPopupReportBtn')?.addEventListener('click', () => {
          mapInstance.closePopup();
          navigate(`/report?area=${encodeURIComponent(nearestArea)}`);
        });
      }, 50);
    });

    // Render Markers based on filters
    const renderMarkers = async () => {
      clusterGroup.clearLayers();
      const st = document.getElementById('mapStatusFilter')?.value;
      const cat = document.getElementById('mapCategoryFilter')?.value;
      const pr = document.getElementById('mapPriorityFilter')?.value;
      const search = document.getElementById('mapSearchInput')?.value.trim();

      const q = {};
      if (st && st !== 'all') q.status = st;
      if (cat && cat !== 'all') q.category = cat;
      if (pr && pr !== 'all') q.priority = pr;
      if (search) q.search = search;

      // Keep the map feed complete, then apply these view filters locally.
      const complaints = await fetchComplaints();
      const visibleComplaints = complaints.filter(c => {
        if (st && st !== 'all' && c.status !== st) return false;
        if (cat && cat !== 'all' && c.category !== cat) return false;
        if (pr && pr !== 'all' && c.priority !== pr) return false;
        if (search) {
          const term = search.toLowerCase();
          const haystack = [c.id, c.title, c.description, c.area, c.landmark, c.category]
            .filter(Boolean).join(' ').toLowerCase();
          if (!haystack.includes(term)) return false;
        }
        return true;
      });
      document.getElementById('mapMarkerCount').textContent = visibleComplaints.length;

      visibleComplaints.forEach(c => {
        if (c.coords || AREA_COORDS[c.area]) {
          clusterGroup.addLayer(createMapMarker(c));
        }
      });

      if (heatOn) {
        buildHeatmap(visibleComplaints);
      }
    };

    function buildHeatmap(complaints) {
      if (heatLayer) {
        mapInstance.removeLayer(heatLayer);
        heatLayer = null;
      }
      const points = complaints
        .filter(c => c.coords || AREA_COORDS[c.area])
        .map(c => {
          const coords = c.coords || AREA_COORDS[c.area];
          return [coords[0], coords[1], 1];
        });

      if (points.length > 0) {
        heatLayer = L.heatLayer(points, {
          radius: 32,
          blur: 24,
          maxZoom: 16,
          gradient: {
            0.0: '#35c695',
            0.4: '#0fa978',
            0.6: '#ef9c46',
            0.8: '#e36c45',
            1.0: '#c92a2a'
          }
        }).addTo(mapInstance);
      }
    }

    // Toggle Heatmap button
    document.getElementById('mapToggleHeatBtn')?.addEventListener('click', async () => {
      heatOn = !heatOn;
      const btn = document.getElementById('mapToggleHeatBtn');
      btn.classList.toggle('active', heatOn);
      if (heatOn) {
        clusterGroup.remove();
        const complaints = await fetchComplaints();
        buildHeatmap(complaints.filter(c => c.status !== 'Resolved' && c.status !== 'Rejected'));
        btn.textContent = '📍 Marker View';
        showToast('Heatmap view enabled');
      } else {
        if (heatLayer) { mapInstance.removeLayer(heatLayer); heatLayer = null; }
        clusterGroup.addTo(mapInstance);
        btn.textContent = '🔥 Heatmap View';
        showToast('Marker cluster view enabled');
      }
    });

    // Locate Me Button
    document.getElementById('mapLocateBtn')?.addEventListener('click', () => {
      if (!navigator.geolocation) return showToast('Geolocation not supported', 'error');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          mapInstance.flyTo([latitude, longitude], 15, { duration: 1.2 });
          if (userLocationMarker) mapInstance.removeLayer(userLocationMarker);
          userLocationMarker = L.marker([latitude, longitude], {
            icon: L.divIcon({
              className: 'user-location-marker',
              html: '',
              iconSize: [18, 18],
              iconAnchor: [9, 9]
            })
          }).addTo(mapInstance).bindPopup('You are here').openPopup();
          showToast('GPS Location pinned', 'success');
        },
        () => showToast('Could not retrieve location', 'error'),
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });

    // Refresh Button
    document.getElementById('mapRefreshBtn')?.addEventListener('click', () => {
      renderMarkers();
      showToast('Map updated with latest reports');
    });

    // Refresh while the map stays open so new submissions and status updates appear.
    const mapRefreshTimer = setInterval(() => {
      if (!document.getElementById('fullInteractiveMap')) {
        clearInterval(mapRefreshTimer);
        return;
      }
      renderMarkers();
    }, 15000);

    // Sidebar filter listeners
    document.getElementById('mapStatusFilter')?.addEventListener('change', renderMarkers);
    document.getElementById('mapCategoryFilter')?.addEventListener('change', renderMarkers);
    document.getElementById('mapPriorityFilter')?.addEventListener('change', renderMarkers);
    document.getElementById('mapSearchInput')?.addEventListener('input', renderMarkers);
    document.getElementById('mapResetFiltersBtn')?.addEventListener('click', () => {
      document.getElementById('mapStatusFilter').value = 'all';
      document.getElementById('mapCategoryFilter').value = 'all';
      document.getElementById('mapPriorityFilter').value = 'all';
      document.getElementById('mapSearchInput').value = '';
      renderMarkers();
    });

    // Initial Marker Render
    renderMarkers();
  }, 100);
}

// ============================================================
// PAGE: MY COMPLAINTS (/my-complaints)
// ============================================================
async function renderMyComplaintsPage() {
  const app = document.getElementById('app');

  if (!state.user) {
    app.innerHTML = `
      <div class="container narrow" style="padding: 24px 0 60px;">
        ${renderBackBar('/')}
        <div class="card" style="text-align: center; padding: 48px 24px; margin-top: 16px;">
          <div style="font-size: 40px; margin-bottom: 12px;">📁</div>
          <h2 style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 26px; font-weight: 800; margin: 8px 0;">
            Sign in to view My Complaints
          </h2>
          <p style="color: var(--ink-500); max-width: 440px; margin: 0 auto 24px;">
            Your personal civic dashboard lets you monitor and track all issues reported from your account in one place.
          </p>
          <div style="display: flex; justify-content: center; gap: 12px;">
            <a class="btn btn-primary" href="/login" data-link>Sign In to Account →</a>
            <a class="btn btn-ghost" href="/track" data-link>Track with ID instead</a>
          </div>
        </div>
      </div>
    `;
    return;
  }

  app.innerHTML = `
    <div class="container">
      ${renderBackBar('/')}
      <div class="page-header" style="display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px;">
        <div>
          <span class="eyebrow">CITIZEN DASHBOARD</span>
          <h1 class="page-title">My Submitted Complaints</h1>
          <p class="page-subtitle">
            All civic complaints filed by <b>${escapeHtml(state.user.name)}</b> (${escapeHtml(state.user.email)}).
          </p>
        </div>
        <a class="btn btn-primary" href="/report" data-link>Report New Issue <span>＋</span></a>
      </div>

      <!-- KPI Stats -->
      <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 32px;">
        <div class="stat-card">
          <div class="stat-icon" style="background: var(--brand-50); color: var(--brand-700);">📋</div>
          <div class="stat-info">
            <small>Total Reported</small>
            <strong id="myStatTotal">--</strong>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: #fef3e6; color: #c47a2e;">⏳</div>
          <div class="stat-info">
            <small>Under Review</small>
            <strong id="myStatPending">--</strong>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: #eff6ff; color: #2563eb;">🛠️</div>
          <div class="stat-info">
            <small>In Action</small>
            <strong id="myStatProgress">--</strong>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: #ecfdf5; color: #059669;">✅</div>
          <div class="stat-info">
            <small>Resolved</small>
            <strong id="myStatResolved">--</strong>
          </div>
        </div>
      </div>

      <!-- List of User Complaints -->
      <div id="myComplaintsList">
        <div style="padding: 40px; text-align: center; color: var(--ink-400);">Loading your complaints...</div>
      </div>
    </div>
  `;

  try {
    const list = await fetchComplaints({ reporterId: state.user.id });
    document.getElementById('myStatTotal').textContent = list.length;
    document.getElementById('myStatPending').textContent = list.filter(c => c.status === 'Submitted' || c.status === 'Verified').length;
    document.getElementById('myStatProgress').textContent = list.filter(c => c.status === 'In Progress' || c.status === 'Assigned').length;
    document.getElementById('myStatResolved').textContent = list.filter(c => c.status === 'Resolved').length;

    const listEl = document.getElementById('myComplaintsList');
    if (list.length === 0) {
      listEl.innerHTML = `
        <div class="card" style="text-align: center; padding: 48px; border-radius: var(--radius-lg);">
          <div style="font-size: 36px; margin-bottom: 10px;">📝</div>
          <h3 style="margin: 0 0 6px;">You haven't reported any issues yet</h3>
          <p style="color: var(--ink-500); font-size: 14px; margin: 0 0 20px;">
            Spot something on your street? Potholes, broken streetlights, or waste accumulation can be filed in seconds.
          </p>
          <a class="btn btn-primary btn-sm" href="/report" data-link>Report Your First Issue →</a>
        </div>
      `;
    } else {
      listEl.innerHTML = `
        <div class="admin-table-container">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Complaint ID</th>
                <th>Issue Details</th>
                <th>Category</th>
                <th>Locality</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Submitted</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${list.map(c => {
                const cat = getCategoryConfig(c.category);
                return `
                  <tr>
                    <td>
                      <strong style="font-family: 'Plus Jakarta Sans', sans-serif; color: var(--brand-700);">${c.id}</strong>
                    </td>
                    <td>
                      <div style="font-weight: 700; color: var(--ink-900); max-width: 260px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                        ${escapeHtml(c.title)}
                      </div>
                      <small style="color: var(--ink-400);">${c.department || 'Ward Office'}</small>
                    </td>
                    <td>
                      <span class="category-pill">${cat.emoji} ${c.category}</span>
                    </td>
                    <td>${c.area || 'Mangaluru'}</td>
                    <td>
                      <span class="status-badge ${getStatusBadgeClass(c.status)}">${c.status}</span>
                    </td>
                    <td>
                      <span class="priority-badge priority-${(c.priority || 'medium').toLowerCase()}">${c.priority || 'Medium'}</span>
                    </td>
                    <td>${formatDate(c.createdAt)}</td>
                    <td>
                      <div class="row-actions">
                        <a class="btn btn-ghost btn-sm" href="/track?id=${c.id}" data-link>Track Live →</a>
                        ${canDeleteComplaint({ ...c, isOwner: true }) ? `<button type="button" class="btn btn-danger btn-sm" data-delete="${escapeHtml(c.id)}">Delete</button>` : ''}
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
    }
    document.querySelectorAll('[data-delete]').forEach(btn => {
      btn.addEventListener('click', () => {
        deleteComplaint(btn.dataset.delete, { onDone: () => renderMyComplaintsPage() });
      });
    });
  } catch (err) {
    console.error(err);
  }
}

// ============================================================
// PAGE: NOTIFICATIONS (/notifications)
// ============================================================
async function renderNotificationsPage() {
  const app = document.getElementById('app');

  if (!state.user) {
    app.innerHTML = `
      <div class="container narrow" style="padding: 24px 0 60px;">
        ${renderBackBar('/')}
        <div style="padding: 36px 0; text-align: center;">
          <h2>Please sign in to view notifications</h2>
          <a class="btn btn-primary" href="/login" data-link>Sign In</a>
        </div>
      </div>
    `;
    return;
  }

  app.innerHTML = `
    <div class="container narrow">
      ${renderBackBar(state.user?.role === 'admin' ? '/admin' : '/')}
      <div class="page-header" style="display: flex; justify-content: space-between; align-items: flex-end;">
        <div>
          <span class="eyebrow">UPDATES & ALERTS</span>
          <h1 class="page-title">Notifications</h1>
          <p class="page-subtitle">Real-time status changes and assignments for your civic complaints.</p>
        </div>
        <button id="markAllReadPageBtn" class="btn btn-ghost btn-sm">Mark All as Read</button>
      </div>

      <div id="fullNotifList" style="display: flex; flex-direction: column; gap: 12px; margin-bottom: 40px;">
        <div style="padding: 30px; text-align: center; color: var(--ink-400);">Loading notifications...</div>
      </div>
    </div>
  `;

  document.getElementById('markAllReadPageBtn')?.addEventListener('click', async () => {
    try {
      await apiRequest('/api/notifications/read-all', { method: 'PATCH' });
      showToast('All notifications marked as read', 'success');
      loadAndRenderNotifications();
    } catch (e) {}
  });

  const loadAndRenderNotifications = async () => {
    try {
      const list = await fetchUserNotifications();
      const container = document.getElementById('fullNotifList');
      if (!container) return;

      if (list.length === 0) {
        container.innerHTML = `
          <div class="card" style="text-align: center; padding: 48px; color: var(--ink-500);">
            <div style="font-size: 32px; margin-bottom: 8px;">🔔</div>
            <strong>No notifications yet</strong>
            <p style="font-size: 13px; margin-top: 4px;">You will receive alerts here whenever the status of your complaints change.</p>
          </div>
        `;
      } else {
        container.innerHTML = list.map(n => `
          <div class="card" style="
            display: flex; gap: 16px; align-items: flex-start; cursor: pointer;
            background: ${n.read ? 'var(--surface)' : 'var(--brand-50)'};
            border-color: ${n.read ? 'var(--border)' : 'var(--brand-300)'};
          " onclick="handleNotificationClick('${n.id}', '${n.complaintId || ''}')">
            <div style="font-size: 24px;">${n.type === 'resolution' ? '✅' : '📢'}</div>
            <div style="flex: 1;">
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <strong style="font-size: 14px; color: var(--ink-900);">${escapeHtml(n.title)}</strong>
                <small style="font-size: 11px; color: var(--ink-400);">${formatDateTime(n.createdAt)}</small>
              </div>
              <p style="margin: 6px 0 0; font-size: 13px; color: var(--ink-700); line-height: 1.5;">${escapeHtml(n.message)}</p>
              ${n.complaintId ? `
                <span style="display: inline-block; margin-top: 8px; font-size: 11px; font-weight: 800; color: var(--brand-700);">
                  View Complaint [${n.complaintId}] →
                </span>
              ` : ''}
            </div>
          </div>
        `).join('');
      }
    } catch (e) {
      console.error(e);
    }
  };

  loadAndRenderNotifications();
}

window.handleNotificationClick = async (notifId, compId) => {
  try {
    await apiRequest(`/api/notifications/${notifId}/read`, { method: 'PATCH' });
  } catch (e) {}
  if (compId) {
    navigate(`/track?id=${compId}`);
  }
};

// ============================================================
// PAGE: PROFILE (/profile)
// ============================================================
function bindPasswordVisibility(root) {
  root?.querySelectorAll('[data-password-toggle]').forEach(button => {
    button.addEventListener('click', () => {
      const input = root.querySelector(`#${button.getAttribute('data-password-toggle')}`);
      if (!input) return;
      const showPassword = input.type === 'password';
      input.type = showPassword ? 'text' : 'password';
      button.textContent = showPassword ? 'Hide' : 'Show';
      button.setAttribute('aria-label', `${showPassword ? 'Hide' : 'Show'} password`);
      button.setAttribute('aria-pressed', String(showPassword));
    });
  });
}

async function renderProfilePage() {
  const app = document.getElementById('app');

  if (!state.user) {
    navigate('/login');
    return;
  }

  app.innerHTML = `
    <div class="container narrow">
      ${renderBackBar(state.user?.role === 'admin' ? '/admin' : '/')}
      <div class="page-header">
        <span class="eyebrow">USER SETTINGS</span>
        <h1 class="page-title">Citizen Profile</h1>
        <p class="page-subtitle">Manage your personal credentials, contact details, and role permissions.</p>
      </div>

      <div class="card" style="padding: 32px; border-radius: var(--radius-xl); margin-bottom: 40px;">
        <div style="display: flex; align-items: center; gap: 18px; border-bottom: 1px solid var(--ink-100); padding-bottom: 24px; margin-bottom: 24px;">
          <div style="width: 56px; height: 56px; border-radius: 50%; background: linear-gradient(135deg, var(--brand-500), var(--brand-700)); color: #fff; font-size: 20px; font-weight: 800; display: grid; place-items: center;">
            ${state.user.name.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h2 style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 20px; font-weight: 800; margin: 0 0 4px;">${state.user.name}</h2>
            <div style="display: flex; align-items: center; gap: 8px;">
              <span class="user-role-badge ${state.user.role === 'admin' ? 'admin' : ''}">${state.user.role.toUpperCase()}</span>
              <span style="font-size: 12px; color: var(--ink-400);">${state.user.email}</span>
            </div>
          </div>
        </div>

        <form id="profileUpdateForm">
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-bottom: 20px;">
            <div>
              <label style="display: block; font-weight: 800; font-size: 12px; margin-bottom: 6px;">Full Name</label>
              <input id="profileNameInput" class="form-input" value="${escapeHtml(state.user.name)}" required>
            </div>
            <div>
              <label style="display: block; font-weight: 800; font-size: 12px; margin-bottom: 6px;">Mobile Phone</label>
              <input id="profilePhoneInput" class="form-input" value="${escapeHtml(state.user.phone || '')}">
            </div>
          </div>

          <div style="margin-bottom: 20px;">
            <label style="display: block; font-weight: 800; font-size: 12px; margin-bottom: 6px;">Change Password (leave blank to keep current)</label>
            <div class="password-input-wrap">
              <input id="profilePasswordInput" type="password" class="form-input" placeholder="Enter new password (optional)">
              <button class="password-visibility-toggle" type="button" data-password-toggle="profilePasswordInput" aria-controls="profilePasswordInput" aria-label="Show password" aria-pressed="false">Show</button>
            </div>
          </div>

          <div style="display: flex; justify-content: flex-end; gap: 10px; border-top: 1px solid var(--ink-100); padding-top: 20px;">
            <button class="btn btn-primary" type="submit">Save Profile Changes</button>
          </div>
        </form>
      </div>
    </div>
  `;

  bindPasswordVisibility(app);

  document.getElementById('profileUpdateForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('profileNameInput')?.value.trim();
    const phone = document.getElementById('profilePhoneInput')?.value.trim();
    const password = document.getElementById('profilePasswordInput')?.value;

    try {
      const payload = { name, phone };
      if (password) payload.password = password;

      const res = await apiRequest('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      state.user = res.user;
      updateHeaderAuthUI();
      showToast('Profile updated successfully', 'success');
      navigate('/profile');
    } catch (err) {
      showToast(err.message || 'Failed to update profile', 'error');
    }
  });
}

// ============================================================
// PAGE: LOGIN & REGISTER (/login, /register)
// ============================================================
function renderLoginPage(loginType = 'citizen') {
  const adminLogin = loginType === 'admin';
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="container narrow" style="padding: 60px 0;">
      <div class="card login-card" style="max-width: 460px; margin: auto; padding: 40px; border-radius: var(--radius-xl);">
        <a class="login-back-link" href="/" onclick="event.preventDefault(); goBack('/');" aria-label="Go back">← Back</a>
        <div style="text-align: center; margin-bottom: 28px;">
          <span class="brand-mark" style="margin: 0 auto 14px; width: 48px; height: 48px; font-size: 18px;">IS</span>
          <h1 style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 24px; font-weight: 800; margin: 0 0 6px;">${adminLogin ? 'Admin Sign In' : 'Citizen Sign In'}</h1>
          <p style="color: var(--ink-500); font-size: 13px; margin: 0;">${adminLogin ? 'Sign in to manage civic reports and municipal work.' : 'Sign in to submit reports and track civic issues.'}</p>
        </div>

        <form id="loginForm">
          <div style="margin-bottom: 16px;">
            <label style="display: block; font-weight: 800; font-size: 12px; margin-bottom: 6px;">Email Address</label>
            <input id="loginEmail" type="email" class="form-input" placeholder="e.g. citizen@example.com" required>
          </div>

          <div style="margin-bottom: 20px;">
            <label style="display: block; font-weight: 800; font-size: 12px; margin-bottom: 6px;">Password</label>
            <div class="password-input-wrap">
              <input id="loginPassword" type="password" class="form-input" placeholder="••••••••" required>
              <button class="password-visibility-toggle" type="button" data-password-toggle="loginPassword" aria-controls="loginPassword" aria-label="Show password" aria-pressed="false">Show</button>
            </div>
            <div style="display: flex; justify-content: flex-end; margin-top: 8px;"><button id="forgotPasswordLink" type="button" class="link-button">Forgot password?</button></div>
          </div>

          <button class="btn btn-primary btn-lg" style="width: 100%;" type="submit">
            ${adminLogin ? 'Sign In to Admin Portal →' : 'Sign In →'}
          </button>
        </form>

        <section id="passwordResetPanel" hidden aria-labelledby="passwordResetHeading" style="margin-top: 20px;">
          <div id="passwordResetRequestStep">
            <h2 id="passwordResetHeading" style="font-size: 18px; margin: 0 0 8px;">Reset your password</h2>
            <p style="color: var(--ink-500); font-size: 13px; margin: 0 0 18px;">Enter your account email and we’ll send a verification code if it matches an account.</p>
            <form id="passwordResetRequestForm">
              <div style="margin-bottom: 16px;">
                <label for="passwordResetEmail" style="display: block; font-weight: 800; font-size: 12px; margin-bottom: 6px;">Email Address</label>
                <input id="passwordResetEmail" type="email" class="form-input" autocomplete="email" placeholder="e.g. citizen@example.com" required>
              </div>
              <button class="btn btn-primary btn-lg" style="width: 100%;" type="submit">Send reset code →</button>
            </form>
            <p id="passwordResetRequestStatus" role="status" aria-live="polite" style="min-height: 18px; color: var(--ink-500); font-size: 13px; margin: 12px 0 0;"></p>
            <div style="display: flex; justify-content: flex-end; font-size: 13px; margin-top: 8px;">
              <button id="passwordResetCancelRequest" type="button" class="link-button">Back to sign in</button>
            </div>
          </div>

          <div id="passwordResetVerifyStep" hidden>
            <h2 style="font-size: 18px; margin: 0 0 8px;">Choose a new password</h2>
            <p id="passwordResetMessage" style="color: var(--ink-500); font-size: 13px; margin: 0 0 18px;"></p>
            <form id="passwordResetVerifyForm">
              <div style="margin-bottom: 16px;">
                <label for="passwordResetCode" style="display: block; font-weight: 800; font-size: 12px; margin-bottom: 6px;">Email verification code</label>
                <input id="passwordResetCode" class="form-input" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" placeholder="000000" required aria-describedby="passwordResetStatus">
              </div>
              <div style="margin-bottom: 16px;">
                <label for="passwordResetNewPassword" style="display: block; font-weight: 800; font-size: 12px; margin-bottom: 6px;">New password</label>
                <div class="password-input-wrap">
                  <input id="passwordResetNewPassword" class="form-input" type="password" autocomplete="new-password" minlength="8" maxlength="128" placeholder="At least 8 characters" required>
                  <button class="password-visibility-toggle" type="button" data-password-toggle="passwordResetNewPassword" aria-controls="passwordResetNewPassword" aria-label="Show password" aria-pressed="false">Show</button>
                </div>
              </div>
              <div style="margin-bottom: 18px;">
                <label for="passwordResetConfirmPassword" style="display: block; font-weight: 800; font-size: 12px; margin-bottom: 6px;">Confirm new password</label>
                <div class="password-input-wrap">
                  <input id="passwordResetConfirmPassword" class="form-input" type="password" autocomplete="new-password" minlength="8" maxlength="128" placeholder="Enter the new password again" required>
                  <button class="password-visibility-toggle" type="button" data-password-toggle="passwordResetConfirmPassword" aria-controls="passwordResetConfirmPassword" aria-label="Show password" aria-pressed="false">Show</button>
                </div>
              </div>
              <button class="btn btn-primary btn-lg" style="width: 100%;" type="submit">Verify code and reset password →</button>
            </form>
            <p id="passwordResetStatus" role="status" aria-live="polite" style="min-height: 18px; color: var(--ink-500); font-size: 13px; margin: 12px 0;"></p>
            <div style="display: flex; justify-content: space-between; gap: 12px; font-size: 13px;">
              <button id="passwordResetResend" type="button" class="link-button" disabled>Resend code</button>
              <button id="passwordResetBack" type="button" class="link-button">Back to sign in</button>
            </div>
          </div>
        </section>

        <div id="loginLinks" style="text-align: center; margin-top: 24px; font-size: 13px; color: var(--ink-500);">
          ${adminLogin
            ? 'Citizen? <a href="/citizen-login" data-link style="font-weight: 800; color: var(--brand-700);">Sign in here</a>'
            : 'Don\'t have an account? <a href="/register" data-link style="font-weight: 800; color: var(--brand-700);">Register here</a><div style="margin-top: 10px;">Municipal staff? <a href="/admin-login" data-link style="font-weight: 800; color: var(--brand-700);">Admin sign in</a></div>'}
        </div>
      </div>
    </div>
  `;

  bindPasswordVisibility(app);

  const loginForm = document.getElementById('loginForm');

  function finishLogin(res) {
    state.token = res.token;
    state.user = res.user;
    localStorage.setItem('Dhwani_token', res.token);
    updateHeaderAuthUI();
    loadNotifications();
    showToast(`Welcome back, ${state.user.name}!`, 'success');

    const next = state.postLoginRedirect;
    state.postLoginRedirect = null;
    if (state.user.role === 'admin') {
      navigate('/admin');
    } else {
      navigate(next || '/my-complaints');
    }
  }

  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail')?.value.trim();
    const password = document.getElementById('loginPassword')?.value;
    const submitButton = loginForm.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = true;

    try {
      const res = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, expectedRole: loginType })
      });

      finishLogin(res);
    } catch (err) {
      showToast(err.message || 'Login failed. Please check credentials.', 'error');
    } finally {
      if (submitButton && loginForm.isConnected) submitButton.disabled = false;
    }
  });

  const resetPanel = document.getElementById('passwordResetPanel');
  const resetRequestStep = document.getElementById('passwordResetRequestStep');
  const resetVerifyStep = document.getElementById('passwordResetVerifyStep');
  const resetRequestForm = document.getElementById('passwordResetRequestForm');
  const resetVerifyForm = document.getElementById('passwordResetVerifyForm');
  const resetEmail = document.getElementById('passwordResetEmail');
  const resetCode = document.getElementById('passwordResetCode');
  const resetStatus = document.getElementById('passwordResetStatus');
  const resetRequestStatus = document.getElementById('passwordResetRequestStatus');
  const resetResendButton = document.getElementById('passwordResetResend');
  let resetResendTimer = null;

  function startPasswordResetResendCountdown(seconds) {
    if (resetResendTimer) clearTimeout(resetResendTimer);
    const resendAt = Date.now() + Math.max(0, Number(seconds) || 0) * 1000;
    const updateCountdown = () => {
      if (!resetVerifyStep || resetVerifyStep.hidden || !resetResendButton?.isConnected) return;
      const remaining = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
      resetResendButton.disabled = remaining > 0;
      resetResendButton.textContent = remaining > 0 ? `Resend code in ${remaining}s` : 'Resend code';
      if (remaining > 0) resetResendTimer = setTimeout(updateCountdown, 1000);
    };
    updateCountdown();
  }

  function closePasswordReset() {
    if (resetResendTimer) clearTimeout(resetResendTimer);
    resetPanel.hidden = true;
    resetRequestStep.hidden = false;
    resetVerifyStep.hidden = true;
    loginForm.hidden = false;
    document.getElementById('loginLinks').hidden = false;
    document.getElementById('loginEmail').value = resetEmail.value.trim();
    document.getElementById('loginPassword').value = '';
    resetCode.value = '';
    document.getElementById('passwordResetNewPassword').value = '';
    document.getElementById('passwordResetConfirmPassword').value = '';
    resetStatus.textContent = '';
    resetRequestStatus.textContent = '';
    document.getElementById('loginEmail')?.focus();
  }

  document.getElementById('forgotPasswordLink')?.addEventListener('click', () => {
    resetPanel.hidden = false;
    resetRequestStep.hidden = false;
    resetVerifyStep.hidden = true;
    resetEmail.value = document.getElementById('loginEmail').value.trim();
    resetRequestStatus.textContent = '';
    resetStatus.textContent = '';
    loginForm.hidden = true;
    document.getElementById('loginLinks').hidden = true;
    resetEmail.focus();
  });

  resetRequestForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = resetRequestForm.querySelector('button[type="submit"]');
    if (button) button.disabled = true;
    resetRequestStatus.textContent = 'Requesting a reset code…';
    try {
      const res = await apiRequest('/api/auth/password-reset/request', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail.value.trim() })
      });
      resetRequestStep.hidden = true;
      resetVerifyStep.hidden = false;
      resetRequestStatus.textContent = '';
      resetStatus.textContent = '';
      document.getElementById('passwordResetMessage').textContent = `${res.message} Check your inbox and spam folder. The code expires in five minutes.`;
      resetCode.focus();
      startPasswordResetResendCountdown(res.retryAfterSeconds);
    } catch (err) {
      resetRequestStatus.textContent = err.message || 'Could not request a reset code. Please try again.';
    } finally {
      if (button?.isConnected) button.disabled = false;
    }
  });

  resetResendButton?.addEventListener('click', async () => {
    if (resetResendButton.disabled) return;
    resetResendButton.disabled = true;
    resetStatus.textContent = 'Checking your reset request…';
    try {
      const res = await apiRequest('/api/auth/password-reset/resend', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail.value.trim() })
      });
      resetStatus.textContent = res.message;
      startPasswordResetResendCountdown(60);
      resetCode.value = '';
      resetCode.focus();
    } catch (err) {
      resetStatus.textContent = err.message || 'Could not request another code. Please try again.';
      resetResendButton.disabled = false;
      resetResendButton.textContent = 'Resend code';
    }
  });

  resetVerifyForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const password = document.getElementById('passwordResetNewPassword').value;
    const confirmPassword = document.getElementById('passwordResetConfirmPassword').value;
    const button = resetVerifyForm.querySelector('button[type="submit"]');
    if (password !== confirmPassword) {
      resetStatus.textContent = 'The passwords do not match. Please try again.';
      document.getElementById('passwordResetConfirmPassword').focus();
      return;
    }
    if (button) button.disabled = true;
    resetStatus.textContent = 'Verifying your code and updating the password…';
    try {
      const res = await apiRequest('/api/auth/password-reset/verify', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail.value.trim(), code: resetCode.value.trim(), password })
      });
      if (resetResendTimer) clearTimeout(resetResendTimer);
      document.getElementById('loginEmail').value = resetEmail.value.trim();
      document.getElementById('loginPassword').value = '';
      resetPanel.hidden = true;
      resetRequestStep.hidden = false;
      resetVerifyStep.hidden = true;
      loginForm.hidden = false;
      document.getElementById('loginLinks').hidden = false;
      resetCode.value = '';
      document.getElementById('passwordResetNewPassword').value = '';
      document.getElementById('passwordResetConfirmPassword').value = '';
      resetStatus.textContent = '';
      showToast(res.message || 'Password updated. You can now sign in.', 'success');
      document.getElementById('loginPassword')?.focus();
    } catch (err) {
      resetStatus.textContent = err.message || 'Could not reset the password. Check the code and try again.';
    } finally {
      if (button?.isConnected) button.disabled = false;
    }
  });

  document.getElementById('passwordResetCancelRequest')?.addEventListener('click', closePasswordReset);
  document.getElementById('passwordResetBack')?.addEventListener('click', closePasswordReset);
}

function renderRegisterPage() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="container narrow" style="padding: 60px 0;">
      <div class="card login-card" style="max-width: 480px; margin: auto; padding: 40px; border-radius: var(--radius-xl);">
        <a class="login-back-link" href="/" onclick="event.preventDefault(); goBack('/');" aria-label="Go back">← Back</a>
        <div style="text-align: center; margin-bottom: 28px;">
          <span class="brand-mark" style="margin: 0 auto 14px; width: 48px; height: 48px; font-size: 18px;">IS</span>
          <h1 style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 24px; font-weight: 800; margin: 0 0 6px;">Create Citizen Account</h1>
          <p style="color: var(--ink-500); font-size: 13px; margin: 0;">Register to track all your civic complaints with zero hassle.</p>
        </div>

        <form id="registerForm">
          <div style="margin-bottom: 16px;">
            <label style="display: block; font-weight: 800; font-size: 12px; margin-bottom: 6px;">Full Name <sup>*</sup></label>
            <input id="regName" class="form-input" placeholder="e.g. Ramesh Bhandary" required>
          </div>

          <div style="margin-bottom: 16px;">
            <label style="display: block; font-weight: 800; font-size: 12px; margin-bottom: 6px;">Email Address <sup>*</sup></label>
            <input id="regEmail" type="email" class="form-input" placeholder="e.g. ramesh@example.com" required>
          </div>

          <div style="margin-bottom: 16px;">
            <label style="display: block; font-weight: 800; font-size: 12px; margin-bottom: 6px;">Mobile Phone <sup>*</sup></label>
            <input id="regPhone" type="tel" class="form-input" placeholder="10-digit mobile number" required>
          </div>

          <div style="margin-bottom: 22px;">
            <label style="display: block; font-weight: 800; font-size: 12px; margin-bottom: 6px;">Password <sup>*</sup></label>
            <div class="password-input-wrap">
              <input id="regPassword" type="password" class="form-input" placeholder="Create secure password" required minlength="6">
              <button class="password-visibility-toggle" type="button" data-password-toggle="regPassword" aria-controls="regPassword" aria-label="Show password" aria-pressed="false">Show</button>
            </div>
          </div>

          <button class="btn btn-primary btn-lg" style="width: 100%;" type="submit">
            Send verification code →
          </button>
        </form>

        <section id="registrationOtpPanel" hidden aria-labelledby="registrationOtpHeading" style="margin-top: 20px;">
          <h2 id="registrationOtpHeading" style="font-size: 18px; margin: 0 0 8px;">Verify your email</h2>
          <p id="registrationOtpMessage" style="color: var(--ink-500); font-size: 13px; margin: 0 0 18px;"></p>
          <form id="registrationOtpForm">
            <div style="margin-bottom: 18px;">
              <label for="registrationOtpCode" style="display: block; font-weight: 800; font-size: 12px; margin-bottom: 6px;">Six-digit verification code</label>
              <input id="registrationOtpCode" class="form-input" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" placeholder="000000" required aria-describedby="registrationOtpStatus">
            </div>
            <button class="btn btn-primary btn-lg" style="width: 100%;" type="submit">Verify email & create account →</button>
          </form>
          <p id="registrationOtpStatus" role="status" aria-live="polite" style="min-height: 18px; color: var(--ink-500); font-size: 13px; margin: 12px 0;"></p>
          <div style="display: flex; justify-content: space-between; gap: 12px; font-size: 13px;">
            <button id="registrationOtpResend" type="button" class="link-button" disabled>Resend code</button>
            <button id="registrationOtpBack" type="button" class="link-button">Edit details</button>
          </div>
        </section>

        <div id="registerLinks" style="text-align: center; margin-top: 24px; font-size: 13px; color: var(--ink-500);">
          Already registered? <a href="/login" data-link style="font-weight: 800; color: var(--brand-700);">Sign in here</a>
        </div>
      </div>
    </div>
  `;

  bindPasswordVisibility(app);

  const registerForm = document.getElementById('registerForm');
  const registrationOtpPanel = document.getElementById('registrationOtpPanel');
  const registrationOtpForm = document.getElementById('registrationOtpForm');
  const registrationOtpStatus = document.getElementById('registrationOtpStatus');
  const registrationOtpCode = document.getElementById('registrationOtpCode');
  const registrationOtpResend = document.getElementById('registrationOtpResend');
  let registrationEmail = '';
  let registrationResendTimer = null;

  function startRegistrationResendCountdown(seconds) {
    if (registrationResendTimer) clearTimeout(registrationResendTimer);
    const resendAt = Date.now() + Math.max(0, Number(seconds) || 0) * 1000;
    const updateCountdown = () => {
      if (registrationOtpPanel.hidden || !registrationOtpResend?.isConnected) return;
      const remaining = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
      registrationOtpResend.disabled = remaining > 0;
      registrationOtpResend.textContent = remaining > 0 ? `Resend code in ${remaining}s` : 'Resend code';
      if (remaining > 0) registrationResendTimer = setTimeout(updateCountdown, 1000);
    };
    updateCountdown();
  }

  function finishRegistration(res) {
    if (registrationResendTimer) clearTimeout(registrationResendTimer);
    state.token = res.token;
    state.user = res.user;
    localStorage.setItem('Dhwani_token', res.token);
    updateHeaderAuthUI();
    loadNotifications();
    showToast('Email verified. Welcome to InfraSetu!', 'success');
    const next = state.postLoginRedirect;
    state.postLoginRedirect = null;
    navigate(next || '/my-complaints');
  }

  registerForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('regName')?.value.trim();
    const email = document.getElementById('regEmail')?.value.trim();
    const phone = document.getElementById('regPhone')?.value.trim();
    const password = document.getElementById('regPassword')?.value;
    const submitButton = registerForm.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = true;

    try {
      const res = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone, password })
      });
      registrationEmail = email;
      document.getElementById('registrationOtpMessage').textContent = `${res.message} Check your inbox and spam folder. The code expires in five minutes.`;
      registrationOtpStatus.textContent = '';
      registerForm.hidden = true;
      document.getElementById('registerLinks').hidden = true;
      registrationOtpPanel.hidden = false;
      registrationOtpCode.focus();
      startRegistrationResendCountdown(res.retryAfterSeconds);
    } catch (err) {
      showToast(err.message || 'Could not request a verification code.', 'error');
    } finally {
      if (submitButton?.isConnected) submitButton.disabled = false;
    }
  });

  registrationOtpForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!registrationOtpCode.reportValidity()) return;
    const verifyButton = registrationOtpForm.querySelector('button[type="submit"]');
    if (verifyButton) verifyButton.disabled = true;
    registrationOtpStatus.textContent = 'Verifying your email…';
    try {
      const res = await apiRequest('/api/auth/register/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ email: registrationEmail, code: registrationOtpCode.value.trim() })
      });
      finishRegistration(res);
    } catch (err) {
      registrationOtpStatus.textContent = err.message || 'Could not verify this code. Check it and try again.';
    } finally {
      if (verifyButton?.isConnected) verifyButton.disabled = false;
    }
  });

  registrationOtpResend?.addEventListener('click', async () => {
    if (registrationOtpResend.disabled || !registrationEmail) return;
    registrationOtpResend.disabled = true;
    registrationOtpStatus.textContent = 'Requesting another verification code…';
    try {
      const res = await apiRequest('/api/auth/register/otp/resend', {
        method: 'POST',
        body: JSON.stringify({ email: registrationEmail })
      });
      registrationOtpStatus.textContent = res.message;
      registrationOtpCode.value = '';
      registrationOtpCode.focus();
      startRegistrationResendCountdown(60);
    } catch (err) {
      registrationOtpStatus.textContent = err.message || 'Could not request another code.';
      registrationOtpResend.disabled = false;
      registrationOtpResend.textContent = 'Resend code';
    }
  });

  document.getElementById('registrationOtpBack')?.addEventListener('click', () => {
    if (registrationResendTimer) clearTimeout(registrationResendTimer);
    registrationOtpPanel.hidden = true;
    registerForm.hidden = false;
    document.getElementById('registerLinks').hidden = false;
    registrationOtpCode.value = '';
    registrationOtpStatus.textContent = '';
    document.getElementById('regEmail')?.focus();
  });
}

// ============================================================
// ADMIN SHELL — separate sidebar layout for officers
// ============================================================
function mountAdminShell(active) {
  const app = document.getElementById('app');
  if (!app || app.querySelector('.admin-shell')) return;
  document.body.classList.add('admin-mode');
  const u = state.user || {};
  const initials = (u.name || 'OF').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  const item = (key, href, icon, label) =>
    `<a href="${href}" data-link class="admin-nav-item ${active === key ? 'active' : ''}"><span class="admin-nav-ico">${icon}</span><span>${label}</span></a>`;
  const titles = { dashboard: 'Dashboard', complaints: 'Complaints Queue', analytics: 'Analytics', map: 'Live Map', notifications: 'Notifications', profile: 'Profile & Settings' };

  // Move (not re-parse) the page nodes so event listeners and Leaflet maps survive
  const frag = document.createDocumentFragment();
  while (app.firstChild) frag.appendChild(app.firstChild);

  app.innerHTML = `
    <div class="admin-shell">
      <aside class="admin-sidebar">
        <a class="admin-brand" href="/admin" data-link>
          <span class="brand-mark">IS</span>
          <div><strong>InfraSetu</strong><small>Officer Console</small></div>
        </a>
        <nav class="admin-nav">
          <div class="admin-nav-label">Workspace</div>
          ${item('dashboard', '/admin', '📊', 'Dashboard')}
          ${item('complaints', '/admin/complaints', '🗂️', 'Complaints')}
          ${item('analytics', '/admin/analytics', '📈', 'Analytics')}
          ${item('map', '/admin/map', '🗺️', 'Live Map')}
          <div class="admin-nav-label">Account</div>
          ${item('notifications', '/notifications', '🔔', 'Notifications')}
          ${item('profile', '/profile', '👤', 'Profile & Settings')}
        </nav>
        <div class="admin-side-foot">
          <button type="button" class="admin-nav-item" id="adminThemeBtn"><span class="admin-nav-ico">🌓</span><span>Switch theme</span></button>
          <div class="admin-user">
            <span class="user-avatar-sm">${escapeHtml(initials)}</span>
            <div class="admin-user-text">
              <strong>${escapeHtml(u.name || 'Officer')}</strong>
              <small>${escapeHtml(u.department || 'Municipal Corporation')}</small>
            </div>
          </div>
          <button type="button" class="admin-signout" id="adminSignOutBtn">🚪 Sign out</button>
        </div>
      </aside>
      <section class="admin-main">
        <div class="admin-topstrip">
          <div class="admin-crumbs">Officer Console <span>/</span> <b>${titles[active] || ''}</b></div>
          <div class="admin-clock">${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
        </div>
        <div class="admin-main-body"></div>
      </section>
    </div>`;

  app.querySelector('.admin-main-body').appendChild(frag);
  document.getElementById('adminThemeBtn')?.addEventListener('click', () => document.getElementById('themeToggleBtn')?.click());
  document.getElementById('adminSignOutBtn')?.addEventListener('click', () => logout());

  // Let Leaflet maps re-measure their container after the layout change
  [0, 250, 700].forEach(ms => setTimeout(() => window.dispatchEvent(new Event('resize')), ms));
}

// ============================================================
// PAGE: ADMIN DASHBOARD (/admin)
// ============================================================
async function renderAdminDashboardPage() {
  const app = document.getElementById('app');

  if (!state.user || state.user.role !== 'admin') {
    app.innerHTML = `
      <div class="container narrow" style="padding: 24px 0 60px;">
        ${renderBackBar('/')}
        <div class="card" style="padding: 40px; margin-top: 16px; text-align: center;">
          <div style="font-size: 36px; margin-bottom: 10px;">🔒</div>
          <h2>Municipal Staff Authorization Required</h2>
          <p style="color: var(--ink-500); margin-bottom: 20px;">You must sign in as an authorized Municipal Officer or Administrator to access the administrative console.</p>
          <button class="btn btn-primary" onclick="navigate('/login')">Sign In with Admin Credentials</button>
        </div>
      </div>
    `;
    return;
  }

  app.innerHTML = `
    <div class="container">
      ${renderBackBar('/admin')}
      <div class="page-header" style="display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 14px;">
        <div>
          <span class="eyebrow">MCC MUNICIPAL ADMINISTRATION</span>
          <h1 class="page-title">Executive Admin Console</h1>
          <p class="page-subtitle">Welcome, <b>${escapeHtml(state.user.name)}</b> (${escapeHtml(state.user.department || 'Municipal Corporation')})</p>
        </div>
        <div style="display: flex; gap: 10px;">
          <a class="btn btn-ghost" href="/admin/complaints" data-link>Manage Complaints Console →</a>
          <a class="btn btn-outline" href="/admin/analytics" data-link>Detailed Analytics</a>
        </div>
      </div>

      <!-- KPI Metrics -->
      <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 24px;">
        <div class="stat-card">
          <div class="stat-icon" style="background: #eef2ff; color: #4338ca;">📊</div>
          <div class="stat-info">
            <small>Total Received</small>
            <strong id="adminStatTotal">--</strong>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: #fef3e6; color: #c47a2e;">⏳</div>
          <div class="stat-info">
            <small>Pending Verification</small>
            <strong id="adminStatPending">--</strong>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: var(--brand-50); color: var(--brand-700);">🛠️</div>
          <div class="stat-info">
            <small>In Active Progress</small>
            <strong id="adminStatProgress">--</strong>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: #ecfdf5; color: #059669;">✅</div>
          <div class="stat-info">
            <small>Resolved Cases</small>
            <strong id="adminStatResolved">--</strong>
          </div>
        </div>
      </div>

      <!-- Secondary Row -->
      <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 32px;">
        <div class="stat-card">
          <div class="stat-icon" style="background: #fee2e2; color: #991b1b;">🚨</div>
          <div class="stat-info">
            <small>Critical Priority</small>
            <strong id="adminStatCritical" style="color: #991b1b;">--</strong>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: #f0fdf4; color: #166534;">📈</div>
          <div class="stat-info">
            <small>Resolution Rate</small>
            <strong id="adminStatRate">--%</strong>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: #fefce8; color: #854d0e;">⏱️</div>
          <div class="stat-info">
            <small>Avg Resolution Time</small>
            <strong id="adminStatAvgHours">-- hrs</strong>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: #fff1e7; color: #b45309;">⌛</div>
          <div class="stat-info">
            <small>Overdue Reports</small>
            <strong id="adminStatOverdue">--</strong>
          </div>
        </div>
      </div>

      <!-- Quick Action Table: Needs Attention -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">
        <h3 style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 18px; margin: 0;">Complaints Requiring Immediate Action</h3>
        <a href="/admin/complaints" data-link style="font-size: 12px; font-weight: 700; color: var(--brand-700);">View full management queue →</a>
      </div>

      <div id="adminActionQueueTable" class="admin-table-container">
        <div style="padding: 30px; text-align: center; color: var(--ink-400);">Loading queue...</div>
      </div>
    </div>
  `;

  mountAdminShell('dashboard');

  try {
    const stats = await fetchSummaryStats();
    document.getElementById('adminStatTotal').textContent = stats.total;
    document.getElementById('adminStatPending').textContent = stats.pending;
    document.getElementById('adminStatProgress').textContent = stats.inProgress + stats.assigned;
    document.getElementById('adminStatResolved').textContent = stats.resolved;
    document.getElementById('adminStatCritical').textContent = stats.critical;
    document.getElementById('adminStatRate').textContent = `${stats.resolutionRate}%`;
    document.getElementById('adminStatAvgHours').textContent = `${stats.avgResolutionHours} hrs`;
    document.getElementById('adminStatOverdue').textContent = stats.overdue;

    const pendingList = await fetchComplaints({ status: 'Submitted,Verified,Assigned,In Progress' });
    const tableContainer = document.getElementById('adminActionQueueTable');
    if (pendingList.length === 0) {
      tableContainer.innerHTML = '<div style="padding: 30px; text-align: center; color: var(--ink-500);">All complaints are resolved! No pending action items.</div>';
    } else {
      tableContainer.innerHTML = `
        <table class="admin-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Category & Title</th>
              <th>Area</th>
              <th>Priority</th>
              <th>Status</th>
              <th>Department</th>
              <th>Reported</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${pendingList.slice(0, 6).map(c => `
              <tr>
                <td class="col-id"><span class="ref-id">${escapeHtml(c.id)}</span></td>
                <td class="col-title">
                  <div class="cell-title" title="${escapeHtml(c.title)}">${escapeHtml(c.title)}${flagBadgeHtml(c)}</div>
                  <small class="cell-sub">${escapeHtml(c.category)}</small>
                </td>
                <td>${escapeHtml(c.area)}</td>
                <td><span class="priority-badge priority-${(c.priority || 'medium').toLowerCase()}">${escapeHtml(c.priority)}</span></td>
                <td><span class="status-badge ${getStatusBadgeClass(c.status)}">${escapeHtml(c.status)}</span></td>
                <td class="col-dept"><div class="cell-dept">${escapeHtml(c.department)}</div></td>
                <td class="nowrap">${formatDate(c.createdAt)}</td>
                <td>
                  <button type="button" class="btn btn-primary btn-sm" onclick="openAdminManageModal('${escapeHtml(c.id)}')">Manage →</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    }
  } catch (err) {
    console.error(err);
  }
}

// ============================================================
// PAGE: ADMIN MANAGE COMPLAINTS (/admin/complaints)
// ============================================================
async function renderAdminComplaintsPage() {
  const app = document.getElementById('app');

  if (!state.user || state.user.role !== 'admin') {
    navigate('/login');
    return;
  }

  app.innerHTML = `
    <div class="container">
      ${renderBackBar('/admin')}
      <div class="page-header" style="display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 14px;">
        <div>
          <span class="eyebrow">MUNICIPAL DESK</span>
          <h1 class="page-title">Manage Complaints Queue</h1>
          <p class="page-subtitle">Verify, assign officers, update statuses, add progress notes, and certify resolution evidence.</p>
        </div>
      </div>

      <!-- Filters Bar -->
      <div class="filter-bar">
        <input id="adminFilterSearch" class="form-input" style="flex: 1; min-width: 220px;" placeholder="Search by ID, keyword, citizen...">

        <select id="adminFilterStatus" class="form-select">
          <option value="all">All Statuses</option>
          <option value="Submitted">Submitted (Needs Verification)</option>
          <option value="Verified">Verified</option>
          <option value="Assigned">Assigned</option>
          <option value="In Progress">In Progress</option>
          <option value="Resolved">Resolved</option>
          <option value="Rejected">Rejected</option>
        </select>

        <select id="adminFilterPriority" class="form-select">
          <option value="all">All Priorities</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>

        <select id="adminFilterDept" class="form-select">
          <option value="all">All Departments</option>
          <option value="PWD (Roads & Infrastructure)">PWD (Roads)</option>
          <option value="Health & Sanitation Section">Health & Sanitation</option>
          <option value="Mangaluru City Water Supply Board">Water Supply Board</option>
          <option value="Engineering Section (Drainage & Sewage)">Drainage Section</option>
          <option value="MESCOM (Electrical Division)">MESCOM Electrical</option>
          <option value="Mangaluru City Traffic Police">Traffic Police</option>
        </select>

        <button id="adminApplyFiltersBtn" class="btn btn-primary btn-sm">Filter</button>
      </div>

      <!-- Complaints Queue Table -->
      <div id="adminFullTableContainer" class="admin-table-container">
        <div style="padding: 40px; text-align: center; color: var(--ink-400);">Loading complaints queue...</div>
      </div>
    </div>
  `;

  mountAdminShell('complaints');

  // ---- Queue state ----
  const PRIORITY_RANK = { Critical: 4, High: 3, Medium: 2, Low: 1 };
  const STATUS_RANK = { Submitted: 1, Verified: 2, Assigned: 3, 'In Progress': 4, Reopened: 5, Resolved: 6, Rejected: 7 };
  let currentList = [];
  let sortKey = 'createdAt';
  let sortDir = 'desc';

  const sortValue = (c, key) => {
    if (key === 'priority') return PRIORITY_RANK[c.priority] || 0;
    if (key === 'status') return STATUS_RANK[c.status] || 0;
    if (key === 'createdAt') return new Date(c.createdAt || 0).getTime();
    return String(c[key] || '').toLowerCase();
  };

  const sortArrow = (key) => sortKey === key ? (sortDir === 'asc' ? ' ▲' : ' ▼') : '';

  const renderQueue = () => {
    const container = document.getElementById('adminFullTableContainer');
    if (!container) return;

    if (currentList.length === 0) {
      container.innerHTML = `
        <div class="admin-empty">
          <div class="admin-empty-icon">📭</div>
          <strong>No complaints found</strong>
          <span>Try clearing the filters or searching with a different keyword.</span>
        </div>`;
      return;
    }

    const list = [...currentList].sort((a, b) => {
      const av = sortValue(a, sortKey), bv = sortValue(b, sortKey);
      if (av < bv) return sortDir === 'asc' ? -1 : 1;
      if (av > bv) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });

    const count = (...names) => currentList.filter(c => names.includes(c.status)).length;
    const th = (label, key) => key
      ? `<th class="sortable" data-sort="${key}">${label}${sortArrow(key)}</th>`
      : `<th>${label}</th>`;

    container.innerHTML = `
      <div class="admin-summary">
        <div class="admin-chip"><strong>${currentList.length}</strong><span>Total</span></div>
        <div class="admin-chip chip-submitted"><strong>${count('Submitted', 'Reopened')}</strong><span>New</span></div>
        <div class="admin-chip chip-progress"><strong>${count('Verified', 'Assigned', 'In Progress')}</strong><span>In action</span></div>
        <div class="admin-chip chip-resolved"><strong>${count('Resolved')}</strong><span>Resolved</span></div>
        <div class="admin-chip chip-rejected"><strong>${count('Rejected')}</strong><span>Rejected</span></div>
      </div>
      <div class="admin-table-scroll">
        <table class="admin-table">
          <thead>
            <tr>
              ${th('Reference ID', 'id')}
              ${th('Title & Category', 'title')}
              ${th('Location', 'area')}
              ${th('Priority', 'priority')}
              ${th('Status', 'status')}
              ${th('Department & Officer')}
              ${th('Reported By')}
              ${th('Date', 'createdAt')}
              ${th('Actions')}
            </tr>
          </thead>
          <tbody>
            ${list.map(c => {
              const id = escapeHtml(c.id);
              const prio = escapeHtml(c.priority || 'Medium');
              return `
              <tr>
                <td class="col-id"><span class="ref-id">${id}</span></td>
                <td class="col-title">
                  <div class="cell-title" title="${escapeHtml(c.title)}">${escapeHtml(c.title)}${flagBadgeHtml(c)}</div>
                  <small class="cell-sub">${escapeHtml(c.category)}</small>
                </td>
                <td class="col-loc">
                  <div>${escapeHtml(c.area)}</div>
                  <small class="cell-sub">${escapeHtml(c.landmark || '')}</small>
                </td>
                <td><span class="priority-badge priority-${prio.toLowerCase()}">${prio}</span></td>
                <td><span class="status-badge ${getStatusBadgeClass(c.status)}">${escapeHtml(c.status)}</span></td>
                <td class="col-dept">
                  <div class="cell-dept">${escapeHtml(c.department)}</div>
                  <small class="cell-sub ${c.officer ? '' : 'is-unassigned'}">${escapeHtml(c.officer || 'Unassigned')}</small>
                </td>
                <td class="col-reporter">
                  <div>${c.anonymous ? '🕶️ Anonymous Citizen' : escapeHtml(c.reporterName || c.name || 'Anonymous')}</div>
                  <small class="cell-sub nowrap">${c.anonymous ? '' : escapeHtml(c.reporterPhone || c.phone || '')}</small>
                </td>
                <td class="nowrap">${formatDate(c.createdAt)}</td>
                <td>
                  <div class="row-actions">
                    <button type="button" class="btn btn-primary btn-sm" data-manage="${id}">Manage</button>
                    <a class="btn btn-ghost btn-sm" href="/track?id=${encodeURIComponent(c.id)}" data-link>View</a>
                  </div>
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  };

  const loadQueue = async () => {
    const s = document.getElementById('adminFilterSearch')?.value.trim();
    const st = document.getElementById('adminFilterStatus')?.value;
    const pr = document.getElementById('adminFilterPriority')?.value;
    const dept = document.getElementById('adminFilterDept')?.value;

    const q = {};
    if (s) q.search = s;
    if (st && st !== 'all') q.status = st;
    if (pr && pr !== 'all') q.priority = pr;
    if (dept && dept !== 'all') q.department = dept;

    const container = document.getElementById('adminFullTableContainer');
    try {
      currentList = await fetchComplaints(q);
    } catch (err) {
      console.error('Failed to load complaints queue:', err);
      if (container) container.innerHTML = '<div class="admin-empty"><div class="admin-empty-icon">⚠️</div><strong>Could not load complaints</strong><span>Please refresh and try again.</span></div>';
      return;
    }
    renderQueue();
  };

  loadQueue();

  // Delegated clicks: Manage buttons + sortable headers
  document.getElementById('adminFullTableContainer')?.addEventListener('click', (e) => {
    const manageBtn = e.target.closest('[data-manage]');
    if (manageBtn) {
      window.openAdminManageModal(manageBtn.dataset.manage);
      return;
    }
    const sortTh = e.target.closest('th[data-sort]');
    if (sortTh) {
      const key = sortTh.dataset.sort;
      if (sortKey === key) sortDir = sortDir === 'asc' ? 'desc' : 'asc';
      else { sortKey = key; sortDir = key === 'createdAt' || key === 'priority' ? 'desc' : 'asc'; }
      renderQueue();
    }
  });

  document.getElementById('adminApplyFiltersBtn')?.addEventListener('click', loadQueue);
  document.getElementById('adminFilterStatus')?.addEventListener('change', loadQueue);
  document.getElementById('adminFilterPriority')?.addEventListener('change', loadQueue);
  document.getElementById('adminFilterDept')?.addEventListener('change', loadQueue);
  let searchTimer;
  document.getElementById('adminFilterSearch')?.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadQueue, 350);
  });
  document.getElementById('adminFilterSearch')?.addEventListener('keyup', (e) => {
    if (e.key === 'Enter') { clearTimeout(searchTimer); loadQueue(); }
  });
}

// ============================================================
// ADMIN MANAGE MODAL HANDLER
// ============================================================
window.openAdminManageModal = async (complaintId) => {
  try {
    const c = await fetchComplaint(complaintId);
    if (!c) return showToast('Complaint not found', 'error');

    // Null-safe helpers so one missing element can never break the whole modal
    const setText = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = value;
    };
    const setValue = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.value = value;
    };

    setValue('modalComplaintId', c.id);
    setText('modalComplaintRef', c.id);
    // Title lives in #adminModalTitle (old code targeted a non-existent #modalComplaintTitle)
    setText('adminModalTitle', c.title ? `Manage: ${c.title}` : 'Update Complaint');
    setText('modalComplaintCategory', c.category || '');
    setText('modalComplaintArea', `📍 ${c.area || ''}${c.landmark ? ' · ' + c.landmark : ''}`);

    const statusBadge = document.getElementById('modalCurrentStatusBadge');
    if (statusBadge) {
      statusBadge.textContent = c.status;
      statusBadge.className = `status-badge ${getStatusBadgeClass(c.status)}`;
    }

    setValue('modalStatusSelect', c.status);
    setValue('modalPrioritySelect', c.priority || 'Medium');
    setValue('modalOfficerInput', c.officer || '');
    setValue('modalRemarksTextarea', '');
    setValue('modalEvidenceFileInput', '');

    // Populate department options (tolerate a plain array or { departments: [] })
    const deptData = await fetchDepartments();
    const depts = Array.isArray(deptData) ? deptData : (deptData?.departments || []);
    const deptSelect = document.getElementById('modalDeptSelect');
    if (deptSelect) {
      const names = depts.map(d => d.name);
      if (c.department && !names.includes(c.department)) names.unshift(c.department);
      deptSelect.innerHTML = names.map(n => `
        <option value="${escapeHtml(n)}" ${c.department === n ? 'selected' : ''}>${escapeHtml(n)}</option>
      `).join('');
    }

    // Toggle resolution evidence block. Using .onchange (not addEventListener)
    // so reopening the modal doesn't stack duplicate listeners.
    const resBlock = document.getElementById('modalResolutionEvidenceBlock');
    const statusSelect = document.getElementById('modalStatusSelect');
    if (resBlock && statusSelect) {
      resBlock.style.display = c.status === 'Resolved' ? 'block' : 'none';
      statusSelect.onchange = (e) => {
        resBlock.style.display = e.target.value === 'Resolved' ? 'block' : 'none';
      };
    }

    document.getElementById('adminModal')?.classList.add('open');
  } catch (err) {
    console.error('openAdminManageModal failed:', err);
    showToast(`Failed to open management modal${err?.message ? ': ' + err.message : ''}`, 'error');
  }
};

document.getElementById('closeAdminModalBtn')?.addEventListener('click', () => {
  document.getElementById('adminModal')?.classList.remove('open');
});
document.getElementById('cancelAdminModalBtn')?.addEventListener('click', () => {
  document.getElementById('adminModal')?.classList.remove('open');
});
document.getElementById('adminModal')?.addEventListener('click', (e) => {
  if (e.target.id === 'adminModal') e.target.classList.remove('open');
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') document.getElementById('adminModal')?.classList.remove('open');
});

document.getElementById('adminManageForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('modalComplaintId')?.value;
  const status = document.getElementById('modalStatusSelect')?.value;
  const priority = document.getElementById('modalPrioritySelect')?.value;
  const department = document.getElementById('modalDeptSelect')?.value;
  const officer = document.getElementById('modalOfficerInput')?.value.trim();
  const remarks = document.getElementById('modalRemarksTextarea')?.value.trim();
  const evidenceFile = document.getElementById('modalEvidenceFileInput')?.files?.[0];

  const saveBtn = document.getElementById('saveAdminModalBtn');
  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving changes...';

  try {
    let evidencePhotoUrl = null;
    if (evidenceFile) {
      const formData = new FormData();
      formData.append('files', evidenceFile);
      const uploadRes = await apiRequest(`/api/complaints/${id}/upload`, {
        method: 'POST',
        body: formData
      });
      if (uploadRes.urls && uploadRes.urls[0]) {
        evidencePhotoUrl = uploadRes.urls[0];
      }
    }

    const payload = {
      status,
      priority,
      department,
      officer,
      remarks,
      evidencePhoto: evidencePhotoUrl,
      adminName: state.user ? state.user.name : 'Municipal Authority'
    };

    await apiRequest(`/api/complaints/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });

    showToast(`Complaint ${id} status updated to ${status}!`, 'success');
    document.getElementById('adminModal')?.classList.remove('open');

    // Refresh current view if admin queue
    if (state.currentRoute.startsWith('/admin/complaints')) {
      renderAdminComplaintsPage();
    } else if (state.currentRoute.startsWith('/admin')) {
      renderAdminDashboardPage();
    } else if (state.currentRoute.startsWith('/track')) {
      renderTrackPage(id);
    }
  } catch (err) {
    showToast(err.message || 'Failed to update complaint status', 'error');
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save & Notify Citizen →';
  }
});

// ============================================================
// PAGE: ADMIN ANALYTICS (/admin/analytics)
// ============================================================
async function renderAdminAnalyticsPage() {
  const app = document.getElementById('app');

  if (!state.user || state.user.role !== 'admin') {
    navigate('/login');
    return;
  }

  app.innerHTML = `
    <div class="container">
      ${renderBackBar('/admin')}
      <div class="page-header" style="display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 14px;">
        <div>
          <span class="eyebrow">DATA INTELLIGENCE</span>
          <h1 class="page-title">Municipal Analytics & Insights</h1>
          <p class="page-subtitle">Civic problem density, department efficiency, and SLA compliance metrics.</p>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 30px;">
        <!-- Category Distribution -->
        <div class="card">
          <h3 style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 16px; margin: 0 0 16px;">Reports by Civic Category</h3>
          <div id="analyticsCategoryBars">Loading...</div>
        </div>

        <!-- Area Breakdown -->
        <div class="card">
          <h3 style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 16px; margin: 0 0 16px;">Reports by Mangaluru Area</h3>
          <div id="analyticsAreaBars">Loading...</div>
        </div>
      </div>

      <!-- Department Workload & Resolution Table -->
      <div class="card" style="margin-bottom: 40px;">
        <h3 style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 16px; margin: 0 0 16px;">Department Workload & Performance</h3>
        <div id="analyticsDeptTable">Loading...</div>
      </div>
    </div>
  `;

  mountAdminShell('analytics');

  try {
    const data = await fetchAnalytics();

    // Render Category Distribution Bars
    const catContainer = document.getElementById('analyticsCategoryBars');
    const totalCat = Object.values(data.categoryCounts).reduce((a, b) => a + b, 0) || 1;
    catContainer.innerHTML = Object.entries(data.categoryCounts).map(([cat, count]) => {
      const pct = Math.round((count / totalCat) * 100);
      const conf = getCategoryConfig(cat);
      return `
        <div style="margin-bottom: 12px;">
          <div style="display: flex; justify-content: space-between; font-size: 12px; font-weight: 700; margin-bottom: 4px;">
            <span>${conf.emoji} ${cat}</span>
            <span><b>${count}</b> (${pct}%)</span>
          </div>
          <div style="height: 8px; background: var(--ink-100); border-radius: 4px; overflow: hidden;">
            <div style="width: ${pct}%; height: 100%; background: ${conf.color}; border-radius: 4px;"></div>
          </div>
        </div>
      `;
    }).join('');

    // Render Area Bars
    const areaContainer = document.getElementById('analyticsAreaBars');
    const totalArea = Object.values(data.areaCounts).reduce((a, b) => a + b, 0) || 1;
    areaContainer.innerHTML = Object.entries(data.areaCounts).map(([area, count]) => {
      const pct = Math.round((count / totalArea) * 100);
      return `
        <div style="margin-bottom: 12px;">
          <div style="display: flex; justify-content: space-between; font-size: 12px; font-weight: 700; margin-bottom: 4px;">
            <span>📍 ${area}</span>
            <span><b>${count}</b> (${pct}%)</span>
          </div>
          <div style="height: 8px; background: var(--ink-100); border-radius: 4px; overflow: hidden;">
            <div style="width: ${pct}%; height: 100%; background: var(--brand-600); border-radius: 4px;"></div>
          </div>
        </div>
      `;
    }).join('');

    // Render Department Table
    const deptContainer = document.getElementById('analyticsDeptTable');
    deptContainer.innerHTML = `
      <table class="admin-table">
        <thead>
          <tr>
            <th>Department</th>
            <th>Total Received</th>
            <th>Pending</th>
            <th>In Progress</th>
            <th>Resolved</th>
            <th>Resolution Rate</th>
          </tr>
        </thead>
        <tbody>
          ${Object.entries(data.deptStats).map(([dName, dStat]) => {
            const rate = dStat.total > 0 ? Math.round((dStat.resolved / dStat.total) * 100) : 0;
            return `
              <tr>
                <td><b>${dName}</b></td>
                <td>${dStat.total}</td>
                <td><span class="status-badge submitted">${dStat.pending}</span></td>
                <td><span class="status-badge progress">${dStat.inProgress}</span></td>
                <td><span class="status-badge resolved">${dStat.resolved}</span></td>
                <td>
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <div style="width: 80px; height: 6px; background: var(--ink-100); border-radius: 3px; overflow: hidden;">
                      <div style="width: ${rate}%; height: 100%; background: var(--brand-500);"></div>
                    </div>
                    <b>${rate}%</b>
                  </div>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `;
  } catch (err) {
    console.error(err);
  }
}

// ============================================================
// PAGE: 404 NOT FOUND
// ============================================================
function render404Page() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="container narrow" style="padding: 24px 0 80px;">
      ${renderBackBar('/')}
      <div style="padding: 40px 0 0; text-align: center;">
        <div style="font-size: 64px; margin-bottom: 12px;">🗺️</div>
        <h1 style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 36px; font-weight: 800; margin: 0 0 10px;">Page Not Found</h1>
        <p style="color: var(--ink-500); font-size: 16px; max-width: 440px; margin: 0 auto 28px;">
          The requested civic portal link does not exist or may have been moved.
        </p>
        <div style="display: flex; justify-content: center; gap: 12px;">
          <a class="btn btn-primary" href="/" data-link>Return to Home</a>
          <a class="btn btn-ghost" href="/track" data-link>Track a Complaint</a>
        </div>
      </div>
    </div>
  `;
}

// ============================================================
// UTILITIES: Lightbox, Theme, Time Format
// ============================================================
window.openLightbox = (src, caption = '') => {
  const modal = document.getElementById('lightboxModal');
  const img = document.getElementById('lightboxImg');
  const cap = document.getElementById('lightboxCaption');
  if (modal && img) {
    img.src = src;
    if (cap) cap.textContent = caption;
    modal.classList.add('open');
  }
};

document.getElementById('closeLightboxBtn')?.addEventListener('click', () => {
  document.getElementById('lightboxModal')?.classList.remove('open');
});
document.getElementById('lightboxModal')?.addEventListener('click', (e) => {
  if (e.target.id === 'lightboxModal') {
    document.getElementById('lightboxModal')?.classList.remove('open');
  }
});

function initThemeToggle() {
  const saved = localStorage.getItem('Dhwani_theme');
  const isDark = saved === 'dark';
  document.body.classList.toggle('dark', isDark);
  updateThemeIcon(isDark);

  document.getElementById('themeToggleBtn')?.addEventListener('click', () => {
    document.body.classList.toggle('dark');
    const nowDark = document.body.classList.contains('dark');
    localStorage.setItem('Dhwani_theme', nowDark ? 'dark' : 'light');
    updateThemeIcon(nowDark);
  });
}

function updateThemeIcon(isDark) {
  const icon = document.getElementById('themeToggleIcon');
  if (icon) icon.textContent = isDark ? '☀' : '☾';
}

function initHeaderScroll() {
  const topbar = document.getElementById('mainTopbar');
  if (topbar) {
    window.addEventListener('scroll', () => {
      topbar.classList.toggle('scrolled', window.scrollY > 8);
    }, { passive: true });
  }

  // Hamburger drawer
  document.getElementById('hamburgerBtn')?.addEventListener('click', () => {
    document.getElementById('mobileDrawerOverlay')?.classList.add('open');
  });
  document.getElementById('closeDrawerBtn')?.addEventListener('click', () => {
    document.getElementById('mobileDrawerOverlay')?.classList.remove('open');
  });
  document.getElementById('mobileDrawerOverlay')?.addEventListener('click', (e) => {
    if (e.target.id === 'mobileDrawerOverlay') {
      document.getElementById('mobileDrawerOverlay')?.classList.remove('open');
    }
  });

  // Bell dropdown toggle
  document.getElementById('notifBellBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    document.getElementById('notifDropdown')?.classList.toggle('show');
  });

  document.getElementById('markAllReadBtn')?.addEventListener('click', async () => {
    try {
      await apiRequest('/api/notifications/read-all', { method: 'PATCH' });
      showToast('Notifications marked as read', 'success');
      loadNotifications();
    } catch (e) {}
  });
}

window.copyText = (text) => {
  navigator.clipboard?.writeText(text).then(() => {
    showToast(`Copied ${text}`, 'success');
  });
};

function getStatusBadgeClass(status) {
  return {
    'Submitted':   'submitted',
    'Verified':    'verified',
    'Assigned':    'assigned',
    'In Progress': 'progress',
    'Resolved':    'resolved',
    'Rejected':    'rejected',
    'Reopened':    'reopened'
  }[status] || 'submitted';
}

function formatDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  } catch (e) {
    return iso;
  }
}

function formatDateTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (e) {
    return iso;
  }
}

function timeAgo(iso) {
  if (!iso) return '';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(iso);
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ============================================================
// APPLICATION ENTRY POINT
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
  loadWardBoundaries();
  initThemeToggle();
  initHeaderScroll();
  await initAuth();

  // Keep vote totals current across phones without requiring a page refresh.
  setInterval(refreshVisibleVoteCounts, 5000);

  // Initial Route Dispatch
  if (!window.history.state || typeof window.history.state.idx !== 'number') {
    window.history.replaceState({ idx: 0 }, '', window.location.pathname + window.location.search);
  } else {
    state.navIdx = window.history.state.idx;
  }
  navigate(window.location.pathname + window.location.search, false);
});

/* HAIIL Nutrition Lab — local meal plan & food detail tester */

const viewEl = document.getElementById('view');
const modalRoot = document.getElementById('modal-root');
const toastRoot = document.getElementById('toast-root');

const state = {
  overview: null,
  userDetail: null,
  foodsPayload: null,
  platesPayload: null,
  selectedDay: 0,
  showAllDays: false,
  foodFilters: { search: '', role: 'all', missingOnly: false },
  plateFilters: { search: '', missingOnly: false },
  modalFoodId: null,
  imageChanged: false,
  route: { name: 'loading' },
};

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MACRO_ROWS = [
  ['Calories', 'calories_kcal', 'kcal', 0],
  ['Protein', 'protein_g', 'g', 1],
  ['Carbohydrates', 'carbs_g', 'g', 1],
  ['Fat', 'fat_g', 'g', 1],
  ['Fiber', 'fiber_g', 'g', 1],
  ['Sugar', 'sugar_g', 'g', 1],
  ['Saturated fat', 'saturated_fat_g', 'g', 1],
  ['Trans fat', 'trans_fat_g', 'g', 1],
  ['Cholesterol', 'cholesterol_mg', 'mg', 1],
];

const MICRO_ROWS = [
  ['Sodium', 'sodium_mg', 'mg', 1],
  ['Potassium', 'potassium_mg', 'mg', 1],
  ['Calcium', 'calcium_mg', 'mg', 1],
  ['Iron', 'iron_mg', 'mg', 1],
  ['Magnesium', 'magnesium_mg', 'mg', 1],
  ['Zinc', 'zinc_mg', 'mg', 1],
  ['Phosphorus', 'phosphorus_mg', 'mg', 1],
  ['Vitamin A', 'vitamin_a_mcg', 'mcg', 1],
  ['Vitamin C', 'vitamin_c_mg', 'mg', 1],
  ['Vitamin D', 'vitamin_d_iu', 'IU', 1],
  ['Vitamin B12', 'vitamin_b12_mcg', 'mcg', 2],
  ['Folate', 'folate_mcg', 'mcg', 1],
];

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function num(value, digits = 1) {
  if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) {
    return '—';
  }
  return Number(value).toFixed(digits);
}

function int(value) {
  if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) {
    return '—';
  }
  return Math.round(Number(value)).toLocaleString('en-US');
}

function humanize(value) {
  const text = String(value ?? '').replace(/[_-]+/g, ' ').trim();
  if (!text) return '—';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function money(value, digits = 2) {
  if (value === null || value === undefined || value === '' || Number.isNaN(Number(value))) {
    return '—';
  }
  return `${Number(value).toFixed(digits)} ETB`;
}

function moneyRange(min, max, digits = 2) {
  const hasMin = min !== null && min !== undefined && Number.isFinite(Number(min));
  const hasMax = max !== null && max !== undefined && Number.isFinite(Number(max));
  if (!hasMin && !hasMax) return 'Price not recorded';
  if (hasMin && hasMax) {
    const a = Number(min);
    const b = Number(max);
    if (Math.abs(a - b) < 0.005) return `${a.toFixed(digits)} ETB`;
    return `${Math.min(a, b).toFixed(digits)}–${Math.max(a, b).toFixed(digits)} ETB`;
  }
  return hasMin ? `from ${Number(min).toFixed(digits)} ETB` : `up to ${Number(max).toFixed(digits)} ETB`;
}

function dateObj(dateKey) {
  return new Date(`${String(dateKey).slice(0, 10)}T00:00:00.000Z`);
}

function formatDateLong(dateKey) {
  const d = dateObj(dateKey);
  return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function formatDateShort(dateKey) {
  const d = dateObj(dateKey);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCFullYear()}`;
}

function dayTabParts(dateKey) {
  const d = dateObj(dateKey);
  return {
    weekday: WEEKDAYS[d.getUTCDay()].slice(0, 3),
    day: d.getUTCDate(),
    month: MONTHS[d.getUTCMonth()].slice(0, 3),
  };
}

function budgetLabel(entity) {
  if (entity.dailyBudgetEtb && Number(entity.dailyBudgetEtb) > 0) {
    return `${Number(entity.dailyBudgetEtb).toFixed(0)} ETB/day`;
  }
  if (entity.dailyBudgetTier) return `${humanize(entity.dailyBudgetTier)} tier`;
  return 'No budget set';
}

function budgetStatusMeta(status) {
  const key = String(status || 'not_evaluated');
  const map = {
    within: { label: 'Within budget', cls: 'ok' },
    at_risk: { label: 'At risk', cls: 'warn' },
    over: { label: 'Over budget', cls: 'danger' },
    not_evaluated: { label: 'Budget not evaluated', cls: 'neutral' },
    cost_unknown: { label: 'Cost unknown', cls: 'warn' },
    good_fit: { label: 'Good fit', cls: 'ok' },
    needs_adjustment: { label: 'Needs adjustment', cls: 'warn' },
    off_target: { label: 'Off target', cls: 'danger' },
    insufficient_data: { label: 'Insufficient data', cls: 'neutral' },
    complete: { label: 'Nutrition complete', cls: 'ok' },
    partial: { label: 'Partial nutrition', cls: 'warn' },
    unknown: { label: 'Unknown', cls: 'neutral' },
  };
  return map[key] || { label: humanize(key), cls: 'neutral' };
}

function roleMeta(role) {
  if (role === 'main_prepared' || role === 'main') return { label: 'Main dish', cls: 'main' };
  if (role === 'simple_addon' || role === 'addon') return { label: 'Add-on', cls: 'addon' };
  if (role === 'drinkable' || role === 'drink') return { label: 'Drink', cls: 'info' };
  return { label: humanize(role || 'food'), cls: 'neutral' };
}

function initials(value) {
  return String(value || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

function placeholderHtml(message = 'No image yet', compact = false) {
  if (compact) {
    return `<div class="thumb-placeholder"><span class="thumb-icon">🍲</span>No image</div>`;
  }
  return `<div class="placeholder">
    <span class="placeholder-icon">🍲</span>
    <strong>${escapeHtml(message)}</strong>
    <span>Generate with GenAI and upload</span>
  </div>`;
}

function imageHtml(url, alt, compact = false) {
  if (url) {
    return `<img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}" loading="lazy" />`;
  }
  return placeholderHtml(compact ? undefined : 'Image needed', compact);
}

function toast(message, isError = false) {
  const node = document.createElement('div');
  node.className = `toast${isError ? ' error' : ''}`;
  node.textContent = message;
  toastRoot.appendChild(node);
  window.setTimeout(() => {
    node.style.opacity = '0';
    node.style.transform = 'translateY(6px)';
    node.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
    window.setTimeout(() => node.remove(), 250);
  }, 3200);
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    cache: 'no-store',
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || `Request failed with status ${response.status}`);
  }
  return payload;
}

function setLoading(message = 'Loading…') {
  viewEl.innerHTML = `<div class="loading-state"><span class="spinner dark"></span> ${escapeHtml(message)}</div>`;
}

function renderError(error) {
  viewEl.innerHTML = `<div class="error-state">
    <strong>Could not load this page.</strong>
    <p>${escapeHtml(error instanceof Error ? error.message : String(error))}</p>
    <a class="btn primary" href="/" data-link>Back to demo users</a>
  </div>`;
}

function navigate(url, options = {}) {
  if (options.replace) history.replaceState({}, '', url);
  else history.pushState({}, '', url);
  renderRoute();
}

function parseRoute() {
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  if (pathname === '/') return { name: 'users' };
  if (pathname === '/foods') return { name: 'foods' };
  if (pathname === '/plates') return { name: 'plates' };
  if (pathname === '/missing-images') return { name: 'missing-images' };
  const foodMatch = pathname.match(/^\/foods\/([^/]+)$/);
  if (foodMatch) return { name: 'foods', foodId: decodeURIComponent(foodMatch[1]) };
  const userMatch = pathname.match(/^\/users\/([^/]+)$/);
  if (userMatch) return { name: 'user', id: decodeURIComponent(userMatch[1]) };
  return { name: 'not-found' };
}

function updateNav(routeName) {
  document.querySelectorAll('[data-nav]').forEach((link) => {
    const nav = link.getAttribute('data-nav');
    const active =
      (routeName === 'users' && nav === 'users') ||
      (routeName === 'user' && nav === 'users') ||
      (routeName === 'foods' && nav === 'foods') ||
      (routeName === 'plates' && nav === 'plates') ||
      (routeName === 'missing-images' && nav === 'missing-images');
    link.classList.toggle('active', active);
  });
}

function closeFoodModal() {
  state.modalFoodId = null;
  modalRoot.innerHTML = '';
  document.body.classList.remove('modal-open');
  if (state.route.name === 'foods' && state.route.foodId) {
    const shouldRefresh = state.imageChanged;
    state.imageChanged = false;
    navigate('/foods', { replace: true });
    if (!shouldRefresh) return;
    return;
  }
  if (state.imageChanged) {
    state.imageChanged = false;
    renderRoute();
  }
}

function renderRoute() {
  const route = parseRoute();
  state.route = route;
  updateNav(route.name);
  modalRoot.innerHTML = '';
  document.body.classList.remove('modal-open');
  window.scrollTo({ top: 0, behavior: 'instant' });

  if (route.name === 'users') renderUsersPage();
  else if (route.name === 'user') renderUserPage(route.id);
  else if (route.name === 'foods') renderFoodsPage(route.foodId || null);
  else if (route.name === 'plates') renderPlatesPage();
  else if (route.name === 'missing-images') renderMissingImagesPage();
  else {
    viewEl.innerHTML = `<div class="empty-state">
      <h2>Page not found</h2>
      <p>The page you requested does not exist.</p>
      <a class="btn primary" href="/" data-link>View demo users</a>
    </div>`;
  }
}

/* ---------------- Home / Demo users ---------------- */

async function renderUsersPage() {
  setLoading('Loading demo users and weekly plans…');
  try {
    const [overview, usersPayload] = await Promise.all([
      api('/api/overview'),
      api('/api/demo-users'),
    ]);
    state.overview = overview;
    const users = usersPayload.users || [];
    const expectedDays = users.length * 7;
    const planDays = users.reduce((sum, user) => sum + (user.plan?.days || 0), 0);
    const missingUsers = users.filter((user) => !user.plan?.days);

    const cards = users
      .map((user) => {
        const plan = user.plan || {};
        const budgetStatus = Object.entries(plan.budgetStatusCounts || {})
          .map(([key, count]) => `${budgetStatusMeta(key).label} ×${count}`)
          .join(' · ');
        const constraintTags = [
          ...(user.restrictions || []).map((item) => ({ label: item, cls: 'info' })),
          ...(user.allergies || []).map((item) => ({ label: `Allergy: ${item}`, cls: 'danger' })),
          ...(user.dislikedFoods || []).map((item) => ({ label: `Dislikes ${item}`, cls: 'neutral' })),
        ];
        const tagHtml = constraintTags.length
          ? constraintTags
              .slice(0, 4)
              .map((tag) => `<span class="tag ${tag.cls}">${escapeHtml(tag.label)}</span>`)
              .join('')
          : '<span class="tag neutral">No restrictions</span>';
        const extraCount = constraintTags.length > 4 ? `<span class="tag neutral">+${constraintTags.length - 4} more</span>` : '';
        return `<a class="user-card" href="/users/${encodeURIComponent(user.id)}" data-link>
          <div class="user-card-top">
            <span class="avatar" style="background:${escapeHtml(user.avatarColor || '#2f6b4f')}">${escapeHtml(user.initials || initials(user.name))}</span>
            <div>
              <div class="user-card-name">${escapeHtml(user.name)}</div>
              <div class="user-card-email">${escapeHtml(user.email)}</div>
            </div>
          </div>
          <div class="tag-row">
            <span class="tag">${escapeHtml(humanize(user.goal))}</span>
            <span class="tag">${escapeHtml(budgetLabel(user))}</span>
            <span class="tag">${escapeHtml(String(user.mealsPerDay || '3'))} meals/day</span>
            ${tagHtml}${extraCount}
          </div>
          <div class="user-card-stats">
            <div class="mini-stat">
              <strong>${int(plan.avgCalories)} <small>kcal</small></strong>
              <span>Avg / day</span>
            </div>
            <div class="mini-stat">
              <strong>${escapeHtml(moneyRange(plan.avgCostMin, plan.avgCostMax, 0))}</strong>
              <span>Avg cost / day</span>
            </div>
            <div class="mini-stat">
              <strong>${plan.distinctMains ?? 0} <small>mains</small></strong>
              <span>Per week</span>
            </div>
          </div>
          <div class="user-card-foot">
            <span>${plan.days ? `${plan.days} days planned · ${escapeHtml(plan.firstDate)} → ${escapeHtml(plan.lastDate)}` : 'No plan generated yet'}</span>
            <span class="link-arrow">Open plan →</span>
          </div>
          <div class="user-card-foot" style="margin-top:0">
            <span class="cost-note">${escapeHtml(budgetStatus || 'Budget not evaluated')}</span>
            <span class="cost-note">${plan.distinctAddons ?? 0} add-ons</span>
          </div>
        </a>`;
      })
      .join('');

    viewEl.innerHTML = `
      <section class="hero">
        <p class="eyebrow">Meal plan tester · ${escapeHtml(overview.region)}</p>
        <h1>30 demo eaters. Seven days. Every food detail.</h1>
        <p class="hero-sub">
          Click any demo user to open their weekly meal plan. Each meal is served as one plate &mdash; main dish
          and add-ons together on the same plate, drinks on the same table. Then open a recommended food to see
          its image state, price, nutrition, ingredients, portions, allergens, tags and full catalog record.
          Everything is loaded live from the HAIIL nutrition database.
        </p>
        <div class="hero-stats">
          <div class="stat-card">
            <div class="stat-value">${overview.demoUsers}</div>
            <div class="stat-label">Demo users with varied goals, budgets &amp; constraints</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${planDays}<span style="font-size:1rem;color:var(--muted)"> / ${expectedDays}</span></div>
            <div class="stat-label">Generated plan-days (7 per user)</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${overview.recommendedFoods}</div>
            <div class="stat-label">${overview.mainCount} main dishes + ${overview.addonCount} add-ons recommended</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${overview.missingImageCount}<span style="font-size:1rem;color:var(--muted)"> / ${overview.recommendedFoods}</span></div>
            <div class="stat-label">Foods still missing an image · ${overview.withImageCount} ready</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">${overview.missingPlateImages ?? 0}<span style="font-size:1rem;color:var(--muted)"> / ${overview.platesTotal ?? 0}</span></div>
            <div class="stat-label">Meal plates missing an image · ${overview.platesWithImages ?? 0} ready</div>
          </div>
        </div>
        <div style="margin-top:18px;display:flex;gap:10px;flex-wrap:wrap">
          <a class="btn primary" href="/foods" data-link>Browse recommended foods</a>
          <a class="btn" href="/plates" data-link>Meal plates (${overview.platesTotal ?? 0})</a>
          <a class="btn" href="/missing-images" data-link>Missing images (${(overview.missingImageCount || 0) + (overview.missingPlateImages || 0)})</a>
        </div>
      </section>

      ${
        missingUsers.length
          ? `<div class="warning-banner">
              <strong>!</strong>
              <div>${missingUsers.length} demo account(s) do not have generated plans yet. Run
              <code>npm run nutrition:demo-users</code> in <code>haiil-backend</code> to seed/regenerate demo weekly plans.</div>
            </div>`
          : ''
      }

      <div class="section-head">
        <div>
          <h2>Demo users</h2>
          <p class="section-sub">Each account has a different body profile, goal, budget setting, meal count and optional restriction. Click a user to see their 7-day plan.</p>
        </div>
        <span class="tag info">${users.length} demo accounts</span>
      </div>
      <div class="user-grid">${cards || '<div class="empty-state">No demo users found. Run <code>npm run nutrition:demo-users</code> in <code>haiil-backend</code>.</div>'}</div>
    `;
  } catch (error) {
    renderError(error);
  }
}

/* ---------------- User weekly plan ---------------- */

async function renderUserPage(userId) {
  setLoading('Loading weekly meal plan…');
  try {
    const detail = await api(`/api/demo-users/${encodeURIComponent(userId)}`);
    state.userDetail = detail;
    state.selectedDay = 0;
    state.showAllDays = false;
    renderUserDetail();
  } catch (error) {
    renderError(error);
  }
}

function renderUserDetail() {
  const { user, plan } = state.userDetail;
  const days = plan.days || [];
  if (!days.length) {
    viewEl.innerHTML = `<a class="back-link" href="/" data-link>← All demo users</a>
      <div class="empty-state">
        <h2>No meal plan generated yet</h2>
        <p>This demo account has no weekly plan in the database. Run <code>npm run nutrition:demo-users</code> to generate plans for all 30 demo users.</p>
      </div>`;
    return;
  }

  const selectedIndex = Math.min(Math.max(state.selectedDay, 0), days.length - 1);
  state.selectedDay = selectedIndex;
  const firstDate = days[0].date;
  const lastDate = days[days.length - 1].date;

  const constraintTags = [
    ...(user.restrictions || []).map((item) => `<span class="tag info">${escapeHtml(item)}</span>`),
    ...(user.allergies || []).map((item) => `<span class="tag danger">Allergy: ${escapeHtml(item)}</span>`),
    ...(user.dislikedFoods || []).map((item) => `<span class="tag neutral">Dislikes ${escapeHtml(item)}</span>`),
  ].join('');
  const completeDays = Object.entries(plan.nutritionCompleteness || {})
    .map(([key, count]) => `${budgetStatusMeta(key).label}: ${count}`)
    .join(' · ');
  const budgetCounts = Object.entries(plan.budgetStatusCounts || {})
    .map(([key, count]) => `${budgetStatusMeta(key).label} ×${count}`)
    .join(' · ');

  const dayTabs = days
    .map((day, index) => {
      const parts = dayTabParts(day.date);
      return `<button type="button" class="day-tab${index === selectedIndex ? ' selected' : ''}" data-day-index="${index}">
        <div class="day-name">${escapeHtml(parts.weekday)}</div>
        <div class="day-date">${parts.day} ${escapeHtml(parts.month)}</div>
        <div class="day-kcal">${int(day.totalCalories)} kcal · ${escapeHtml(moneyRange(day.estimatedCostMinEtb, day.estimatedCostMaxEtb, 0))}</div>
      </button>`;
    })
    .join('');

  const dayAreaHtml = state.showAllDays
    ? days.map((day) => renderDayBlock(day)).join('')
    : renderDayBlock(days[selectedIndex]);

  viewEl.innerHTML = `
    <a class="back-link" href="/" data-link>← All demo users</a>

    <section class="profile-hero">
      <span class="avatar profile-avatar" style="background:${escapeHtml(user.avatarColor || '#2f6b4f')}">${escapeHtml(user.initials || initials(user.name))}</span>
      <div class="profile-info">
        <p class="eyebrow" style="margin-bottom:6px">Weekly meal plan · ${escapeHtml(plan.region)}</p>
        <h1>${escapeHtml(user.name)}</h1>
        <div class="profile-email">${escapeHtml(user.email)}</div>
        <div class="profile-meta">
          <span class="tag">${escapeHtml(humanize(user.goal))}</span>
          <span class="tag">${escapeHtml(budgetLabel(user))}</span>
          <span class="tag">${escapeHtml(String(user.mealsPerDay || '3'))} meals/day</span>
          <span class="tag">${escapeHtml(String(user.sex ? humanize(user.sex) : '—'))} · ${escapeHtml(String(user.age ?? '—'))} yrs</span>
          <span class="tag">${escapeHtml(String(user.heightCm ?? '—'))} cm · ${escapeHtml(String(user.weightKg ?? '—'))} kg</span>
          <span class="tag">Fitness level ${escapeHtml(String(user.fitnessLevel ?? '—'))}</span>
          <span class="tag">${escapeHtml(String(user.trainingDays ?? '—'))} training days</span>
        </div>
        <div class="profile-tags tag-row">${constraintTags || '<span class="tag neutral">No restrictions, allergies or dislikes</span>'}</div>
      </div>
    </section>

    <section class="summary-grid" aria-label="Weekly summary">
      <div class="summary-card">
        <div class="label">Avg calories / day</div>
        <div class="value">${int(plan.avgCalories)}</div>
        <div class="sub">${num(plan.avgProtein, 1)} g avg protein</div>
      </div>
      <div class="summary-card">
        <div class="label">Avg estimated cost / day</div>
        <div class="value" style="font-size:1.05rem">${escapeHtml(moneyRange(plan.avgCostMin, plan.avgCostMax, 0))}</div>
        <div class="sub">Ingredient cost estimate, not selling price</div>
      </div>
      <div class="summary-card">
        <div class="label">Week variety</div>
        <div class="value">${plan.distinctMains} <span style="font-size:0.9rem;color:var(--muted)">mains</span></div>
        <div class="sub">${plan.distinctAddons} distinct add-ons</div>
      </div>
      <div class="summary-card">
        <div class="label">Plan coverage</div>
        <div class="value">${days.length} <span style="font-size:0.9rem;color:var(--muted)">days</span></div>
        <div class="sub">${escapeHtml(firstDate)} → ${escapeHtml(lastDate)}</div>
      </div>
      <div class="summary-card">
        <div class="label">Budget evaluation</div>
        <div class="value" style="font-size:1rem">${escapeHtml(user.dailyBudgetEtb ? money(user.dailyBudgetEtb, 0) : budgetLabel(user))}</div>
        <div class="sub">${escapeHtml(budgetCounts || '—')}${completeDays ? ` · ${escapeHtml(completeDays)}` : ''}</div>
      </div>
    </section>

    <div class="week-toolbar">
      <div>
        <h2>Weekly meal plan</h2>
        <p class="section-sub">${escapeHtml(formatDateLong(firstDate))} → ${escapeHtml(formatDateLong(lastDate))}. Select a day below or show all 7 days. Click any food for its full detail sheet.</p>
      </div>
      <div class="toolbar-actions">
        <button type="button" class="btn small${state.showAllDays ? ' primary' : ''}" id="toggle-all-days">${state.showAllDays ? 'Show selected day' : 'Show all 7 days'}</button>
      </div>
    </div>

    <div class="day-tabs" role="tablist" aria-label="Days of the week">
      ${dayTabs}
    </div>
    <div class="day-panel">${dayAreaHtml}</div>
  `;
}

function renderDayBlock(day) {
  const status = budgetStatusMeta(day.budgetStatus);
  const completeness = budgetStatusMeta(day.nutritionCompleteness);
  const mealsHtml = (day.meals || []).map((meal) => renderMealCard(meal)).join('');
  return `<section class="day-block">
    <div class="day-header">
      <div>
        <div class="day-title">${escapeHtml(formatDateLong(day.date))}</div>
        <div class="day-badges">
          <span class="tag ${status.cls}">${escapeHtml(status.label)}</span>
          <span class="tag ${completeness.cls}">${escapeHtml(completeness.label)}</span>
          ${day.budgetEtb ? `<span class="tag">Budget ${escapeHtml(money(day.budgetEtb, 0))}</span>` : '<span class="tag neutral">No numeric budget</span>'}
          <span class="tag">${escapeHtml(moneyRange(day.estimatedCostMinEtb, day.estimatedCostMaxEtb, 2))} estimated</span>
          <span class="tag">${(day.meals || []).length} meals</span>
        </div>
      </div>
      <div class="day-macros">
        <div class="macro-chip"><strong>${int(day.totalCalories)}</strong><span>kcal</span></div>
        <div class="macro-chip"><strong>${num(day.totalProtein, 1)} g</strong><span>Protein</span></div>
        <div class="macro-chip"><strong>${num(day.totalCarbs, 1)} g</strong><span>Carbs</span></div>
        <div class="macro-chip"><strong>${num(day.totalFat, 1)} g</strong><span>Fat</span></div>
      </div>
    </div>
    <div class="meal-grid">${mealsHtml || '<div class="empty-state">No meal items recorded for this day.</div>'}</div>
  </section>`;
}

function renderMealCard(meal) {
  const itemsHtml = (meal.items || [])
    .map((item) => {
      const role = roleMeta(item.itemRole);
      const priceKnown = item.priceMinEtb !== null || item.priceMaxEtb !== null;
      const macros = [
        item.calories !== null ? `${num(item.calories, 0)} kcal` : null,
        item.protein !== null ? `${num(item.protein, 1)} g protein` : null,
        item.carbs !== null ? `${num(item.carbs, 1)} g carbs` : null,
        item.fat !== null ? `${num(item.fat, 1)} g fat` : null,
      ].filter(Boolean);
      const onTable = role.cls === 'info';
      const roleText = onTable
        ? 'On the table'
        : item.itemRole === 'main' || item.menuRole === 'main_prepared'
          ? 'On the plate · main'
          : 'On the plate';
      return `<div class="meal-item plate-component" role="button" tabindex="0" data-open-food="${escapeHtml(item.foodId)}">
        <span class="component-dot ${role.cls}" aria-hidden="true"></span>
        <div class="meal-item-main">
          <div class="meal-item-name">${escapeHtml(item.foodName)}</div>
          ${item.foodNameAm ? `<div class="meal-item-am" lang="am">${escapeHtml(item.foodNameAm)}</div>` : ''}
          <div class="meal-item-portion">${escapeHtml(item.portionName)} · ×${num(item.quantity, 2)}</div>
          <div class="meal-item-meta">
            <span class="item-role-badge ${role.cls}">${escapeHtml(roleText)}</span>
            ${item.calories !== null ? `<span class="tag neutral">${num(item.calories, 0)} kcal</span>` : ''}
            ${item.protein !== null ? `<span class="tag neutral">${num(item.protein, 1)} g protein</span>` : ''}
            ${item.nutritionComplete === false ? '<span class="tag warn">Partial nutrition</span>' : ''}
          </div>
        </div>
        <div class="meal-item-price">
          ${priceKnown ? escapeHtml(moneyRange(item.priceMinEtb, item.priceMaxEtb, 2)) : 'Price unknown'}
          <small>${item.calories !== null ? `${num(item.calories, 0)} kcal` : 'Open details'}</small>
        </div>
      </div>`;
    })
    .join('');

  const plate = meal.plate || null;
  const plateKey = plate?.key || '';
  const plateTitle = plate?.title || `${meal.mealLabel || humanize(meal.mealType)} plate`;
  const servingNote = plate?.servingNote || 'All foods in this meal are served together as one plate.';
  const plateImage = plate?.imageUrl || null;
  const platePrompt = plate?.imagePrompt || '';
  const plateMedia = plateImage
    ? `<img src="${escapeHtml(plateImage)}" alt="${escapeHtml(plateTitle)}" loading="lazy" />`
    : `<div class="plate-placeholder">
        <span class="plate-glyph" aria-hidden="true">🍽</span>
        <strong>Plate image needed</strong>
        <span>One image for every component of this meal</span>
      </div>`;
  const plateHtml = `<div class="meal-plate">
    <div class="plate-media" data-plate-image="${escapeHtml(plateKey)}">${plateMedia}</div>
    <div class="plate-info">
      <div class="plate-title">${escapeHtml(plateTitle)}</div>
      <div class="plate-note">${escapeHtml(servingNote)}</div>
      <div class="plate-actions">
        ${plateKey ? `<label class="btn tiny primary upload-btn">${plateImage ? 'Replace plate image' : 'Upload plate image'}<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" data-upload-plate="${escapeHtml(plateKey)}" /></label>` : ''}
        ${platePrompt ? `<button type="button" class="btn tiny" data-copy-prompt="${escapeHtml(platePrompt)}">Copy plate prompt</button>` : ''}
        ${plate?.imageSource === 'local' && plateKey ? `<button type="button" class="btn tiny ghost" data-remove-plate-image="${escapeHtml(plateKey)}">Remove</button>` : ''}
        <a class="btn tiny ghost" href="/plates" data-link>Plate gallery</a>
      </div>
    </div>
  </div>`;

  const totals = meal.totals || {};
  const priceText = moneyRange(totals.priceMinEtb, totals.priceMaxEtb, 2);
  const suggestion = meal.suggestion;
  let noteHtml = '';
  if (suggestion) {
    const fit = budgetStatusMeta(suggestion.nutritionStatus);
    const budget = budgetStatusMeta(suggestion.budgetStatus);
    const extraNotes = [
      ...(suggestion.nutritionLabel ? [`Nutrition fit: ${suggestion.nutritionLabel}`] : []),
      ...(suggestion.nutritionNotes || []),
      suggestion.reason ? `Reason: ${suggestion.reason}` : null,
      suggestion.budgetNote ? `Budget: ${suggestion.budgetNote}` : null,
      suggestion.dataQuality?.notes?.length ? `Data notes: ${suggestion.dataQuality.notes.join(' ')}` : null,
    ].filter(Boolean);
    noteHtml = `<div class="meal-note">
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
        <span class="tag ${fit.cls}">${escapeHtml(fit.label)}</span>
        <span class="tag ${budget.cls}">${escapeHtml(budget.label)}</span>
        ${suggestion.targetCalories ? `<span class="tag neutral">Target ${num(suggestion.targetCalories, 0)} kcal / ${num(suggestion.targetProtein, 1)} g protein</span>` : ''}
      </div>
      ${suggestion.reason ? `<p style="margin:8px 0 0;color:var(--ink)"><strong>Why this meal:</strong> ${escapeHtml(suggestion.reason)}</p>` : ''}
      ${
        extraNotes.length > 1
          ? `<details style="margin-top:7px"><summary>Selection details</summary><div class="note-lines">${extraNotes
              .slice(1)
              .map((line) => `<p>${escapeHtml(line)}</p>`)
              .join('')}</div></details>`
          : ''
      }
    </div>`;
  }

  return `<article class="meal-card">
    <div class="meal-head">
      <div class="meal-title">${escapeHtml(meal.mealLabel || humanize(meal.mealType))}</div>
      <div class="meal-total">${totals.calories !== null && totals.calories !== undefined ? `${int(totals.calories)} kcal` : 'Calories partial'} · ${num(totals.protein, 1)} g protein<br />${escapeHtml(priceText)}</div>
    </div>
    ${plateHtml}
    <div class="meal-items">${itemsHtml}</div>
    ${noteHtml}
  </article>`;
}

/* ---------------- Meal plates ---------------- */

function plateComponentRoleMeta(component) {
  if (component.role === 'drink') return { label: 'On the table', cls: 'info' };
  if (component.role === 'main') return { label: 'Main · on the plate', cls: 'main' };
  if (component.role === 'addon') return { label: 'Add-on · on the plate', cls: 'addon' };
  return { label: 'On the plate', cls: 'neutral' };
}

function platePeriodText(plate) {
  const periods = Array.isArray(plate.mealPeriods) ? plate.mealPeriods : [];
  return periods.length ? periods.map((period) => humanize(period)).join(' · ') : 'Meal plate';
}

function renderPlateCard(plate) {
  const components = plate.components || [];
  const hasImage = Boolean(plate.imageUrl);
  const media = hasImage
    ? `<img src="${escapeHtml(plate.imageUrl)}" alt="${escapeHtml(plate.title)}" loading="lazy" />`
    : `<div class="plate-placeholder">
        <span class="plate-glyph" aria-hidden="true">🍽</span>
        <strong>Plate image needed</strong>
        <span>Generate every component together on one plate</span>
      </div>`;
  const componentRows = components
    .map((component) => {
      const role = plateComponentRoleMeta(component);
      const portion = component.portionName ? `${component.portionName} · ×${num(component.servings, 2)}` : `×${num(component.servings, 2)}`;
      return `<div class="plate-component-line" data-open-food="${escapeHtml(component.foodId)}" role="button" tabindex="0">
        <span class="component-role ${role.cls}">${escapeHtml(role.label)}</span>
        <div class="plate-component-copy">
          <strong>${escapeHtml(component.name)}</strong>
          ${component.nameAm ? `<span lang="am">${escapeHtml(component.nameAm)}</span>` : ''}
          <small>${escapeHtml(portion)}</small>
        </div>
      </div>`;
    })
    .join('');
  const userCount = Array.isArray(plate.usedByUsers) ? plate.usedByUsers.length : 0;
  const exampleLink = plate.exampleUser?.id
    ? `<a class="btn tiny ghost" href="/users/${encodeURIComponent(plate.exampleUser.id)}" data-link>Example plan</a>`
    : '';
  return `<article class="plate-card" id="plate-${escapeHtml(plate.key)}">
    <div class="plate-card-media">
      ${media}
      <span class="food-badge">${escapeHtml(platePeriodText(plate))}</span>
      ${hasImage ? '' : '<span class="food-badge missing">Plate image needed</span>'}
    </div>
    <div class="plate-card-body">
      <div class="plate-card-title">${escapeHtml(plate.title)}</div>
      <div class="plate-card-note">${escapeHtml(plate.servingNote)}</div>
      <div class="plate-components-list">${componentRows || '<div class="upload-note">No components recorded.</div>'}</div>
      <div class="plate-card-meta">
        <span>${escapeHtml(plate.key)}</span>
        <span>Used in ${Number(plate.uses || 0)} meal${Number(plate.uses || 0) === 1 ? '' : 's'} across ${userCount} demo user${userCount === 1 ? '' : 's'}</span>
      </div>
      <div class="missing-actions">
        <button type="button" class="btn small" data-copy-prompt="${escapeHtml(plate.imagePrompt)}">Copy plate prompt</button>
        <label class="btn small primary upload-btn">${hasImage ? 'Replace plate image' : 'Upload plate image'}
          <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" data-upload-plate="${escapeHtml(plate.key)}" />
        </label>
        ${plate.imageSource === 'local' ? `<button type="button" class="btn small ghost" data-remove-plate-image="${escapeHtml(plate.key)}">Remove local image</button>` : ''}
        ${exampleLink}
      </div>
      <details class="plate-prompt-details">
        <summary>GenAI prompt for this plate</summary>
        <div class="prompt-box">${escapeHtml(plate.imagePrompt)}</div>
      </details>
    </div>
  </article>`;
}

function filteredPlates() {
  const payload = state.platesPayload || { plates: [] };
  const filters = state.plateFilters;
  const search = filters.search.trim().toLowerCase();
  return (payload.plates || []).filter((plate) => {
    if (filters.missingOnly && plate.hasImage) return false;
    if (!search) return true;
    const haystack = [
      plate.title,
      plate.servingNote,
      plate.key,
      ...(plate.mealPeriods || []),
      ...(plate.components || []).flatMap((component) => [component.name, component.nameAm, component.portionName]),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(search);
  });
}

async function renderPlatesPage() {
  setLoading('Loading meal plates.');
  try {
    state.platesPayload = await api('/api/plates');
    renderPlatesView();
  } catch (error) {
    renderError(error);
  }
}

function renderPlatesView() {
  const payload = state.platesPayload || { plates: [], total: 0, withImages: 0, missingImages: 0, region: 'Addis Ababa' };
  const plates = payload.plates || [];
  const filters = state.plateFilters;
  const coverage = payload.total ? Math.round((payload.withImages / payload.total) * 100) : 0;
  viewEl.innerHTML = `
    <section class="hero">
      <p class="eyebrow">Meal plates · ${escapeHtml(payload.region || 'Addis Ababa')}</p>
      <h1>One meal, one plate, one image.</h1>
      <p class="hero-sub">
        HAIIL now composes every meal as a single plate: the main dish and its paired add-ons sit together on the
        same plate, and drinks sit on the same table. Generate one image per unique plate with the ready prompt,
        then upload it here. The same plate image is reused everywhere that exact meal combination is served.
      </p>
      <div class="hero-stats">
        <div class="stat-card"><div class="stat-value">${payload.total}</div><div class="stat-label">Unique meal plates in demo plans</div></div>
        <div class="stat-card"><div class="stat-value">${payload.withImages}</div><div class="stat-label">Plates with a single combined image</div></div>
        <div class="stat-card"><div class="stat-value">${payload.missingImages}</div><div class="stat-label">Plates still missing an image</div></div>
        <div class="stat-card"><div class="stat-value">${coverage}%</div><div class="stat-label">Plate image coverage</div></div>
      </div>
    </section>

    <div class="foods-toolbar">
      <input id="plate-search" class="search-input" type="search" placeholder="Search plate, component or Amharic name." value="${escapeHtml(filters.search)}" />
      <div class="filter-chips">
        <button type="button" class="chip-btn${filters.missingOnly ? '' : ' active'}" data-plate-missing-toggle="0">All plates (${plates.length})</button>
        <button type="button" class="chip-btn${filters.missingOnly ? ' active' : ''}" data-plate-missing-toggle="1">Missing image (${payload.missingImages})</button>
      </div>
    </div>
    <div id="plates-count" class="section-sub" style="margin:-8px 0 14px"></div>
    <div id="plates-grid" class="plates-grid"></div>
  `;
  renderPlatesGrid();
}

function renderPlatesGrid() {
  const grid = document.getElementById('plates-grid');
  const countEl = document.getElementById('plates-count');
  if (!grid) return;
  const plates = filteredPlates();
  if (countEl) {
    countEl.textContent = `${plates.length} plate${plates.length === 1 ? '' : 's'} shown${state.plateFilters.missingOnly ? ' · missing image only' : ''}`;
  }
  grid.innerHTML = plates.length
    ? plates.map((plate) => renderPlateCard(plate)).join('')
    : '<div class="empty-state" style="grid-column:1/-1">No plates match these filters.</div>';
}

async function refreshAfterPlateChange() {
  const route = state.route;
  if (route.name === 'user' && route.id) {
    const prevDay = state.selectedDay;
    const prevAll = state.showAllDays;
    try {
      const detail = await api(`/api/demo-users/${encodeURIComponent(route.id)}`);
      state.userDetail = detail;
      state.selectedDay = prevDay;
      state.showAllDays = prevAll;
      renderUserDetail();
      return;
    } catch {
      renderRoute();
      return;
    }
  }
  if (route.name === 'plates') {
    await renderPlatesPage();
    return;
  }
  if (route.name === 'missing-images') {
    await renderMissingImagesPage();
    return;
  }
  renderRoute();
}

async function uploadPlateImage(plateKey, file, input) {
  if (!file) return;
  if (!/^image\/(png|jpe?g|webp|svg\+xml)$/i.test(file.type)) {
    toast('Please choose a PNG, JPG, WebP or SVG image.', true);
    if (input) input.value = '';
    return;
  }
  if (file.size > 15 * 1024 * 1024) {
    toast('Image is too large (max 15 MB).', true);
    if (input) input.value = '';
    return;
  }
  try {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read the selected file.'));
      reader.readAsDataURL(file);
    });
    const result = await api(`/api/plates/${encodeURIComponent(plateKey)}/image`, {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    });
    state.imageChanged = true;
    toast(result.message || 'Plate image uploaded.');
    await refreshAfterPlateChange();
  } catch (error) {
    toast(error instanceof Error ? error.message : String(error), true);
  } finally {
    if (input) input.value = '';
  }
}

async function removePlateImage(plateKey) {
  try {
    await api(`/api/plates/${encodeURIComponent(plateKey)}/image`, { method: 'DELETE' });
    state.imageChanged = true;
    toast('Local plate image removed.');
    await refreshAfterPlateChange();
  } catch (error) {
    toast(error instanceof Error ? error.message : String(error), true);
  }
}

/* ---------------- Recommended foods ---------------- */

async function renderFoodsPage(openFoodId) {
  setLoading('Loading recommended foods…');
  try {
    state.foodsPayload = await api('/api/foods');
    renderFoodsView();
    if (openFoodId) await openFoodModal(openFoodId, { fromRoute: true });
  } catch (error) {
    renderError(error);
  }
}

function filteredFoods() {
  const payload = state.foodsPayload || { foods: [] };
  const filters = state.foodFilters;
  const search = filters.search.trim().toLowerCase();
  return (payload.foods || []).filter((food) => {
    if (filters.role === 'main' && food.menuRole !== 'main_prepared') return false;
    if (filters.role === 'addon' && food.menuRole !== 'simple_addon') return false;
    if (filters.missingOnly && food.hasImage) return false;
    if (search) {
      const haystack = `${food.name} ${food.nameAm || ''} ${food.description || ''} ${food.menuRole || ''}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });
}

function renderFoodsView() {
  const payload = state.foodsPayload || { foods: [], total: 0, missingImages: 0, region: 'Addis Ababa' };
  const foods = payload.foods || [];
  const mainCount = foods.filter((food) => food.menuRole === 'main_prepared').length;
  const addonCount = foods.filter((food) => food.menuRole === 'simple_addon').length;
  const filters = state.foodFilters;
  viewEl.innerHTML = `
    <section class="hero">
      <p class="eyebrow">Food catalog · ${escapeHtml(payload.region)}</p>
      <h1>Recommended foods, in full detail.</h1>
      <p class="hero-sub">
        Every active main dish and add-on the meal composer can recommend. Open a card to inspect the image,
        price, per-serving and per-100 g nutrition, recipe ingredients, allergens, verified tags, portions and sources.
        Missing images can be generated with GenAI and uploaded directly.
      </p>
      <div class="hero-stats">
        <div class="stat-card"><div class="stat-value">${payload.total}</div><div class="stat-label">Recommended active foods</div></div>
        <div class="stat-card"><div class="stat-value">${mainCount}</div><div class="stat-label">Prepared main dishes</div></div>
        <div class="stat-card"><div class="stat-value">${addonCount}</div><div class="stat-label">Simple ready-to-add items</div></div>
        <div class="stat-card"><div class="stat-value">${payload.missingImages}<span style="font-size:1rem;color:var(--muted)"> missing</span></div><div class="stat-label">${payload.total - payload.missingImages} of ${payload.total} have an image</div></div>
      </div>
    </section>

    <div class="foods-toolbar">
      <input id="food-search" class="search-input" type="search" placeholder="Search food, Amharic name or description…" value="${escapeHtml(filters.search)}" />
      <div class="filter-chips">
        <button type="button" class="chip-btn${filters.role === 'all' ? ' active' : ''}" data-role-filter="all">All (${foods.length})</button>
        <button type="button" class="chip-btn${filters.role === 'main' ? ' active' : ''}" data-role-filter="main">Mains (${mainCount})</button>
        <button type="button" class="chip-btn${filters.role === 'addon' ? ' active' : ''}" data-role-filter="addon">Add-ons (${addonCount})</button>
        <button type="button" class="chip-btn${filters.missingOnly ? ' active' : ''}" data-missing-toggle="1">Missing image (${payload.missingImages})</button>
      </div>
    </div>
    <div id="foods-count" class="section-sub" style="margin:-8px 0 14px"></div>
    <div id="foods-grid" class="foods-grid"></div>
  `;
  renderFoodsGrid();
}

function renderFoodsGrid() {
  const grid = document.getElementById('foods-grid');
  const countEl = document.getElementById('foods-count');
  if (!grid) return;
  const foods = filteredFoods();
  if (countEl) {
    countEl.textContent = `${foods.length} food${foods.length === 1 ? '' : 's'} shown${state.foodFilters.missingOnly ? ' · missing image only' : ''}`;
  }
  if (!foods.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">No foods match these filters.</div>`;
    return;
  }
  grid.innerHTML = foods
    .map((food) => {
      const role = roleMeta(food.menuRole);
      const price = food.price || {};
      const priceLabel = price.known ? moneyRange(price.min, price.max, 2) : 'Price not recorded';
      return `<article class="food-card">
        <div class="food-media" data-open-food="${escapeHtml(food.id)}" data-food-image="${escapeHtml(food.id)}" role="button" tabindex="0" aria-label="Open ${escapeHtml(food.name)} details">
          ${imageHtml(food.imageUrl, food.name)}
          <span class="food-badge">${escapeHtml(role.label)}</span>
          ${food.hasImage ? '' : '<span class="food-badge missing">Image needed</span>'}
        </div>
        <div class="food-body">
          <div class="food-title">${escapeHtml(food.name)}</div>
          ${food.nameAm ? `<div class="food-am" lang="am">${escapeHtml(food.nameAm)}</div>` : ''}
          ${food.description ? `<div class="food-desc">${escapeHtml(food.description)}</div>` : ''}
          <div class="food-macros">
            <span><b>${num(food.calories, 0)}</b> kcal</span>
            <span><b>${num(food.protein, 1)} g</b> protein</span>
            <span><b>${num(food.carbs, 1)} g</b> carbs</span>
            <span><b>${num(food.fat, 1)} g</b> fat</span>
          </div>
          <div class="food-price">
            <strong>${escapeHtml(priceLabel)}</strong>
            <span>per ${escapeHtml(food.servingLabel || 'serving')}</span>
          </div>
        </div>
      </article>`;
    })
    .join('');
}

/* ---------------- Missing images ---------------- */

function genAiPrompt(food) {
  const name = food.name || 'the dish';
  const description = food.description ? ` ${String(food.description).replace(/\s+/g, ' ').trim()}` : '';
  return `Professional food photography of ${name}.${description} Ethiopian cuisine, freshly prepared and plated on a simple ceramic plate or bowl, warm natural side light, 45-degree angle, soft neutral background, appetizing, high detail, no text, no watermark, no people.`;
}

function missingPromptText(food) {
  return genAiPrompt(food);
}

async function renderMissingImagesPage() {
  setLoading('Loading missing images…');
  try {
    const [foodPayload, platePayload] = await Promise.all([api('/api/foods'), api('/api/plates')]);
    state.foodsPayload = foodPayload;
    state.platesPayload = platePayload;
    const missing = (foodPayload.foods || []).filter((food) => !food.hasImage);
    const missingPlates = (platePayload.plates || []).filter((plate) => !plate.hasImage);
    const withImages = foodPayload.total - missing.length;
    viewEl.innerHTML = `
      <section class="hero">
        <div class="missing-hero">
          <div>
            <p class="eyebrow">GenAI image workflow</p>
            <h1>Images still needed.</h1>
            <p class="hero-sub">
              ${missingPlates.length} meal plate${missingPlates.length === 1 ? '' : 's'} and
              ${missing.length} recommended food${missing.length === 1 ? '' : 's'} currently have no image.
              Each meal plate is ONE combined image: main dish and add-ons on the same plate, drinks on the same table.
              Copy a prompt, generate with your AI tool, then upload the PNG, JPG, WebP or SVG here.
              Plate files are saved under <code>food-suggestion-site/public/plate-images</code>;
              food files are saved under <code>food-suggestion-site/public/food-images</code>.
            </p>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <a class="btn primary" href="/plates" data-link>Browse meal plates</a>
            <a class="btn" href="/foods" data-link>Browse all foods</a>
          </div>
        </div>
        <div class="hero-stats">
          <div class="stat-card"><div class="stat-value">${missingPlates.length}</div><div class="stat-label">Meal plate images needed (one image per meal)</div></div>
          <div class="stat-card"><div class="stat-value">${missing.length}</div><div class="stat-label">Recommended food images needed</div></div>
          <div class="stat-card"><div class="stat-value">${platePayload.withImages}<span style="font-size:1rem;color:var(--muted)"> / ${platePayload.total}</span></div><div class="stat-label">Meal plate images ready</div></div>
          <div class="stat-card"><div class="stat-value">${withImages}<span style="font-size:1rem;color:var(--muted)"> / ${foodPayload.total}</span></div><div class="stat-label">Food images ready</div></div>
        </div>
      </section>

      <div class="section-head">
        <div>
          <h2>Meal plates waiting for one combined image</h2>
          <p class="section-sub">Main + add-ons together on one plate; drinks on the same table. Upload once and every plan serving this plate uses it.</p>
        </div>
        <span class="tag ${missingPlates.length ? 'warn' : 'ok'}">${missingPlates.length} missing</span>
      </div>
      ${
        missingPlates.length
          ? `<div class="missing-grid">${missingPlates.map((plate) => renderPlateCard(plate)).join('')}</div>`
          : '<div class="empty-state" style="margin-bottom:26px"><h2>All meal plates have combined images</h2><p>Every unique plate in the demo plans already has an image.</p></div>'
      }

      <div class="section-head">
        <div>
          <h2>Individual food images still needed</h2>
          <p class="section-sub">Per-food images are used in the food catalog and food detail sheet. Meal plans use the combined plate image above.</p>
        </div>
        <span class="tag ${missing.length ? 'warn' : 'ok'}">${missing.length} missing</span>
      </div>
      ${
        missing.length
          ? `<div class="missing-grid">
              ${missing
                .map((food) => {
                  const prompt = missingPromptText(food);
                  const role = roleMeta(food.menuRole);
                  return `<article class="missing-card">
                    <div class="missing-card-top">
                      <div class="missing-thumb" data-open-food="${escapeHtml(food.id)}" role="button" tabindex="0" aria-label="Open ${escapeHtml(food.name)} details">
                        ${imageHtml(food.imageUrl, food.name, true)}
                      </div>
                      <div style="min-width:0">
                        <div class="missing-title">${escapeHtml(food.name)}</div>
                        ${food.nameAm ? `<div class="missing-am" lang="am">${escapeHtml(food.nameAm)}</div>` : ''}
                        <div class="tag-row" style="margin-top:7px">
                          <span class="tag ${role.cls}">${escapeHtml(role.label)}</span>
                          <span class="tag warn">Image needed</span>
                        </div>
                      </div>
                    </div>
                    <div class="prompt-box">${escapeHtml(prompt)}</div>
                    <div class="missing-actions">
                      <button type="button" class="btn small" data-copy-prompt="${escapeHtml(prompt)}">Copy GenAI prompt</button>
                      <label class="btn small primary upload-btn">Upload image
                        <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" data-upload-food="${escapeHtml(food.id)}" />
                      </label>
                      <button type="button" class="btn small ghost" data-open-food="${escapeHtml(food.id)}">Details</button>
                    </div>
                  </article>`;
                })
                .join('')}
            </div>`
          : `<div class="empty-state"><h2>All recommended foods have images</h2><p>Image coverage is complete for the active recommended catalog.</p></div>`
      }
    `;
  } catch (error) {
    renderError(error);
  }
}

/* ---------------- Image upload ---------------- */

async function uploadFoodImage(foodId, file, input) {
  if (!file) return;
  if (!/^image\/(png|jpe?g|webp|svg\+xml)$/i.test(file.type)) {
    toast('Please choose a PNG, JPG, WebP or SVG image.', true);
    if (input) input.value = '';
    return;
  }
  if (file.size > 15 * 1024 * 1024) {
    toast('Image is too large (max 15 MB).', true);
    if (input) input.value = '';
    return;
  }
  try {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read the selected file.'));
      reader.readAsDataURL(file);
    });
    const result = await api(`/api/foods/${encodeURIComponent(foodId)}/image`, {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    });
    state.imageChanged = true;
    toast(result.message || 'Image uploaded.');
    if (state.modalFoodId === foodId) {
      const modalOverlay = document.querySelector('.modal-overlay');
      const scrollTop = modalOverlay ? modalOverlay.scrollTop : 0;
      const detail = await api(`/api/foods/${encodeURIComponent(foodId)}`);
      if (state.modalFoodId === foodId) {
        renderFoodModal(detail);
        const nextOverlay = document.querySelector('.modal-overlay');
        if (nextOverlay) nextOverlay.scrollTop = scrollTop;
      }
    } else {
      renderRoute();
    }
  } catch (error) {
    toast(error instanceof Error ? error.message : String(error), true);
  } finally {
    if (input) input.value = '';
  }
}

/* ---------------- Food detail modal ---------------- */

async function openFoodModal(foodId, options = {}) {
  state.modalFoodId = foodId;
  document.body.classList.add('modal-open');
  modalRoot.innerHTML = `<div class="modal-overlay">
    <div class="modal" role="dialog" aria-modal="true" aria-label="Food details">
      <div class="modal-header">
        <span class="modal-header-label">Food detail</span>
        <button type="button" class="modal-close" id="modal-close" aria-label="Close">✕</button>
      </div>
      <div class="modal-body"><div class="loading-state"><span class="spinner dark"></span> Loading food details…</div></div>
    </div>
  </div>`;
  try {
    const detail = await api(`/api/foods/${encodeURIComponent(foodId)}`);
    if (state.modalFoodId === foodId) renderFoodModal(detail);
  } catch (error) {
    if (state.modalFoodId === foodId) {
      modalRoot.innerHTML = `<div class="modal-overlay">
        <div class="modal" role="dialog" aria-modal="true">
          <div class="modal-header">
            <span class="modal-header-label">Food detail</span>
            <button type="button" class="modal-close" id="modal-close" aria-label="Close">✕</button>
          </div>
          <div class="modal-body"><div class="error-state"><strong>Could not load food.</strong><p>${escapeHtml(error instanceof Error ? error.message : String(error))}</p></div></div>
        </div>
      </div>`;
    }
  }
}

function nutrientRows(values) {
  const macros = values?.macros || {};
  const micros = values?.micros || {};
  const macroRows = MACRO_ROWS.map(([label, key, unit, digits]) => [
    label,
    num(macros[key], digits) === '—' ? '—' : `${num(macros[key], digits)} ${unit}`,
  ]);
  const microRows = MICRO_ROWS.map(([label, key, unit, digits]) => [
    label,
    num(micros[key], digits) === '—' ? '—' : `${num(micros[key], digits)} ${unit}`,
  ]);
  return [...macroRows, ...microRows];
}

function nutrientTable(values) {
  const rows = nutrientRows(values)
    .map(([label, value]) => `<tr><td>${escapeHtml(label)}</td><td class="num">${escapeHtml(value)}</td></tr>`)
    .join('');
  return `<div class="table-wrap"><table class="nutrient-table"><tbody>${rows}</tbody></table></div>`;
}

function kvRow(key, value, raw = false) {
  return `<div class="kv-row">
    <div class="kv-key">${escapeHtml(key)}</div>
    <div class="kv-val">${raw ? value : escapeHtml(value ?? '—')}</div>
  </div>`;
}

function renderFoodModal(detail) {
  const price = detail.price || {};
  const nutrition = detail.nutrition || {};
  const perServing = nutrition.perServing || {};
  const macros = perServing.macros || {};
  const verifiedTags = detail.verifiedTags || [];
  const allTags = detail.tags || [];
  const allergens = detail.allergens || [];
  const role = roleMeta(detail.menuRole);
  const missingImage = !detail.imageUrl;

  const suitabilityHtml = (detail.mealSuitability || []).length
    ? detail.mealSuitability
        .map((row) => `<span class="tag info">${escapeHtml(humanize(row.mealType))} · ${num(row.score, 0)}</span>`)
        .join('')
    : '<span class="tag neutral">No suitability rows</span>';

  const verifiedTagHtml = verifiedTags.length
    ? verifiedTags.map((tag) => `<span class="tag verified">✓ ${escapeHtml(humanize(tag))}</span>`).join('')
    : '<span class="tag neutral">No verified tags</span>';
  const allTagHtml = allTags.length
    ? allTags
        .map(
          (tag) =>
            `<span class="tag ${tag.verified ? 'verified' : 'neutral'}">${escapeHtml(humanize(tag.name))}${tag.verified ? ' ✓' : ''}</span>`,
        )
        .join('')
    : '<span class="tag neutral">No tags</span>';

  const foodPrices = price.foodPrices || [];
  const foodPricesHtml = foodPrices.length
    ? `<div class="table-wrap"><table class="data-table">
        <thead><tr><th>Region</th><th class="num">Avg / kg</th><th class="num">Min / kg</th><th class="num">Max / kg</th><th>Source</th><th>Updated</th></tr></thead>
        <tbody>${foodPrices
          .map(
            (row) => `<tr>
              <td>${escapeHtml(row.region)}</td>
              <td class="num">${escapeHtml(money(row.avgPricePerKg, 2))}</td>
              <td class="num">${escapeHtml(money(row.minPricePerKg, 2))}</td>
              <td class="num">${escapeHtml(money(row.maxPricePerKg, 2))}</td>
              <td>${escapeHtml(row.source || '—')}</td>
              <td>${escapeHtml(row.lastUpdated ? String(row.lastUpdated).slice(0, 10) : '—')}</td>
            </tr>`,
          )
          .join('')}</tbody></table></div>`
    : '<p class="upload-note">No per-kg food_prices rows for this food. Cost is calculated from recipe ingredients when available.</p>';

  const recipe = detail.recipe;
  const recipeHtml = recipe
    ? `<div class="section-card">
        <h3>Recipe, ingredients &amp; method</h3>
        <div class="kv-list" style="margin-bottom:14px">
          ${kvRow('Servings', `${recipe.servings}`)}
          ${kvRow('Final cooked weight', `${num(recipe.finalWeightG, 0)} g`)}
          ${kvRow('Final weight source', recipe.finalWeightSource || '—')}
          ${kvRow('Prep time', recipe.prepTimeMin !== null ? `${recipe.prepTimeMin} min` : '—')}
          ${kvRow('Cook time', recipe.cookTimeMin !== null ? `${recipe.cookTimeMin} min` : '—')}
          ${kvRow('Difficulty', recipe.difficulty || '—')}
          ${kvRow('Recipe cost / serving', recipe.costPerServingEtb !== null ? money(recipe.costPerServingEtb, 2) : '—')}
          ${kvRow('Recipe total cost', recipe.costTotalEtb !== null ? money(recipe.costTotalEtb, 2) : '—')}
        </div>
        <h4>Ingredients (${(recipe.ingredients || []).length})</h4>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Ingredient</th><th class="num">Qty</th><th class="num">Grams</th><th>Basis</th><th>Role</th><th class="num">Cost</th></tr></thead>
          <tbody>${(recipe.ingredients || [])
            .map(
              (line) => `<tr>
                <td>${escapeHtml(line.name)}</td>
                <td class="num">${num(line.quantity, 2)} ${escapeHtml(line.unit || '')}</td>
                <td class="num">${num(line.gramsEquivalent, 1)} g</td>
                <td>${escapeHtml(line.weightBasis || '—')}</td>
                <td>${escapeHtml(line.role || '—')}</td>
                <td class="num">${line.priceEtb === null ? '—' : escapeHtml(moneyRange(line.priceMinEtb, line.priceMaxEtb, 2))}</td>
              </tr>`,
            )
            .join('')}</tbody>
        </table></div>
        <h4 style="margin-top:16px">Preparation steps (${(recipe.steps || []).length})</h4>
        <ol class="recipe-steps">${(recipe.steps || [])
          .map(
            (step) => `<li class="step-item">
              <span class="step-num">${escapeHtml(String(step.stepNumber))}</span>
              <div>
                <p>${escapeHtml(step.instruction)}${step.durationMinutes ? ` <small style="color:var(--muted)">(${step.durationMinutes} min)</small>` : ''}</p>
                ${step.instructionAm ? `<p class="amharic" lang="am">${escapeHtml(step.instructionAm)}</p>` : ''}
              </div>
            </li>`,
          )
          .join('')}</ol>
      </div>`
    : `<div class="section-card"><h3>Recipe</h3><p class="upload-note">No recipe record for this food. It is used as a ready-to-eat item with direct per-100 g nutrition and default portion pricing.</p></div>`;

  const portions = detail.portions || [];
  const portionsHtml = portions.length
    ? `<div class="table-wrap"><table class="data-table">
        <thead><tr><th>Portion</th><th>Amharic</th><th>Type</th><th class="num">Grams</th><th>Default</th></tr></thead>
        <tbody>${portions
          .map(
            (portion) => `<tr>
              <td>${escapeHtml(portion.name)}</td>
              <td lang="am" style="font-family:var(--font-am)">${escapeHtml(portion.nameAm || '—')}</td>
              <td>${escapeHtml(portion.type || '—')}</td>
              <td class="num">${num(portion.gramsEquivalent, 1)} g</td>
              <td>${portion.isDefault ? 'Yes' : 'No'}</td>
            </tr>`,
          )
          .join('')}</tbody>
      </table></div>`
    : '<p class="upload-note">No portions recorded.</p>';

  const pairingRules = detail.pairingRules || [];
  const pairingHtml = pairingRules.length
    ? `<div class="table-wrap"><table class="data-table">
        <thead><tr><th>Rule</th><th>Meal period</th><th>Related food</th><th>Source</th></tr></thead>
        <tbody>${pairingRules
          .map(
            (rule) => `<tr>
              <td><span class="tag ${rule.ruleType === 'avoid' ? 'danger' : 'ok'}">${escapeHtml(humanize(rule.ruleType))}</span></td>
              <td>${escapeHtml(rule.mealPeriod || 'Any')}</td>
              <td>${escapeHtml(rule.relatedFoodName || rule.relatedCategoryId || '—')}</td>
              <td>${escapeHtml(rule.source || '—')}</td>
            </tr>`,
          )
          .join('')}</tbody>
      </table></div>`
    : '<p class="upload-note">No pairing rules recorded for this food.</p>';

  const sources = detail.nutrientSources || [];
  const sourcesHtml = sources.length
    ? `<ul class="source-list">${sources
        .map(
          (source) => `<li><strong>${escapeHtml(humanize(source.nutrientGroup))}:</strong> ${escapeHtml(source.name)}${source.ref ? ` — ${escapeHtml(source.ref)}` : ''}${source.date ? ` (${escapeHtml(source.date)})` : ''}</li>`,
        )
        .join('')}</ul>`
    : '<p class="upload-note">No nutrient sources recorded.</p>';

  const sourceTrace = detail.sourceTrace || [];
  const sourceTraceHtml = sourceTrace.length
    ? `<details class="more"><summary>Full source trace (${sourceTrace.length})</summary><div class="more-content"><ul class="source-list">${sourceTrace
        .map(
          (entry) => `<li><strong>${escapeHtml(entry.foodName)}</strong> (${escapeHtml(entry.nutrientGroup)}): ${escapeHtml(entry.sourceName || '—')}${entry.sourceRef ? ` — ${escapeHtml(entry.sourceRef)}` : ''}</li>`,
        )
        .join('')}</ul></div></details>`
    : '';

  const scoreBars = (scores) => {
    if (!scores) return '<p class="upload-note">No scores recorded.</p>';
    return Object.entries(scores)
      .map(([key, value]) => {
        const numeric = value === null || value === undefined ? 0 : Math.max(0, Math.min(100, Number(value)));
        const width = Number.isFinite(numeric) ? numeric : 0;
        return `<div class="score-row">
          <span>${escapeHtml(humanize(key))}</span>
          <div class="score-bar"><div class="score-fill" style="width:${width}%"></div></div>
          <b>${value === null || value === undefined ? '—' : num(value, 0)}</b>
        </div>`;
      })
      .join('');
  };

  const budgetTierText = detail.budgetTier ? humanize(detail.budgetTier) : '—';
  const usageNote = detail.demoPlanUsage
    ? `${detail.demoPlanUsage.planDays} demo plan day${detail.demoPlanUsage.planDays === 1 ? '' : 's'} · ${detail.demoPlanUsage.planItems} item row${detail.demoPlanUsage.planItems === 1 ? '' : 's'}`
    : '—';

  modalRoot.innerHTML = `<div class="modal-overlay">
    <div class="modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(detail.name)} details">
      <div class="modal-header">
        <span class="modal-header-label">Food detail · ${escapeHtml(role.label)}</span>
        <button type="button" class="modal-close" id="modal-close" aria-label="Close">✕</button>
      </div>
      <div class="modal-body">
        <div class="detail-hero">
          <div class="detail-media">
            <div class="detail-image" data-food-image="${escapeHtml(detail.id)}">
              ${imageHtml(detail.imageUrl, detail.name)}
            </div>
            <div class="image-upload-row">
              <label class="btn small primary upload-btn">Upload GenAI image
                <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" data-upload-food="${escapeHtml(detail.id)}" />
              </label>
              ${
                detail.imageSource === 'local'
                  ? `<button type="button" class="btn small ghost" id="remove-food-image" data-remove-image="${escapeHtml(detail.id)}">Remove local image</button>`
                  : ''
              }
              <button type="button" class="btn small ghost" data-copy-prompt="${escapeHtml(genAiPrompt(detail))}">Copy GenAI prompt</button>
            </div>
            <div class="upload-note">
              ${
                missingImage
                  ? 'No image yet. Generate one with GenAI (or use your own photo) and upload it here. PNG, JPG, WebP or SVG up to 15 MB. The local file is saved as <code>public/food-images/&lt;foodId&gt;.ext</code>.'
                  : `Image source: ${escapeHtml(detail.imageSource === 'local' ? `local file (${detail.localFilename || 'food-images'})` : 'catalog image_url')}. Uploading replaces the local image shown on this site.`
              }
            </div>
          </div>

          <div class="detail-summary">
            <div class="tag-row">
              <span class="tag ${role.cls}">${escapeHtml(role.label)}</span>
              ${detail.isActive ? '<span class="tag ok">Active</span>' : '<span class="tag warn">Inactive</span>'}
              ${detail.isPlannerEligible ? '<span class="tag ok">Composer eligible</span>' : '<span class="tag neutral">Not composer eligible</span>'}
              ${verifiedTags.map((tag) => `<span class="tag verified">✓ ${escapeHtml(humanize(tag))}</span>`).join('')}
            </div>
            <h2 class="detail-title">${escapeHtml(detail.name)}</h2>
            ${detail.nameAm ? `<p class="detail-am" lang="am">${escapeHtml(detail.nameAm)}</p>` : ''}
            ${detail.description ? `<p class="detail-desc">${escapeHtml(detail.description)}</p>` : ''}
            ${detail.descriptionAm ? `<p class="detail-desc amharic" lang="am">${escapeHtml(detail.descriptionAm)}</p>` : ''}

            <div class="price-panel">
              <div class="price-big">${escapeHtml(moneyRange(price.min, price.max, 2))}</div>
              <div class="price-meta">
                Estimated per serving · ${escapeHtml(price.source || '—')}${price.region ? ` · ${escapeHtml(price.region)}` : ''}
                ${price.pricePerPortionEtb !== null && price.pricePerPortionEtb !== undefined ? ` · catalog portion price ${escapeHtml(money(price.pricePerPortionEtb, 2))}` : ''}
                <br />Serving: ${escapeHtml(nutrition.servingLabel || '—')} (${num(nutrition.servingGrams, 1)} g)
              </div>
            </div>

            <div class="macro-strip">
              <div class="macro-chip"><strong>${num(macros.calories_kcal, 0)}</strong><span>kcal</span></div>
              <div class="macro-chip"><strong>${num(macros.protein_g, 1)} g</strong><span>Protein</span></div>
              <div class="macro-chip"><strong>${num(macros.carbs_g, 1)} g</strong><span>Carbs</span></div>
              <div class="macro-chip"><strong>${num(macros.fat_g, 1)} g</strong><span>Fat</span></div>
            </div>

            ${allergens.length ? `<div class="allergen-warning"><span>⚠</span><span><strong>Allergens:</strong> ${escapeHtml(allergens.join(', '))}. Check ingredient labels and preparation surfaces if this matters.</span></div>` : ''}
          </div>
        </div>

        <div class="section-card">
          <h3>At a glance</h3>
          <div class="kv-list">
            ${kvRow('Food ID', detail.id)}
            ${kvRow('Category', detail.category || '—')}
            ${kvRow('Food type', detail.foodType || '—')}
            ${kvRow('Food culture', detail.foodCulture || '—')}
            ${kvRow('Menu role', role.label)}
            ${kvRow('Meal type (catalog)', detail.mealType || '—')}
            ${kvRow('Preparation type', detail.preparationType || '—')}
            ${kvRow('Requires cooking', detail.requiresCooking === null ? '—' : detail.requiresCooking ? 'Yes' : 'No')}
            ${kvRow('Meal suitability', suitabilityHtml, true)}
            ${kvRow('Vehicle type', detail.vehicleType || '—')}
            ${kvRow('Budget tier', budgetTierText)}
            ${kvRow('Spice level', detail.spiceLevel || '—')}
            ${kvRow('Serving unit / volume', `${detail.servingUnit || '—'}${detail.servingVolumeMl ? ` · ${detail.servingVolumeMl} ml` : ''}`)}
            ${kvRow('Meal replacement allowed', detail.mealReplacementAllowed === null ? '—' : detail.mealReplacementAllowed ? 'Yes' : 'No')}
            ${kvRow('Max per week', detail.maxPerWeek ?? '—')}
            ${kvRow('Scientific name', detail.scientificName || '—')}
            ${kvRow('Used in demo plans', usageNote)}
            ${kvRow('Cooked yield factor', detail.cookedYieldFactor === null ? '—' : `${detail.cookedYieldFactor}${detail.cookedYieldSource ? ` (${detail.cookedYieldSource})` : ''}`)}
          </div>
        </div>

        <div class="detail-grid">
          <div class="section-card">
            <h3>Nutrition per serving</h3>
            <p class="upload-note" style="margin-top:-6px;margin-bottom:8px">${escapeHtml(nutrition.servingLabel || '')} · ${escapeHtml(nutrition.source === 'recipe' ? 'Calculated from recipe' : 'Direct per-100 g values × serving grams')}</p>
            ${nutrientTable(perServing)}
          </div>
          <div class="section-card">
            <h3>Nutrition per 100 g</h3>
            <p class="upload-note" style="margin-top:-6px;margin-bottom:8px">Calculated per 100 g of finished food</p>
            ${nutrientTable(nutrition.per100g || {})}
          </div>
        </div>

        <div class="section-card">
          <h3>Price &amp; cost detail</h3>
          <div class="kv-list" style="margin-bottom:12px">
            ${kvRow('Per-serving estimate', moneyRange(price.min, price.max, 2))}
            ${kvRow('Range type', humanize(price.rangeKind || 'unknown'))}
            ${kvRow('Price region', price.region || '—')}
            ${kvRow('Cost source', price.source || '—')}
            ${kvRow('Catalog price per portion', price.pricePerPortionEtb !== null && price.pricePerPortionEtb !== undefined ? money(price.pricePerPortionEtb, 2) : '—')}
            ${kvRow('Recipe cost stored', price.recipeCost ? `${price.recipeCost.perServingEtb !== null ? money(price.recipeCost.perServingEtb, 2) : '—'} / serving · ${price.recipeCost.totalEtb !== null ? money(price.recipeCost.totalEtb, 2) : '—'} total` : '—')}
          </div>
          <h4>Price per kg rows</h4>
          ${foodPricesHtml}
        </div>

        <div class="detail-grid">
          <div class="section-card">
            <h3>Tags &amp; allergens</h3>
            <h4>Verified tags</h4>
            <div class="tag-row" style="margin-bottom:12px">${verifiedTagHtml}</div>
            <h4>All tags</h4>
            <div class="tag-row" style="margin-bottom:12px">${allTagHtml}</div>
            <h4>Allergens</h4>
            <div class="tag-row">${
              allergens.length
                ? allergens.map((item) => `<span class="tag allergen">${escapeHtml(humanize(item))}</span>`).join('')
                : '<span class="tag neutral">None recorded</span>'
            }</div>
          </div>
          <div class="section-card">
            <h3>Portions</h3>
            ${portionsHtml}
          </div>
        </div>

        ${recipeHtml}

        <div class="detail-grid">
          <div class="section-card">
            <h3>Pairing rules</h3>
            ${pairingHtml}
          </div>
          <div class="section-card">
            <h3>Nutrient sources</h3>
            ${sourcesHtml}
            ${sourceTraceHtml}
          </div>
        </div>

        <details class="more">
          <summary>Scoring, quality metrics, availability &amp; usage stats</summary>
          <div class="more-content detail-grid">
            <div>
              <h4>Goal scores</h4>
              ${scoreBars(detail.goalScores)}
            </div>
            <div>
              <h4>Quality metrics</h4>
              ${
                detail.qualityMetrics
                  ? Object.entries(detail.qualityMetrics)
                      .map(([key, value]) => kvRow(humanize(key), value === null ? '—' : num(value, 1)))
                      .join('')
                  : '<p class="upload-note">No quality metrics.</p>'
              }
            </div>
            <div>
              <h4>Macro index</h4>
              ${
                detail.macroIndex
                  ? Object.entries(detail.macroIndex)
                      .map(([key, value]) => kvRow(humanize(key), value === null ? '—' : num(value, 1)))
                      .join('')
                  : '<p class="upload-note">No macro index.</p>'
              }
            </div>
            <div>
              <h4>Availability</h4>
              ${
                (detail.availability || []).length
                  ? detail.availability
                      .map((row) => kvRow(row.region, `${num(row.availabilityScore, 2)}${row.marketType ? ` · ${humanize(row.marketType)}` : ''}`))
                      .join('')
                  : '<p class="upload-note">No availability rows.</p>'
              }
              <h4 style="margin-top:12px">Usage stats</h4>
              ${
                detail.usageStats
                  ? Object.entries(detail.usageStats)
                      .map(([key, value]) => kvRow(humanize(key), value === null ? '—' : String(value)))
                      .join('')
                  : '<p class="upload-note">No usage stats.</p>'
              }
            </div>
          </div>
        </details>

        <div class="section-card">
          <h3>Raw catalog record</h3>
          <div class="kv-list">
            ${kvRow('Created at', detail.createdAt ? String(detail.createdAt).slice(0, 19).replace('T', ' ') : '—')}
            ${kvRow('Updated at', detail.updatedAt ? String(detail.updatedAt).slice(0, 19).replace('T', ' ') : '—')}
            ${kvRow('Raw macros per 100 g', detail.rawNutrition?.macrosPer100g ? Object.entries(detail.rawNutrition.macrosPer100g).filter(([, v]) => v !== null).map(([k, v]) => `${humanize(k.replace(/_g$|_kcal$|_mg$/, ''))}: ${v}`).join(' · ') || '—' : '—')}
            ${kvRow('Raw micros per 100 g', detail.rawNutrition?.microsPer100g ? Object.entries(detail.rawNutrition.microsPer100g).filter(([, v]) => v !== null).map(([k, v]) => `${humanize(k.replace(/_mg$|_mcg$|_iu$/, ''))}: ${v}`).join(' · ') || '—' : '—')}
          </div>
        </div>
      </div>
    </div>
  </div>`;
  document.body.classList.add('modal-open');
}

/* ---------------- Global event handling ---------------- */

document.addEventListener('click', async (event) => {
  const link = event.target.closest('a[data-link]');
  if (link && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    const href = link.getAttribute('href') || '/';
    navigate(href);
    return;
  }

  const closeBtn = event.target.closest('#modal-close');
  if (closeBtn) {
    closeFoodModal();
    return;
  }

  if (event.target.classList && event.target.classList.contains('modal-overlay')) {
    closeFoodModal();
    return;
  }

  const openFood = event.target.closest('[data-open-food]');
  if (openFood) {
    event.preventDefault();
    const foodId = openFood.getAttribute('data-open-food');
    if (foodId) await openFoodModal(foodId);
    return;
  }

  const copyBtn = event.target.closest('[data-copy-prompt]');
  if (copyBtn) {
    event.preventDefault();
    const text = copyBtn.getAttribute('data-copy-prompt') || '';
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = document.createElement('textarea');
        area.value = text;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        area.remove();
      }
      toast('GenAI prompt copied to clipboard.');
    } catch {
      toast('Could not copy prompt automatically.', true);
    }
    return;
  }

  const removeImageBtn = event.target.closest('[data-remove-image]');
  if (removeImageBtn) {
    const foodId = removeImageBtn.getAttribute('data-remove-image');
    if (!foodId) return;
    try {
      await api(`/api/foods/${encodeURIComponent(foodId)}/image`, { method: 'DELETE' });
      state.imageChanged = true;
      toast('Local image removed.');
      const modalOverlay = document.querySelector('.modal-overlay');
      const scrollTop = modalOverlay ? modalOverlay.scrollTop : 0;
      const detail = await api(`/api/foods/${encodeURIComponent(foodId)}`);
      if (state.modalFoodId === foodId) {
        renderFoodModal(detail);
        const nextOverlay = document.querySelector('.modal-overlay');
        if (nextOverlay) nextOverlay.scrollTop = scrollTop;
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error), true);
    }
    return;
  }

  const removePlateBtn = event.target.closest('[data-remove-plate-image]');
  if (removePlateBtn) {
    const plateKey = removePlateBtn.getAttribute('data-remove-plate-image');
    if (plateKey) await removePlateImage(plateKey);
    return;
  }

  const plateMissingToggle = event.target.closest('[data-plate-missing-toggle]');
  if (plateMissingToggle) {
    state.plateFilters.missingOnly = plateMissingToggle.getAttribute('data-plate-missing-toggle') === '1';
    renderPlatesView();
    return;
  }

  const dayTab = event.target.closest('[data-day-index]');
  if (dayTab) {
    state.selectedDay = Number(dayTab.getAttribute('data-day-index')) || 0;
    state.showAllDays = false;
    renderUserDetail();
    return;
  }

  const toggleDays = event.target.closest('#toggle-all-days');
  if (toggleDays) {
    state.showAllDays = !state.showAllDays;
    renderUserDetail();
    return;
  }

  const roleFilter = event.target.closest('[data-role-filter]');
  if (roleFilter) {
    state.foodFilters.role = roleFilter.getAttribute('data-role-filter') || 'all';
    renderFoodsView();
    return;
  }

  const missingToggle = event.target.closest('[data-missing-toggle]');
  if (missingToggle) {
    state.foodFilters.missingOnly = !state.foodFilters.missingOnly;
    renderFoodsView();
    return;
  }
});

document.addEventListener('input', (event) => {
  if (event.target && event.target.id === 'food-search') {
    state.foodFilters.search = event.target.value || '';
    renderFoodsGrid();
  }
  if (event.target && event.target.id === 'plate-search') {
    state.plateFilters.search = event.target.value || '';
    renderPlatesGrid();
  }
});

document.addEventListener('change', (event) => {
  const foodInput = event.target.closest('input[data-upload-food]');
  if (foodInput && foodInput.files && foodInput.files[0]) {
    uploadFoodImage(foodInput.getAttribute('data-upload-food'), foodInput.files[0], foodInput);
    return;
  }
  const plateInput = event.target.closest('input[data-upload-plate]');
  if (plateInput && plateInput.files && plateInput.files[0]) {
    uploadPlateImage(plateInput.getAttribute('data-upload-plate'), plateInput.files[0], plateInput);
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && state.modalFoodId) {
    closeFoodModal();
    return;
  }
  if ((event.key === 'Enter' || event.key === ' ') && event.target && event.target.matches && event.target.matches('[data-open-food]')) {
    event.preventDefault();
    const foodId = event.target.getAttribute('data-open-food');
    if (foodId) openFoodModal(foodId);
  }
});

window.addEventListener('popstate', () => {
  closeFoodModal();
  renderRoute();
});

renderRoute();

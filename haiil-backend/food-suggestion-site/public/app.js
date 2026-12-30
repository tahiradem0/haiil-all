// Frontend for the local 5-suggestion site.

const state = {
  region: 'Addis Ababa',
  loading: false,
};

const statusEl = document.getElementById('status');
const gridEl = document.getElementById('suggestions');
const regionInput = document.getElementById('region');
const refreshBtn = document.getElementById('refresh');

const TAG_LABELS = {
  vegan: 'Vegan',
  fasting_friendly: 'Fasting friendly',
  gluten_free: 'Gluten free',
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function num(value, digits = 1) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }
  return Number(value).toFixed(digits);
}

function int(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }
  return Math.round(Number(value)).toLocaleString('en-US');
}

function humanTag(tag) {
  if (TAG_LABELS[tag]) return TAG_LABELS[tag];
  return tag
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function setStatus(message, isError = false) {
  statusEl.innerHTML = message;
  statusEl.classList.remove('hidden');
  statusEl.classList.toggle('error', isError);
}

function hideStatus() {
  statusEl.classList.add('hidden');
}

function chip(name, grams) {
  return `<span class="comp-pill"><span class="dot"></span>${escapeHtml(name)} · ${num(
    grams,
    0,
  )} g</span>`;
}

function renderBreakdown(suggestion) {
  const rows = suggestion.breakdown
    .map(
      (line) => `<tr>
        <td>${escapeHtml(line.name)}</td>
        <td class="num">${num(line.grams_equivalent, 0)} g</td>
        <td class="num">${num(line.calories_kcal, 0)}</td>
        <td class="num">${num(line.protein_g, 1)} g</td>
        <td class="num">${line.cost_etb === null ? '—' : `${num(line.cost_etb, 2)} ETB`}</td>
      </tr>`,
    )
    .join('');

  const uniqueSources = [];
  const seen = new Set();
  for (const entry of suggestion.sources ?? []) {
    const key = `${entry.food_name}|${entry.nutrient_group}|${entry.source.name}|${entry.source.ref ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueSources.push(entry);
  }

  const sourceItems = uniqueSources
    .map(
      (entry) =>
        `<li><strong>${escapeHtml(entry.food_name)}</strong> (${escapeHtml(
          entry.nutrient_group,
        )}): ${escapeHtml(entry.source.name)}${
          entry.source.ref ? ` — ${escapeHtml(entry.source.ref)}` : ''
        }</li>`,
    )
    .join('');

  return `
    <details class="more">
      <summary>Ingredient breakdown, per 100 g & sources</summary>
      <div class="more-content">
        <table class="breakdown-table">
          <thead>
            <tr>
              <th>Component</th>
              <th class="num">Grams</th>
              <th class="num">kcal</th>
              <th class="num">Protein</th>
              <th class="num">Cost</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <p class="per100">
          Per 100 g of finished dish: <b>${num(
            suggestion.nutrition.per_100g.macros.calories_kcal,
            0,
          )} kcal</b> · protein ${num(
            suggestion.nutrition.per_100g.macros.protein_g,
            1,
          )} g · carbs ${num(
            suggestion.nutrition.per_100g.macros.carbs_g,
            1,
          )} g · fat ${num(
            suggestion.nutrition.per_100g.macros.fat_g,
            1,
          )} g · fiber ${num(
            suggestion.nutrition.per_100g.macros.fiber_g,
            1,
          )} g · sodium ${num(
            suggestion.nutrition.per_100g.micros.sodium_mg,
            0,
          )} mg
        </p>
        ${
          sourceItems
            ? `<div class="sources"><h4>Named sources</h4><ul>${sourceItems}</ul></div>`
            : ''
        }
      </div>
    </details>
  `;
}

function renderCard(suggestion, index) {
  const m = suggestion.nutrition.per_serving.macros;
  const micro = suggestion.nutrition.per_serving.micros;
  const verified = suggestion.verified_tags.map(
    (tag) =>
      `<span class="tag verified">✓ ${escapeHtml(humanTag(tag))}</span>`,
  );
  const allergens = suggestion.allergens.map(
    (allergen) =>
      `<span class="tag allergen">⚠ ${escapeHtml(humanTag(allergen))}</span>`,
  );

  const allergenWarning =
    suggestion.allergens.length > 0
      ? `<div class="allergen-warning"><span>⚠</span><span><strong>Contains:</strong> ${escapeHtml(
          suggestion.allergens.join(', '),
        )}. Check the ingredient labels and preparation surface if an allergy matters.</span></div>`
      : '';

  const cost = suggestion.cost
    ? `<div class="cost-badge">
         <strong>≈ ${num(suggestion.cost.per_serving_etb, 2)} ETB</strong>
         <span>ingredient cost / serving · ${escapeHtml(suggestion.cost.region)}</span>
       </div>`
    : '';

  const composition = [
    `<span class="comp-pill base"><span class="dot"></span>${num(
      suggestion.base.serving_grams,
      0,
    )} g ${escapeHtml(suggestion.base.name)}</span>`,
    ...suggestion.addons.map((addon) =>
      chip(
        `${addon.label || addon.name}${addon.portion_name ? ` (${addon.portion_name})` : ''}`,
        addon.grams,
      ),
    ),
  ].join('');

  const steps = suggestion.steps
    .map(
      (step) => `<li class="step ${step.phase}">
        <span class="step-num">${step.step_number}</span>
        <div class="step-text">
          <p>${escapeHtml(step.instruction)}</p>
          ${
            step.instruction_am
              ? `<p class="amharic" lang="am">${escapeHtml(step.instruction_am)}</p>`
              : ''
          }
          <span class="step-phase">${
            step.phase === 'base' ? 'Cook the base' : 'Assemble & serve'
          }</span>
        </div>
      </li>`,
    )
    .join('');

  const timeParts = [];
  if (suggestion.base.prep_time_min !== null) {
    timeParts.push(`${suggestion.base.prep_time_min} min prep`);
  }
  if (suggestion.base.cook_time_min !== null) {
    timeParts.push(`${suggestion.base.cook_time_min} min cook`);
  }
  const timeLine = timeParts.length ? timeParts.join(' · ') : 'Timing not recorded';

  const node = document.createElement('article');
  node.className = 'card';
  node.style.animationDelay = `${Math.min(index * 70, 350)}ms`;
  node.innerHTML = `
    <div class="card-media">
      <img src="${escapeHtml(suggestion.image_url)}" alt="${escapeHtml(
        suggestion.name,
      )}" loading="${index > 1 ? 'lazy' : 'eager'}" />
      <div class="media-top">
        <span class="suggestion-index">Suggestion ${String(index + 1).padStart(
          2,
          '0',
        )}</span>
        <span class="score-chip">${num(
          suggestion.score.protein_per_100kcal,
          1,
        )} g protein / 100 kcal</span>
      </div>
      ${cost}
    </div>
    <div class="card-body">
      <h2 class="card-title">${escapeHtml(suggestion.name)}</h2>
      <div class="composition">${composition}</div>
      <div class="tag-row">${verified.join('')}${allergens.join('')}</div>
      ${allergenWarning}

      <div class="nutrition-panel">
        <div class="nutrition-main">
          <div class="macro"><strong>${int(m.calories_kcal)}</strong><span>kcal</span></div>
          <div class="macro"><strong>${num(m.protein_g, 1)} g</strong><span>Protein</span></div>
          <div class="macro"><strong>${num(m.carbs_g, 1)} g</strong><span>Carbs</span></div>
          <div class="macro"><strong>${num(m.fat_g, 1)} g</strong><span>Fat</span></div>
        </div>
        <div class="nutrition-sub">
          <span>Per serving (${num(suggestion.serving.total_grams, 0)} g)</span>
          <span>Fiber <b>${num(m.fiber_g, 1)} g</b></span>
          <span>Sugar <b>${num(m.sugar_g, 1)} g</b></span>
          <span>Sodium <b>${num(micro.sodium_mg, 0)} mg</b></span>
        </div>
      </div>

      <div class="section">
        <h3>How it is served</h3>
        <p class="serving-note">${escapeHtml(suggestion.serving.serving_note)}</p>
        <p class="serving-note amharic" lang="am">${escapeHtml(
          suggestion.serving.serving_note_am,
        )}</p>
      </div>

      <div class="section">
        <h3>Preparation · ${escapeHtml(timeLine)}</h3>
        <ol class="steps">${steps}</ol>
      </div>

      ${renderBreakdown(suggestion)}

      <p class="card-footnote">
        Cost is ingredient cost at ${escapeHtml(
          suggestion.cost?.region ?? state.region,
        )} prices, not a selling price. Base recipe: ${escapeHtml(
          suggestion.base.name,
        )} (${num(suggestion.base.serving_grams, 0)} g serving, ${num(
          suggestion.base.final_weight_g,
          0,
        )} g cooked batch).
      </p>
    </div>
  `;
  return node;
}

function renderSuggestions(payload) {
  gridEl.innerHTML = '';
  if (!payload.suggestions || payload.suggestions.length === 0) {
    gridEl.innerHTML = `<div class="empty-state">No suggestions were generated. Make sure the database has active prepared foods with recipes and active ingredients tagged <code>suggestion_addon</code>.</div>`;
    return;
  }
  payload.suggestions.forEach((suggestion, index) => {
    gridEl.appendChild(renderCard(suggestion, index));
  });
}

async function loadSuggestions() {
  if (state.loading) return;
  state.loading = true;
  refreshBtn.disabled = true;
  const region = (regionInput.value || 'Addis Ababa').trim() || 'Addis Ababa';
  state.region = region;
  setStatus(
    `<span class="spinner"></span> Generating 5 suggestions from the live database for ${escapeHtml(
      region,
    )}…`,
  );

  try {
    const response = await fetch(
      `/api/suggestions?region=${encodeURIComponent(region)}`,
      { cache: 'no-store' },
    );
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.error || `Request failed with status ${response.status}`);
    }
    renderSuggestions(payload);
    hideStatus();
    if (payload.meta) {
      setStatus(
        `<span class="live-dot"></span> ${payload.suggestions.length} suggestions built from ${payload.meta.base_count} cooked base${
          payload.meta.base_count === 1 ? '' : 's'
        } + ${payload.meta.addon_count} ready-to-add extras · ${payload.meta.candidate_count} combinations evaluated`,
      );
    }
  } catch (error) {
    setStatus(
      `<span>⚠</span>
      <span><strong>Could not load suggestions.</strong><br />${escapeHtml(
        error instanceof Error ? error.message : String(error),
      )}</span>`,
      true,
    );
  } finally {
    state.loading = false;
    refreshBtn.disabled = false;
  }
}

refreshBtn.addEventListener('click', () => {
  loadSeededDishes();
  loadSuggestions();
});

regionInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    loadSeededDishes();
    loadSuggestions();
  }
});

const seededDishesEl = document.getElementById('seeded-dishes');

function formatOrDash(value, digits = 1, suffix = '') {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }
  return `${Number(value).toFixed(digits)}${suffix}`;
}

function nutrientRows(values) {
  if (!values) return [];
  const m = values.macros || {};
  const mi = values.micros || {};
  return [
    ['Calories', formatOrDash(m.calories_kcal, 1, ' kcal')],
    ['Protein', formatOrDash(m.protein_g, 2, ' g')],
    ['Carbs', formatOrDash(m.carbs_g, 2, ' g')],
    ['Fat', formatOrDash(m.fat_g, 2, ' g')],
    ['Fiber', formatOrDash(m.fiber_g, 2, ' g')],
    ['Sugar', formatOrDash(m.sugar_g, 2, ' g')],
    ['Saturated fat', formatOrDash(m.saturated_fat_g, 2, ' g')],
    ['Trans fat', formatOrDash(m.trans_fat_g, 2, ' g')],
    ['Cholesterol', formatOrDash(m.cholesterol_mg, 1, ' mg')],
    ['Sodium', formatOrDash(mi.sodium_mg, 2, ' mg')],
    ['Potassium', formatOrDash(mi.potassium_mg, 2, ' mg')],
    ['Calcium', formatOrDash(mi.calcium_mg, 2, ' mg')],
    ['Iron', formatOrDash(mi.iron_mg, 2, ' mg')],
    ['Magnesium', formatOrDash(mi.magnesium_mg, 2, ' mg')],
    ['Zinc', formatOrDash(mi.zinc_mg, 2, ' mg')],
    ['Phosphorus', formatOrDash(mi.phosphorus_mg, 2, ' mg')],
    ['Vitamin A', formatOrDash(mi.vitamin_a_mcg, 2, ' µg')],
    ['Vitamin C', formatOrDash(mi.vitamin_c_mg, 2, ' mg')],
    ['Vitamin D', formatOrDash(mi.vitamin_d_iu, 2, ' IU')],
    ['Vitamin B12', formatOrDash(mi.vitamin_b12_mcg, 2, ' µg')],
    ['Folate', formatOrDash(mi.folate_mcg, 2, ' µg')],
  ];
}

function renderSeededDish(dish, index) {
  const serving = dish.per_serving;
  const m = serving?.macros || {};
  const mi = serving?.micros || {};
  const colors = (dish.color_tags || []).map(
    (tag) => `<span class="tag neutral">${escapeHtml(humanTag(tag))}</span>`,
  );
  const allergens = (dish.allergens || []).map(
    (allergen) => `<span class="tag allergen">⚠ ${escapeHtml(humanTag(allergen))}</span>`,
  );
  const verified = (dish.verified_tags || []).map(
    (tag) => `<span class="tag verified">✓ ${escapeHtml(humanTag(tag))}</span>`,
  );

  const ingredientRows = (dish.ingredients || [])
    .map(
      (line) => `<tr>
        <td>${escapeHtml(line.name)}</td>
        <td class="num">${num(line.grams, 0)} g</td>
        <td>${escapeHtml(line.weight_basis)}</td>
        <td class="num">${line.price_etb === null || line.price_etb === undefined ? '—' : `${num(line.price_etb, 2)} ETB`}</td>
      </tr>`,
    )
    .join('');

  const steps = (dish.steps || [])
    .map(
      (step) => `<li class="step">
        <span class="step-num">${escapeHtml(step.step_number)}</span>
        <div class="step-text">
          <p>${escapeHtml(step.instruction)}</p>
          ${
            step.instruction_am
              ? `<p class="amharic" lang="am">${escapeHtml(step.instruction_am)}</p>`
              : ''
          }
        </div>
      </li>`,
    )
    .join('');

  const microRows = nutrientRows(dish.per_serving)
    .map(
      ([label, value]) =>
        `<tr><td>${escapeHtml(label)}</td><td class="num">${escapeHtml(value)}</td></tr>`,
    )
    .join('');
  const per100Rows = nutrientRows(dish.per_100g)
    .map(
      ([label, value]) =>
        `<tr><td>${escapeHtml(label)}</td><td class="num">${escapeHtml(value)}</td></tr>`,
    )
    .join('');

  const uniqueSources = [];
  const seenSources = new Set();
  for (const entry of dish.sources || []) {
    const key = `${entry.food_name}|${entry.nutrient_group}|${entry.source?.name || ''}|${entry.source?.ref || ''}`;
    if (seenSources.has(key)) continue;
    seenSources.add(key);
    uniqueSources.push(entry);
  }
  const sourceItems = uniqueSources
    .map(
      (entry) =>
        `<li><strong>${escapeHtml(entry.food_name)}</strong> (${escapeHtml(
          entry.nutrient_group,
        )}): ${escapeHtml(entry.source?.name || '')}${
          entry.source?.ref ? ` — ${escapeHtml(entry.source.ref)}` : ''
        }</li>`,
    )
    .join('');

  const card = document.createElement('article');
  card.className = 'card seeded-card';
  card.style.animationDelay = `${Math.min(index * 80, 240)}ms`;
  card.innerHTML = `
    <div class="card-body">
      <div class="seeded-card-top">
        <span class="suggestion-index">Seeded dish ${String(index + 1).padStart(2, '0')}</span>
        <span class="inactive-pill small">${dish.is_active ? 'active' : 'inactive / unapproved'}</span>
      </div>
      <h3 class="card-title">${escapeHtml(dish.name)}</h3>
      ${
        dish.name_am
          ? `<p class="seeded-amharic amharic" lang="am">${escapeHtml(dish.name_am)}</p>`
          : ''
      }
      <div class="composition">
        <span class="comp-pill base"><span class="dot"></span>${escapeHtml(
          (dish.meal_type || 'meal').toString(),
        )}</span>
        <span class="comp-pill"><span class="dot"></span>${num(
          dish.final_weight_g,
          0,
        )} g batch estimate · ${num(dish.servings, 0)} serving</span>
        ${
          dish.cost
            ? `<span class="comp-pill"><span class="dot"></span>${num(
                dish.cost.per_serving_etb,
                2,
              )} ETB / serving · ${escapeHtml(dish.cost.region)}</span>`
            : ''
        }
      </div>
      ${
        dish.description
          ? `<p class="serving-note seeded-description">${escapeHtml(dish.description)}</p>`
          : ''
      }
      ${
        dish.description_am
          ? `<p class="serving-note amharic seeded-description">${escapeHtml(dish.description_am)}</p>`
          : ''
      }
      <div class="tag-row">${verified.join('')}${allergens.join('')}${colors.join('')}</div>

      <div class="nutrition-panel">
        <div class="nutrition-main">
          <div class="macro"><strong>${int(m.calories_kcal)}</strong><span>kcal</span></div>
          <div class="macro"><strong>${num(m.protein_g, 1)} g</strong><span>Protein</span></div>
          <div class="macro"><strong>${num(m.carbs_g, 1)} g</strong><span>Carbs</span></div>
          <div class="macro"><strong>${num(m.fat_g, 1)} g</strong><span>Fat</span></div>
        </div>
        <div class="nutrition-sub">
          <span>Per serving (${num(dish.final_weight_g, 0)} g)</span>
          <span>Fiber <b>${num(m.fiber_g, 1)} g</b></span>
          <span>Sugar <b>${num(m.sugar_g, 1)} g</b></span>
          <span>Sodium <b>${num(mi.sodium_mg, 0)} mg</b></span>
        </div>
      </div>

      <div class="section">
        <h3>Ingredients &amp; grams</h3>
        <table class="breakdown-table">
          <thead>
            <tr><th>Component</th><th class="num">Grams</th><th>Basis</th><th class="num">Cost</th></tr>
          </thead>
          <tbody>${ingredientRows}</tbody>
        </table>
      </div>

      <div class="section">
        <h3>Preparation (English + Amharic)</h3>
        <ol class="steps">${steps}</ol>
      </div>

      ${
        dish.final_weight_source
          ? `<div class="notice-box"><strong>Estimate note:</strong> ${escapeHtml(
              dish.final_weight_source,
            )}</div>`
          : ''
      }

      <details class="more">
        <summary>Per-serving &amp; per-100 g nutrition details</summary>
        <div class="more-content">
          <div class="two-col-tables">
            <div>
              <h4>Per serving (${num(dish.final_weight_g, 0)} g)</h4>
              <table class="breakdown-table"><tbody>${microRows}</tbody></table>
            </div>
            <div>
              <h4>Per 100 g</h4>
              <table class="breakdown-table"><tbody>${per100Rows}</tbody></table>
            </div>
          </div>
        </div>
      </details>

      ${
        sourceItems
          ? `<details class="more">
              <summary>Named sources (${uniqueSources.length})</summary>
              <div class="more-content">
                <div class="sources"><ul>${sourceItems}</ul></div>
              </div>
            </details>`
          : ''
      }
    </div>
  `;
  return card;
}

async function loadSeededDishes() {
  if (!seededDishesEl) return;
  try {
    const region = (regionInput?.value || 'Addis Ababa').trim() || 'Addis Ababa';
    const response = await fetch(
      `/api/seeded-dishes?region=${encodeURIComponent(region)}`,
      { cache: 'no-store' },
    );
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.error || `Request failed with status ${response.status}`);
    }
    seededDishesEl.innerHTML = '';
    if (!payload.dishes || payload.dishes.length === 0) {
      seededDishesEl.innerHTML =
        '<div class="empty-state">No seeded three-level dishes found. Run the seed and calculation scripts.</div>';
      return;
    }
    payload.dishes.forEach((dish, index) => {
      seededDishesEl.appendChild(renderSeededDish(dish, index));
    });
  } catch (error) {
    seededDishesEl.innerHTML = `<div class="empty-state">Could not load seeded dishes: ${escapeHtml(
      error instanceof Error ? error.message : String(error),
    )}</div>`;
  }
}

loadSeededDishes();
loadSuggestions();

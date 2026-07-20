/* =========================================
   SEO Command Center - JavaScript Logic
   ========================================= */

document.addEventListener('DOMContentLoaded', () => {

  // --- 1. Theme Toggle Logic ---
  const themeToggle = document.getElementById('themeToggle');
  const themeIcon = document.getElementById('themeIcon');
  let isDarkMode = localStorage.getItem('haiil_seo_theme') === 'dark';

  if (isDarkMode) {
    document.documentElement.setAttribute('data-theme', 'dark');
    themeIcon.setAttribute('data-lucide', 'sun');
  } else {
    themeIcon.setAttribute('data-lucide', 'moon');
  }

  themeToggle.addEventListener('click', () => {
    isDarkMode = !isDarkMode;
    if (isDarkMode) {
      document.documentElement.setAttribute('data-theme', 'dark');
      themeIcon.setAttribute('data-lucide', 'sun');
      localStorage.setItem('haiil_seo_theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
      themeIcon.setAttribute('data-lucide', 'moon');
      localStorage.setItem('haiil_seo_theme', 'light');
    }
    lucide.createIcons();
  });


  // --- 2. SPA Routing Logic ---
  const navItems = document.querySelectorAll('.sidebar-nav .nav-item');
  const pageViews = document.querySelectorAll('.page-view');
  const mainTitle = document.getElementById('main-title');
  const mainSubtitle = document.getElementById('main-subtitle');

  const pageHeaders = {
    'view-overview': { title: 'Command Center', sub: 'Track, analyze, and execute your growth strategy.' },
    'view-tracker': { title: 'Keyword Tracker', sub: 'Manage and monitor your specific search terms.' },
    'view-optimizer': { title: 'Content Optimizer', sub: 'Analyze your articles for SEO best practices.' },
    'view-schedule': { title: 'Audit & Schedule', sub: 'Your roadmap to SEO dominance.' }
  };

  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      
      // Update Active Link
      navItems.forEach(n => n.classList.remove('active'));
      item.classList.add('active');

      // Update View
      const targetId = item.getAttribute('data-target');
      pageViews.forEach(view => {
        if (view.id === targetId) {
          view.classList.add('active');
        } else {
          view.classList.remove('active');
        }
      });

      // Update Header
      if (pageHeaders[targetId]) {
        mainTitle.textContent = pageHeaders[targetId].title;
        mainSubtitle.textContent = pageHeaders[targetId].sub;
      }
    });
  });


  // --- 3. Dynamic Keyword Tracker Logic ---
  let trackedKeywords = JSON.parse(localStorage.getItem('haiil_keywords')) || [
    { id: Date.now(), text: 'haiil fitness', rank: '#1', diff: 'Low' },
    { id: Date.now()+1, text: 'smart gym ethiopia', rank: 'Unranked', diff: 'Medium' }
  ];

  const kwInput = document.getElementById('kwInput');
  const kwDiff = document.getElementById('kwDiff');
  const addKwBtn = document.getElementById('addKwBtn');
  const kwTableBody = document.getElementById('kwTableBody');

  function renderKeywords() {
    kwTableBody.innerHTML = '';
    trackedKeywords.forEach(kw => {
      const tr = document.createElement('tr');
      
      // Determine badge color
      let badgeClass = '';
      if (kw.rank.includes('#1') || kw.rank === '#1') badgeClass = '';
      else if (kw.rank.includes('#') && parseInt(kw.rank.replace('#','')) <= 10) badgeClass = 'top-10';
      else badgeClass = 'top-50';

      tr.innerHTML = `
        <td>${kw.text}</td>
        <td><span class="rank-badge ${badgeClass}">${kw.rank}</span></td>
        <td>${kw.diff}</td>
        <td>
          <button class="delete-btn" data-id="${kw.id}" title="Delete"><i data-lucide="trash-2"></i></button>
        </td>
      `;
      kwTableBody.appendChild(tr);
    });
    lucide.createIcons();

    // Attach delete listeners
    document.querySelectorAll('.delete-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const idToRemove = parseInt(e.currentTarget.getAttribute('data-id'));
        trackedKeywords = trackedKeywords.filter(k => k.id !== idToRemove);
        localStorage.setItem('haiil_keywords', JSON.stringify(trackedKeywords));
        renderKeywords();
      });
    });
  }

  addKwBtn.addEventListener('click', () => {
    const text = kwInput.value.trim();
    if (!text) return;
    
    trackedKeywords.push({
      id: Date.now(),
      text: text,
      rank: 'Unranked',
      diff: kwDiff.value
    });
    
    localStorage.setItem('haiil_keywords', JSON.stringify(trackedKeywords));
    kwInput.value = '';
    renderKeywords();
  });

  // Initial render
  if (kwTableBody) renderKeywords();


  // --- 4. Content Optimizer Logic ---
  const contentEditor = document.getElementById('contentEditor');
  const wordCountEl = document.getElementById('wordCount');
  const readTimeEl = document.getElementById('readTime');
  const targetKwsInput = document.getElementById('targetKws');
  const kwResultsContainer = document.getElementById('kwResults');

  function analyzeContent() {
    const text = contentEditor.value;
    const targets = targetKwsInput.value.split(',').map(k => k.trim().toLowerCase()).filter(k => k);
    
    // Word count & Read time
    const words = text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
    wordCountEl.textContent = words;
    readTimeEl.textContent = Math.ceil(words / 200) + ' min'; // Avg 200 wpm

    // Keyword matching
    kwResultsContainer.innerHTML = '';
    
    if (targets.length === 0) {
      kwResultsContainer.innerHTML = '<span style="color: var(--text-muted); font-size: 13px;">Add targets above to see density.</span>';
      return;
    }

    targets.forEach(target => {
      // Regex to find occurrences of the keyword
      const regex = new RegExp('\\b' + target + '\\b', 'gi');
      const matches = text.match(regex);
      const count = matches ? matches.length : 0;
      
      const div = document.createElement('div');
      div.className = 'kw-result-item';
      
      // Simple logic: if count > 0 it's good, else warning
      const color = count > 0 ? 'var(--green)' : '#EF4444';
      
      div.innerHTML = `
        <span>${target}</span>
        <strong style="color: ${color}">${count} found</strong>
      `;
      kwResultsContainer.appendChild(div);
    });
  }

  if (contentEditor && targetKwsInput) {
    contentEditor.addEventListener('input', analyzeContent);
    targetKwsInput.addEventListener('input', analyzeContent);
  }


  // --- 5. Checklist Logic ---
  const seoTasks = {
    week: [
      { id: 'w1', text: 'Verify Google Search Console' },
      { id: 'w2', text: 'Submit sitemap.xml to Google' },
      { id: 'w3', text: 'Check mobile responsiveness' },
      { id: 'w4', text: 'Test Core Web Vitals score' }
    ],
    month: [
      { id: 'm1', text: 'Setup Google Business Profile' },
      { id: 'm2', text: 'Publish 4 core blog articles' },
      { id: 'm3', text: 'Optimize internal linking structure' },
      { id: 'm4', text: 'Acquire 3 high-quality backlinks' }
    ],
    year: [
      { id: 'y1', text: 'Reach Domain Authority (DA) 45' },
      { id: 'y2', text: 'Scale programmatic SEO pages' },
      { id: 'y3', text: 'Translate core pages to Amharic' },
      { id: 'y4', text: 'Hit 10k monthly organic visitors' }
    ]
  };

  let savedProgress = JSON.parse(localStorage.getItem('haiil_seo_progress')) || {};

  function renderTasks(containerId, tasks) {
    const container = document.getElementById(containerId);
    if (!container) return;
    
    container.innerHTML = '';
    
    tasks.forEach(task => {
      const isChecked = savedProgress[task.id] ? 'checked' : '';
      const label = document.createElement('label');
      label.className = 'task-item';
      label.innerHTML = `
        <input type="checkbox" class="task-checkbox" data-id="${task.id}" ${isChecked}>
        <span class="task-text">${task.text}</span>
      `;
      container.appendChild(label);
    });
  }

  renderTasks('tasks-week', seoTasks.week);
  renderTasks('tasks-month', seoTasks.month);
  renderTasks('tasks-year', seoTasks.year);

  const allCheckboxes = document.querySelectorAll('.task-checkbox');
  const progressText = document.getElementById('progress-text');

  function updateProgress() {
    const total = allCheckboxes.length;
    let completed = 0;
    
    allCheckboxes.forEach(cb => {
      if (cb.checked) completed++;
      savedProgress[cb.dataset.id] = cb.checked;
    });

    localStorage.setItem('haiil_seo_progress', JSON.stringify(savedProgress));
    if (progressText) {
      progressText.innerText = `${Math.round((completed / total) * 100)}% Complete`;
    }
  }

  allCheckboxes.forEach(cb => cb.addEventListener('change', updateProgress));
  updateProgress();

});

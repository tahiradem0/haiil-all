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
    'view-accelerator': { title: '1-Week Accelerator', sub: 'Your 7-day sprint to baseline SEO dominance.' },
    'view-schema': { title: 'Local SEO Builder', sub: 'Generate Google Maps Schema for Ethiopian Gyms.' },
    'view-audit': { title: 'Tech Audit Scanner', sub: 'Instantly check your code for critical SEO errors.' },
    'view-tracker': { title: 'Keyword Tracker', sub: 'Manage and monitor your specific search terms.' },
    'view-optimizer': { title: 'Content Optimizer', sub: 'Analyze your articles for SEO best practices.' }
  };

  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      
      navItems.forEach(n => n.classList.remove('active'));
      item.classList.add('active');

      const targetId = item.getAttribute('data-target');
      pageViews.forEach(view => {
        if (view.id === targetId) view.classList.add('active');
        else view.classList.remove('active');
      });

      if (pageHeaders[targetId]) {
        mainTitle.textContent = pageHeaders[targetId].title;
        mainSubtitle.textContent = pageHeaders[targetId].sub;
      }
    });
  });


  // --- 3. The 1-Week Accelerator Logic ---
  const accelData = {
    1: { title: 'Foundation', html: '<h4>Day 1: Google Search Console</h4><p>Your first step is proving you own the website. You must connect your domain to GSC. If you have not pasted the TXT record into YegnaHost yet, do that today.</p>' },
    2: { title: 'Tech Audit', html: '<h4>Day 2: Fix Core Errors</h4><p>Use the Tech Audit Scanner tool. Ensure your `index.html` has a proper title, meta description, and exactly one H1 tag.</p>' },
    3: { title: 'Local Map', html: '<h4>Day 3: Local Business Schema</h4><p>Because you are targeting Ethiopia, use the Local SEO Builder today to generate your JSON-LD code and paste it into your head tag.</p>' },
    4: { title: 'Keywords', html: '<h4>Day 4: Seed Keywords</h4><p>Use the Keyword Tracker to list your top 10 target phrases (e.g., "ethiopian fitness app"). Assign difficulty levels.</p>' },
    5: { title: 'Content', html: '<h4>Day 5: Landing Page Copy</h4><p>Use the Content Optimizer. Paste your landing page text. Make sure your density for "gym" and "ethiopia" is at least 2% without keyword stuffing.</p>' },
    6: { title: 'Backlinks', html: '<h4>Day 6: Initial Outreach</h4><p>Find 3 local Ethiopian business directories and submit `haiil.pro.et` to them to build your first backlinks.</p>' },
    7: { title: 'Launch', html: '<h4>Day 7: Submit Sitemap</h4><p>Go to Google Search Console -> Sitemaps, and submit `sitemap.xml`. You are now officially in the Google ecosystem!</p>' }
  };

  let completedDays = JSON.parse(localStorage.getItem('haiil_accel_completed')) || [];
  let currentActiveDay = 1;

  const dayCards = document.querySelectorAll('.day-card');
  const dayContentPanel = document.getElementById('dayContent');
  const completeDayBtn = document.getElementById('completeDayBtn');

  function renderAccelerator() {
    if (!dayContentPanel) return;
    dayCards.forEach(card => {
      const dayNum = parseInt(card.getAttribute('data-day'));
      
      // Reset classes
      card.classList.remove('active', 'completed');
      
      if (completedDays.includes(dayNum)) {
        card.classList.add('completed');
      }
      if (dayNum === currentActiveDay) {
        card.classList.add('active');
      }
    });

    dayContentPanel.innerHTML = accelData[currentActiveDay].html;
    
    if (completedDays.includes(currentActiveDay)) {
      completeDayBtn.innerHTML = '<i data-lucide="check-circle"></i> Completed';
      completeDayBtn.style.opacity = '0.5';
      completeDayBtn.disabled = true;
    } else {
      completeDayBtn.innerHTML = '<i data-lucide="check"></i> Mark Day Complete';
      completeDayBtn.style.opacity = '1';
      completeDayBtn.disabled = false;
    }
    lucide.createIcons();
  }

  dayCards.forEach(card => {
    card.addEventListener('click', () => {
      currentActiveDay = parseInt(card.getAttribute('data-day'));
      renderAccelerator();
    });
  });

  if (completeDayBtn) {
    completeDayBtn.addEventListener('click', () => {
      if (!completedDays.includes(currentActiveDay)) {
        completedDays.push(currentActiveDay);
        localStorage.setItem('haiil_accel_completed', JSON.stringify(completedDays));
        if (currentActiveDay < 7) currentActiveDay++;
        renderAccelerator();
      }
    });
    renderAccelerator();
  }


  // --- 4. Local SEO Schema Builder ---
  const lbName = document.getElementById('lbName');
  const lbType = document.getElementById('lbType');
  const lbPhone = document.getElementById('lbPhone');
  const lbStreet = document.getElementById('lbStreet');
  const lbCity = document.getElementById('lbCity');
  const schemaOutput = document.getElementById('schemaOutput');

  function generateSchema() {
    if (!schemaOutput) return;
    const schema = {
      "@context": "https://schema.org",
      "@type": lbType.value || "LocalBusiness",
      "name": lbName.value || "My Business",
      "image": "https://haiil.pro.et/assets/images/og-image.jpg",
      "@id": "https://haiil.pro.et",
      "url": "https://haiil.pro.et",
      "telephone": lbPhone.value || "",
      "address": {
        "@type": "PostalAddress",
        "streetAddress": lbStreet.value || "",
        "addressLocality": lbCity.value || "",
        "addressCountry": "ET"
      }
    };

    schemaOutput.textContent = `<script type="application/ld+json">\n${JSON.stringify(schema, null, 2)}\n</script>`;
  }

  [lbName, lbType, lbPhone, lbStreet, lbCity].forEach(input => {
    if (input) input.addEventListener('input', generateSchema);
  });
  if (schemaOutput) generateSchema();


  // --- 5. Tech Audit Scanner (Simulated Client-Side Check) ---
  const scanBtn = document.getElementById('scanBtn');
  const auditUrl = document.getElementById('auditUrl');
  const auditResults = document.getElementById('auditResults');
  const auditBody = document.getElementById('auditBody');

  if (scanBtn) {
    scanBtn.addEventListener('click', async () => {
      const url = auditUrl.value;
      if (!url) return;
      
      scanBtn.innerHTML = '<i data-lucide="loader"></i> Scanning...';
      auditResults.style.display = 'block';
      auditBody.innerHTML = '<tr><td colspan="3">Fetching DOM...</td></tr>';
      
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error('Cannot fetch');
        const text = await response.text();
        const parser = new DOMParser();
        const doc = parser.parseFromString(text, 'text/html');

        const checks = [
          { name: '<title> Tag', el: doc.querySelector('title'), val: doc.querySelector('title')?.innerText },
          { name: 'Meta Description', el: doc.querySelector('meta[name="description"]'), val: doc.querySelector('meta[name="description"]')?.getAttribute('content') },
          { name: '<h1> Tag', el: doc.querySelector('h1'), val: doc.querySelector('h1')?.innerText }
        ];

        auditBody.innerHTML = '';
        checks.forEach(check => {
          const tr = document.createElement('tr');
          const status = check.el ? '<span style="color:var(--green)">Passed</span>' : '<span style="color:#EF4444">Failed</span>';
          tr.innerHTML = `
            <td>${check.name}</td>
            <td>${status}</td>
            <td><code style="background:var(--bg-main);padding:2px 4px;border-radius:4px;">${check.val ? check.val.substring(0,40) + '...' : 'Missing'}</code></td>
          `;
          auditBody.appendChild(tr);
        });

      } catch (err) {
        auditBody.innerHTML = `<tr><td colspan="3" style="color:#EF4444">Error scanning page. Ensure path is correct and accessible.</td></tr>`;
      }
      
      scanBtn.innerHTML = '<i data-lucide="search"></i> Run Scan';
      lucide.createIcons();
    });
  }


  // --- 6. Dynamic Keyword Tracker Logic (Existing) ---
  let trackedKeywords = JSON.parse(localStorage.getItem('haiil_keywords')) || [
    { id: Date.now(), text: 'haiil fitness', rank: '#1', diff: 'Low' }
  ];
  const kwInput = document.getElementById('kwInput');
  const kwDiff = document.getElementById('kwDiff');
  const addKwBtn = document.getElementById('addKwBtn');
  const kwTableBody = document.getElementById('kwTableBody');

  function renderKeywords() {
    if (!kwTableBody) return;
    kwTableBody.innerHTML = '';
    trackedKeywords.forEach(kw => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${kw.text}</td>
        <td><span style="font-weight:600">${kw.rank}</span></td>
        <td>${kw.diff}</td>
        <td><button class="delete-btn" data-id="${kw.id}"><i data-lucide="trash-2"></i></button></td>
      `;
      kwTableBody.appendChild(tr);
    });
    lucide.createIcons();
    document.querySelectorAll('.delete-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const idToRemove = parseInt(e.currentTarget.getAttribute('data-id'));
        trackedKeywords = trackedKeywords.filter(k => k.id !== idToRemove);
        localStorage.setItem('haiil_keywords', JSON.stringify(trackedKeywords));
        renderKeywords();
      });
    });
  }

  if (addKwBtn) {
    addKwBtn.addEventListener('click', () => {
      const text = kwInput.value.trim();
      if (!text) return;
      trackedKeywords.push({ id: Date.now(), text: text, rank: 'Unranked', diff: kwDiff.value });
      localStorage.setItem('haiil_keywords', JSON.stringify(trackedKeywords));
      kwInput.value = '';
      renderKeywords();
    });
    renderKeywords();
  }


  // --- 7. Content Optimizer Logic (Existing) ---
  const contentEditor = document.getElementById('contentEditor');
  const targetKwsInput = document.getElementById('targetKws');
  
  if (contentEditor && targetKwsInput) {
    const analyzeContent = () => {
      const text = contentEditor.value;
      const targets = targetKwsInput.value.split(',').map(k => k.trim().toLowerCase()).filter(k => k);
      const words = text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
      document.getElementById('wordCount').textContent = words;
      document.getElementById('readTime').textContent = Math.ceil(words / 200) + ' min';
      
      const kwResultsContainer = document.getElementById('kwResults');
      kwResultsContainer.innerHTML = '';
      
      targets.forEach(target => {
        const regex = new RegExp('\\b' + target + '\\b', 'gi');
        const count = (text.match(regex) || []).length;
        const div = document.createElement('div');
        div.className = 'kw-result-item';
        div.innerHTML = `<span>${target}</span><strong style="color:${count>0?'var(--green)':'#EF4444'}">${count}</strong>`;
        kwResultsContainer.appendChild(div);
      });
    };
    contentEditor.addEventListener('input', analyzeContent);
    targetKwsInput.addEventListener('input', analyzeContent);
  }

});

/* =========================================
   SEO Command Center - JavaScript Logic
   ========================================= */

document.addEventListener('DOMContentLoaded', () => {
  // --- Security & API Configuration ---
  const API_BASE = window.location.hostname === 'localhost' ? 'http://localhost:4001' : 'https://haiil.pro.et';
  const getDashboardApiKey = () => {
    let key = sessionStorage.getItem('haiil_seo_api_key') || '';
    if (!key) {
      key = window.prompt('Enter SEO Dashboard API Key:') || '';
      if (key) sessionStorage.setItem('haiil_seo_api_key', key.trim());
    }
    return key.trim();
  };

  const originalFetch = window.fetch;
  window.fetch = async function() {
    let [resource, config] = arguments;
    
    if (typeof resource === 'string' && resource.includes('/api/')) {
      // Dynamically replace hardcoded localhost with the correct environment API_BASE
      if (resource.includes('http://localhost:4001')) {
        resource = resource.replace('http://localhost:4001', API_BASE);
      } else if (!resource.startsWith('http')) {
        resource = API_BASE + resource;
      }
      
      // Inject the session-supplied API Key
      config = config || {};
      const key = getDashboardApiKey();
      config.headers = { ...config.headers, ...(key ? { 'X-API-Key': key } : {}) };
    }
    
    const response = await originalFetch.call(this, resource, config);
    if (response.status === 401 && typeof resource === 'string' && resource.includes('/api/')) {
      sessionStorage.removeItem('haiil_seo_api_key');
    }
    return response;
  };
  // ------------------------------------

  // --- Utility Functions ---
  const escapeHTML = (str) => {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag]));
  };
  // ------------------------------------

  // --- 1. Theme Toggle Logic ---
  const themeToggle = document.getElementById('themeToggle');
  let isLightMode = localStorage.getItem('haiil_seo_theme') === 'light';

  if (isLightMode) {
    document.documentElement.setAttribute('data-theme', 'light');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }

  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      isLightMode = !isLightMode;
      if (isLightMode) {
        document.documentElement.setAttribute('data-theme', 'light');
        localStorage.setItem('haiil_seo_theme', 'light');
      } else {
        document.documentElement.removeAttribute('data-theme');
        localStorage.setItem('haiil_seo_theme', 'dark');
      }
    });
  }


  // --- 1.5 Mobile Menu Logic ---
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const sidebar = document.querySelector('.sidebar');
  
  if (mobileMenuBtn && sidebar) {
    mobileMenuBtn.addEventListener('click', () => {
      sidebar.classList.toggle('mobile-open');
    });

    // Close sidebar when a navigation link is clicked (on mobile)
    const navLinks = sidebar.querySelectorAll('.nav-item');
    navLinks.forEach(link => {
      link.addEventListener('click', () => {
        if (window.innerWidth <= 900) {
          sidebar.classList.remove('mobile-open');
        }
      });
    });
  }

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
    'view-optimizer': { title: 'Content Optimizer', sub: 'Analyze your articles for SEO best practices.' },
    'view-crm': { title: 'Backlink CRM', sub: 'Manage your link-building outreach campaigns.' },
    'view-meta': { title: 'Meta Tag Generator', sub: 'Preview and generate optimal search snippets.' },
    'view-competitor': { title: 'Competitor Intel', sub: 'Track your rivals and exploit their weaknesses.' },
    'view-ai': { title: 'AI Content Writer', sub: 'Automatically generate SEO-optimized HTML articles.' },
    'view-mass': { title: 'Mass Page Generator', sub: 'Programmatically generate localized landing pages.' },
    'view-social': { title: 'Social Media Generator', sub: 'Write viral fitness captions instantly.' },
    'view-playbook': { title: 'The SEO Playbook', sub: 'Your master guide to ranking in Ethiopia.' }
  };

  function activateView(targetId) {
    const item = Array.from(navItems).find(n => n.getAttribute('data-target') === targetId);
    if (!item) return;

    navItems.forEach(n => n.classList.remove('active'));
    item.classList.add('active');

    pageViews.forEach(view => {
      if (view.id === targetId) view.classList.add('active');
      else view.classList.remove('active');
    });

    if (pageHeaders[targetId]) {
      mainTitle.textContent = pageHeaders[targetId].title;
      mainSubtitle.textContent = pageHeaders[targetId].sub;
    }
  }

  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const targetId = item.getAttribute('data-target');
      window.location.hash = targetId;
    });
  });

  function handleHashChange() {
    let hash = window.location.hash.replace('#', '');
    if (!hash || !pageHeaders[hash]) {
      hash = 'view-overview'; // default
      // Don't modify the URL if it's empty to keep it clean, just show overview
    }
    activateView(hash);
  }

  window.addEventListener('hashchange', handleHashChange);
  // Initial load
  handleHashChange();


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


  // --- 4. Local SEO Builder (JSON-LD) ---
  const schemaInputs = ['lbName', 'lbType', 'lbPhone', 'lbStreet', 'lbCity'];
  const schemaOutput = document.getElementById('schemaOutput');
  const schemaDeployBtn = document.getElementById('schemaDeployBtn');
  const deployStatus = document.getElementById('deployStatus');
  
  let currentSchemaString = '';

  function generateSchema() {
    if (!schemaOutput) return;
    const data = {};
    schemaInputs.forEach(id => {
      const el = document.getElementById(id);
      if (el) data[id] = el.value || '';
    });

    const schema = {
      "@context": "https://schema.org",
      "@type": data.lbType || "HealthClub",
      "name": data.lbName || "Haiil Fitness",
      "telephone": data.lbPhone,
      "address": {
        "@type": "PostalAddress",
        "streetAddress": data.lbStreet,
        "addressLocality": data.lbCity,
        "addressCountry": "ET"
      }
    };
    
    currentSchemaString = JSON.stringify(schema, null, 2);
    schemaOutput.textContent = `<script type="application/ld+json">\n${currentSchemaString}\n</script>`;
    
    if (schemaDeployBtn && currentSchemaString) {
      schemaDeployBtn.style.display = 'block';
    }
  }

  schemaInputs.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', generateSchema);
  });
  
  // Initial generate
  generateSchema();

  if (schemaDeployBtn) {
    schemaDeployBtn.addEventListener('click', async () => {
      if (!currentSchemaString) return;
      
      schemaDeployBtn.innerHTML = '<i data-lucide="loader-2" class="spin"></i> Deploying...';
      deployStatus.style.display = 'none';
      
      try {
        const response = await fetch('http://localhost:4001/api/inject-schema', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ schemaString: currentSchemaString })
        });
        
        const data = await response.json();
        
        if (data.success) {
          deployStatus.innerHTML = '<i data-lucide="check-circle"></i> ' + data.message;
          deployStatus.style.display = 'flex';
        } else {
          deployStatus.innerHTML = '<i data-lucide="x-circle"></i> Error: ' + data.error;
          deployStatus.style.color = '#EF4444';
          deployStatus.style.display = 'flex';
        }
      } catch (err) {
        deployStatus.innerHTML = '<i data-lucide="x-circle"></i> Connection Failed. Is the automation server running?';
        deployStatus.style.color = '#EF4444';
        deployStatus.style.display = 'flex';
      }
      
      schemaDeployBtn.innerHTML = '<i data-lucide="upload-cloud"></i> Deploy to Website';
      lucide.createIcons();
    });
  }


  // --- 5. Google Lighthouse API Scanner (PRO) ---
  const scanBtn = document.getElementById('scanBtn');
  const auditUrl = document.getElementById('auditUrl');
  const auditResults = document.getElementById('auditResults');
  const auditLoading = document.getElementById('auditLoading');
  const vitalsBody = document.getElementById('vitalsBody');
  
  const googleApiKey = document.getElementById('googleApiKey');
  const saveApiBtn = document.getElementById('saveApiBtn');
  
  if (googleApiKey && saveApiBtn) {
    const savedKey = localStorage.getItem('haiil_google_api_key');
    if (savedKey) googleApiKey.value = savedKey;
    
    saveApiBtn.addEventListener('click', () => {
      const key = googleApiKey.value.trim();
      localStorage.setItem('haiil_google_api_key', key);
      saveApiBtn.innerHTML = '<i data-lucide="check"></i> Saved';
      saveApiBtn.style.color = 'var(--green)';
      saveApiBtn.style.borderColor = 'var(--green)';
      lucide.createIcons();
      setTimeout(() => {
        saveApiBtn.innerHTML = 'Save Key';
        saveApiBtn.style.color = '';
        saveApiBtn.style.borderColor = '';
      }, 2000);
    });
  }

  function updateRing(id, score) {
    const circle = document.getElementById(`circle-${id}`);
    const text = document.getElementById(`score-${id}`);
    if (!circle || !text) return;
    
    // Score is 0-1 from API, convert to 0-100
    const percentage = Math.round(score * 100);
    text.textContent = percentage;
    circle.setAttribute('stroke-dasharray', `${percentage}, 100`);

    // Colors
    circle.classList.remove('green', 'orange', 'red');
    text.classList.remove('green', 'orange', 'red');
    
    let colorClass = 'red';
    if (percentage >= 90) colorClass = 'green';
    else if (percentage >= 50) colorClass = 'orange';
    
    circle.classList.add(colorClass);
    text.classList.add(colorClass);
  }

  if (scanBtn) {
    scanBtn.addEventListener('click', async () => {
      let targetUrl = auditUrl.value.trim();
      if (!targetUrl) return;
      if (!targetUrl.startsWith('http')) targetUrl = 'https://' + targetUrl;
      
      scanBtn.disabled = true;
      scanBtn.innerHTML = '<i data-lucide="loader-2" class="spin"></i> Scanning...';
      auditResults.style.display = 'none';
      auditLoading.style.display = 'block';
      lucide.createIcons();
      
      try {
        const apiKey = localStorage.getItem('haiil_google_api_key');
        let keyParam = '';
        if (apiKey) keyParam = `&key=${apiKey}`;
        
        // Official Google PageSpeed Insights API
        const apiUrl = `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(targetUrl)}&category=performance&category=accessibility&category=best-practices&category=seo${keyParam}`;
        
        const response = await fetch(apiUrl);
        if (!response.ok) {
          if (response.status === 429) {
            throw new Error('Google API Rate Limit Reached. Please wait 1 minute before scanning again.');
          }
          throw new Error('API Request Failed');
        }
        
        const data = await response.json();
        const categories = data.lighthouseResult.categories;
        const audits = data.lighthouseResult.audits;

        // Update Rings
        updateRing('perf', categories.performance?.score || 0);
        updateRing('acc', categories.accessibility?.score || 0);
        updateRing('bp', categories['best-practices']?.score || 0);
        updateRing('seo', categories.seo?.score || 0);

        // Update Core Web Vitals Table
        const metrics = [
          { name: 'First Contentful Paint', id: 'first-contentful-paint' },
          { name: 'Speed Index', id: 'speed-index' },
          { name: 'Total Blocking Time', id: 'total-blocking-time' },
          { name: 'Cumulative Layout Shift', id: 'cumulative-layout-shift' }
        ];

        vitalsBody.innerHTML = '';
        metrics.forEach(m => {
          const audit = audits[m.id];
          if (audit) {
            const tr = document.createElement('tr');
            let statusBadge = '<span style="color:#EF4444;font-weight:600">Poor</span>';
            if (audit.score >= 0.9) statusBadge = '<span style="color:#0CCE6B;font-weight:600">Good</span>';
            else if (audit.score >= 0.5) statusBadge = '<span style="color:#FFA400;font-weight:600">Needs Work</span>';
            
            tr.innerHTML = `
              <td><strong>${m.name}</strong><br><span style="font-size:12px;color:var(--text-muted)">${audit.description.split('.')[0]}</span></td>
              <td style="font-family:monospace;font-size:14px;background:var(--bg-main);padding:4px 8px;border-radius:4px;display:inline-block;margin-top:8px;">${audit.displayValue}</td>
              <td>${statusBadge}</td>
            `;
            vitalsBody.appendChild(tr);
          }
        });

      } catch (err) {
        console.error(err);
        if (err.message.includes('Rate Limit')) {
          alert(err.message);
        } else {
          alert('Error fetching Lighthouse data. Please ensure the URL is publicly accessible and try again.');
        }
      }
      
      auditLoading.style.display = 'none';
      auditResults.style.display = 'block';
      scanBtn.disabled = false;
      scanBtn.innerHTML = '<i data-lucide="zap"></i> Run Lighthouse Scan';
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


  // --- 8. Backlink CRM Logic (PRO) ---
  let crmLinks = JSON.parse(localStorage.getItem('haiil_crm')) || [];
  const crmSite = document.getElementById('crmSite');
  const crmUrl = document.getElementById('crmUrl');
  const crmStatus = document.getElementById('crmStatus');
  const addCrmBtn = document.getElementById('addCrmBtn');
  const crmTableBody = document.getElementById('crmTableBody');

  function renderCrm() {
    if (!crmTableBody) return;
    crmTableBody.innerHTML = '';
    crmLinks.forEach(link => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${link.site}</strong></td>
        <td><a href="https://${link.url}" target="_blank" style="color:var(--primary);text-decoration:none;">${link.url}</a></td>
        <td><span class="progress-wrap">${link.status}</span></td>
        <td><button class="delete-btn crm-del" data-id="${link.id}"><i data-lucide="trash-2"></i></button></td>
      `;
      crmTableBody.appendChild(tr);
    });
    lucide.createIcons();
    document.querySelectorAll('.crm-del').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const idToRemove = parseInt(e.currentTarget.getAttribute('data-id'));
        crmLinks = crmLinks.filter(k => k.id !== idToRemove);
        localStorage.setItem('haiil_crm', JSON.stringify(crmLinks));
        renderCrm();
      });
    });
  }

  if (addCrmBtn) {
    addCrmBtn.addEventListener('click', () => {
      if (!crmSite.value || !crmUrl.value) return;
      crmLinks.push({ id: Date.now(), site: crmSite.value, url: crmUrl.value.replace('https://',''), status: crmStatus.value });
      localStorage.setItem('haiil_crm', JSON.stringify(crmLinks));
      crmSite.value = ''; crmUrl.value = '';
      renderCrm();
    });
    renderCrm();
  }


  // --- 9. Google Search Preview & Meta Generator (PRO) ---
  const metaTitleInput = document.getElementById('metaTitle');
  const metaDescInput = document.getElementById('metaDesc');
  const titleCount = document.getElementById('titleCount');
  const descCount = document.getElementById('descCount');
  const gpTitle = document.getElementById('gpTitle');
  const gpDesc = document.getElementById('gpDesc');
  const metaOutput = document.getElementById('metaOutput');

  function updateMetaPreview() {
    if (!metaTitleInput) return;
    const titleText = metaTitleInput.value;
    const descText = metaDescInput.value;

    // Update Counters
    titleCount.textContent = `${titleText.length}/60 characters`;
    titleCount.style.color = titleText.length > 60 ? '#EF4444' : 'var(--text-muted)';
    
    descCount.textContent = `${descText.length}/160 characters`;
    descCount.style.color = descText.length > 160 ? '#EF4444' : 'var(--text-muted)';

    // Update Google Preview
    gpTitle.textContent = titleText || 'Your Page Title';
    gpDesc.textContent = descText || 'Your page description will appear here in the search results.';

    // Generate HTML
    const htmlCode = `<!-- Paste inside <head> -->\n<title>${titleText}</title>\n<meta name="description" content="${descText}">`;
    metaOutput.textContent = htmlCode;
  }

  if (metaTitleInput && metaDescInput) {
    metaTitleInput.addEventListener('input', updateMetaPreview);
    metaDescInput.addEventListener('input', updateMetaPreview);
    updateMetaPreview();
  }


  // --- 10. Competitor Intel Tracker (PRO) ---
  let competitors = JSON.parse(localStorage.getItem('haiil_competitors')) || [];
  const compName = document.getElementById('compName');
  const compUrl = document.getElementById('compUrl');
  const compWeak = document.getElementById('compWeak');
  const addCompBtn = document.getElementById('addCompBtn');
  const compTableBody = document.getElementById('compTableBody');

  function renderCompetitors() {
    if (!compTableBody) return;
    compTableBody.innerHTML = '';
    competitors.forEach(comp => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${comp.name}</strong></td>
        <td><a href="https://${comp.url}" target="_blank" style="color:var(--primary);text-decoration:none;">${comp.url}</a></td>
        <td>${comp.weakness}</td>
        <td><button class="delete-btn comp-del" data-id="${comp.id}"><i data-lucide="trash-2"></i></button></td>
      `;
      compTableBody.appendChild(tr);
    });
    lucide.createIcons();
    document.querySelectorAll('.comp-del').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const idToRemove = parseInt(e.currentTarget.getAttribute('data-id'));
        competitors = competitors.filter(k => k.id !== idToRemove);
        localStorage.setItem('haiil_competitors', JSON.stringify(competitors));
        renderCompetitors();
      });
    });
  }

  if (addCompBtn) {
    addCompBtn.addEventListener('click', () => {
      if (!compName.value) return;
      competitors.push({ id: Date.now(), name: compName.value, url: compUrl.value.replace('https://',''), weakness: compWeak.value });
      localStorage.setItem('haiil_competitors', JSON.stringify(competitors));
      compName.value = ''; compUrl.value = ''; compWeak.value = '';
      renderCompetitors();
    });
    renderCompetitors();
  }


  // --- 11. Export to CSV Engine (PRO) ---
  function downloadCSV(filename, rows) {
    const processRow = function (row) {
      let finalVal = '';
      for (let j = 0; j < row.length; j++) {
        let innerValue = row[j] === null ? '' : row[j].toString();
        if (row[j] instanceof Date) innerValue = row[j].toLocaleString();
        let result = innerValue.replace(/"/g, '""');
        if (result.search(/("|,|\n)/g) >= 0) result = '"' + result + '"';
        if (j > 0) finalVal += ',';
        finalVal += result;
      }
      return finalVal + '\n';
    };

    let csvFile = '';
    for (let i = 0; i < rows.length; i++) csvFile += processRow(rows[i]);

    const blob = new Blob([csvFile], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", filename);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  }

  const exportKwsBtn = document.getElementById('exportKwsBtn');
  if (exportKwsBtn) {
    exportKwsBtn.addEventListener('click', () => {
      const data = [['Keyword', 'Rank', 'Difficulty']];
      trackedKeywords.forEach(kw => data.push([kw.text, kw.rank, kw.diff]));
      downloadCSV('haiil_keywords.csv', data);
    });
  }

  const exportCrmBtn = document.getElementById('exportCrmBtn');
  if (exportCrmBtn) {
    exportCrmBtn.addEventListener('click', () => {
      const data = [['Website Name', 'Target URL', 'Status']];
      crmLinks.forEach(link => data.push([link.site, link.url, link.status]));
      downloadCSV('haiil_backlinks.csv', data);
    });
  }


  // --- 12. AI Content Generator Engine (DYNAMIC) ---
  const aiKeyword = document.getElementById('aiKeyword');
  const aiAudience = document.getElementById('aiAudience');
  const aiTone = document.getElementById('aiTone');
  const genAiBtn = document.getElementById('genAiBtn');
  const aiResultArea = document.getElementById('aiResultArea');
  const aiOutput = document.getElementById('aiOutput');
  const aiLivePreview = document.getElementById('aiLivePreview');
  const aiDensityVal = document.getElementById('aiDensityVal');
  const aiDensityFill = document.getElementById('aiDensityFill');
  const aiWordCount = document.getElementById('aiWordCount');
  const aiTabs = document.querySelectorAll('.ai-tab');
  const aiPanes = document.querySelectorAll('.ai-pane');
  const aiCopyCodeBtn = document.getElementById('aiCopyCodeBtn');
  const aiDownloadBtn = document.getElementById('aiDownloadBtn');
  const aiDeployBtn = document.getElementById('aiDeployBtn');

  // Tab switching logic
  aiTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      aiTabs.forEach(t => t.classList.remove('active'));
      aiPanes.forEach(p => p.style.display = 'none');
      tab.classList.add('active');
      document.getElementById(tab.dataset.tab).style.display = 'block';
    });
  });

  if (genAiBtn) {
    genAiBtn.addEventListener('click', async () => {
      const kw = aiKeyword.value.trim() || 'Smart Fitness';
      const aud = aiAudience.value;
      const tone = aiTone ? aiTone.value : 'Professional';
      
      genAiBtn.innerHTML = '<i data-lucide="loader-2" class="spin"></i> Generating...';
      aiResultArea.style.display = 'none';
      
      try {
        const response = await fetch('http://localhost:4001/api/generate-article', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ keyword: kw, tone, audience: aud })
        });
        
        const data = await response.json();
        
        if (!data.success) {
          throw new Error(data.error || 'Failed to generate from Gemini');
        }

        const articleHTML = data.html;
        
        // Calculate basic stats for the dashboard
        // Strip HTML tags for word count
        const textOnly = articleHTML.replace(/<[^>]*>?/gm, '');
        const wordCount = textOnly.split(/\\s+/).filter(w => w.length > 0).length;
        
        const kwRegex = new RegExp(kw, 'gi');
        const kwCount = (textOnly.match(kwRegex) || []).length;
        const kwWords = kw.split(' ').length;
        let density = wordCount > 0 ? ((kwCount * kwWords) / wordCount) * 100 : 0;
        
        // Update Code View
        aiOutput.textContent = articleHTML;
        
        // Update Live Preview (strip comments for render)
        aiLivePreview.innerHTML = articleHTML.replace(/<!--[\\s\\S]*?-->/g, '');
        
        // Update Stats
        aiWordCount.textContent = wordCount;
        aiDensityVal.textContent = density.toFixed(1) + '%';
        
        // Update Progress Bar
        let color = '#EF4444'; // Red
        if (density >= 1.0 && density <= 3.0) color = 'var(--green)'; // Good
        else if (density > 3.0 && density <= 4.0) color = '#FFA400'; // Orange
        
        aiDensityFill.style.width = Math.min(density * 10, 100) + '%';
        aiDensityFill.style.backgroundColor = color;
        aiDensityVal.style.color = color;
        
        // Show UI
        aiResultArea.style.display = 'block';
        
      } catch (err) {
        alert('AI Generation failed: ' + err.message);
      } finally {
        genAiBtn.innerHTML = '<i data-lucide="bot"></i> Generate Article';
        lucide.createIcons();
      }
    });
  }

  // Export Actions
  if (aiCopyCodeBtn) {
    aiCopyCodeBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(aiOutput.textContent);
      const originalText = aiCopyCodeBtn.innerHTML;
      aiCopyCodeBtn.innerHTML = '<i data-lucide="check"></i> Copied!';
      lucide.createIcons();
      setTimeout(() => {
        aiCopyCodeBtn.innerHTML = originalText;
        lucide.createIcons();
      }, 2000);
    });
  }

  if (aiDownloadBtn) {
    aiDownloadBtn.addEventListener('click', () => {
      const blob = new Blob([aiOutput.textContent], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `seo-article-${Date.now()}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
  }

  if (aiDeployBtn) {
    aiDeployBtn.addEventListener('click', async () => {
      const html = aiOutput.textContent;
      const keyword = aiKeyword.value.trim() || 'Smart Fitness';
      const title = `The Ultimate Guide to ${keyword}`;
      
      if (!html) return alert('Generate an article first!');
      
      const originalHtml = aiDeployBtn.innerHTML;
      aiDeployBtn.innerHTML = '<i data-lucide="loader-2" class="spin"></i> Deploying...';
      aiDeployBtn.disabled = true;
      lucide.createIcons();
      
      try {
        const response = await fetch('http://localhost:4001/api/publish-article', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ html, keyword, title })
        });
        
        const data = await response.json();
        
        if (data.success) {
          aiDeployBtn.innerHTML = '<i data-lucide="check-circle"></i> Live on Website!';
          aiDeployBtn.style.background = '#059669'; // darker green
          setTimeout(() => {
            aiDeployBtn.innerHTML = originalHtml;
            aiDeployBtn.style.background = '#10b981';
            aiDeployBtn.disabled = false;
            lucide.createIcons();
          }, 3000);
        } else {
          throw new Error(data.error);
        }
      } catch (err) {
        alert('Deployment failed: Is the local server running? (node server.js)');
        aiDeployBtn.innerHTML = originalHtml;
        aiDeployBtn.disabled = false;
        lucide.createIcons();
      }
    });
  }

  // --- 12.5 Published Articles Manager ---
  const articlesTableBody = document.getElementById('articlesTableBody');
  const refreshArticlesBtn = document.getElementById('refreshArticlesBtn');

  const fetchArticles = async () => {
    if (!articlesTableBody) return;
    try {
      const res = await fetch('http://localhost:4001/api/articles');
      const articles = await res.json();
      
      if (articles.length === 0) {
        articlesTableBody.innerHTML = '<tr><td colspan="3" style="text-align: center; padding: 24px; color: var(--text-muted);">No published articles found.</td></tr>';
        return;
      }
      
      articlesTableBody.innerHTML = articles.map(art => `
        <tr style="border-bottom: 1px solid var(--border);">
          <td style="padding: 12px;"><strong>${art.title}</strong><br><small style="color: var(--text-muted);">${art.slug}</small></td>
          <td style="padding: 12px;"><a href="${art.url}" target="_blank" style="color: var(--primary); text-decoration: none; font-size: 13px;">${art.url}</a></td>
          <td style="padding: 12px; text-align: right;">
            <a href="${art.url}" target="_blank" class="btn btn-outline btn-sm" title="View Article" style="padding: 6px 10px; margin-right: 4px;"><i data-lucide="external-link"></i></a>
            <button class="btn btn-outline btn-sm copy-art" data-url="${art.url}" title="Copy Link" style="padding: 6px 10px; margin-right: 4px;"><i data-lucide="copy"></i></button>
            <button class="btn btn-outline btn-sm del-art" data-slug="${art.slug}" title="Delete Article" style="padding: 6px 10px; color: #EF4444; border-color: rgba(239, 68, 68, 0.2);"><i data-lucide="trash-2"></i></button>
          </td>
        </tr>
      `).join('');
      
      lucide.createIcons();
      
      document.querySelectorAll('.copy-art').forEach(btn => {
        btn.addEventListener('click', (e) => {
          navigator.clipboard.writeText(e.currentTarget.dataset.url);
          const icon = e.currentTarget.innerHTML;
          e.currentTarget.innerHTML = '<i data-lucide="check"></i>';
          lucide.createIcons();
          setTimeout(() => { e.currentTarget.innerHTML = icon; lucide.createIcons(); }, 2000);
        });
      });
      
      document.querySelectorAll('.del-art').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          if(!confirm('Are you sure you want to completely delete this article?')) return;
          const slug = e.currentTarget.dataset.slug;
          e.currentTarget.innerHTML = '<i data-lucide="loader-2" class="spin"></i>';
          lucide.createIcons();
          
          try {
            await fetch(`http://localhost:4001/api/articles/${slug}`, { method: 'DELETE' });
            fetchArticles();
          } catch (err) {
            alert('Failed to delete.');
            fetchArticles();
          }
        });
      });
      
    } catch (err) {
      articlesTableBody.innerHTML = '<tr><td colspan="3" style="text-align: center; padding: 24px; color: #EF4444;">Server offline. Run: node server.js</td></tr>';
    }
  };

  if (refreshArticlesBtn) {
    refreshArticlesBtn.addEventListener('click', fetchArticles);
    // Add a hook to refresh when a new article is successfully deployed
    const originalDeployCb = aiDeployBtn.onclick;
    // (We will just fetch normally on load)
  }
  
  // Initial fetch
  setTimeout(fetchArticles, 500);

  // --- 13. Programmatic Mass Page Generator (AUTO) ---
  const massTitle = document.getElementById('massTitle');
  const massCities = document.getElementById('massCities');
  const genMassBtn = document.getElementById('genMassBtn');
  const massOutputContainer = document.getElementById('massOutputContainer');

  if (genMassBtn) {
    genMassBtn.addEventListener('click', () => {
      const template = massTitle.value;
      const cities = massCities.value.split(',').map(c => c.trim()).filter(c => c);
      
      if (!template || cities.length === 0) return;
      
      massOutputContainer.innerHTML = '';
      
      cities.forEach(city => {
        const pageTitle = template.replace(/{City}/gi, city);
        
        const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${pageTitle}</title>
  <meta name="description" content="Looking for the best fitness experience in ${city}? Join Haiil today and transform your body.">
</head>
<body>
  <main>
    <h1>${pageTitle}</h1>
    <p>Welcome to the premier smart fitness destination in <strong>${city}</strong>.</p>
    <!-- Your local SEO content here -->
  </main>
</body>
</html>`.trim();
        
        const wrapper = document.createElement('div');
        wrapper.innerHTML = `
          <div style="font-size: 14px; font-weight: 600; margin-bottom: 8px;">Generated: ${city}.html</div>
          <div class="code-block" style="white-space: pre-wrap;">${html.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>
        `;
        massOutputContainer.appendChild(wrapper);
      });
    });
  }

  // --- 14. CRM Outreach Templates Modal ---
  const crmTemplatesBtn = document.getElementById('crmTemplatesBtn');
  const crmModal = document.getElementById('crmModal');
  const closeModalBtn = document.getElementById('closeModalBtn');

  if (crmTemplatesBtn && crmModal && closeModalBtn) {
    crmTemplatesBtn.addEventListener('click', () => {
      crmModal.style.display = 'flex';
    });
    closeModalBtn.addEventListener('click', () => {
      crmModal.style.display = 'none';
    });
    crmModal.addEventListener('click', (e) => {
      if (e.target === crmModal) crmModal.style.display = 'none';
    });
  }

  // --- 15. Social Post Generator Engine (AUTO) ---
  const socialTopic = document.getElementById('socialTopic');
  const socialPlatform = document.getElementById('socialPlatform');
  const genSocialBtn = document.getElementById('genSocialBtn');
  const socialOutput = document.getElementById('socialOutput');
  
  const modeInstant = document.getElementById('modeInstant');
  const modeSchedule = document.getElementById('modeSchedule');
  const modeSlider = document.getElementById('modeSlider');
  const scheduleFields = document.getElementById('scheduleFields');
  const socialDateTime = document.getElementById('socialDateTime');
  const socialPhone = document.getElementById('socialPhone');
  const queueStatusBox = document.getElementById('queueStatusBox');
  const queueStatusText = document.getElementById('queueStatusText');
  
  let currentMode = 'schedule';

  if(modeSchedule && modeInstant && modeSlider) {
    modeSchedule.addEventListener('click', () => {
      // Schedule mode active
      currentMode = 'schedule';
      scheduleFields.style.display = 'flex';
      
      modeSlider.style.transform = 'translateX(0)';
      modeSchedule.style.color = 'white';
      modeInstant.style.color = 'var(--text-muted)';
      
      genSocialBtn.innerHTML = '<i data-lucide="clock" style="width: 16px; height: 16px;"></i> <span>Queue Post</span>';
      
      const tw = document.getElementById('timelineWrapper');
      const te = document.getElementById('timelineEmptyState');
      const so = document.getElementById('socialOutput');
      if (tw && currentTimelineTab === 'upcoming') tw.style.display = 'flex';
      if (te && currentTimelineTab === 'upcoming' && allPostsData.filter(p=>p.status==='pending').length === 0) te.style.display = 'flex';
      if (so) so.style.display = 'none';
      
      // Re-render timeline when switching back to schedule mode
      if (typeof renderTimeline === 'function') {
        renderTimeline();
      }
      
      if(window.lucide) window.lucide.createIcons();
    });

    modeInstant.addEventListener('click', () => {
      // Instant mode active
      currentMode = 'instant';
      scheduleFields.style.display = 'none';
      
      modeSlider.style.transform = 'translateX(100%)';
      modeInstant.style.color = 'white';
      modeSchedule.style.color = 'var(--text-muted)';
      
      genSocialBtn.innerHTML = '<i data-lucide="zap" style="width: 16px; height: 16px;"></i> <span>Generate Now</span>';
      
      const tw = document.getElementById('timelineWrapper');
      const te = document.getElementById('timelineEmptyState');
      const so = document.getElementById('socialOutput');
      if(tw) tw.style.display = 'none';
      if(te) te.style.display = 'none';
      if(so) so.style.display = 'flex';
      
      if(window.lucide) window.lucide.createIcons();
    });
  }

  if (genSocialBtn) {
    genSocialBtn.addEventListener('click', async () => {
      const topic = socialTopic.value.trim() || 'Smart Gym Innovation';
      const platform = socialPlatform.value;
      
      if (currentMode === 'schedule') {
        const postDate = socialDateTime.value;
        const phone = socialPhone.value.trim();
        if (!postDate || !phone) return alert('Please enter both date/time and phone number to schedule!');
        
        genSocialBtn.innerHTML = '<i data-lucide="loader-2" class="spin"></i> Queuing...';
        if (window.lucide) lucide.createIcons();
        
        try {
          const res = await fetchWithFailover('/api/schedule-social', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ topic, platform, postDate, phone })
          });
          const data = await res.json();
          if (data.success) {
            queueStatusText.textContent = `We will text ${phone} on ${new Date(postDate).toLocaleString()} with the AI generated assets.`;
            queueStatusBox.style.display = 'block';
            setTimeout(() => queueStatusBox.style.display = 'none', 8000);
            if (typeof loadScheduledPosts === 'function') loadScheduledPosts();
          } else {
            alert('Failed to schedule: ' + data.error);
          }
        } catch (err) {
          alert('Error: ' + err.message);
        }
        
        genSocialBtn.innerHTML = '<i data-lucide="clock"></i> Queue Post';
        if (window.lucide) lucide.createIcons();
        return;
      }
      
      // INSTANT MODE
      genSocialBtn.innerHTML = '<i data-lucide="loader-2" class="spin"></i> Generating...';
      socialOutput.innerHTML = '<div style="text-align:center; padding: 40px; color: var(--text-muted);"><i data-lucide="loader-2" class="spin" style="width:32px;height:32px;margin-bottom:16px;"></i><br>Generating post and images...</div>';
      if (window.lucide) lucide.createIcons();
      
      try {
        const response = await fetchWithFailover('/api/generate-social', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ topic, platform })
        });
        
        const resData = await response.json();
        if (resData.success) {
          const { caption, tags, imagePrompt } = resData.data; // FIXED typo here
          
          let html = `<div style="display: flex; flex-direction: column; width: 100%; align-items: center; gap: 24px;">`;
          
          html += `
            <div class="social-mockup">
              <div class="mockup-header">
                <div class="mockup-avatar"><i data-lucide="user" style="width: 20px; height: 20px;"></i></div>
                <div class="mockup-meta">
                  <strong>Haiil Fitness</strong>
                  <span>Just now • Generated by AI</span>
                </div>
              </div>
              
              <div class="mockup-body">
                <div class="mockup-caption">${escapeHTML(caption)}</div>
                ${!caption.includes('#') && tags ? `<div class="mockup-tags" style="margin-top: 8px;">${escapeHTML(tags.join(' '))}</div>` : ''}
              </div>
              
              <div class="mockup-actions">
                <button class="mockup-action-btn" onclick="navigator.clipboard.writeText('${caption.replace(/'/g, "\\'")} ' + '${(tags||[]).join(' ')}')">
                  <i data-lucide="copy" style="width: 14px; height: 14px;"></i> Copy Text
                </button>
              </div>
            </div>
          `;
          
          if (imagePrompt) {
            const basePrompt = imagePrompt + ", highly detailed, cinematic lighting, instagram photo style, real people, photorealistic, 4k";
            const query = encodeURIComponent(basePrompt);
            
            html += `<div style="width: 100%; max-width: 450px; padding-top: 16px; border-top: 1px solid var(--border);">`;
            html += `<h4 style="font-size: 14px; margin-bottom: 12px; color: var(--text-main);"><i data-lucide="image" style="width: 16px; height: 16px; display: inline-block; vertical-align: middle; margin-right: 6px;"></i> Step 2: Choose Your Image (10 Options)</h4>`;
            html += `<p style="font-size: 12px; color: var(--text-muted); margin-bottom: 16px;">These are 10 unique, copyright-free, highly-realistic stock photos generated specifically for this post. Right click to save your favorite!</p>`;
            
            html += `<div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px;">`;
            
            for(let i = 1; i <= 10; i++) {
              const seed = Math.floor(Math.random() * 1000000);
              const imgUrl = `https://image.pollinations.ai/prompt/${query}?width=1080&height=1080&nologo=true&seed=${seed}`;
              
              html += `
                <div style="border-radius: var(--radius); overflow: hidden; border: 1px solid var(--border); background: var(--bg-body); aspect-ratio: 1/1; position: relative;">
                  <img data-src="${imgUrl}" class="staggered-ai-img" src="https://placehold.co/1080x1080/1a1a1a/333333?text=Loading..." alt="Option ${i}" style="width: 100%; height: 100%; object-fit: cover; position: absolute; top: 0; left: 0;" onerror="this.onerror=null; this.src='https://placehold.co/1080x1080/1a1a1a/333333?text=Timeout';" />
                </div>
              `;
            }
            html += `</div></div>`;
          }
          
          html += `</div>`; // Close the column flex wrapper
          
          socialOutput.innerHTML = html;
          if (window.lucide) window.lucide.createIcons();
          
          // Execute staggered loading to prevent API timeout
          const stgImgs = socialOutput.querySelectorAll('.staggered-ai-img');
          stgImgs.forEach((img, index) => {
            setTimeout(() => {
              img.src = img.getAttribute('data-src');
            }, index * 500); // Wait 500ms between each image request
          });
          
        } else {
          socialOutput.textContent = 'Error: ' + resData.error;
        }
      } catch (error) {
        socialOutput.textContent = 'Connection Error: ' + error.message;
      }
      
      genSocialBtn.innerHTML = '<i data-lucide="sparkles"></i> Generate AI Post';
      if (window.lucide) lucide.createIcons();
    });
  }

  // --- 16. Load Scheduled Posts UI (Timeline) ---
  const tabUpcoming = document.getElementById('tabUpcoming');
  const tabHistory = document.getElementById('tabHistory');
  const upcomingCount = document.getElementById('upcomingCount');
  const generatedCount = document.getElementById('generatedCount');
  const timelineWrapper = document.getElementById('timelineWrapper');
  const timelineEmptyState = document.getElementById('timelineEmptyState');
  const instantSocialOutput = document.getElementById('socialOutput');
  
  let allPostsData = [];
  let editingPostId = null;
  let currentTimelineTab = 'upcoming'; // 'upcoming' or 'history'

  if (tabUpcoming && tabHistory) {
    tabUpcoming.addEventListener('click', () => {
      currentTimelineTab = 'upcoming';
      tabUpcoming.style.color = 'var(--primary)';
      tabUpcoming.style.borderBottomColor = 'var(--primary)';
      tabHistory.style.color = 'var(--text-muted)';
      tabHistory.style.borderBottomColor = 'transparent';
      tabUpcoming.style.fontWeight = '600';
      tabHistory.style.fontWeight = '500';
      instantSocialOutput.style.display = 'none';
      timelineWrapper.style.display = 'flex';
      renderTimeline();
    });
    
    tabHistory.addEventListener('click', () => {
      currentTimelineTab = 'history';
      tabHistory.style.color = 'var(--primary)';
      tabHistory.style.borderBottomColor = 'var(--primary)';
      tabUpcoming.style.color = 'var(--text-muted)';
      tabUpcoming.style.borderBottomColor = 'transparent';
      tabHistory.style.fontWeight = '600';
      tabUpcoming.style.fontWeight = '500';
      instantSocialOutput.style.display = 'none';
      timelineWrapper.style.display = 'flex';
      renderTimeline();
    });
  }

  function renderTimeline() {
    if (!timelineWrapper) return;
    
    const isUpcoming = currentTimelineTab === 'upcoming';
    const filteredPosts = allPostsData.filter(p => p.status === (isUpcoming ? 'pending' : 'generated'));
    
    if (filteredPosts.length === 0) {
      timelineWrapper.innerHTML = '';
      if(timelineEmptyState) timelineEmptyState.style.display = 'flex';
      return;
    }
    
    if(timelineEmptyState) timelineEmptyState.style.display = 'none';
    
    // Group posts by date string (e.g. "Jul 25, 2026")
    const grouped = {};
    filteredPosts.forEach(post => {
      const d = new Date(post.postDate);
      const dateKey = d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
      if (!grouped[dateKey]) grouped[dateKey] = [];
      grouped[dateKey].push(post);
    });
    
    // Sort dates
    const sortedDates = Object.keys(grouped).sort((a,b) => {
      return isUpcoming ? new Date(a) - new Date(b) : new Date(b) - new Date(a);
    });
    
    let html = '';
    sortedDates.forEach(dateStr => {
      html += `<div class="timeline-group">`;
      html += `<div class="timeline-header">${dateStr}</div>`;
      
      // Sort posts within the day by time
      const dayPosts = grouped[dateStr].sort((a,b) => new Date(a.postDate) - new Date(b.postDate));
      
      dayPosts.forEach(post => {
        const t = new Date(post.postDate).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
        const platClass = post.platform.toLowerCase();
        
        html += `
          <div class="timeline-item">
            <div class="timeline-marker">
              <div class="timeline-time">${t}</div>
              <div class="timeline-line"></div>
            </div>
            
            <div class="timeline-card" ${!isUpcoming ? `style="cursor:pointer;" onclick="openPreviewModal('${post.id}')"` : ''}>
              <div class="timeline-card-header">
                <span class="timeline-platform ${platClass}">
                  <i data-lucide="${platClass === 'tiktok' ? 'music' : (platClass === 'telegram' ? 'send' : 'instagram')}" style="width: 12px; height: 12px;"></i> ${post.platform}
                </span>
                ${isUpcoming 
                  ? `<div style="display:flex; gap:8px;">
                      <button onclick="editScheduledPost('${post.id}')" style="background:transparent;border:none;color:var(--text-muted);cursor:pointer;" title="Edit"><i data-lucide="edit-2" style="width:14px;height:14px;"></i></button>
                      <button onclick="deleteScheduledPost('${post.id}')" style="background:transparent;border:none;color:#EF4444;cursor:pointer;" title="Delete"><i data-lucide="trash-2" style="width:14px;height:14px;"></i></button>
                     </div>`
                  : `<button onclick="event.stopPropagation(); deleteScheduledPost('${post.id}')" style="background:transparent;border:none;color:var(--text-muted);cursor:pointer;" title="Delete History"><i data-lucide="trash-2" style="width:14px;height:14px;"></i></button>`
                }
              </div>
              <div class="timeline-title">${post.topic}</div>
              <div class="timeline-meta">
                ${isUpcoming 
                  ? `<span class="timeline-status pending"><i data-lucide="clock" style="width:10px;height:10px;margin-right:4px;"></i>Scheduled</span>` 
                  : `<span class="timeline-status generated"><i data-lucide="check-circle" style="width:10px;height:10px;margin-right:4px;"></i>Delivered</span>`
                }
                <span>${post.phone}</span>
              </div>
            </div>
          </div>
        `;
      });
      html += `</div>`;
    });
    
    timelineWrapper.innerHTML = html;
    if (window.lucide) window.lucide.createIcons();
  }

  async function loadScheduledPosts() {
    try {
      const res = await fetchWithFailover('/api/schedule-social');
      const data = await res.json();
      
      if (data.success) {
        allPostsData = data.posts;
        
        const pending = allPostsData.filter(p => p.status === 'pending');
        const generated = allPostsData.filter(p => p.status === 'generated');

        if (upcomingCount) upcomingCount.textContent = pending.length;
        if (generatedCount) generatedCount.textContent = generated.length;
        
        renderTimeline();
      }
    } catch (err) {
      console.error('Error loading scheduled posts', err);
    }
  }

  window.deleteScheduledPost = async function(id) {
    if(!confirm('Are you sure you want to delete this post?')) return;
    try {
      await fetchWithFailover('/api/schedule-social/' + id, { method: 'DELETE' });
      loadScheduledPosts();
    } catch (err) {
      console.error(err);
      alert('Failed to delete');
    }
  };

  window.editScheduledPost = function(id) {
    const post = allPostsData.find(p => p.id === id);
    if (!post) return;
    
    // Switch to schedule mode if not already
    const modeSchedule = document.getElementById('modeSchedule');
    if (modeSchedule) modeSchedule.click();

    // Populate form
    document.getElementById('socialTopic').value = post.topic;
    document.getElementById('socialPlatform').value = post.platform;
    document.getElementById('socialDateTime').value = post.postDate;
    document.getElementById('socialPhone').value = post.phone;
    
    editingPostId = id;
    
    // Change button text
    const btn = document.getElementById('genSocialBtn');
    if (btn) {
      btn.innerHTML = '<i data-lucide="save"></i> Update Post';
      btn.style.background = 'linear-gradient(135deg, var(--green), #059669)';
      btn.style.boxShadow = '0 4px 15px rgba(16, 185, 129, 0.3)';
      if (window.lucide) window.lucide.createIcons();
    }
    
    // Scroll to top
    document.querySelector('.main-content').scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Modify the submit handler to check editingPostId
  const originalGenBtn = document.getElementById('genSocialBtn');
  if (originalGenBtn) {
    // Note: We already added an event listener above. 
    // We will intercept the fetch inside that listener by modifying the URL in the previous code block? 
    // Actually, it's cleaner to override it here for editing since we just added the PUT endpoint.
    // Since we can't easily remove the anonymous listener added earlier without replacing the whole file,
    // we'll just let the original listener run. But wait, the original listener is hardcoded to POST.
    // Instead of fighting the old listener, let's redefine the click entirely by cloning the button.
    const newBtn = originalGenBtn.cloneNode(true);
    originalGenBtn.parentNode.replaceChild(newBtn, originalGenBtn);
    
    newBtn.addEventListener('click', async () => {
      const topic = document.getElementById('socialTopic').value.trim() || 'Smart Gym Innovation';
      const platform = document.getElementById('socialPlatform').value;
      const currentMode = document.getElementById('scheduleFields').style.display !== 'none' ? 'schedule' : 'instant';
      
      if (currentMode === 'schedule') {
        const postDate = document.getElementById('socialDateTime').value;
        const phone = document.getElementById('socialPhone').value.trim();
        if (!postDate || !phone) return alert('Please enter both date/time and phone number to schedule!');
        
        newBtn.innerHTML = '<i data-lucide="loader-2" class="spin"></i> Saving...';
        if (window.lucide) window.lucide.createIcons();
        
        try {
          const url = editingPostId ? `https://haiil-backend-2.onrender.com/api/schedule-social/${editingPostId}` : 'https://haiil-backend-2.onrender.com/api/schedule-social';
          const method = editingPostId ? 'PUT' : 'POST';
          
          const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ topic, platform, postDate, phone })
          });
          const data = await res.json();
          if (data.success) {
            const qsBox = document.getElementById('queueStatusBox');
            if (qsBox) {
               document.getElementById('queueStatusText').textContent = editingPostId ? 'Post updated successfully!' : `We will text ${phone} on ${new Date(postDate).toLocaleString()}.`;
               qsBox.style.display = 'block';
               setTimeout(() => qsBox.style.display = 'none', 8000);
            }
            loadScheduledPosts();
            
            // Reset editing state
            editingPostId = null;
            newBtn.innerHTML = '<i data-lucide="clock"></i> Queue Post';
            newBtn.style.background = 'linear-gradient(135deg, var(--primary), var(--primary-light))';
            newBtn.style.boxShadow = '0 4px 15px rgba(79, 70, 229, 0.3)';
            document.getElementById('socialTopic').value = '';
            document.getElementById('socialDateTime').value = '';
          } else {
            alert('Failed: ' + data.error);
          }
        } catch (err) {
          alert('Error: ' + err.message);
        }
        if (window.lucide) window.lucide.createIcons();
        return;
      }
      
      // INSTANT MODE (re-implemented since we cloned the button)
      const socialOutput = document.getElementById('socialOutput');
      const tw = document.getElementById('timelineWrapper');
      const te = document.getElementById('timelineEmptyState');
      if (tw) tw.style.display = 'none';
      if (te) te.style.display = 'none';
      socialOutput.style.display = 'flex';
      newBtn.innerHTML = '<i data-lucide="loader-2" class="spin"></i> Generating...';
      socialOutput.innerHTML = '<div style="text-align:center; padding: 40px; color: var(--text-muted);"><i data-lucide="loader-2" class="spin" style="width:32px;height:32px;margin-bottom:16px;"></i><br>Generating post and images...</div>';
      if (window.lucide) window.lucide.createIcons();
      
      try {
        const response = await fetch('http://localhost:4001/api/generate-social', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ topic, platform })
        });
        
        const resData = await response.json();
        if (resData.success) {
          const { caption, tags, imagePrompt } = resData.data; 
          let html = `<div style="display: flex; flex-direction: column; width: 100%; align-items: center; gap: 24px;">`;
          html += `
            <div class="social-mockup">
              <div class="mockup-header">
                <div class="mockup-avatar"><i data-lucide="user" style="width: 20px; height: 20px;"></i></div>
                <div class="mockup-meta">
                  <strong>Haiil Fitness</strong>
                  <span>Just now • Generated by AI</span>
                </div>
              </div>
              <div class="mockup-body">
                <div class="mockup-caption">${caption}</div>
                ${!caption.includes('#') && tags ? `<div class="mockup-tags" style="margin-top: 8px;">${tags.join(' ')}</div>` : ''}
              </div>
              <div class="mockup-actions">
                <button class="mockup-action-btn" onclick="navigator.clipboard.writeText('${caption.replace(/'/g, "\\'")} ' + '${(tags||[]).join(' ')}')">
                  <i data-lucide="copy" style="width: 14px; height: 14px;"></i> Copy Text
                </button>
              </div>
            </div>`;
          
          if (imagePrompt) {
            const basePrompt = imagePrompt + ", highly detailed, cinematic lighting, instagram photo style, real people, photorealistic, 4k";
            const query = encodeURIComponent(basePrompt);
            html += `<div style="width: 100%; max-width: 450px; padding-top: 16px; border-top: 1px solid var(--border);">`;
            html += `<h4 style="font-size: 14px; margin-bottom: 12px; color: var(--text-main);"><i data-lucide="image" style="width: 16px; height: 16px; display: inline-block; vertical-align: middle; margin-right: 6px;"></i> Choose Your Image (10 Options)</h4>`;
            html += `<div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px;">`;
            for(let i = 1; i <= 10; i++) {
              const seed = Math.floor(Math.random() * 1000000);
              const imgUrl = `https://image.pollinations.ai/prompt/${query}?width=1080&height=1080&nologo=true&seed=${seed}`;
              html += `
                <div style="border-radius: var(--radius); overflow: hidden; border: 1px solid var(--border); background: var(--bg-body); aspect-ratio: 1/1; position: relative;">
                  <img data-src="${imgUrl}" class="staggered-ai-img" src="https://placehold.co/1080x1080/1a1a1a/333333?text=Loading..." style="width: 100%; height: 100%; object-fit: cover; position: absolute; top: 0; left: 0;" />
                </div>`;
            }
            html += `</div></div>`;
          }
          html += `</div>`;
          socialOutput.innerHTML = html;
          if (window.lucide) window.lucide.createIcons();
          
          const stgImgs = socialOutput.querySelectorAll('.staggered-ai-img');
          stgImgs.forEach((img, index) => { setTimeout(() => { img.src = img.getAttribute('data-src'); }, index * 500); });
        } else {
          socialOutput.textContent = 'Error: ' + resData.error;
        }
      } catch (error) {
        socialOutput.textContent = 'Connection Error: ' + error.message;
      }
      
      newBtn.innerHTML = '<i data-lucide="sparkles"></i> Generate AI Post';
      if (window.lucide) window.lucide.createIcons();
    });
  }

  // Preview Modal Logic
  const postPreviewModal = document.getElementById('postPreviewModal');
  const closePreviewModalBtn = document.getElementById('closePreviewModalBtn');
  const previewModalContent = document.getElementById('previewModalContent');

  if (closePreviewModalBtn) {
    closePreviewModalBtn.addEventListener('click', () => postPreviewModal.style.display = 'none');
  }

  window.openPreviewModal = function(id) {
    const post = allPostsData.find(p => p.id === id);
    if (!post || !post.generatedData) return;
    
    const { caption, tags, imagePrompt } = post.generatedData;
    const basePrompt = imagePrompt + ", highly detailed, cinematic lighting, instagram photo style, real people, photorealistic, 4k";
    const query = encodeURIComponent(basePrompt);
    const seed = Math.floor(Math.random() * 100000);
    const imgUrl = `https://image.pollinations.ai/prompt/${query}?width=1080&height=1080&nologo=true&seed=${seed}`;
    
    previewModalContent.innerHTML = `
      <div style="width: 100%; aspect-ratio: 1/1; border-radius: 12px; overflow: hidden; background: #1a1a1a; position: relative;">
        <img src="${imgUrl}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.onerror=null; this.src='https://placehold.co/1080x1080/1a1a1a/333333?text=Timeout';">
      </div>
      <div>
        <div style="font-size: 14px; line-height: 1.5; color: var(--text-main); white-space: pre-wrap; margin-bottom: 8px;">${caption}</div>
        <div style="font-size: 14px; color: var(--primary); font-weight: 500;">${(tags||[]).join(' ')}</div>
      </div>
      <div style="display: flex; gap: 12px; margin-top: 8px;">
        <button onclick="navigator.clipboard.writeText(document.querySelector('#previewModalContent').innerText); alert('Copied!');" class="primary-btn" style="flex: 1; justify-content: center; background: var(--bg-body); color: var(--text-main); border: 1px solid var(--border);">
          <i data-lucide="copy"></i> Copy Text
        </button>
        <a href="${imgUrl}" target="_blank" download="post-${post.id}.jpg" class="primary-btn" style="flex: 1; justify-content: center; text-decoration: none;">
          <i data-lucide="download"></i> Download Image
        </a>
      </div>
    `;
    
    postPreviewModal.style.display = 'flex';
    if (window.lucide) window.lucide.createIcons();
  };

  // Initial load
  loadScheduledPosts();
  
});


async function fetchWithFailover(endpoint, options = {}) {
  const servers = ['https://haiil-backend-2.onrender.com', 'https://haiil-backend-2.onrender.com'];
  let activeIndex = parseInt(localStorage.getItem('activeServerIndex') || '0');
  for (let i = 0; i < servers.length; i++) {
    const idx = (activeIndex + i) % servers.length;
    try {
      const res = await fetch(servers[idx] + endpoint, options);
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 404)) {
        localStorage.setItem('activeServerIndex', idx.toString());
        return res;
      }
    } catch (e) { console.warn('Server ' + servers[idx] + ' failed'); }
  }
  throw new Error('All servers failed');
}

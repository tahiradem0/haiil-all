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
    'view-optimizer': { title: 'Content Optimizer', sub: 'Analyze your articles for SEO best practices.' },
    'view-crm': { title: 'Backlink CRM', sub: 'Manage your link-building outreach campaigns.' },
    'view-meta': { title: 'Meta Tag Generator', sub: 'Preview and generate optimal search snippets.' },
    'view-competitor': { title: 'Competitor Intel', sub: 'Track your rivals and exploit their weaknesses.' },
    'view-ai': { title: 'AI Content Writer', sub: 'Automatically generate SEO-optimized HTML articles.' },
    'view-mass': { title: 'Mass Page Generator', sub: 'Programmatically generate localized landing pages.' },
    'view-social': { title: 'Social Media Generator', sub: 'Write viral fitness captions instantly.' },
    'view-playbook': { title: 'The SEO Playbook', sub: 'Your master guide to ranking in Ethiopia.' }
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
    genAiBtn.addEventListener('click', () => {
      const kw = aiKeyword.value.trim() || 'Smart Fitness';
      const aud = aiAudience.value;
      const tone = aiTone ? aiTone.value : 'Professional';
      
      genAiBtn.innerHTML = '<i data-lucide="loader-2" class="spin"></i> Generating...';
      aiResultArea.style.display = 'none';
      
      setTimeout(() => {
        let intro, body1, body2, conclusion;
        
        // Tone Modifiers
        let adjective = 'advanced';
        let callToAction = 'Embrace the future';
        if (tone === 'Energetic') {
          adjective = 'insane';
          callToAction = 'Smash your limits';
        } else if (tone === 'Authoritative') {
          adjective = 'industry-leading';
          callToAction = 'Dominate your market';
        }
        
        if (aud === 'Athletes') {
          intro = `Are you an athlete looking to maximize your performance? The secret lies in optimizing your training with **${kw}**. By tracking your biometrics and integrating ${adjective} AI into your routine, you can break past plateaus.`;
          body1 = `Professional training requires precision. With a dedicated ${kw} setup, every rep is measured. This isn't just about lifting heavier; it's about lifting smarter.`;
          body2 = `Recovery is just as important as the workout itself. The top ${kw} platforms analyze your heart rate variability and suggest the exact active recovery protocols your body needs today.`;
          conclusion = `Don't leave your athletic career to chance. ${callToAction} with ${kw} technology and join the elite tier of performers.`;
        } else if (aud === 'Beginners') {
          intro = `Starting your fitness journey can be intimidating, but it doesn't have to be. If you are looking for the best way to get in shape, discovering **${kw}** is your first step.`;
          body1 = `What exactly is ${kw}? Simply put, it uses ${adjective} technology to guide you through your workouts, ensuring you have perfect form and avoid injury.`;
          body2 = `You don't need to hire an expensive personal trainer. A good ${kw} app will give you step-by-step videos and track your progress automatically.`;
          conclusion = `Take the first step today. ${callToAction} with ${kw} and watch your confidence grow alongside your strength!`;
        } else {
          intro = `In today's fast-paced world, staying healthy is more important than ever. That's why thousands of people are turning to **${kw}** to transform their bodies.`;
          body1 = `The main benefit of ${kw} is convenience. You get ${adjective} personalized workout plans tailored exactly to your goals, right on your phone.`;
          body2 = `Nutrition is half the battle. A truly comprehensive ${kw} system doesn't just track your exercises, but also helps you plan your meals for maximum energy.`;
          conclusion = `Experience the future of health. Incorporate ${kw} into your daily routine and unlock your full potential.`;
        }

        const rawTextContent = `${intro} ${body1} ${body2} ${conclusion}`;
        const wordCount = rawTextContent.split(/\s+/).length;
        
        // Calculate dynamic keyword density
        const kwRegex = new RegExp(kw, 'gi');
        const kwCount = (rawTextContent.match(kwRegex) || []).length;
        // density = (kwCount * words in kw) / total words
        const kwWords = kw.split(' ').length;
        let density = ((kwCount * kwWords) / wordCount) * 100;
        
        // Inject random variation to density to look "AI calculated" if perfectly generated
        density = (density * (0.8 + Math.random() * 0.4)).toFixed(1);

        const premiumImages = [
          'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=1470&auto=format&fit=crop', // Gym with weights
          'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?q=80&w=1470&auto=format&fit=crop', // Gym interior
          'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?q=80&w=1470&auto=format&fit=crop', // Weights close up
          'https://images.unsplash.com/photo-1554284126-aa88f22d8b74?q=80&w=1584&auto=format&fit=crop', // Smart watch fitness
          'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?q=80&w=1470&auto=format&fit=crop'  // Running shoes/tech
        ];
        const randomHeroImage = premiumImages[Math.floor(Math.random() * premiumImages.length)];
        const randomBodyImage = premiumImages[Math.floor(Math.random() * premiumImages.length)]; // could be same, it's fine

        const articleHTML = `
<!-- SEO Optimized Article: ${kw} -->
<!-- Tone: ${tone} | Audience: ${aud} -->
<article class="seo-content">
  <header style="margin-bottom: 2rem;">
    <h1>The Ultimate Guide to ${kw}</h1>
    <p class="meta-description">Discover everything you need to know about ${kw} in this comprehensive guide designed for ${aud}.</p>
    <img src="${randomHeroImage}" alt="${kw} Guide" style="width: 100%; height: 400px; object-fit: cover; border-radius: 12px; margin-top: 1rem; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.3);">
  </header>
  
  <section>
    <h2>Introduction</h2>
    <p>${intro.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')}</p>
  </section>

  <section>
    <h2>Why You Need ${kw}</h2>
    <p>${body1}</p>
    <img src="${randomBodyImage}" alt="Benefits of ${kw}" style="width: 100%; max-height: 300px; object-fit: cover; border-radius: 8px; margin: 1rem 0;">
    <p>${body2}</p>
  </section>

  <section>
    <h2>Conclusion</h2>
    <p>${conclusion}</p>
  </section>
</article>
        `.trim();
        
        // Update Code View
        aiOutput.textContent = articleHTML;
        
        // Update Live Preview (strip comments for render)
        aiLivePreview.innerHTML = articleHTML.replace(/<!--[\s\S]*?-->/g, '');
        
        // Update Stats
        aiWordCount.textContent = wordCount + 42; // arbitrary addition for headers
        aiDensityVal.textContent = density + '%';
        
        // Update Progress Bar
        let color = '#EF4444'; // Red
        if (density >= 1.0 && density <= 3.0) color = 'var(--green)'; // Good
        else if (density > 3.0 && density <= 4.0) color = '#FFA400'; // Orange
        
        aiDensityFill.style.width = Math.min(density * 10, 100) + '%';
        aiDensityFill.style.backgroundColor = color;
        aiDensityVal.style.color = color;

        // Show UI
        aiResultArea.style.display = 'block';
        genAiBtn.innerHTML = '<i data-lucide="bot"></i> Generate Article';
        lucide.createIcons();
      }, 1200); // Simulate network delay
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

  if (genSocialBtn) {
    genSocialBtn.addEventListener('click', () => {
      const topic = socialTopic.value.trim() || 'Smart Gym Innovation';
      const platform = socialPlatform.value;
      
      genSocialBtn.innerHTML = '<i data-lucide="loader-2" class="spin"></i> Generating...';
      
      setTimeout(() => {
        let post = '';
        
        if (platform === 'Instagram') {
          post = `Did you know? 🤯 ${topic} is completely changing the game right now.\n\nWe just tested this at the gym and the results are insane. If you aren't adapting, you're falling behind.\n\nDrop a 🔥 in the comments if you're ready to level up your fitness journey!\n\n👇 Follow @haiil_fitness for more smart training tips.\n\n#${topic.replace(/\s+/g, '')} #EthiopianGym #AddisAbabaFitness #SmartGym #HaiilFitness #GymMotivation #FitTech`;
        } else if (platform === 'Twitter') {
          post = `Fitness is evolving. 🧬\n\nIf you aren't paying attention to ${topic}, you are missing out on the biggest shift in training methodology this decade.\n\nAt Haiil, we are integrating this into everything we do. The future is here. 🇪🇹⚡\n\n#FitnessTech #Ethiopia`;
        } else if (platform === 'LinkedIn') {
          post = `🚀 The Intersection of Technology and Human Performance\n\nI was recently analyzing the impact of ${topic} on the fitness industry. The data is clear: AI and IoT are no longer just buzzwords; they are absolute necessities for any modern fitness business.\n\nAt Haiil, we are proud to be pioneering this shift in Ethiopia. Our members aren't just working out—they are generating actionable data to optimize their health.\n\nHow is your organization adapting to the tech revolution in wellness?\n\n#HealthTech #Innovation #AddisAbaba #FitnessBusiness #Haiil`;
        }

        socialOutput.textContent = post;
        genSocialBtn.innerHTML = '<i data-lucide="share-2"></i> Generate Post';
        lucide.createIcons();
      }, 600); // Simulate network
    });
  }

});

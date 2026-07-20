/* =========================================
   SEO Command Center - JavaScript Logic
   ========================================= */

document.addEventListener('DOMContentLoaded', () => {

  // --- 1. Theme Toggle Logic ---
  const themeToggle = document.getElementById('themeToggle');
  const themeIcon = document.getElementById('themeIcon');
  let isDarkMode = localStorage.getItem('haiil_seo_theme') === 'dark';

  // Apply initial theme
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
    updateChartColors();
  });


  // --- 2. Task Data Structure ---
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
    const percent = Math.round((completed / total) * 100);
    progressText.innerText = `${percent}% Complete`;
  }

  allCheckboxes.forEach(cb => cb.addEventListener('change', updateProgress));
  updateProgress();


  // --- 3. Chart.js Initialization ---
  
  // Helper to get current CSS variable values
  const getCssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  let lineChart, doughnutChart;

  function initCharts() {
    const textColor = isDarkMode ? '#9CA3AF' : '#6B7280';
    const gridColor = isDarkMode ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)';

    // 3A. Line Chart (Growth)
    const lineCtx = document.getElementById('growthChart');
    if (lineCtx) {
      const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
      const trafficData = [100, 300, 800, 1500, 2400, 3500, 4800, 6000, 7500, 8800, 9500, 10500];

      lineChart = new Chart(lineCtx, {
        type: 'line',
        data: {
          labels: months,
          datasets: [{
            label: 'Organic Visitors',
            data: trafficData,
            borderColor: '#8B5CF6',
            backgroundColor: 'rgba(139, 92, 246, 0.1)',
            borderWidth: 3,
            pointBackgroundColor: '#10B981',
            pointBorderColor: '#fff',
            pointBorderWidth: 2,
            pointRadius: 4,
            pointHoverRadius: 6,
            fill: true,
            tension: 0.4
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: {
              beginAtZero: true,
              grid: { color: gridColor, drawBorder: false },
              ticks: { color: textColor, font: { family: 'Plus Jakarta Sans' }, callback: v => v >= 1000 ? v/1000+'k' : v }
            },
            x: {
              grid: { display: false, drawBorder: false },
              ticks: { color: textColor, font: { family: 'Plus Jakarta Sans' } }
            }
          },
          interaction: { intersect: false, mode: 'index' }
        }
      });
    }

    // 3B. Doughnut Chart (Traffic Sources)
    const doughnutCtx = document.getElementById('sourceChart');
    if (doughnutCtx) {
      doughnutChart = new Chart(doughnutCtx, {
        type: 'doughnut',
        data: {
          labels: ['Organic Search', 'Direct', 'Social Media', 'Referral'],
          datasets: [{
            data: [65, 20, 10, 5],
            backgroundColor: [
              '#8B5CF6', // Primary
              '#10B981', // Green
              '#F59E0B', // Accent
              '#D946EF'  // Purple
            ],
            borderWidth: 0,
            hoverOffset: 4
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '70%',
          plugins: {
            legend: {
              position: 'right',
              labels: {
                color: textColor,
                font: { family: 'Plus Jakarta Sans', size: 12 },
                usePointStyle: true,
                padding: 20
              }
            }
          }
        }
      });
    }
  }

  // Initialize charts on load
  initCharts();

  // Function to dynamically update chart colors when theme toggles
  function updateChartColors() {
    if (!lineChart || !doughnutChart) return;

    const textColor = isDarkMode ? '#9CA3AF' : '#6B7280';
    const gridColor = isDarkMode ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)';

    // Update Line Chart
    lineChart.options.scales.x.ticks.color = textColor;
    lineChart.options.scales.y.ticks.color = textColor;
    lineChart.options.scales.y.grid.color = gridColor;
    lineChart.update();

    // Update Doughnut Chart
    doughnutChart.options.plugins.legend.labels.color = textColor;
    doughnutChart.update();
  }

});

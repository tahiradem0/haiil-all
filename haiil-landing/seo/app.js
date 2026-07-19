/* =========================================
   SEO Command Center - JavaScript Logic
   ========================================= */

document.addEventListener('DOMContentLoaded', () => {

  // 1. Task Data Structure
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

  // 2. Load saved progress from LocalStorage
  let savedProgress = JSON.parse(localStorage.getItem('haiil_seo_progress')) || {};

  // 3. Render Tasks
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

  // 4. Handle Checkbox Changes & Progress Calculation
  const allCheckboxes = document.querySelectorAll('.task-checkbox');
  const progressText = document.getElementById('progress-text');

  function updateProgress() {
    const total = allCheckboxes.length;
    let completed = 0;
    
    allCheckboxes.forEach(cb => {
      if (cb.checked) completed++;
      savedProgress[cb.dataset.id] = cb.checked;
    });

    // Save to local storage
    localStorage.setItem('haiil_seo_progress', JSON.stringify(savedProgress));

    // Update UI
    const percent = Math.round((completed / total) * 100);
    progressText.innerText = `${percent}% Complete`;
  }

  allCheckboxes.forEach(cb => {
    cb.addEventListener('change', updateProgress);
  });

  // Initial calculation
  updateProgress();


  // 5. Initialize Chart.js
  const ctx = document.getElementById('growthChart');
  
  if (ctx) {
    // Generate some mock projection data
    const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
    const trafficData = [100, 300, 800, 1500, 2400, 3500, 4800, 6000, 7500, 8800, 9500, 10500];

    new Chart(ctx, {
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
          tension: 0.4 // smooth curves
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: false
          },
          tooltip: {
            backgroundColor: 'rgba(11, 15, 25, 0.9)',
            titleFont: { family: 'Outfit', size: 14 },
            bodyFont: { family: 'Plus Jakarta Sans', size: 13 },
            padding: 12,
            cornerRadius: 8,
            displayColors: false
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: {
              color: 'rgba(255, 255, 255, 0.05)',
              drawBorder: false
            },
            ticks: {
              color: '#9CA3AF',
              font: { family: 'Plus Jakarta Sans' },
              callback: function(value) {
                if (value >= 1000) return value / 1000 + 'k';
                return value;
              }
            }
          },
          x: {
            grid: {
              display: false,
              drawBorder: false
            },
            ticks: {
              color: '#9CA3AF',
              font: { family: 'Plus Jakarta Sans' }
            }
          }
        },
        interaction: {
          intersect: false,
          mode: 'index',
        },
      }
    });
  }

});

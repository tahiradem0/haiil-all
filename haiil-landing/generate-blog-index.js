const fs = require('fs');
const path = require('path');

const blogDir = path.join(__dirname, 'blog');
const directories = fs.readdirSync(blogDir).filter(f => fs.statSync(path.join(blogDir, f)).isDirectory());

// Sort to have the best ones first if needed, or just alphabetical
directories.sort();

function toTitleCase(str) {
  return str.split('-').map(word => {
    if (['a', 'an', 'the', 'in', 'of', 'for', 'to', 'at', 'on', 'with', 'and'].includes(word.toLowerCase())) return word.toLowerCase();
    return word.charAt(0).toUpperCase() + word.slice(1);
  }).join(' ');
}

// Generate the HTML for the blog page
let html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Haiil Blog | Fitness & Technology Insights</title>
  <link rel="icon" type="image/png" href="../favicon.png">
  <link rel="stylesheet" href="../assets/css/style.css" />
  <!-- Google Fonts -->
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800;900&family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap" rel="stylesheet" />
  
  <style>
    body {
      background-color: var(--bg-color);
      color: var(--text-color);
      font-family: 'Plus Jakarta Sans', sans-serif;
    }
    .blog-header {
      padding: 120px 20px 60px;
      text-align: center;
      background: radial-gradient(circle at top, rgba(109, 40, 217, 0.15) 0%, transparent 70%);
    }
    .blog-header h1 {
      font-family: 'Outfit', sans-serif;
      font-size: 3rem;
      font-weight: 800;
      margin-bottom: 20px;
      background: linear-gradient(135deg, #A78BFA 0%, #6D28D9 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .blog-header p {
      color: var(--text-muted);
      font-size: 1.2rem;
      max-width: 600px;
      margin: 0 auto;
    }
    .blog-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
      gap: 30px;
      max-width: 1200px;
      margin: 0 auto;
      padding: 40px 20px;
    }
    .blog-card {
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 16px;
      overflow: hidden;
      transition: transform 0.3s ease, border-color 0.3s ease, box-shadow 0.3s ease;
      display: flex;
      flex-direction: column;
    }
    .blog-card:hover {
      transform: translateY(-5px);
      border-color: rgba(167, 139, 250, 0.5);
      box-shadow: 0 10px 30px rgba(109, 40, 217, 0.1);
    }
    .blog-img {
      width: 100%;
      height: 200px;
      background: linear-gradient(45deg, #1f2937, #374151);
      position: relative;
    }
    .blog-img::after {
      content: 'H';
      font-family: 'Outfit', sans-serif;
      font-size: 4rem;
      font-weight: 800;
      color: rgba(255, 255, 255, 0.1);
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
    }
    .blog-content {
      padding: 24px;
      flex-grow: 1;
      display: flex;
      flex-direction: column;
    }
    .blog-tag {
      font-size: 0.8rem;
      color: #A78BFA;
      text-transform: uppercase;
      letter-spacing: 1px;
      font-weight: 700;
      margin-bottom: 10px;
    }
    .blog-title {
      font-size: 1.3rem;
      font-weight: 700;
      color: #fff;
      margin-bottom: 15px;
      line-height: 1.4;
      font-family: 'Outfit', sans-serif;
    }
    .blog-link {
      margin-top: auto;
      color: #A78BFA;
      text-decoration: none;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      transition: color 0.3s ease;
    }
    .blog-link:hover {
      color: #C4B5FD;
    }
    .back-btn {
      position: absolute;
      top: 30px;
      left: 40px;
      color: #fff;
      text-decoration: none;
      display: flex;
      align-items: center;
      gap: 10px;
      font-weight: 600;
      background: rgba(255, 255, 255, 0.1);
      padding: 10px 20px;
      border-radius: 30px;
      transition: background 0.3s ease;
    }
    .back-btn:hover {
      background: rgba(255, 255, 255, 0.2);
    }
  </style>
</head>
<body>
  
  <a href="/" class="back-btn">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
    Back to Home
  </a>

  <header class="blog-header">
    <h1>Haiil Insights</h1>
    <p>Explore the latest trends in fitness technology, nutrition science, and the future of smart gyms in Africa.</p>
  </header>

  <main class="blog-grid">
`;

directories.forEach((dir, i) => {
  const title = toTitleCase(dir);
  let tag = "Fitness";
  if (dir.includes('gym') || dir.includes('software')) tag = "Business";
  if (dir.includes('diet') || dir.includes('food') || dir.includes('protein') || dir.includes('nutrition')) tag = "Nutrition";
  if (dir.includes('app') || dir.includes('tech') || dir.includes('digital')) tag = "Technology";

  html += `
    <article class="blog-card">
      <div class="blog-img"></div>
      <div class="blog-content">
        <span class="blog-tag">${tag}</span>
        <h2 class="blog-title">${title}</h2>
        <a href="/blog/${dir}" class="blog-link">Read Article 
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
        </a>
      </div>
    </article>
  `;
});

html += `
  </main>
</body>
</html>
`;

fs.writeFileSync(path.join(__dirname, 'blog', 'index.html'), html, 'utf8');
console.log('Generated blog/index.html');

// Now update the index.html footer
let mainHtml = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');

const updatedArticles = `        <div class="footer-col" id="latest-articles-col">
          <h4>Latest Articles</h4>
          <a href="/blog/nutrition.html">The Ultimate Guide to nutrition</a>
          <a href="/blog/how-to-build-muscle-at-home">The Ultimate Guide to How to Build Muscle at Home</a>
          <a href="/blog/smart-gym-technology-in-ethiopia">Smart gym technology in Ethiopia</a>
          <a href="/blog/best-fitness-app-in-addis-ababa">Best fitness app in Addis Ababa</a>
          <a href="/blog" style="display: inline-flex; align-items: center; justify-content: center; margin-top: 15px; padding: 10px 20px; background: rgba(167, 139, 250, 0.1); color: #A78BFA; font-weight: 600; border-radius: 8px; border: 1px solid rgba(167, 139, 250, 0.3); transition: all 0.3s ease; text-decoration: none;">View All 42 Articles <svg style="margin-left:8px;" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg></a>
        </div>`;

mainHtml = mainHtml.replace(/<div class="footer-col" id="latest-articles-col">[\s\S]*?<\/div>\s*<\/div>\s*<div class="footer-bottom">/, updatedArticles + '\n      </div>\n      <div class="footer-bottom">');

fs.writeFileSync(path.join(__dirname, 'index.html'), mainHtml, 'utf8');
console.log('Updated index.html footer');

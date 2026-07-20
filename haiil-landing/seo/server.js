const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const app = express();
const PORT = 4001; // Using 4001 to avoid conflicts

app.use(cors());
app.use(express.json());

// Path to the main landing page
const targetFilePath = path.join(__dirname, '..', 'index.html');

app.post('/api/inject-schema', (req, res) => {
  try {
    const { schemaString } = req.body;
    
    if (!schemaString) {
      return res.status(400).json({ success: false, error: 'No schema provided' });
    }

    // 1. Read the current index.html
    let htmlContent = fs.readFileSync(targetFilePath, 'utf8');

    // 2. We need to replace the old Local Business Schema if it exists, or inject a new one.
    // The previous schema we injected has a comment: <!-- Local Business Schema for Local SEO -->
    
    const schemaBlockRegex = /<!-- Local Business Schema for Local SEO -->\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/i;

    const newSchemaBlock = `<!-- Local Business Schema for Local SEO -->\n  <script type="application/ld+json">\n  ${schemaString}\n  </script>`;

    if (schemaBlockRegex.test(htmlContent)) {
      // Replace existing
      htmlContent = htmlContent.replace(schemaBlockRegex, newSchemaBlock);
    } else {
      // If not found, inject right before </head>
      htmlContent = htmlContent.replace('</head>', `  ${newSchemaBlock}\n</head>`);
    }

    // 3. Save the modified file
    fs.writeFileSync(targetFilePath, htmlContent, 'utf8');

    // 4. Automatically run Git commands to push the change
    // Using execSync blocks until it finishes, which is fine for local tool
    execSync('git add ../index.html', { cwd: __dirname });
    execSync('git commit -m "chore(seo): automated schema injection via seo dashboard"', { cwd: __dirname });
    execSync('git push', { cwd: __dirname });

    res.json({ success: true, message: 'Schema perfectly injected and deployed to live website!' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/publish-article', (req, res) => {
  try {
    const { title, keyword, html } = req.body;
    if (!title || !html || !keyword) return res.status(400).json({ error: 'Missing data' });

    // 1. Create clean slug
    const slug = keyword.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const filename = `${slug}.html`;
    const blogDir = path.join(__dirname, '..', 'blog');
    
    // Create blog dir if not exists
    if (!fs.existsSync(blogDir)) fs.mkdirSync(blogDir);

    // 2. Wrap the HTML in a full page template
    const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <meta name="description" content="Read our comprehensive guide on ${keyword}.">
  <link rel="stylesheet" href="../css/styles.css">
  <style>
    .seo-content h1 { font-size: 2.5rem; margin-bottom: 1rem; color: var(--text-main); }
    .seo-content h2 { font-size: 1.8rem; margin-top: 2rem; margin-bottom: 1rem; color: var(--text-main); border-bottom: 1px solid var(--border); padding-bottom: 8px;}
    .seo-content p { font-size: 1.1rem; line-height: 1.7; color: var(--text-muted); margin-bottom: 1.5rem; }
    .seo-content strong { color: var(--primary); font-weight: 600; }
    .meta-description { font-style: italic; font-size: 1.2rem !important; margin-bottom: 2rem !important; padding: 16px; background: var(--bg-card); border-left: 4px solid var(--primary); border-radius: 4px; }
  </style>
</head>
<body style="background: var(--bg-main); color: var(--text-main); font-family: 'Inter', sans-serif;">
  <div class="container" style="max-width: 800px; margin: 60px auto; padding: 20px;">
    <a href="/" style="color: var(--primary); text-decoration: none; margin-bottom: 32px; display: inline-block; font-weight: 600;">&larr; Back to Haiil</a>
    ${html}
  </div>
</body>
</html>`;

    // 3. Save the file
    fs.writeFileSync(path.join(blogDir, filename), fullHtml, 'utf8');

    // 4. Update index.html footer
    let indexHtml = fs.readFileSync(targetFilePath, 'utf8');
    const linkHtml = `<a href="blog/${filename}">${title}</a>\n          <!-- AUTO_BLOG_LINKS -->`;
    indexHtml = indexHtml.replace('<!-- AUTO_BLOG_LINKS -->', linkHtml);
    fs.writeFileSync(targetFilePath, indexHtml, 'utf8');

    // 5. Update sitemap.xml
    const sitemapPath = path.join(__dirname, '..', 'sitemap.xml');
    if (fs.existsSync(sitemapPath)) {
      let sitemap = fs.readFileSync(sitemapPath, 'utf8');
      const today = new Date().toISOString().split('T')[0];
      const newUrl = `  <url>\n    <loc>https://haiil.pro.et/blog/${filename}</loc>\n    <lastmod>${today}</lastmod>\n  </url>\n</urlset>`;
      sitemap = sitemap.replace('</urlset>', newUrl);
      fs.writeFileSync(sitemapPath, sitemap, 'utf8');
    }

    // 6. Git commands
    execSync('git add .', { cwd: path.join(__dirname, '..') });
    execSync(`git commit -m "feat(blog): auto-published article ${slug}"`, { cwd: path.join(__dirname, '..') });
    execSync('git push', { cwd: path.join(__dirname, '..') });

    res.json({ success: true, url: `https://haiil.pro.et/blog/${filename}` });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`[SEO Automation] Server running on http://localhost:${PORT}`);
});

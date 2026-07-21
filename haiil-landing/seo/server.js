require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { GoogleGenAI } = require('@google/genai');

const app = express();
const PORT = 4001; // Using 4001 to avoid conflicts

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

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

    // 1. Create clean slug folder
    const slug = keyword.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const blogDir = path.join(__dirname, '..', 'blog', slug);
    
    // Create nested dir if not exists
    fs.mkdirSync(blogDir, { recursive: true });

    // 2. Wrap the HTML in a full page template (PREMIUM UI)
    const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} | haiil</title>
  <meta name="description" content="Read our comprehensive guide on ${keyword}.">
  <link rel="stylesheet" href="../../css/styles.css">
  <style>
    body { background: #0A0A0B; color: #F3F4F6; font-family: 'Inter', sans-serif; margin: 0; padding: 0; }
    .blog-nav { padding: 24px; border-bottom: 1px solid rgba(255,255,255,0.05); display: flex; align-items: center; justify-content: space-between; }
    .blog-logo { font-size: 24px; font-weight: 800; letter-spacing: -1px; text-decoration: none; color: white; display: flex; align-items: center; gap: 8px;}
    .blog-logo span { background: linear-gradient(135deg, #6D28D9, #A78BFA); -webkit-background-clip: text; -webkit-text-fill-color: transparent;}
    .blog-back { color: #A78BFA; text-decoration: none; font-weight: 500; font-size: 14px; }
    .seo-content { font-size: 18px; line-height: 1.8; color: #D1D5DB; }
    .seo-content h1 { font-size: 3rem; margin-bottom: 1rem; color: #FFF; font-weight: 800; letter-spacing: -1px; line-height: 1.2;}
    .seo-content h2 { font-size: 2rem; margin-top: 3rem; margin-bottom: 1rem; color: #FFF; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 12px; font-weight: 700;}
    .seo-content p { margin-bottom: 1.5rem; }
    .seo-content strong { color: #A78BFA; font-weight: 600; }
    .meta-description { font-size: 1.25rem !important; margin-bottom: 2.5rem !important; padding: 24px; background: rgba(109,40,217,0.1); border-left: 4px solid #8B5CF6; border-radius: 8px; color: #E5E7EB; }
    .blog-footer { text-align: center; padding: 40px; margin-top: 60px; border-top: 1px solid rgba(255,255,255,0.05); color: #9CA3AF; font-size: 14px;}
  </style>
</head>
<body>
  <nav class="blog-nav">
    <div class="container" style="max-width: 800px; margin: 0 auto; width: 100%; display: flex; justify-content: space-between;">
      <a href="/" class="blog-logo">haiil <span>Blog</span></a>
      <a href="/" class="blog-back">Explore Platform &rarr;</a>
    </div>
  </nav>

  <div class="container" style="max-width: 800px; margin: 60px auto; padding: 20px;">
    ${html}
  </div>

  <footer class="blog-footer">
    <p>© 2026 haiil. The Premier Smart Gym Ecosystem.</p>
  </footer>
</body>
</html>`;

    // 3. Save the file as index.html
    fs.writeFileSync(path.join(blogDir, 'index.html'), fullHtml, 'utf8');

    // 4. Update index.html footer
    let indexHtml = fs.readFileSync(targetFilePath, 'utf8');
    const linkHtml = `<a href="/blog/${slug}">${title}</a>\n          <!-- AUTO_BLOG_LINKS -->`;
    indexHtml = indexHtml.replace('<!-- AUTO_BLOG_LINKS -->', linkHtml);
    fs.writeFileSync(targetFilePath, indexHtml, 'utf8');

    // 5. Update sitemap.xml
    const sitemapPath = path.join(__dirname, '..', 'sitemap.xml');
    if (fs.existsSync(sitemapPath)) {
      let sitemap = fs.readFileSync(sitemapPath, 'utf8');
      const today = new Date().toISOString().split('T')[0];
      const newUrl = `  <url>\n    <loc>https://haiil.pro.et/blog/${slug}</loc>\n    <lastmod>${today}</lastmod>\n  </url>\n</urlset>`;
      sitemap = sitemap.replace('</urlset>', newUrl);
      fs.writeFileSync(sitemapPath, sitemap, 'utf8');
    }

    // 6. Git commands
    execSync('git add .', { cwd: path.join(__dirname, '..') });
    execSync(`git commit -m "feat(blog): auto-published article ${slug}"`, { cwd: path.join(__dirname, '..') });
    execSync('git push', { cwd: path.join(__dirname, '..') });

    res.json({ success: true, url: `https://haiil.pro.et/blog/${slug}` });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/articles', (req, res) => {
  try {
    const blogDir = path.join(__dirname, '..', 'blog');
    if (!fs.existsSync(blogDir)) return res.json([]);
    
    const folders = fs.readdirSync(blogDir, { withFileTypes: true })
      .filter(dirent => dirent.isDirectory())
      .map(dirent => dirent.name);
      
    const articles = folders.map(slug => {
      // Extract title from index.html if it exists
      let title = slug;
      const indexPath = path.join(blogDir, slug, 'index.html');
      if (fs.existsSync(indexPath)) {
        const content = fs.readFileSync(indexPath, 'utf8');
        const titleMatch = content.match(/<title>(.*?) \| haiil<\/title>/);
        if (titleMatch) title = titleMatch[1];
      }
      return { slug, title, url: `https://haiil.pro.et/blog/${slug}` };
    });
    
    res.json(articles);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/articles/:slug', (req, res) => {
  try {
    const slug = req.params.slug;
    const blogDir = path.join(__dirname, '..', 'blog', slug);
    
    if (fs.existsSync(blogDir)) {
      fs.rmSync(blogDir, { recursive: true, force: true });
    }
    
    let indexHtml = fs.readFileSync(targetFilePath, 'utf8');
    const linkRegex = new RegExp(`<a href="/blog/${slug}">.*?</a>\\n\\s*`, 'g');
    indexHtml = indexHtml.replace(linkRegex, '');
    fs.writeFileSync(targetFilePath, indexHtml, 'utf8');
    
    const sitemapPath = path.join(__dirname, '..', 'sitemap.xml');
    if (fs.existsSync(sitemapPath)) {
      let sitemap = fs.readFileSync(sitemapPath, 'utf8');
      const sitemapRegex = new RegExp(`\\s*<url>\\s*<loc>https://haiil\\.pro\\.et/blog/${slug}</loc>\\s*<lastmod>.*?</lastmod>\\s*</url>`, 'g');
      sitemap = sitemap.replace(sitemapRegex, '');
      fs.writeFileSync(sitemapPath, sitemap, 'utf8');
    }
    
    execSync('git add .', { cwd: path.join(__dirname, '..') });
    execSync(`git commit -m "feat(blog): delete article ${slug}"`, { cwd: path.join(__dirname, '..') });
    execSync('git push', { cwd: path.join(__dirname, '..') });
    
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/generate-article', async (req, res) => {
  try {
    const { keyword, tone, audience } = req.body;
    if (!keyword) return res.status(400).json({ error: 'Keyword is required' });

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ success: false, error: 'GEMINI_API_KEY is not set in .env' });
    }

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    
    const prompt = `You are an expert SEO content writer. Write a comprehensive, 500+ word blog article about "${keyword}".
Tone: ${tone}
Audience: ${audience}

Rules:
1. ONLY return the HTML markup, nothing else. No markdown code blocks (like \`\`\`html), just the raw HTML.
2. Structure it precisely like this:
<!-- SEO Optimized Article: ${keyword} -->
<!-- Tone: ${tone} | Audience: ${audience} -->
<article class="seo-content">
  <header style="margin-bottom: 2rem;">
    <h1>The Ultimate Guide to ${keyword}</h1>
    <p class="meta-description">A compelling 2-sentence summary here.</p>
  </header>
  
  <section>
    <h2>Introduction</h2>
    <p>...</p>
  </section>
  
  <section>
    <h2>Why You Need ${keyword}</h2>
    <p>...</p>
  </section>
  
  <section>
    <h2>Conclusion</h2>
    <p>...</p>
  </section>
</article>
3. Use <strong> tags on important keywords. Make the content highly engaging and detailed.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    
    let html = response.text;
    if (html.startsWith('\`\`\`html')) {
      html = html.replace(/^\`\`\`html\n/, '').replace(/\n\`\`\`$/, '');
    } else if (html.startsWith('\`\`\`')) {
      html = html.replace(/^\`\`\`\n/, '').replace(/\n\`\`\`$/, '');
    }

    res.json({ success: true, html: html.trim() });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/generate-social', async (req, res) => {
  try {
    const { topic, platform, wordCount } = req.body;
    if (!topic || !platform) {
      return res.status(400).json({ success: false, error: 'Missing topic or platform' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ success: false, error: 'GEMINI_API_KEY is not set in .env' });
    }
    
    let lengthPrompt = "Write a standard length post (around 100 words).";
    if (wordCount && !isNaN(wordCount)) {
      lengthPrompt = `CRITICAL RULE: Your caption MUST be EXACTLY OR LESS THAN ${wordCount} words. If you write more than ${wordCount} words, it will crash the system. Count your words. Keep it incredibly short if a low number is requested!`;
    }

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    
    const prompt = `You are an expert social media manager. Write a viral, highly engaging post about "${topic}" for ${platform}.
${lengthPrompt}
Return a raw JSON object (NO markdown wrapping) with the following structure:
{
  "caption": "The full text of the post including emojis, ready to be pasted.",
  "tags": ["#tag1", "#tag2", "#tag3", "#tag4", "#tag5"],
  "imagePrompt": "A single highly detailed, cinematic, and extremely descriptive visual search query describing the perfect image for this post."
}
Make sure the JSON is valid. Ensure the imagePrompt is a plain text descriptive string.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    
    let text = response.text;
    if (text.startsWith('```json')) text = text.replace(/^```json\n/, '').replace(/\n```$/, '');
    else if (text.startsWith('```')) text = text.replace(/^```\n/, '').replace(/\n```$/, '');
    
    const data = JSON.parse(text.trim());
    res.json({ success: true, data });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`[SEO Automation] Server running on http://localhost:${PORT}`);
});

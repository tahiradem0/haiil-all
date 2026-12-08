require('dotenv').config();
// Fix for undici fetch timeout on some Windows setups:
const fetch = require('node-fetch');
global.fetch = fetch;
global.Headers = fetch.Headers;
global.Request = fetch.Request;
global.Response = fetch.Response;
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { GoogleGenAI } = require('@google/genai');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const app = express();
const PORT = 4001; // Using 4001 to avoid conflicts

// --- Security Middleware ---
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "https://unpkg.com", "https://maps.googleapis.com"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        imgSrc: ["'self'", "data:", "https:"],
        connectSrc: ["'self'", "https:"],
        frameSrc: ["'self'", "https://datastudio.google.com"],
      },
    },
  })
);
app.use(cors({
  origin: process.env.NODE_ENV === 'production' ? 'https://haiil.pro.et' : '*'
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.static(__dirname));
app.use('/assets', express.static(path.join(__dirname, '..', 'assets')));

// Rate Limiting for AI & Scheduling endpoints
const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // Limit each IP to 10 requests per `window` (here, per minute)
  message: { success: false, error: 'Too many requests, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const crypto = require('crypto');

// API Key Authentication Middleware
const authenticateApiKey = (req, res, next) => {
  const expected = process.env.DASHBOARD_API_KEY;
  if (!expected) {
    return res.status(503).json({ success: false, error: 'DASHBOARD_API_KEY is not configured on the server' });
  }
  const apiKey = String(req.header('X-API-Key') || '');
  const left = Buffer.from(apiKey);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) {
    return res.status(401).json({ success: false, error: 'Unauthorized: Invalid API Key' });
  }
  next();
};

// Path to the main landing page
const targetFilePath = path.join(__dirname, '..', 'index.html');

app.post('/api/social-schedule', authenticateApiKey, (req, res) => {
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
      if (!sitemap.includes(`https://haiil.pro.et/blog/${slug}`)) {
        const today = new Date().toISOString().split('T')[0];
        const newUrl = `  <url>\n    <loc>https://haiil.pro.et/blog/${slug}</loc>\n    <lastmod>${today}</lastmod>\n  </url>\n</urlset>`;
        sitemap = sitemap.replace('</urlset>', newUrl);
        fs.writeFileSync(sitemapPath, sitemap, 'utf8');
      }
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

// --- 3. Social Post Generator Endpoints ---

// Use Rate Limiting and API Key Auth on AI endpoints
app.post('/api/generate-article', apiLimiter, authenticateApiKey, async (req, res) => {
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

app.post('/api/generate-social', apiLimiter, authenticateApiKey, async (req, res) => {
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

app.post('/api/schedule-social', authenticateApiKey, async (req, res) => {
  try {
    const { topic, platform, postDate, phone } = req.body;
    if (!topic || !platform || !postDate || !phone) {
      return res.status(400).json({ success: false, error: 'Missing required fields' });
    }

    const newPost = await prisma.scheduledPost.create({
      data: {
        topic,
        platform,
        postDate: new Date(postDate), // Store as ISO String or DateTime depending on schema, wait the schema is DateTime
        scheduledTime: new Date(postDate),
        phone,
        caption: '',
        tags: '',
        status: 'pending'
      }
    });
    
    res.json({ success: true, post: newPost });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/schedule-social', authenticateApiKey, async (req, res) => {
  try {
    const posts = await prisma.scheduledPost.findMany({
      orderBy: { scheduledTime: 'asc' }
    });
    // Map back to expected structure for the frontend
    const mappedPosts = posts.map(p => ({
      ...p,
      postDate: p.scheduledTime.toISOString(),
      generatedData: p.status === 'generated' ? {
        caption: p.caption,
        tags: p.tags ? JSON.parse(p.tags) : [],
        imagePrompt: p.imagePrompt
      } : null
    }));
    res.json({ success: true, posts: mappedPosts });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.put('/api/social-posts/:id', authenticateApiKey, async (req, res) => {
  try {
    const { topic, platform, postDate, phone } = req.body;
    
    const updateData = {};
    if (topic) updateData.topic = topic;
    if (platform) updateData.platform = platform;
    if (postDate) updateData.scheduledTime = new Date(postDate);
    if (phone) updateData.phone = phone;
    
    const updatedPost = await prisma.scheduledPost.update({
      where: { id: req.params.id },
      data: updateData
    });
    
    res.json({ success: true, post: { ...updatedPost, postDate: updatedPost.scheduledTime.toISOString() } });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ success: false, error: 'Post not found' });
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete('/api/social-posts/:id', authenticateApiKey, async (req, res) => {
  try {
    await prisma.scheduledPost.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ success: false, error: 'Post not found' });
    res.status(500).json({ success: false, error: err.message });
  }
});

// Scheduling Daemon
setInterval(async () => {
  try {
    const now = new Date();
    const pendingPosts = await prisma.scheduledPost.findMany({
      where: {
        status: 'pending',
        scheduledTime: { lte: now }
      }
    });

    for (let post of pendingPosts) {
      console.log(`[Scheduler] Generating post for topic: ${post.topic}...`);
      
      // Mark as processing to avoid double processing if interval fires again
      await prisma.scheduledPost.update({
        where: { id: post.id },
        data: { status: 'processing' }
      });
        
        // 1. Generate content
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        const prompt = `You are an expert social media manager. Write a viral, highly engaging post about "${post.topic}" for ${post.platform}.
Write a standard length post (around 100 words).
Return a raw JSON object (NO markdown wrapping) with the following structure:
{
  "caption": "The full text of the post including emojis, ready to be pasted.",
  "tags": ["#tag1", "#tag2", "#tag3", "#tag4", "#tag5"],
  "imagePrompt": "A single highly detailed, cinematic, and extremely descriptive visual search query describing the perfect image for this post."
}`;
        
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: prompt,
        });
        
        let text = response.text;
        if (text.startsWith('\`\`\`json')) text = text.replace(/^\`\`\`json\n/, '').replace(/\n\`\`\`$/, '');
        else if (text.startsWith('\`\`\`')) text = text.replace(/^\`\`\`\n/, '').replace(/\n\`\`\`$/, '');
        
        const data = JSON.parse(text.trim());
        
        await prisma.scheduledPost.update({
          where: { id: post.id },
          data: {
            status: 'generated',
            caption: data.caption,
            tags: JSON.stringify(data.tags || []),
            imagePrompt: data.imagePrompt
          }
        });

        const baseUrl = process.env.HAIIL_SEO_BASE_URL || 'http://localhost:4001';
        const postUrl = `${baseUrl}/post/${post.id}`;
        
        // 2. Notify User via AfroMessage
        if (process.env.AFROMESSAGE_API_KEY) {
          try {
            let sender = process.env.AFROMESSAGE_SENDER || '';
            if (sender === 'Haiil') sender = ''; // Same logic as backend
            
            const afroRes = await fetch('https://api.afromessage.com/api/send', {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${process.env.AFROMESSAGE_API_KEY}`,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                sender: sender,
                to: post.phone,
                message: `Your AI post for ${post.platform} is ready!\nTopic: ${post.topic}\nDownload here: ${postUrl}`
              })
            });
            const afroData = await afroRes.json();
            console.log(`[AfroMessage] Sent SMS to ${post.phone}`, afroData);
          } catch(err) {
            console.error("[AfroMessage] Error sending SMS:", err);
          }
        } else {
          console.log(`[SMS] Please add AFROMESSAGE_API_KEY to .env to send SMS to ${post.phone}. Post URL: ${postUrl}`);
        }

        // 3. Notify User via Telegram
        if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
          try {
             const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(data.imagePrompt)}?width=1080&height=1080&nologo=true`;
             const captionText = `🚀 Your scheduled post for ${post.platform} is ready!\nTopic: ${post.topic}\n\n${data.caption}\n\n${data.tags.join(' ')}`;
             
             // Download the image first to avoid Telegram's URL length limits
             const imgRes = await fetch(imageUrl);
             if (!imgRes.ok) throw new Error(`Failed to fetch image: ${imgRes.status}`);
             const imgBlob = await imgRes.blob();
             
             const formData = new FormData();
             formData.append('chat_id', process.env.TELEGRAM_CHAT_ID);
             formData.append('photo', imgBlob, 'post_image.jpg');
             formData.append('caption', captionText);
             
             const tgRes = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendPhoto`, {
               method: 'POST',
               body: formData
             });
             
             const tgData = await tgRes.json();
             if (!tgData.ok) {
                 console.error("[Telegram] API Error:", tgData);
             } else {
                 console.log(`[Telegram] Sent photo notification for post ${post.id}`);
             }
          } catch(err) {
             console.error("[Telegram] Error sending message:", err);
          }
        }
    }
  } catch (err) {
    console.error("[Scheduler] Loop Error:", err);
  }
}, 60000); // run every 1 minute

// Unique Post Page Route
app.get('/post/:id', async (req, res) => {
  try {
    const post = await prisma.scheduledPost.findUnique({ where: { id: req.params.id } });
    
    if (!post || post.status !== 'generated') {
      return res.status(404).send('Post not found or not yet generated. If you just scheduled it, wait for the SMS!');
    }

    const caption = post.caption;
    const tags = post.tags ? JSON.parse(post.tags) : [];
    const imagePrompt = post.imagePrompt;
    const basePrompt = imagePrompt + ", highly detailed, cinematic lighting, instagram photo style, real people, photorealistic, 4k";
    const query = encodeURIComponent(basePrompt);
  const seed = Math.floor(Math.random() * 1000000);
  const imgUrl = `https://image.pollinations.ai/prompt/${query}?width=1080&height=1080&nologo=true&seed=${seed}`;

  res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your Scheduled Post</title>
  <link rel="stylesheet" href="/style.css">
  <script src="https://unpkg.com/lucide@latest"></script>
  <style>
    body { background: #0A0A0B; color: #F3F4F6; font-family: 'Inter', sans-serif; display: flex; justify-content: center; padding: 40px 20px; }
    .card { background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.1); border-radius: 16px; width: 100%; max-width: 500px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);}
    .img-container { border-radius: 12px; overflow: hidden; aspect-ratio: 1/1; margin-bottom: 24px; position: relative; background: #1a1a1a;}
    .img-container img { width: 100%; height: 100%; object-fit: cover; }
    .caption { font-size: 15px; line-height: 1.6; color: #D1D5DB; white-space: pre-wrap; margin-bottom: 12px;}
    .tags { color: #A78BFA; font-weight: 500; margin-bottom: 24px;}
    .actions { display: flex; gap: 12px; }
    .btn { flex: 1; padding: 12px; border-radius: 8px; font-weight: 600; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; border: none; font-family: inherit;}
    .btn-primary { background: #6D28D9; color: white; transition: 0.2s;}
    .btn-primary:hover { background: #5B21B6; }
    .btn-secondary { background: rgba(255,255,255,0.1); color: white; transition: 0.2s; }
    .btn-secondary:hover { background: rgba(255,255,255,0.15); }
  </style>
</head>
<body>
  <div class="card">
    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom: 24px;">
      <div style="display:flex; align-items:center; gap:8px; color: #A78BFA; font-weight: 600;">
        <i data-lucide="check-circle"></i> AI Post Ready
      </div>
      <div style="font-size: 12px; color: var(--text-muted); background: rgba(255,255,255,0.1); padding: 4px 8px; border-radius: 4px;">
        ${post.platform}
      </div>
    </div>
    
    <div class="img-container">
      <img src="${imgUrl}" alt="AI generated content" onerror="this.onerror=null; this.src='https://placehold.co/1080x1080/1a1a1a/333333?text=Timeout';">
    </div>
    
    <div class="caption">${caption}</div>
    <div class="tags">${(tags||[]).join(' ')}</div>
    
    <div class="actions">
      <button class="btn btn-secondary" onclick="navigator.clipboard.writeText(document.querySelector('.caption').innerText + '\\n\\n' + document.querySelector('.tags').innerText); alert('Text Copied! Now download the image.');">
        <i data-lucide="copy" style="width:18px;height:18px;"></i> Copy Text
      </button>
      <a class="btn btn-primary" href="${imgUrl}" download="ai-post-${post.id}.jpg" target="_blank" style="text-decoration:none;">
        <i data-lucide="download" style="width:18px;height:18px;"></i> Save Image
      </a>
    </div>
    
    <div style="margin-top: 16px; font-size: 12px; color: #9CA3AF; text-align: center;">
      1. Copy text 2. Save image 3. Open ${post.platform} to post!
    </div>
  </div>
  <script>lucide.createIcons();</script>
</body>
</html>
  `);
  } catch (err) {
    res.status(500).send("Error loading post: " + err.message);
  }
});

app.listen(PORT, () => {
  console.log(`[SEO Automation] Server running on http://localhost:${PORT}`);
});

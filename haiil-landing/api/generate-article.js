const crypto = require('crypto');
const { GoogleGenAI } = require('@google/genai');

module.exports = async function handler(req, res) {
  const allowedOrigin = process.env.ADMIN_ORIGIN || 'https://haiil.pro.et';
  res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Accept, Content-Type, X-API-Key'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const expectedKey = process.env.DASHBOARD_API_KEY;
  if (!expectedKey) {
    return res.status(503).json({ success: false, error: 'DASHBOARD_API_KEY is not configured' });
  }
  const apiKey = String(req.headers['x-api-key'] || '');
  const left = Buffer.from(apiKey);
  const right = Buffer.from(expectedKey);
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) {
    return res.status(401).json({ success: false, error: 'Unauthorized: Invalid API Key' });
  }

  try {
    const { keyword, tone, audience } = req.body;
    if (!keyword) return res.status(400).json({ error: 'Keyword is required' });

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ success: false, error: 'GEMINI_API_KEY is not set in environment variables' });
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
}

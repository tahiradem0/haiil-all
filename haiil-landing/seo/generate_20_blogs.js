const fs = require('fs');

const API_BASE = 'http://localhost:4001/api';

const keywords = [
  "Smart gym technology in Ethiopia",
  "Best fitness app in Addis Ababa",
  "How to manage a gym in Ethiopia",
  "Affordable gym software for Ethiopian fitness centers",
  "AI workout plans for beginners",
  "Gym access control systems explained",
  "How to track gym attendance automatically",
  "Best nutrition and workout tracker app",
  "Benefits of a smart door lock for gyms",
  "Top fitness trends in Ethiopia 2026",
  "How to increase gym memberships in Addis Ababa",
  "Digital fitness solutions for African gyms",
  "Smart gym management software guide",
  "Automated billing for gyms in Ethiopia",
  "Ethiopian diet plan for muscle gain",
  "QR code gym check-in systems",
  "The future of fitness in Africa",
  "How to build a home gym in Ethiopia",
  "SaaS for gym owners in East Africa",
  "Integrating Chapa payments for gym memberships"
];

async function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function generateAndPublish() {
  console.log('Starting generation of 20 SEO blog posts...');
  
  for (let i = 0; i < keywords.length; i++) {
    const keyword = keywords[i];
    console.log(`\n[${i+1}/${keywords.length}] Generating article for: "${keyword}"`);
    
    try {
      // 1. Generate
      const genRes = await fetch(`${API_BASE}/generate-article`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keyword: keyword,
          tone: 'Professional',
          audience: 'General Audience'
        })
      });
      
      const genData = await genRes.json();
      if (!genData.success) {
        console.error(`Failed to generate ${keyword}:`, genData.error);
        continue;
      }
      
      console.log(`Successfully generated HTML. Publishing...`);
      
      // 2. Publish
      const pubRes = await fetch(`${API_BASE}/publish-article`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: keyword,
          keyword: keyword,
          html: genData.html
        })
      });
      
      const pubData = await pubRes.json();
      if (!pubData.success) {
        console.error(`Failed to publish ${keyword}:`, pubData.error);
        continue;
      }
      
      console.log(`Published! URL: ${pubData.url}`);
      
      // Wait 10 seconds to avoid rate limits on Gemini/Git
      console.log('Waiting 10 seconds before next...');
      await delay(10000);
      
    } catch (err) {
      console.error(`Error processing ${keyword}:`, err.message);
    }
  }
  
  console.log('\nAll done! 20 articles generated and published.');
}

generateAndPublish();

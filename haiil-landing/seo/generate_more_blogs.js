const fs = require('fs');

const API_BASE = 'http://localhost:4001/api';

const keywords = [
  "Nutrition coaching software for Ethiopian trainers",
  "How to get fit at home without equipment",
  "Ethiopian traditional food calories and macros",
  "Best protein sources in Ethiopian cuisine",
  "Benefits of a 24/7 smart gym",
  "How to launch a successful gym in Africa",
  "Fitness marketing strategies for Ethiopian gyms",
  "The impact of technology on fitness motivation",
  "Smart scale integration for fitness apps",
  "Gym retention strategies for Ethiopian owners",
  "Cardio vs Weightlifting for fat loss",
  "How to use QR codes for gym access",
  "Top 5 workout routines for busy professionals",
  "Connecting physical gyms with digital apps",
  "Ethiopian runners training secrets",
  "Cost of opening a gym in Addis Ababa",
  "The importance of hydration during workouts",
  "Gym equipment maintenance and tracking software",
  "Creating a digital fitness community",
  "How Haiil is revolutionizing African fitness"
];

async function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function generateAndPublish() {
  console.log('Starting generation of 20 ADDITIONAL SEO blog posts...');
  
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
  
  console.log('\nAll done! 20 additional articles generated and published.');
}

generateAndPublish();

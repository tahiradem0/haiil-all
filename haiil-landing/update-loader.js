const fs = require('fs');
let html = fs.readFileSync('c:/Tahir/haiil-all/haiil-landing/index.html', 'utf8');

// Replace loader image with SVG
html = html.replace(
  /<div class="loader-logo-glow">.*?<\/div>/,
  `<div class="loader-logo-glow">
          <svg class="loader-logo-icon" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" style="width: 40px; height: 40px; border-radius: 10px;">
            <defs>
              <linearGradient id="loaderLogoGrad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#6D28D9" />
                <stop offset="100%" stop-color="#A78BFA" />
              </linearGradient>
            </defs>
            <rect width="40" height="40" rx="10" fill="url(#loaderLogoGrad)" />
            <path d="M12 12v16M12 20h8M28 12v16M20 28h8" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </div>`
);

// Replace duplicates in articles
const articlesBlock = `          <h4>Latest Articles</h4>
          <a href="blog/nutrition.html">The Ultimate Guide to nutrition</a>
          <a href="/blog/shiro-food">The Ultimate Guide to shiro food</a>
          <a href="/blog/how-to-build-muscle-at-home">The Ultimate Guide to How to Build Muscle at Home</a>
          <a href="/blog/modern-gym-managment-softwares-and-their-uses">The Ultimate Guide to modern gym managment softwares and their uses</a>
          <a href="/blog/how-nutriation-affect-our-workout">The Ultimate Guide to how nutriation affect our workout</a>
          <a href="/blog/smart-gym-technology-in-ethiopia">Smart gym technology in Ethiopia</a>
          <a href="/blog/best-fitness-app-in-addis-ababa">Best fitness app in Addis Ababa</a>
          <a href="/blog" style="color: var(--primary-color); font-weight: 600; margin-top: 10px;">See More...</a>`;

html = html.replace(/<h4>Latest Articles<\/h4>[\s\S]*?<a href="\/blog\/how-to-track-gym-attendance-automatically">.*?<\/a>/, articlesBlock);

fs.writeFileSync('c:/Tahir/haiil-all/haiil-landing/index.html', html, 'utf8');
console.log('done');

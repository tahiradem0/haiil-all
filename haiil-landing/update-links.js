const fs = require('fs');
let html = fs.readFileSync('c:/Tahir/haiil-all/haiil-landing/index.html', 'utf8');

// replace Twitter with TikTok
html = html.replace(/<a href="#" aria-label="Twitter"[\s\S]*?<\/a>/, `<a href="https://tiktok.com/@join_haiil" aria-label="TikTok" class="social-link" target="_blank">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.24-2.61.94-5.3 3.06-6.86 1.43-1.06 3.22-1.47 4.96-1.14v4.06c-1.61-.31-3.26.54-3.86 2.06-.51 1.25-.09 2.78 1.05 3.48 1.13.72 2.71.6 3.69-.3.8-.75 1.17-1.85 1.14-2.95-.03-6.52-.01-13.04-.01-19.56z"/>
              </svg>
            </a>`);

// replace Instagram link
html = html.replace(/<a href="#" aria-label="Instagram"/, `<a href="https://instagram.com/join_haiil" aria-label="Instagram" target="_blank"`);

// replace LinkedIn link
html = html.replace(/<a href="#" aria-label="LinkedIn"/, `<a href="https://linkedin.com/company/join_haiil" aria-label="LinkedIn" target="_blank"`);

// append Telegram
html = html.replace(/<\/div>\s*<\/div>\s*<div class="footer-col">/g, `  <a href="https://t.me/tahir_adem_muhammed" aria-label="Telegram" class="social-link" target="_blank">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.892-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
              </svg>
            </a>
          </div>
        </div>
        <div class="footer-col">`);

// replace contact link
html = html.replace(/<a href="#contact">Contact<\/a>/, `<a href="tel:+251978787960">Contact: +251 978 787 960</a>`);

fs.writeFileSync('c:/Tahir/haiil-all/haiil-landing/index.html', html, 'utf8');
console.log('done');

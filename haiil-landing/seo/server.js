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

app.listen(PORT, () => {
  console.log(`[SEO Automation] Server running on http://localhost:${PORT}`);
});

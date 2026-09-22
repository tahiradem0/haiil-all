const fs = require('fs');
const path = require('path');

const regex = /(?<!-2)haiil-backend\.onrender\.com/g;
const replaceStr = 'haiil-backend-2.onrender.com';

function walkDir(dir) {
    if (dir.includes('node_modules') || dir.includes('.git')) return;
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        const stat = fs.statSync(fullPath);
        if (stat.isDirectory()) {
            walkDir(fullPath);
        } else if (stat.isFile()) {
            const ext = path.extname(fullPath).toLowerCase();
            const validExts = ['.js', '.jsx', '.html', '.ino', '.txt', '.env', '.json'];
            if (validExts.includes(ext) || ext === '') {
                try {
                    let content = fs.readFileSync(fullPath, 'utf8');
                    if (regex.test(content)) {
                        content = content.replace(regex, replaceStr);
                        fs.writeFileSync(fullPath, content, 'utf8');
                        console.log(`Replaced in ${fullPath}`);
                    }
                } catch(e) {}
            }
        }
    }
}

walkDir(__dirname);

const fs = require('fs');
const path = require('path');

const part1Path = path.join(__dirname, 'part1.html');
const part2Path = path.join(__dirname, 'part2.html');
const outPath = path.join(__dirname, '..', 'haiil-ecosystem-architecture.html');

const part1 = fs.readFileSync(part1Path, 'utf8');
const part2 = fs.readFileSync(part2Path, 'utf8');

// Combine by replacing the closing tags of part1 with the content of part2
const combined = part1 + '\n' + part2;

fs.writeFileSync(outPath, combined, 'utf8');
console.log('Combined files successfully.');

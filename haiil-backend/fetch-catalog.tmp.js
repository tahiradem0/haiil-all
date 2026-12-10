const fs = require('fs');
const env = {};
for (const line of fs.readFileSync('C:/Tahir/haiil-all/haiil-backend/.env', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
  if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
}
const key = (env.RAPIDAPI_KEY || '').trim();

async function getPage(offset) {
  const res = await fetch(`https://exercisedb.p.rapidapi.com/exercises?limit=10&offset=${offset}`, {
    headers: { 'x-rapidapi-key': key, 'x-rapidapi-host': 'exercisedb.p.rapidapi.com' },
  });
  if (!res.ok) throw new Error('status ' + res.status);
  return res.json();
}

(async () => {
  const all = [];
  const seen = new Set();
  let offset = 0;
  let remaining = null;
  while (true) {
    const page = await getPage(offset);
    if (!Array.isArray(page) || page.length === 0) break;
    for (const e of page) {
      if (!seen.has(e.id)) { seen.add(e.id); all.push({ id: e.id, name: e.name, bodyPart: e.bodyPart, target: e.target, equipment: e.equipment }); }
    }
    offset += 10;
    if (offset % 100 === 0) process.stdout.write(`  ..${offset}\n`);
    await new Promise((r) => setTimeout(r, 60));
  }
  fs.writeFileSync('C:/Users/ademt/AppData/Local/Temp/opencode/exercisedb-catalog.json', JSON.stringify(all, null, 2));
  console.log('fetched', all.length, 'exercises');
})();

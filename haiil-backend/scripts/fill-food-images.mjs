/**
 * Fill foods.image_url from free stock photo APIs.
 *
 * Sources:
 *   - Pexels           (if PEXELS_API_KEY is set in .env) - better quality
 *   - Wikimedia Commons (no key needed, fast, has Ethiopian dishes)
 *
 * A photo is accepted only when the words of the food name are in the photo
 * title, and the title also looks like a food photo. No image is better than a
 * wrong image, because the app shows a fallback picture when the link is empty.
 *
 * Usage:
 *   node scripts/fill-food-images.mjs                 # dry run, first 20 foods
 *   node scripts/fill-food-images.mjs --limit 0       # dry run, all foods
 *   node scripts/fill-food-images.mjs --apply         # write image_url
 *   node scripts/fill-food-images.mjs --undo          # clear the last applied run
 *
 * Every --apply run writes the changed foods to scripts/.food-image-runs/<time>.json
 * so that --undo can put them back to NULL.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('dotenv').config({ path: path.resolve(process.cwd(), '.env'), quiet: true });
const { Client } = require('pg');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RUN_DIR = path.join(__dirname, '.food-image-runs');

const args = process.argv.slice(2);
const APPLY = args.includes('--apply');
const UNDO = args.includes('--undo');
const limitArg = args.indexOf('--limit');
const LIMIT = limitArg >= 0 ? Number(args[limitArg + 1] ?? 20) : 20;

const PEXELS_KEY = process.env.PEXELS_API_KEY;
const SLEEP_MS = 120;
const CONCURRENCY = 2;
const MIN_SCORE = 0.6;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** "Alicha Siga Wot (Mild Turmeric Beef Stew)" -> "Alicha Siga Wot" */
function cleanName(name) {
  return String(name || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/&/g, ' and ')
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP = new Set([
  'and', 'with', 'the', 'for', 'food', 'dish', 'platter', 'photo', 'full', 'file',
  'boiled', 'baked', 'fried', 'grilled', 'roasted', 'raw', 'fresh', 'traditional',
  'spiced', 'mixed', 'light', 'lightly', 'mild', 'seared',
]);

/** "Artisanal  Cheese & Veggie Pizza" -> ['artisanal','cheese','veggie','pizza'] */
const words = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/^(file|image)\s*:/, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w));

/** Keep the important end of the name: "Alicha Siga Wot" -> "siga wot" */
function shortQuery(clean) {
  return words(clean).slice(-2).join(' ');
}

/** Share of the food-name words that appear in the photo title. */
function overlapScore(query, title) {
  const q = words(query);
  if (!q.length) return 0;
  const t = new Set(words(title));
  let hits = 0;
  for (const w of q) {
    if (t.has(w)) hits += 1;
    else if ([...t].some((tw) => tw.startsWith(w) || w.startsWith(tw))) hits += 0.75;
  }
  return hits / q.length;
}

const FOOD_WORDS =
  /(food|dish|meal|salad|stew|soup|bread|injera|wot|wat|tibs|kitfo|pizza|pasta|rice|egg|omelet|omelette|milk|smoothie|juice|drink|tea|coffee|meat|beef|lamb|chicken|fish|cheese|butter|bean|lentil|pea|nut|seed|spice|pepper|onion|potato|sweet|cake|snack|dessert|fruit|banana|avocado|mango|orange|lemon|tomato|spinach|carrot|cabbage|beet|cassava|root|patty|roast|grill|fry|fried|bake|baked|cooked|plate|breakfast|lunch|dinner|recipe|cuisine|ethiopian|sauce|paste|porridge|pancake|sandwich|burger|yogurt|honey)/i;

/**
 * A title like "Azifa Khatoon, Assistant Librarian" or "Leb i sol montage"
 * has the food word but is not a food photo. Accept a title when it has a food
 * word, or when it uses only words from the food name ("Veggie pizza").
 */
const NOT_FOOD =
  /(museum|tate|gallery|painting|sculpture|installation|artwork|statue|portrait|band\b|montage|festival|poster|stamp|banknote|logo|sign\b|map\b)/i;

function looksLikeFood(title, query) {
  const t = String(title || '');
  if (NOT_FOOD.test(t)) return false;
  if (FOOD_WORDS.test(t)) return true;
  const titleWords = words(t);
  const queryWords = words(query);
  if (!titleWords.length) return false;
  return titleWords.every((w) =>
    queryWords.some((q) => q === w || q.startsWith(w) || w.startsWith(q)),
  );
}

/** Common English food words: for these the first search result is good enough. */
const TRUSTED = new Set(
  ('banana mango cauliflower celery salt ketchup tuna cucumber avocado guava peach pear ' +
    'pineapple pumpkin coconut leek ginger cinnamon cumin coriander clove honey yogurt coffee ' +
    'tea spaghetti sandwich chicken lamb liver sardines sesame flaxseed oats cereal soup porridge ' +
    'smoothie mustard basil moringa broccoli carrot beetroot potato tomato onion garlic egg milk ' +
    'cheese butter rice bread pizza pasta beans bean lentil nut peanut oil cream cabbage spinach ' +
    'orange lemon watermelon melon grape apple strawberry').split(' '),
);

function isTrustedQuery(query) {
  const q = words(query);
  if (!q.length || q.length > 3) return false;
  return q.every((w) => [...TRUSTED].some((t) => w === t || w.startsWith(t) || t.startsWith(w)));
}

function pickBest(candidates, query) {
  const best = candidates
    .map((c) => ({ c, score: overlapScore(query, c.title) }))
    .filter((x) => x.score >= MIN_SCORE && looksLikeFood(x.c.title, query))
    .sort((a, b) => b.score - a.score)[0];
  return best ? { ...best.c, score: best.score } : null;
}

async function pexelsSearch(query) {
  if (!PEXELS_KEY) return null;
  const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=10&orientation=landscape`;
  const res = await fetch(url, {
    headers: { Authorization: PEXELS_KEY },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return null;
  const data = await res.json();
  const photos = Array.isArray(data.photos) ? data.photos : [];
  const best = pickBest(
    photos.map((p) => ({ url: p.src?.large || p.src?.original, title: p.alt || '', provider: 'pexels' })),
    query,
  );
  return best;
}

async function commonsSearch(query) {
  const url =
    'https://commons.wikimedia.org/w/api.php?action=query&generator=search' +
    `&gsrsearch=${encodeURIComponent(`filetype:bitmap ${query}`)}` +
    '&gsrnamespace=6&gsrlimit=10&prop=imageinfo&iiprop=url&iiurlwidth=800&format=json';
  // Wikimedia limits how many requests arrive at once, so retry a throttled call.
  let data = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await fetch(url, {
        headers: { Accept: 'application/json', 'User-Agent': 'haiil-food-images/1.0 (dev script)' },
        signal: AbortSignal.timeout(15000),
      });
      if (res.ok) {
        data = await res.json();
        break;
      }
      if (res.status !== 429 && res.status < 500) return null;
    } catch {
      // network error or timeout: try again
    }
    await sleep(1200 * attempt);
  }
  if (!data) return null;
  const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
  const candidates = pages
    .map((p) => ({
      url: p.imageinfo?.[0]?.thumburl || p.imageinfo?.[0]?.url,
      title: String(p.title || '').replace(/^File:/, '').replace(/\.[a-z]{3,4}$/i, ''),
      provider: 'wikimedia',
      rank: p.index ?? 99,
    }))
    .filter((c) => c.url);

  if (isTrustedQuery(query)) {
    const first = candidates.filter((c) => !NOT_FOOD.test(c.title)).sort((a, b) => a.rank - b.rank)[0];
    if (first) return { ...first, score: 1 };
  }

  return pickBest(candidates, query);
}

async function findImage(name) {
  const clean = cleanName(name);
  const queries = [clean, shortQuery(clean)].filter((q, i, a) => q && a.indexOf(q) === i);
  for (const q of queries) {
    const hit = (await pexelsSearch(q)) || (await commonsSearch(q));
    if (hit?.url) return { ...hit, query: q };
  }
  return null;
}

/** The hosted database closes idle connections, so connect again on error. */
function makeClient() {
  return new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
    keepAlive: true,
  });
}

let client = null;
async function getClient() {
  if (!client) {
    client = makeClient();
    await client.connect();
    client.on('error', () => {
      client = null;
    });
  }
  return client;
}

async function query(text, params) {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const c = await getClient();
      return await c.query(text, params);
    } catch (err) {
      console.log(`  ! db error (${err.message}) - reconnect, attempt ${attempt}`);
      try {
        await client?.end();
      } catch {
        // already closed
      }
      client = null;
      await sleep(1500);
    }
  }
  throw new Error('database not reachable');
}

async function closeDb() {
  try {
    await client?.end();
  } catch {
    // already closed
  }
  client = null;
}

async function main() {
  const oneArg = args.indexOf('--one');
  if (oneArg >= 0) {
    const name = args[oneArg + 1];
    console.log('name:', name, '| clean:', cleanName(name), '| short:', shortQuery(cleanName(name)));
    console.log('words:', words(cleanName(name)));
    const clean = cleanName(name);
    for (const q of [clean, shortQuery(clean)]) {
      const hit = (await pexelsSearch(q)) || (await commonsSearch(q));
      console.log('query', JSON.stringify(q), '->', hit ? `${hit.provider} ${hit.score} ${hit.title} ${hit.url}` : 'null');
    }
    return;
  }

  await getClient();

  if (UNDO) {
    // Use the newest run by file time, not by name: "apply-recovered.jsonl"
    // sorts after "apply-2026-..." by name but it is older.
    const files = fs.existsSync(RUN_DIR)
      ? fs
          .readdirSync(RUN_DIR)
          .filter((f) => f.startsWith('apply-') && f.endsWith('.jsonl'))
          .map((f) => ({ f, time: fs.statSync(path.join(RUN_DIR, f)).mtimeMs }))
          .sort((a, b) => a.time - b.time)
          .map((x) => x.f)
      : [];
    if (!files.length) {
      console.log('No applied run found in', RUN_DIR);
      await client.end();
      return;
    }
    const file = path.join(RUN_DIR, files[files.length - 1]);
    const rows = fs
      .readFileSync(file, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line));
    const ids = rows.map((r) => r.food_id);
    await query('UPDATE foods SET image_url = NULL WHERE food_id = ANY($1::uuid[])', [ids]);
    fs.renameSync(file, file + '.undone');
    console.log(`Undo done: ${ids.length} image_url set back to NULL (run file ${path.basename(file)})`);
    await closeDb();
    return;
  }

  const limitSql = LIMIT > 0 ? `LIMIT ${LIMIT}` : '';
  const { rows } = await query(
    `SELECT food_id, name, name_am
       FROM foods
      WHERE COALESCE(image_url, '') = ''
        AND is_active = true
      ORDER BY name
      ${limitSql}`,
  );

  console.log(`Source: ${PEXELS_KEY ? 'Pexels first, then Wikimedia Commons' : 'Wikimedia Commons (no PEXELS_API_KEY)'}`);
  console.log(`Foods to check: ${rows.length}${APPLY ? '' : ' (dry run)'}\n`);

  const found = [];
  const missed = [];
  let done = 0;

  // Save every match at once, so an interrupted run can still be undone.
  let runFile = null;
  let alreadyDone = new Set();
  if (APPLY) {
    fs.mkdirSync(RUN_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    runFile = path.join(RUN_DIR, `apply-${stamp}.jsonl`);
    const previous = fs.readdirSync(RUN_DIR).filter((f) => f.startsWith('apply-') && f.endsWith('.jsonl')).sort();
    for (const f of previous) {
      for (const line of fs.readFileSync(path.join(RUN_DIR, f), 'utf8').split('\n')) {
        if (!line.trim()) continue;
        try {
          alreadyDone.add(JSON.parse(line).food_id);
        } catch {
          // ignore a half-written line
        }
      }
    }
    console.log(`Already filled in earlier runs: ${alreadyDone.size}`);
  }

  async function work(food) {
    let hit = null;
    try {
      hit = await findImage(food.name);
      await sleep(SLEEP_MS);
    } catch (err) {
      console.log(`  ! ${food.name} -> error: ${err.message}`);
    }
    done += 1;
    if (hit) {
      found.push({ food_id: food.food_id, name: food.name, image_url: hit.url, title: hit.title, provider: hit.provider });
      console.log(`  [${done}/${rows.length}] ok   ${food.name}\n         -> [${hit.provider} ${hit.score.toFixed(2)}] ${hit.title}`);
      if (APPLY && !alreadyDone.has(food.food_id)) {
        try {
          await query('UPDATE foods SET image_url = $1 WHERE food_id = $2', [hit.url, food.food_id]);
          fs.appendFileSync(runFile, JSON.stringify(found[found.length - 1]) + '\n');
        } catch (err) {
          console.log(`  ! ${food.name} -> not saved: ${err.message}`);
        }
      }
    } else {
      missed.push(food);
      console.log(`  [${done}/${rows.length}] MISS ${food.name}`);
    }
  }

  let index = 0;
  const workers = Array.from({ length: Math.min(CONCURRENCY, rows.length) }, async () => {
    while (index < rows.length) {
      const food = rows[index++];
      await work(food);
    }
  });
  await Promise.all(workers);

  if (!APPLY && found.length) {
    fs.mkdirSync(RUN_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const file = path.join(RUN_DIR, `dry-${stamp}.json`);
    fs.writeFileSync(file, JSON.stringify(found, null, 2));
    console.log(`\nRun log: ${file}`);
  }
  if (runFile) console.log(`\nRun log: ${runFile}`);

  console.log(
    `\nFound: ${found.length}   Missing: ${missed.length}${APPLY ? '   (written to database)' : '   (nothing written - use --apply)'}`,
  );
  if (missed.length) console.log('Missing foods: ' + missed.map((m) => m.name).join(' | '));

  await closeDb();
}

main().catch((err) => {
  console.error('FAILED:', err.message);
  process.exit(1);
});

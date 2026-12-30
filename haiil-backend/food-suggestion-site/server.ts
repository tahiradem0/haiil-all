// Local website: 5 algorithm-generated meal suggestions from the live DB.
//
// Run from haiil-backend:
//   npm run nutrition:site
// Then open http://localhost:4310
import 'dotenv/config';
import * as http from 'node:http';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { URL } from 'node:url';
import { PrismaService } from '../src/prisma.service';
import { loadNutritionCatalog } from '../src/modules/nutrition-ai/recipe-nutrition.repository';
import {
  calculateCatalog,
} from '../src/modules/nutrition-ai/recipe-nutrition.engine';
import {
  composeMealSuggestions,
  type ComposeSuggestionsResult,
  type MealSuggestion,
} from '../src/modules/nutrition-ai/meal-suggestion.engine';
import { renderDishSvg } from './dish-image';
import { newRecipeFoods } from '../scripts/data/three-level-dishes';

// Use SITE_PORT (not the backend app's PORT from .env) so the local preview
// site does not collide with the NestJS server.
const PORT = Number(process.env.SITE_PORT || 4310);
const HOST = process.env.HOST || '127.0.0.1';
const DEFAULT_REGION = process.env.NUTRITION_PRICE_REGION || 'Addis Ababa';
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

const prisma = new PrismaService();
const resultCache = new Map<string, ComposeSuggestionsResult>();
const SEED_MARKER = 'seed:three-level-v1/';
const SEEDED_DISH_ORDER = newRecipeFoods
  .filter((item) => item.foodType === 'dish')
  .map((item) => item.name);

async function getSuggestions(region: string): Promise<ComposeSuggestionsResult> {
  const catalog = await loadNutritionCatalog(prisma, region);
  const result = composeMealSuggestions(catalog, { region, limit: 5 });
  resultCache.set(region, result);
  return result;
}

async function getSeededDishes(region: string) {
  const catalog = await loadNutritionCatalog(prisma, region);
  const calculation = calculateCatalog(catalog, { region });
  const seededFoods = catalog.foods.filter((food) => {
    if (food.food_type !== 'dish') return false;
    const refs = [food.sources?.macros?.ref, food.sources?.micros?.ref];
    return refs.some(
      (ref) => typeof ref === 'string' && ref.includes(SEED_MARKER),
    );
  });
  seededFoods.sort((a, b) => {
    const ai = SEEDED_DISH_ORDER.indexOf(a.name);
    const bi = SEEDED_DISH_ORDER.indexOf(b.name);
    return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi) || a.name.localeCompare(b.name);
  });

  const details = seededFoods.length
    ? await prisma.foods.findMany({
        where: { food_id: { in: seededFoods.map((food) => food.id) } },
        select: {
          food_id: true,
          description: true,
          description_am: true,
          meal_type: true,
          is_active: true,
          recipes: {
            select: {
              recipe_id: true,
              servings: true,
              final_weight_g: true,
              final_weight_source: true,
              recipe_steps: {
                orderBy: { step_number: 'asc' },
                select: {
                  step_number: true,
                  instruction: true,
                  instruction_am: true,
                  duration_minutes: true,
                },
              },
            },
          },
        },
      })
    : [];
  const detailById = new Map<string, any>(
    details.map((row: any) => [row.food_id, row]),
  );

  const dishes = seededFoods.map((food) => {
    const item = calculation.items[food.id];
    const detail = detailById.get(food.id);
    const recipe = detail?.recipes;
    const calculatedRecipe = item?.recipe ?? null;
    return {
      id: food.id,
      name: food.name,
      name_am: food.name_am ?? null,
      description: detail?.description ?? null,
      description_am: detail?.description_am ?? null,
      meal_type: detail?.meal_type ?? null,
      is_active: Boolean(detail?.is_active),
      servings: recipe?.servings ?? calculatedRecipe?.servings ?? null,
      final_weight_g:
        recipe?.final_weight_g ?? calculatedRecipe?.final_weight_g ?? null,
      final_weight_source: recipe?.final_weight_source ?? null,
      per_serving: calculatedRecipe?.per_serving ?? null,
      per_100g: item?.per_100g ?? null,
      cost: calculatedRecipe?.price ?? null,
      allergens: item?.allergens ?? [],
      color_tags: item?.color_tags ?? [],
      verified_tags: item?.verified_tags ?? [],
      ingredients: (calculatedRecipe?.lines ?? []).map((line) => ({
        name: line.name,
        grams: line.grams_equivalent,
        weight_basis: line.weight_basis,
        price_etb: line.price_etb,
        purchased_grams: line.purchased_grams,
      })),
      steps: recipe?.recipe_steps ?? [],
      sources: item?.source_trace ?? [],
    };
  });

  return {
    region,
    generated_at: new Date().toISOString(),
    dishes,
  };
}

async function getSeededDishesWithRetry(region: string) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await getSeededDishes(region);
    } catch (error) {
      lastError = error;
      if (attempt < 2 && isTransientDbError(error)) {
        await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

function isTransientDbError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /connection terminated|connection closed|timeout|timed out|econnreset|etimedout|epipe|p1001|p1017|server has closed/i.test(
    message,
  );
}

async function getSuggestionsWithRetry(
  region: string,
): Promise<ComposeSuggestionsResult> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await getSuggestions(region);
    } catch (error) {
      lastError = error;
      if (attempt < 2 && isTransientDbError(error)) {
        await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

function findSuggestion(id: string): MealSuggestion | null {
  for (const result of resultCache.values()) {
    const found = result.suggestions.find((item) => item.id === id);
    if (found) return found;
  }
  return null;
}

function sendJson(
  res: http.ServerResponse,
  status: number,
  body: unknown,
): void {
  const payload = JSON.stringify(body, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
  });
  res.end(payload);
}

function sendFile(res: http.ServerResponse, filePath: string): void {
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const data = fs.readFileSync(filePath);
  res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-cache' });
  res.end(data);
}

const server = http.createServer(async (req, res) => {
  try {
    const method = req.method || 'GET';
    if (method !== 'GET' && method !== 'HEAD') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }
    const requestUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(requestUrl.pathname);

    if (pathname === '/api/health') {
      sendJson(res, 200, { ok: true, default_region: DEFAULT_REGION });
      return;
    }

    if (pathname === '/api/suggestions') {
      const region = (requestUrl.searchParams.get('region') || DEFAULT_REGION).trim() || DEFAULT_REGION;
      try {
        const result = await getSuggestionsWithRetry(region);
        sendJson(res, 200, {
          ...result,
          region,
          generated_at: new Date().toISOString(),
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        sendJson(res, 500, { error: message });
      }
      return;
    }

    if (pathname === '/api/seeded-dishes') {
      const region = (requestUrl.searchParams.get('region') || DEFAULT_REGION).trim() || DEFAULT_REGION;
      try {
        const result = await getSeededDishesWithRetry(region);
        sendJson(res, 200, result);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        sendJson(res, 500, { error: message });
      }
      return;
    }

    const imageMatch = pathname.match(/^\/api\/suggestions\/(.+)\/image\.svg$/);
    if (imageMatch) {
      const id = imageMatch[1];
      let suggestion = findSuggestion(id);
      if (!suggestion) {
        try {
          await getSuggestionsWithRetry(DEFAULT_REGION);
        } catch {
          // handled below
        }
        suggestion = findSuggestion(id);
      }
      if (!suggestion) {
        sendJson(res, 404, { error: 'Suggestion not found' });
        return;
      }
      const svg = renderDishSvg(suggestion);
      res.writeHead(200, {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
      });
      res.end(svg);
      return;
    }

    if (pathname === '/' || pathname === '/index.html') {
      sendFile(res, path.join(PUBLIC_DIR, 'index.html'));
      return;
    }

    if (pathname === '/styles.css') {
      sendFile(res, path.join(PUBLIC_DIR, 'styles.css'));
      return;
    }

    if (pathname === '/app.js') {
      sendFile(res, path.join(PUBLIC_DIR, 'app.js'));
      return;
    }

    if (pathname.startsWith('/static/')) {
      const rel = pathname.slice('/static/'.length);
      const safe = path.normalize(rel).replace(/^(\.\.[/\\])+/, '');
      const filePath = path.join(PUBLIC_DIR, safe);
      if (filePath.startsWith(PUBLIC_DIR) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        sendFile(res, filePath);
        return;
      }
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[site] request error:', message);
    if (!res.headersSent) sendJson(res, 500, { error: message });
    else res.end();
  }
});

async function start() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is missing in haiil-backend/.env');
  }
  await prisma.$connect();
  await new Promise<void>((resolve) => {
    server.listen(PORT, HOST, () => resolve());
  });
  console.log(`\nHAIIL food suggestions site running:`);
  console.log(`  http://localhost:${PORT}`);
  console.log(`  Region: ${DEFAULT_REGION}`);
  console.log('  Press Ctrl+C to stop.\n');
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(() => {
      prisma
        .$disconnect()
        .catch(() => {})
        .finally(() => process.exit(0));
    });
  });
}

start().catch(async (error) => {
  console.error(error instanceof Error ? error.message : error);
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});

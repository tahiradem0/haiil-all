// Generates a self-contained SVG illustration for a generated dish so the
// local demo needs no external image hosting. The illustration adapts to the
// cooked base family (stew, greens, porridge, rice/grain, fish, egg) and to
// the fruit / nut / dairy / protein add-ons placed on top.

type Addon = { name: string; grams: number };

type BaseStyle = {
  kind: 'stew' | 'greens' | 'porridge' | 'grain' | 'fish' | 'egg';
  light: string;
  dark: string;
};

function classifyBase(name: string): BaseStyle {
  const n = name.toLowerCase();
  if (n.includes('porridge') || n.includes('oats') || n.includes('teff')) {
    return { kind: 'porridge', light: '#f7f0dc', dark: '#e7d7b4' };
  }
  if (n.includes('scramble')) {
    return { kind: 'egg', light: '#fbe4a2', dark: '#efc55b' };
  }
  if (n.includes('perch')) {
    return { kind: 'fish', light: '#f6eee2', dark: '#decbb4' };
  }
  if (
    n.includes('gomen') ||
    n.includes('atkilt') ||
    n.includes('fasolia') ||
    n.includes('soup') ||
    n.includes('spinach')
  ) {
    return { kind: 'greens', light: '#9bbf6c', dark: '#4f7d3a' };
  }
  if (
    n.includes('rice') ||
    n.includes('barley') ||
    n.includes('pilaf') ||
    n.includes('bowl')
  ) {
    return { kind: 'grain', light: '#e9d2a5', dark: '#c59a5b' };
  }
  if (n.includes('misir') || n.includes('wot') || n.includes('stew')) {
    return { kind: 'stew', light: '#d97842', dark: '#a8412a' };
  }
  if (n.includes('macaroni')) {
    return { kind: 'grain', light: '#f3c987', dark: '#dc9c4d' };
  }
  return { kind: 'stew', light: '#e2b877', dark: '#b9803f' };
}

function addonPalette(name: string): { body: string; accent: string } {
  const n = name.toLowerCase();
  if (n.includes('banana')) return { body: '#f3d96b', accent: '#d8b53c' };
  if (n.includes('avocado')) return { body: '#86c56b', accent: '#3d8a47' };
  if (n.includes('egg')) return { body: '#f8f4eb', accent: '#f2b632' };
  if (n.includes('beef')) return { body: '#9c563b', accent: '#6b3424' };
  if (n.includes('mango') || n.includes('papaya') || n.includes('orange') || n.includes('mandarin')) {
    return { body: '#f7a53a', accent: '#d97a1c' };
  }
  if (n.includes('pineapple')) return { body: '#f6d35c', accent: '#d9ae2c' };
  if (n.includes('watermelon')) return { body: '#e96868', accent: '#3f8a4b' };
  if (n.includes('apple') || n.includes('strawberr')) return { body: '#d9534f', accent: '#a83430' };
  if (n.includes('date')) return { body: '#7a4a2a', accent: '#4f2d16' };
  if (n.includes('yogurt') || n.includes('ayib') || n.includes('milk')) {
    return { body: '#fbf8f1', accent: '#e4dccb' };
  }
  if (n.includes('pumpkin seed')) return { body: '#7fae62', accent: '#4f7d3a' };
  if (n.includes('seed') || n.includes('flax') || n.includes('sesame') || n.includes('niger') || n.includes('safflower')) {
    return { body: '#d8bf8d', accent: '#a98b56' };
  }
  if (n.includes('peanut') || n.includes('almond')) {
    return { body: '#c99158', accent: '#93602f' };
  }
  if (n.includes('guava')) return { body: '#e6a3ad', accent: '#5f9c54' };
  return { body: '#e5c07b', accent: '#b8863e' };
}

function renderAddon(name: string, x: number, y: number, scale: number, rotate: number): string {
  const { body, accent } = addonPalette(name);
  const n = name.toLowerCase();
  if (n.includes('avocado')) {
    return `<g transform="translate(${x} ${y}) rotate(${rotate}) scale(${scale})">
      <path d="M -70 -12 C -42 -54, 40 -46, 56 -6 C 40 40, -40 54, -70 16 Z" fill="#2f6f3a"/>
      <path d="M -58 -8 C -34 -42, 30 -38, 46 -4 C 32 30, -32 42, -58 12 Z" fill="${body}"/>
      <ellipse cx="-32" cy="-4" rx="17" ry="12" fill="#3d8a47"/>
      <ellipse cx="-8" cy="-3" rx="16" ry="11" fill="#5fa854"/>
      <ellipse cx="16" cy="-4" rx="13" ry="9" fill="#82c36a"/>
    </g>`;
  }
  if (n.includes('egg')) {
    return `<g transform="translate(${x} ${y}) rotate(${rotate}) scale(${scale})">
      <ellipse cx="0" cy="0" rx="54" ry="40" fill="${body}" stroke="${accent}" stroke-width="3"/>
      <ellipse cx="0" cy="-1" rx="25" ry="21" fill="${accent}"/>
      <ellipse cx="-7" cy="-7" rx="8" ry="5" fill="#ffd86b" opacity="0.8"/>
    </g>`;
  }
  if (n.includes('beef')) {
    return `<g transform="translate(${x} ${y}) rotate(${rotate}) scale(${scale})">
      <rect x="-58" y="-30" width="116" height="60" rx="26" fill="${accent}"/>
      <rect x="-52" y="-25" width="104" height="50" rx="22" fill="${body}"/>
      <path d="M -36 -6 Q 0 10 36 -8" fill="none" stroke="#c07958" stroke-width="5" stroke-linecap="round"/>
    </g>`;
  }
  if (n.includes('yogurt') || n.includes('ayib') || n.includes('milk')) {
    return `<g transform="translate(${x} ${y}) rotate(${rotate}) scale(${scale})">
      <ellipse cx="0" cy="0" rx="48" ry="34" fill="${body}" stroke="${accent}" stroke-width="3"/>
      <ellipse cx="0" cy="-4" rx="26" ry="17" fill="#ffffff" opacity="0.75"/>
      <circle cx="8" cy="2" r="4" fill="#e4dccb"/>
      <circle cx="-12" cy="6" r="3" fill="#e4dccb"/>
    </g>`;
  }
  if (n.includes('seed') || n.includes('flax') || n.includes('sesame') || n.includes('niger') || n.includes('safflower')) {
    const dots = Array.from({ length: 12 }, (_, i) => {
      const angle = i * 2.399963;
      const r = 6 + (i % 4) * 9;
      return `<ellipse cx="${(Math.cos(angle) * r * 1.5).toFixed(1)}" cy="${(Math.sin(angle) * r).toFixed(1)}" rx="7" ry="3.4" fill="${i % 3 === 0 ? accent : body}" transform="rotate(${i * 29})"/>`;
    }).join('');
    return `<g transform="translate(${x} ${y}) rotate(${rotate}) scale(${scale})">${dots}</g>`;
  }
  if (n.includes('peanut') || n.includes('almond')) {
    return `<g transform="translate(${x} ${y}) rotate(${rotate}) scale(${scale})">
      <ellipse cx="-16" cy="-6" rx="22" ry="13" fill="${body}" stroke="${accent}" stroke-width="2.5" transform="rotate(-22 -16 -6)"/>
      <ellipse cx="16" cy="8" rx="22" ry="13" fill="${accent}" transform="rotate(18 16 8)"/>
      <ellipse cx="18" cy="-14" rx="18" ry="11" fill="${body}" stroke="${accent}" stroke-width="2.5" transform="rotate(28 18 -14)"/>
    </g>`;
  }
  if (n.includes('watermelon')) {
    return `<g transform="translate(${x} ${y}) rotate(${rotate}) scale(${scale})">
      <path d="M -54 8 A 54 54 0 0 1 54 8 Z" fill="#3f8a4b"/>
      <path d="M -44 8 A 44 44 0 0 1 44 8 Z" fill="${body}"/>
      <circle cx="-16" cy="-6" r="3.4" fill="#3f2a1c"/>
      <circle cx="4" cy="-14" r="3.4" fill="#3f2a1c"/>
      <circle cx="20" cy="-4" r="3.2" fill="#3f2a1c"/>
    </g>`;
  }
  if (n.includes('date')) {
    return `<g transform="translate(${x} ${y}) rotate(${rotate}) scale(${scale})">
      <ellipse cx="-18" cy="0" rx="21" ry="13" fill="${body}" transform="rotate(-18 -18 0)"/>
      <ellipse cx="14" cy="6" rx="21" ry="13" fill="${accent}" transform="rotate(14 14 6)"/>
      <ellipse cx="2" cy="-17" rx="19" ry="11" fill="${body}" transform="rotate(8 2 -17)"/>
    </g>`;
  }
  // Sliced fruit / citrus / general fruit wedges
  return `<g transform="translate(${x} ${y}) rotate(${rotate}) scale(${scale})">
    <path d="M -50 14 A 54 54 0 0 1 50 14 Z" fill="${accent}"/>
    <path d="M -41 12 A 45 45 0 0 1 41 12 Z" fill="${body}"/>
    <path d="M -22 4 L 0 -22 L 22 4" fill="none" stroke="${accent}" stroke-width="3" stroke-linecap="round" opacity="0.6"/>
    <circle cx="0" cy="2" r="4" fill="${accent}"/>
  </g>`;
}

export function renderDishSvg(suggestion: {
  base: { name: string; serving_grams: number };
  addons: Array<{ name: string; grams: number }>;
}): string {
  const style = classifyBase(suggestion.base.name);

  const pieces: string[] = [];
  if (style.kind === 'grain' || style.kind === 'porridge') {
    const count = style.kind === 'grain' ? 74 : 34;
    for (let i = 0; i < count; i++) {
      const angle = i * 2.399963;
      const r = 10 + (i % 9) * 4.5;
      const cx = 320 + Math.cos(angle) * r * 1.55;
      const cy = 232 + Math.sin(angle) * r * 0.92;
      const rot = (i * 37) % 180;
      const fill = i % 4 === 0 ? style.dark : i % 3 === 0 ? style.light : '#fbf4e5';
      if (style.kind === 'grain') {
        pieces.push(
          `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="7.5" ry="3.1" fill="${fill}" transform="rotate(${rot} ${cx.toFixed(1)} ${cy.toFixed(1)})" />`,
        );
      } else {
        pieces.push(
          `<path d="M ${cx.toFixed(1)} ${cy.toFixed(1)} q 14 -8 28 0" fill="none" stroke="${fill}" stroke-width="5" stroke-linecap="round" opacity="0.8" />`,
        );
      }
    }
  } else if (style.kind === 'fish') {
    pieces.push(`<path d="M 210 214 C 260 160, 392 156, 448 220 C 398 276, 262 282, 210 236 Z" fill="${style.light}" stroke="${style.dark}" stroke-width="4" />`);
    pieces.push(`<path d="M 250 226 C 306 204, 366 204, 420 226" fill="none" stroke="${style.dark}" stroke-width="5" stroke-linecap="round" opacity="0.7" />`);
    pieces.push(`<circle cx="264" cy="212" r="5" fill="#b9803f" /><circle cx="350" cy="206" r="4" fill="#b9803f" />`);
  } else {
    // Stew / greens / scramble: chunky texture.
    const count = 52;
    for (let i = 0; i < count; i++) {
      const angle = i * 2.399963;
      const r = 8 + (i % 8) * 5.2;
      const cx = 320 + Math.cos(angle) * r * 1.5;
      const cy = 232 + Math.sin(angle) * r * 0.9;
      const fill = i % 3 === 0 ? style.dark : i % 3 === 1 ? style.light : '#f3e2bf';
      const opacity = i % 5 === 0 ? '0.75' : '0.95';
      pieces.push(
        `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(5 + (i % 4) * 1.6).toFixed(1)}" fill="${fill}" opacity="${opacity}" />`,
      );
    }
    if (style.kind === 'greens') {
      for (let i = 0; i < 10; i++) {
        const x = 236 + (i % 5) * 42;
        const y = 190 + Math.floor(i / 5) * 66 + (i % 2) * 10;
        pieces.push(
          `<path d="M ${x} ${y} q 16 -18 34 2 q -18 15 -34 -2 Z" fill="${i % 2 === 0 ? '#3f7e44' : '#6cab5b'}" opacity="0.85" />`,
        );
      }
    }
    if (style.kind === 'egg') {
      for (let i = 0; i < 9; i++) {
        const x = 238 + (i % 3) * 70;
        const y = 192 + Math.floor(i / 3) * 38;
        pieces.push(`<path d="M ${x} ${y} q 28 -22 58 4 q -30 22 -58 -4 Z" fill="#f7cf62" opacity="0.8" />`);
      }
    }
  }

  const addonPositions = [
    { x: 172, y: 190, scale: 0.78, rotate: -16 },
    { x: 470, y: 176, scale: 0.72, rotate: 15 },
  ];
  const addonGroups = suggestion.addons
    .slice(0, 2)
    .map((addon, index) => {
      const pos = addonPositions[index] ?? addonPositions[0];
      return renderAddon(addon.name, pos.x, pos.y, pos.scale, pos.rotate);
    })
    .join('\n  ');

  const gradientId = style.kind === 'porridge' ? 'porridgeMound' : 'baseMound';
  const grainOverlay =
    style.kind === 'porridge'
      ? `<path d="M 236 226 q 30 -16 62 0 t 62 0 t 62 0" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity="0.5"/>`
      : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" role="img" aria-label="${escapeXml(
    suggestion.base.name,
  )} bowl">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f7f0e4"/>
      <stop offset="55%" stop-color="#efe7d8"/>
      <stop offset="100%" stop-color="#dce8dc"/>
    </linearGradient>
    <radialGradient id="plate" cx="50%" cy="45%" r="60%">
      <stop offset="0%" stop-color="#fffdf8"/>
      <stop offset="78%" stop-color="#f6f0e4"/>
      <stop offset="100%" stop-color="#e8dece"/>
    </radialGradient>
    <radialGradient id="baseMound" cx="46%" cy="38%" r="68%">
      <stop offset="0%" stop-color="${style.light}"/>
      <stop offset="100%" stop-color="${style.dark}"/>
    </radialGradient>
    <radialGradient id="porridgeMound" cx="46%" cy="38%" r="68%">
      <stop offset="0%" stop-color="#fbf6e8"/>
      <stop offset="100%" stop-color="${style.dark}"/>
    </radialGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#4c3a27" flood-opacity="0.22"/>
    </filter>
    <filter id="softShadow" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#2e2418" flood-opacity="0.2"/>
    </filter>
  </defs>
  <rect width="640" height="420" fill="url(#bg)"/>
  <circle cx="72" cy="62" r="110" fill="#ffffff" opacity="0.28"/>
  <circle cx="588" cy="372" r="140" fill="#88ab7f" opacity="0.18"/>
  <path d="M 0 358 Q 170 330 330 356 T 640 350 L 640 420 L 0 420 Z" fill="#c7b59d" opacity="0.22"/>

  <g filter="url(#shadow)">
    <ellipse cx="320" cy="228" rx="236" ry="150" fill="url(#plate)"/>
    <ellipse cx="320" cy="228" rx="203" ry="126" fill="none" stroke="#e4d8c5" stroke-width="3"/>
  </g>

  <g filter="url(#softShadow)">
    <ellipse cx="320" cy="238" rx="156" ry="98" fill="url(#${gradientId})"/>
  </g>
  <g filter="url(#softShadow)">
    ${pieces.join('\n    ')}
  </g>
  ${grainOverlay}
  ${addonGroups}

  <g opacity="0.9">
    <circle cx="276" cy="142" r="5" fill="#4f8f4b" />
    <circle cx="292" cy="132" r="4" fill="#6cab5b" />
    <circle cx="262" cy="154" r="3.5" fill="#3f7e44" />
    <circle cx="352" cy="318" r="4.5" fill="#5b9b52" />
    <circle cx="368" cy="310" r="3.5" fill="#7eb96a" />
    <circle cx="392" cy="300" r="3" fill="#d45a3a" />
    <circle cx="342" cy="330" r="3" fill="#d45a3a" />
  </g>
</svg>`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

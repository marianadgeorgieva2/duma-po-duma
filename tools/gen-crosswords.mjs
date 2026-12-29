// Генерира кръстословици за нивата: node --experimental-strip-types tools/gen-crosswords.mjs
// Записва src/app/core/grids.ts. Пуска се само при промяна на думите.
import fs from 'node:fs';
import { LEVELS } from '../src/app/core/levels.ts';

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }

function attempt(words, rand) {
  const order = [...words].sort((a, b) => b.length - a.length || rand() - 0.5);
  const cells = new Map();            // "r,c" -> {ch, dirs:Set}
  const placed = [];
  const key = (r, c) => `${r},${c}`;
  const get = (r, c) => cells.get(key(r, c));
  const fits = (w, r, c, dir) => {
    const dr = dir === 'v' ? 1 : 0, dc = dir === 'h' ? 1 : 0;
    if (get(r - dr, c - dc) || get(r + dr * w.length, c + dc * w.length)) return -1;
    let cross = 0;
    for (let i = 0; i < w.length; i++) {
      const rr = r + dr * i, cc = c + dc * i, cell = get(rr, cc);
      if (cell) {
        if (cell.ch !== w[i] || cell.dirs.has(dir)) return -1;
        cross++;
      } else if (get(rr + dc, cc + dr) || get(rr - dc, cc - dr)) return -1; // страничен допир
    }
    return cross;
  };
  const put = (w, r, c, dir) => {
    const dr = dir === 'v' ? 1 : 0, dc = dir === 'h' ? 1 : 0;
    for (let i = 0; i < w.length; i++) {
      const k = key(r + dr * i, c + dc * i);
      const cell = cells.get(k) ?? { ch: w[i], dirs: new Set() };
      cell.dirs.add(dir); cells.set(k, cell);
    }
    placed.push({ word: w, r, c, dir });
  };
  put(order[0], 0, 0, rand() < 0.5 ? 'h' : 'v');
  for (const w of order.slice(1)) {
    const opts = [];
    for (const dir of ['h', 'v']) for (let r = -w.length; r <= 12; r++) for (let c = -w.length; c <= 12; c++) {
      const x = fits(w, r, c, dir);
      if (x > 0) opts.push({ r, c, dir, x });
    }
    if (!opts.length) return null;
    const bbox = o => {
      let r0 = 1e9, r1 = -1e9, c0 = 1e9, c1 = -1e9;
      for (const k of cells.keys()) { const [a, b] = k.split(',').map(Number); r0 = Math.min(r0, a); r1 = Math.max(r1, a); c0 = Math.min(c0, b); c1 = Math.max(c1, b); }
      const dr = o.dir === 'v' ? w.length - 1 : 0, dc = o.dir === 'h' ? w.length - 1 : 0;
      r0 = Math.min(r0, o.r); c0 = Math.min(c0, o.c); r1 = Math.max(r1, o.r + dr); c1 = Math.max(c1, o.c + dc);
      const R = r1 - r0 + 1, C = c1 - c0 + 1;
      return { R, C, ar: Math.max(R, C) * 2 + R * C };
    };
    opts.forEach(o => { o.score = bbox(o).ar - o.x * 3 + rand(); });
    opts.sort((a, b) => a.score - b.score);
    put(w, opts[0].r, opts[0].c, opts[0].dir);
  }
  const rs = placed.flatMap(p => [p.r, p.dir === 'v' ? p.r + p.word.length - 1 : p.r]);
  const cs = placed.flatMap(p => [p.c, p.dir === 'h' ? p.c + p.word.length - 1 : p.c]);
  const r0 = Math.min(...rs), c0 = Math.min(...cs);
  const rows = Math.max(...rs) - r0 + 1, cols = Math.max(...cs) - c0 + 1;
  return { rows, cols, placed: placed.map(p => ({ ...p, r: p.r - r0, c: p.c - c0 })) };
}

// Допълнителните думи се слагат в решетката, докато се побират (най-много 9x9).
const MAXDIM = 9;
function bestGrid(words, trials, seedBase) {
  let best = null;
  for (let s = 1; s <= trials; s++) {
    const g = attempt(words, rng(s * 7919 + seedBase));
    if (!g || Math.max(g.rows, g.cols) > MAXDIM) continue;
    const score = Math.max(g.rows, g.cols) * 10 + g.rows * g.cols;
    if (!best || score < best.score) best = { ...g, score };
  }
  return best;
}
const out = {};
let src = fs.readFileSync(new URL('../src/app/core/levels.ts', import.meta.url), 'utf8');
for (const lv of LEVELS) {
  let cur = [...lv.words];
  let best = bestGrid(cur, 1500, lv.id);
  if (!best) { console.error(`Ниво ${lv.id}: не се побират всички думи`); process.exit(1); }
  const rest = [];
  for (const b of [...lv.bonus].sort((x, y) => y.length - x.length)) {
    const g = bestGrid([...cur, b], 250, lv.id);
    if (g) { cur = [...cur, b]; best = g; } else rest.push(b);
  }
  out[lv.id] = { rows: best.rows, cols: best.cols, words: best.placed };
  const q = a => a.map(w => `'${w}'`).join(', ');
  src = src.replace(new RegExp(`(\\{ id: ${lv.id}, letters: '[^']+',\\s*words: )\\[[^\\]]*\\], bonus: \\[[^\\]]*\\]`), `$1[${q(cur)}], bonus: [${q(rest)}]`);
  console.log(`Ниво ${lv.id}: ${best.rows}x${best.cols}, думи ${cur.length}, остават ${rest.length}`);
}
fs.writeFileSync(new URL('../src/app/core/levels.ts', import.meta.url), src);
fs.writeFileSync(new URL('../src/app/core/grids.ts', import.meta.url),
  `// Генерирано от tools/gen-crosswords.mjs. Не се редактира на ръка.\nexport interface Placed { word: string; r: number; c: number; dir: 'h' | 'v'; }\nexport interface Grid { rows: number; cols: number; words: Placed[]; }\nexport const GRIDS: Record<number, Grid> = ${JSON.stringify(out, null, 1)};\n`);

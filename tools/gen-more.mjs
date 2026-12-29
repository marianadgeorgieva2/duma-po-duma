// Добавя нови нива от подбрания речник tools/vocab.txt (нивата с id >= 201 се генерират наново).
// Пускане: node --experimental-strip-types tools/gen-more.mjs [брой]
import fs from 'node:fs';
import { LEVELS } from '../src/app/core/levels.ts';
import { GRIDS } from '../src/app/core/grids.ts';
import { INTRO } from '../src/app/core/intro.ts';

const COUNT = Number(process.argv[2]) || 200, FIRST_ID = 201, MAX_COLS = 8, MAX_ROWS = 7, MAX_WORDS = 9;
const url = p => new URL(p, import.meta.url);
const vocab = fs.readFileSync(url('./vocab.txt'), 'utf8').split('\n').filter(l => !l.startsWith('#')).join(' ').split(/\s+/).filter(Boolean);
const old = LEVELS.filter(l => l.id < FIRST_ID);
const sig = w => [...w].sort().join('');
const canMake = (w, l) => { const p = [...l]; return [...w].every(c => { const i = p.indexOf(c); if (i < 0) return false; p.splice(i, 1); return true; }); };
// думи от едно семейство (ЛЕД/ЛЕДЕН, ВЕСЕЛ/ВЕСЕЛО) не се слагат в едно ниво
const kin = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; const [s, l] = a.length < b.length ? [a, b] : [b, a];
  return (i >= 3 && i >= s.length - 1) || (s.length >= 4 && l.includes(s)); };

const taken = new Set([...INTRO, ...old].map(l => sig(l.letters)));
const cands = [];
for (const base of vocab) {
  if (base.length < 5 || base.length > 7 || taken.has(sig(base))) continue;
  const fit = vocab.filter(w => w !== base && canMake(w, base));
  if (fit.filter(w => !kin(w, base)).length >= 3) cands.push({ base, fit });
}
console.log('Възможни основни думи:', cands.length);

function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32); }
function layout(words, rand) {
  const cells = new Map(), placed = [], K = (r, c) => r * 100 + c;
  let r0 = 0, r1 = 0, c0 = 0, c1 = 0;
  const put = (w, r, c, v) => {
    for (let i = 0; i < w.length; i++) { const k = K(r + (v ? i : 0), c + (v ? 0 : i)), x = cells.get(k) ?? { ch: w[i], d: 0 }; x.d |= v ? 1 : 2; cells.set(k, x); }
    placed.push({ word: w, r, c, dir: v ? 'v' : 'h' });
    r0 = Math.min(r0, r); c0 = Math.min(c0, c); r1 = Math.max(r1, r + (v ? w.length - 1 : 0)); c1 = Math.max(c1, c + (v ? 0 : w.length - 1));
  };
  const S = 30;
  r0 = r1 = c0 = c1 = S; put(words[0], S, S, false);
  for (const w of words.slice(1)) {
    let best = null;
    for (const v of [true, false]) for (let r = r1 - MAX_ROWS + 1; r <= r0 + MAX_ROWS - 1; r++) for (let c = c1 - MAX_COLS + 1; c <= c0 + MAX_COLS - 1; c++) {
      const dr = v ? 1 : 0, dc = v ? 0 : 1, n = w.length;
      const R0 = Math.min(r0, r), C0 = Math.min(c0, c), R1 = Math.max(r1, r + dr * (n - 1)), C1 = Math.max(c1, c + dc * (n - 1));
      if (R1 - R0 >= MAX_ROWS || C1 - C0 >= MAX_COLS) continue;
      if (cells.has(K(r - dr, c - dc)) || cells.has(K(r + dr * n, c + dc * n))) continue;
      let x = 0, ok = true;
      for (let i = 0; i < n && ok; i++) {
        const a = r + dr * i, b = c + dc * i, q = cells.get(K(a, b));
        if (q) { if (q.ch !== w[i] || q.d & (v ? 1 : 2)) ok = false; x++; }
        else if (cells.has(K(a + dc, b + dr)) || cells.has(K(a - dc, b - dr))) ok = false;
      }
      if (!ok || !x) continue;
      const score = (R1 - R0 + 1) * (C1 - C0 + 1) + Math.max(R1 - R0, C1 - C0) - x * 3 + rand() * 9;
      if (!best || score < best.score) best = { r, c, v, score };
    }
    if (!best) return null;
    put(w, best.r, best.c, best.v);
  }
  const rows = r1 - r0 + 1, cols = c1 - c0 + 1;
  return { rows, cols, words: placed.map(p => ({ ...p, r: p.r - r0, c: p.c - c0 })) };
}
function bestGrid(words, seed) {
  let best = null;
  for (let t = 1; t <= 160; t++) {
    const rand = rng(seed * 977 + t * 7919);
    const rest = words.slice(1).map(w => [w.length + rand() * 3, w]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
    const g = layout([words[0], ...rest], rand);
    if (!g) continue;
    const s = Math.max(g.rows * 1.25, g.cols) * 10 + g.rows * g.cols;
    if (!best || s < best.s) best = { ...g, s };
  }
  return best && { rows: best.rows, cols: best.cols, words: best.words };
}

// брой срещания: често ползваните малки думи се избягват
const used = new Map(); const bump = w => used.set(w, (used.get(w) ?? 0) + 1);
old.forEach(l => l.words.forEach(bump));
const pickWords = c => {
  const pool = c.fit.filter(w => !kin(w, c.base)).sort((a, b) => (used.get(a) ?? 0) - a.length * 1.5 - ((used.get(b) ?? 0) - b.length * 1.5));
  const out = [];
  for (const w of pool) if (out.length < MAX_WORDS - 1 && !out.some(o => kin(o, w))) out.push(w);
  return out;
};
const levels = [], grids = {}; const left = new Set(cands), sigs = new Set();
while (levels.length < COUNT && left.size) {
  let top = null;
  for (const c of left) {
    if (sigs.has(sig(c.base))) { left.delete(c); continue; }
    const w = pickWords(c);
    if (w.length < 3) { left.delete(c); continue; }
    const fresh = w.reduce((s, x) => s + 1 / (1 + (used.get(x) ?? 0)), 0) / w.length;
    const score = fresh * 4 + Math.min(w.length, 6) * .25 - (used.get(c.base) ?? 0) * .4;
    if (!top || score > top.score) top = { c, w, score };
  }
  if (!top) break;
  left.delete(top.c);
  let words = [top.c.base, ...top.w], g = null;
  while (words.length >= 4 && !(g = bestGrid(words, levels.length + 1))) words = words.slice(0, -1);
  if (!g) continue;
  sigs.add(sig(top.c.base)); words.forEach(bump);
  levels.push({ letters: top.c.base, words: [...words].sort((a, b) => a.length - b.length), bonus: top.c.fit.filter(w => !words.includes(w)), g });
}
// от по-лесни към по-трудни
levels.sort((a, b) => (a.words.length + a.letters.length * 1.5) - (b.words.length + b.letters.length * 1.5));
levels.forEach((l, i) => { l.id = FIRST_ID + i; grids[l.id] = l.g; });

const q = a => a.map(w => `'${w}'`).join(', ');
let src = fs.readFileSync(url('../src/app/core/levels.ts'), 'utf8').replace(/\r/g, '');
const cut = src.indexOf(`  { id: ${FIRST_ID},`);
src = (cut >= 0 ? src.slice(0, cut) : src.slice(0, src.lastIndexOf('];'))) +
  levels.map(l => `  { id: ${l.id}, letters: '${l.letters}',\n    words: [${q(l.words)}], bonus: [${q(l.bonus)}] },\n`).join('') + '];\n';
fs.writeFileSync(url('../src/app/core/levels.ts'), src);
const keep = Object.fromEntries(Object.entries(GRIDS).filter(([k]) => +k < FIRST_ID));
const gs = fs.readFileSync(url('../src/app/core/grids.ts'), 'utf8');
fs.writeFileSync(url('../src/app/core/grids.ts'), gs.slice(0, gs.indexOf('export const GRIDS')) + `export const GRIDS: Record<number, Grid> = ${JSON.stringify({ ...keep, ...grids }, null, 1)};\n`);
const all = new Set(levels.flatMap(l => l.words));
console.log(`Нови нива: ${levels.length}, различни думи в тях: ${all.size}, най-чести: ${[...used].sort((a, b) => b[1] - a[1]).slice(0, 12).map(x => x.join(' ')).join(', ')}`);

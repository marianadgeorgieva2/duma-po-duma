// Проверява нивата срещу хънспел речника (само при билд; речникът не се разпространява с играта).
// Употреба: npm i --no-save dictionary-bg nspell && node --experimental-strip-types tools/validate-levels.mjs
import dictionary from 'dictionary-bg';
import nspell from 'nspell';
import { LEVELS } from '../src/app/core/levels.ts';
import { INTRO, INTRO_GRIDS } from '../src/app/core/intro.ts';

const sp = nspell(dictionary);
const canMake = (w, letters) => {
  const pool = [...letters];
  return [...w].every(ch => { const i = pool.indexOf(ch); if (i < 0) return false; pool.splice(i, 1); return true; });
};
let bad = 0;
for (const lv of [...INTRO, ...LEVELS]) {
  const intro = INTRO.includes(lv);
  const all = [...lv.words, ...lv.bonus];
  const dup = all.filter((w, i) => all.indexOf(w) !== i);
  if (dup.length) { console.log(`Ниво ${lv.id}: повторени думи ${dup}`); bad++; }
  for (const w of all) {
    if (!canMake(w, lv.letters)) { console.log(`Ниво ${lv.id}: ${w} не се образува от ${lv.letters}`); bad++; }
    if (!sp.correct(w)) { console.log(`Ниво ${lv.id}: ${w} не е в речника`); bad++; }
  }
  if (intro) {
    if (lv.words.length > 3) { console.log(`Начално ниво ${lv.id}: повече от 3 думи`); bad++; }
    const g = INTRO_GRIDS[lv.id], at = {};
    if (g.words.map(p => p.word).sort().join() !== [...lv.words].sort().join()) { console.log(`Начално ниво ${lv.id}: думите и решетката се разминават`); bad++; }
    for (const p of g.words) [...p.word].forEach((ch, i) => {
      const k = `${p.r + (p.dir === 'v' ? i : 0)},${p.c + (p.dir === 'h' ? i : 0)}`;
      if (at[k] && at[k] !== ch) { console.log(`Начално ниво ${lv.id}: сблъсък на ${k}`); bad++; }
      at[k] = ch;
    });
  } else if (lv.words.length < 4) { console.log(`Ниво ${lv.id}: твърде малко целеви думи`); bad++; }
}
console.log(bad ? `Проблеми: ${bad}` : `OK: ${INTRO.length + LEVELS.length} нива`);
process.exit(bad ? 1 : 0);

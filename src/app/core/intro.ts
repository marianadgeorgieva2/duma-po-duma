import type { Level } from './levels';
import type { Grid } from './grids';

/** Първите 3 нива: винаги едни и същи, с 4 букви и най-много 3 думи. Кръстословиците са подредени на ръка. */
export const INTRO: Level[] = [
  { id: 1001, letters: 'КОТЕ', words: ['ТОК', 'ЕТО', 'КОТЕ'], bonus: [] },
  { id: 1002, letters: 'РЕКА', words: ['РАК', 'ЕРА', 'РЕКА'], bonus: ['КАРЕ'] },
  { id: 1003, letters: 'РИБА', words: ['БАР', 'РИБА', 'БИРА'], bonus: [] },
];

export const INTRO_GRIDS: Record<number, Grid> = {
  1001: { rows: 5, cols: 4, words: [
    { word: 'ТОК', r: 0, c: 0, dir: 'v' }, { word: 'КОТЕ', r: 2, c: 0, dir: 'h' }, { word: 'ЕТО', r: 2, c: 3, dir: 'v' }] },
  1002: { rows: 5, cols: 4, words: [
    { word: 'ЕРА', r: 0, c: 3, dir: 'v' }, { word: 'РЕКА', r: 2, c: 0, dir: 'h' }, { word: 'РАК', r: 2, c: 0, dir: 'v' }] },
  1003: { rows: 4, cols: 4, words: [
    { word: 'РИБА', r: 0, c: 0, dir: 'h' }, { word: 'БИРА', r: 0, c: 2, dir: 'v' }, { word: 'БАР', r: 2, c: 0, dir: 'h' }] },
};

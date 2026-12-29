# Дума по дума (Word by Word)

A Bulgarian word game for iOS: a letter wheel and a crossword. Ionic + Angular (standalone, signals) + Capacitor. Free with ads. Details are in `README.md`.

## Language
- Everything uploaded to GitHub is in English: commit messages, README, this file, other documents, pull requests, the repository description.
- The game itself (interface, words, level text) stays in Bulgarian.
- Talk to the user in Bulgarian, briefly.

## Main version (read first)
**This folder is the main version** (confirmed by the user on 2026-12-29). `../dumapodduma` is the older "zen garden" version (115 levels); it is kept for reference, so do not change or overwrite it. Both use the same `appId`, so only one of them can be installed on a phone.

Only in `../dumapodduma`:
- the light "zen garden" design (`src/styles.scss`, `ui/home.ts`, `ui/play.ts`), a smaller wheel for short screens
- ads only on request: 50 coins, up to 5 a day, can be closed; no ads between levels and no „Без реклами“ (No ads)
- „Избери буква“ (Pick a letter, 100) and the `bonus` field are removed

Only here: 318 levels, 3 easy starter levels, „Как се играе“ (How to play) and the button tour, ad cells ▶, the rating prompt, the „Пълнолуние“ (Full Moon) night design.

Both versions save under the same key. `load()` also reads the old format: the level moves 3 forward because of the starter levels, and the coins and order are kept.

## Current state
- „Пълнолуние“ is ported to the app: `core/scene.ts` draws the night lake on a canvas under all screens (the places, the moon, the fireflies), and the screens in `ui/*` are transparent above it. Colors are CSS variables in `src/styles.scss`. The prototype `design/palnolunie.html` is kept for reference.
- 8 places, 40 levels each: Рила, Родопи, Белоградчик, Мелник, Крушуна, Камчия, Калиакра, Черно море (`LEVELS_PER_PLACE`). The moon fills up as words are found.
- There is a congratulation between levels (`PRAISE` in `ui/play.ts`), and on every 10th level „Вече N нива зад гърба ти!“ (N levels behind you already!).
- iPhone: minimum iOS 16, dark mode, portrait only, dark blue launch screen.

## Next steps
1. 10 of the old levels (ids up to 200) have 8–9 rows, so their cells get small on a small iPhone. Rearrange them to 7 rows at most.
2. Check on a real iPhone that the animations are smooth.
3. AdMob, purchases (StoreKit), `appId` in `capacitor.config.ts`, `APP_STORE_ID` in `core/review.service.ts`, app icon.

## What the user wants
- **Words:** real Bulgarian, not Russian. No definite forms, no plurals. Removed and not to come back: ГРАНИ, ДОМА, ТАК, ГОЛЕМИ, ЦАП, ДВЕ.
- **First 3 levels:** easy, 3 words at most.
- **Design:** zen, clean, airy, almost no borders; dark greens, turquoise and blue, no pink; soft gradients and smooth motion; only simple shapes and silhouettes.
- **Readability:** letters in the wheel and the crossword are dark on white and large. The word being typed is shown large above the wheel.
- **Removed, not to come back:** sound and vibration, word book, titles, free hints, bonus coins, daily challenge.
- The hint buttons show their price (50/100/200) and are disabled when there are not enough coins. An ad gives 100 coins.
- Ads stay as they are (decided on 2026-12-29, do not ask again): an ad every 3 levels, „Без реклами“ for 4.99 €, 100 coins per watched ad, all three hints including „Избери буква“.
- The level order is different for each player and is kept in the save.

## Code rules
- Do not change the save key or format (`dumapodduma.save.v1`) without migrating the old one: `load()` in `game.service.ts`.
- `levels.ts` and `grids.ts` are linked. After changing words: `tools/gen-more.mjs` for ids from 201 up. `tools/gen-crosswords.mjs` goes through **all** levels and will rearrange the new ones too, so run `gen-more.mjs` again after it. Finish with `npm run validate:levels`.
- Ask for ratings only through Apple's system dialog, never a custom one with stars.
- Link version: `npm run build:demo` → `dist/demo/browser` (in-memory navigation, `app.config.demo.ts`), uploaded as artifact `5768b47e-be91-478d-b13f-5a5e40c0e295`. Update it only when the user asks. The public „играем демо“ artifact has the old version.
- iOS: `npm run build && npx cap sync ios && npx cap open ios`.

import { Component, ElementRef, OnDestroy, OnInit, computed, effect, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { IonContent, NavController } from '@ionic/angular';
import { GameService } from '../core/game.service';
import { AdsService } from '../core/ads.service';
import { INTRO_GRIDS } from '../core/intro';
import { ReviewService } from '../core/review.service';
import { Level } from '../core/levels';
import { GRIDS, Grid, Placed } from '../core/grids';
import { SceneService, placeName, placeOf } from '../core/scene';

// кръгът и камъчетата следват размера на екрана
const SIZE = Math.round(Math.min(300, window.innerWidth * .68, window.innerHeight * .335));
const NODE = Math.round(SIZE * .25);
const HINTS = { letter: 50, pick: 100, word: 200 };
const FLY = 900, STEP = 75;                        // полет на буква от кръга до клетката, мс
const PRAISE = ['Браво', 'Супер', 'Чудесно', 'Еха', 'Отлично', 'Блестящо'];

@Component({
  selector: 'app-play',
  imports: [IonContent],
  template: `
  <ion-content [scrollY]="false">
    @if (level(); as lv) {
    <div class="screen play" [class.fin]="done()">
      <div class="bar">
        <button class="round" (click)="exit()" aria-label="Назад"><svg class="line-icon" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
        <div class="mid" role="img" [attr.aria-label]="'Ниво ' + num() + ', ' + foundCount() + ' от ' + lv.words.length + ' думи'"><i #moon></i>Ниво {{ num() }}</div>
        <span class="right">
          @if (g.coins() < hints.letter) {
            <button class="adbtn" [disabled]="ads.showing()" (click)="watchAd()" aria-label="Гледай реклама за 100 монети"><svg width="14" height="15" viewBox="0 0 11 12" aria-hidden="true"><path d="M1.5 1.5v9l8-4.500z" fill="currentColor" stroke="currentColor" stroke-width="1.500" stroke-linejoin="round"/></svg></button>
          }
          <button class="money" (click)="shop()" aria-label="Монети, отвори магазина"><i class="coin"></i>{{ g.coins() }}</button>
        </span>
      </div>

      <div class="board" #board>
        <div class="grid" #gridEl [style.width.px]="grid().cols * cell()" [style.height.px]="grid().rows * cell()">
          @for (c of cells(); track c.k) {
            <div class="gc" [class.on]="c.on" [class.target]="pickMode() && !c.on"
                 [style.left.px]="c.c * cell()" [style.top.px]="c.r * cell()" [style.width.px]="cell() - 4" [style.height.px]="cell() - 4"
                 [style.font-size.px]="cell() * .68" [style.--d.ms]="250 + (c.r + c.c) * 60" [style.--lag.ms]="lag()[c.k] || 0" (click)="pick(c.k)">
              @if (c.on) { <span>{{ c.ch }}</span> }
              @else if (adCells().includes(c.k) && !pickMode()) {
                <button class="adcell" [disabled]="ads.showing()" (click)="watchCell(c.k); $event.stopPropagation()" aria-label="Гледай реклама и отключи тази буква"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.500v11l9-5.500z"/></svg></button>
              }
            </div>
          }
        </div>
      </div>

      <div class="slot">
        @if (pickMode()) { <div class="tip" role="status">Докосни празна клетка</div> }
        @else if (tip() && !bubble() && !done()) { <div class="tip" role="status">{{ tipText() }}</div> }
        @else if (bubble()) { <div class="word" [class.shake]="shake()" aria-live="polite">{{ bubble() }}</div> }
      </div>

      <div class="wheel" #wheel [style.width.px]="size" [style.height.px]="size" [style.--n.px]="node"
           (pointerdown)="down($event)" (pointermove)="move($event)" (pointerup)="up($event)" (pointercancel)="up($event)">
        <svg [attr.width]="size" [attr.height]="size" class="lines" aria-hidden="true">
          <defs><linearGradient id="thread" gradientUnits="userSpaceOnUse" x1="0" y1="0" [attr.x2]="size" [attr.y2]="size"><stop stop-color="#0B7C80"/><stop offset="1" stop-color="#0B4F86"/></linearGradient></defs>
          @if (path().length) { <path [attr.d]="thread()" /> }
          @if (demo(); as d) { <polyline class="ghost" [attr.points]="d.line" /> }
        </svg>
        @for (n of nodes(); track n.src) {
          <div class="node" [class.sel]="path().includes(n.i)" [class.ghost]="demo()?.lit?.includes(n.i)" [style.left.px]="n.x - node / 2" [style.top.px]="n.y - node / 2"><span [style.animation-delay.ms]="n.src * -700">{{ n.ch }}</span></div>
        }
        @if (demo(); as d) { <i class="finger" [style.transform]="'translate(' + d.x + 'px,' + d.y + 'px)'"></i> }
        <button class="shuf" (pointerdown)="$event.stopPropagation()" (click)="shuffle()" aria-label="Разбъркай буквите"><svg class="line-icon" width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 8a8 8 0 0 0-14 1M5 16a8 8 0 0 0 14-1M19 4v4h-4M5 20v-4h4"/></svg></button>
      </div>

      @if (tour()) { <div class="scrim" (click)="tourNext()"></div> }
      <div class="hints" [class.touring]="tour()">
        @if (tour(); as t) {
          <div class="bubble" role="dialog" aria-live="polite" [style.--at]="(t * 2 - 1) / 6">
            <b>{{ tourSteps[t - 1].title }}</b>
            <p>{{ tourSteps[t - 1].text }}</p>
            <button class="btn" (click)="tourNext()">{{ t < 3 ? 'Напред' : 'Разбрах' }}</button>
          </div>
        }
        <button class="hint" [class.lit]="tour() === 1" [disabled]="!can(hints.letter)" (click)="hintLetter()" [attr.aria-label]="'Покажи буква, ' + hints.letter + ' монети'"><svg class="line-icon" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="5"/></svg>{{ hints.letter }}</button>
        <button class="hint" [class.lit]="tour() === 2" [class.active]="pickMode()" [disabled]="!can(hints.pick) && !pickMode()" (click)="togglePick()" [attr.aria-label]="'Избери буква, ' + hints.pick + ' монети'"><svg class="line-icon" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></svg>{{ hints.pick }}</button>
        <button class="hint" [class.lit]="tour() === 3" [disabled]="!can(hints.word)" (click)="hintWord()" [attr.aria-label]="'Покажи дума, ' + hints.word + ' монети'"><svg class="line-icon" width="28" height="22" viewBox="0 0 30 24" aria-hidden="true"><rect x="2" y="8" width="7" height="8" rx="3"/><rect x="11.500" y="8" width="7" height="8" rx="3"/><rect x="21" y="8" width="7" height="8" rx="3"/></svg>{{ hints.word }}</button>
      </div>
    </div>

    @for (f of flies(); track f.id) {
      <div class="fly" aria-hidden="true" [style.--x0.px]="f.x0" [style.--x1.px]="f.x1" [style.--y0.px]="f.y0" [style.--y1.px]="f.y1" [style.--lag.ms]="f.lag"><i>{{ f.ch }}</i></div>
    }

    @if (done()) {
      <div class="win" role="dialog" aria-modal="true">
        <div class="cheer rise">
          @if (num() >= g.total) {
            <h2>Браво</h2><p>Завърши всички {{ g.total }} нива!</p>
          } @else {
            <h2>{{ praise() }}</h2>
            <p>{{ num() % 10 ? 'Ниво ' + num() + ' завършено' : 'Вече ' + num() + ' нива зад гърба ти!' }}</p>
          }
          <p class="gain"><i class="coin"></i>+10</p>
        </div>
        <div class="low rise">
          @if (num() < g.total) {
            @if (newPlace()) { <p>Следва {{ newPlace() }}</p> }
            <button class="btn main" [disabled]="ads.showing()" (click)="next()">Следващо ниво</button>
          }
          <button class="quiet" (click)="exit()">Към началото</button>
        </div>
      </div>
    }
    }
  </ion-content>`,
  styles: [`
    .play { height: 100%; } .play > * { transition: opacity .6s ease, transform .9s var(--ease); }
    .fin { pointer-events: none; } .fin > * { opacity: 0; } .fin .board { transform: translateY(-50px); }
    .bar { height: 56px; z-index: 1; }
    .mid { position: absolute; left: 50%; top: 0; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 6px; font-size: 15px; font-weight: 700; line-height: 1; white-space: nowrap; }
    .mid i { width: 34px; height: 34px; }
    .right { display: flex; align-items: center; gap: 4px; }
    .adbtn { width: 44px; height: 44px; border-radius: 50%; background: var(--gold); color: var(--ink); display: grid; place-items: center; }

    .board { flex: 1; display: grid; place-items: center; min-height: 0; margin: 8px -8px; }
    .grid { position: relative; }
    .gc { position: absolute; margin: 2px; border-radius: 32%; background: rgba(225,255,250,.26); display: grid; place-items: center; font-weight: 700; line-height: 1; color: var(--ink); animation: pop .8s var(--ease) var(--d) both; transition: background .5s var(--lag), box-shadow .5s var(--lag); }
    .gc.on { background: #fff; box-shadow: 0 0 20px rgba(190,255,242,.36); }
    .gc span { animation: letter .5s var(--ease) var(--lag) both; }
    .gc.target { cursor: pointer; background: rgba(225,255,250,.42); }
    @keyframes pop { 0% { opacity: 0; transform: translateY(20px) scale(.5); } 100% { opacity: 1; transform: none; } }
    @keyframes letter { from { opacity: 0; transform: scale(.6); } }
    .adcell { position: absolute; inset: 0; width: 100%; height: 100%; border-radius: inherit; background: var(--gold); color: var(--ink); animation: adcell 3.2s ease-in-out infinite; }
    .adcell svg { width: 72%; height: 72%; margin: auto; display: block; fill: currentColor; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; }
    @keyframes adcell { 50% { transform: scale(.92); } }

    .slot { flex: none; height: 56px; margin-bottom: 14px; display: grid; place-items: center; }
    .word { height: 54px; min-width: 54px; padding: 0 22px; border-radius: 27px; background: #fff; color: var(--ink); box-shadow: 0 0 30px rgba(190,255,242,.4); display: grid; place-items: center; font-size: 32px; font-weight: 700; letter-spacing: 1px; line-height: 1; white-space: nowrap; }
    .shake { animation: wobble .5s ease-in-out; }
    @keyframes wobble { 25%, 75% { transform: translateX(-5px); } 50% { transform: translateX(5px); } }
    .tip { max-width: 330px; padding: 9px 18px; border-radius: 21px; background: rgba(4,34,56,.78); text-align: center; animation: rise .4s ease both; }

    .wheel { position: relative; align-self: center; flex: none; border-radius: 50%; background: var(--moon); box-shadow: 0 0 60px rgba(205,255,246,.26); touch-action: none; color: var(--ink); }
    .lines { position: absolute; inset: 0; pointer-events: none; }
    .lines path, .lines polyline { fill: none; stroke: url(#thread); stroke-width: 7; stroke-linecap: round; stroke-linejoin: round; }
    .lines .ghost { opacity: .3; }
    .node { position: absolute; width: var(--n); height: var(--n); display: grid; place-items: center; font-size: calc(var(--n) * .66); font-weight: 700; line-height: 1; pointer-events: none; transition: left .7s var(--ease), top .7s var(--ease), color .25s; }
    .node::before { content: ''; position: absolute; inset: 0; border-radius: 50%; background: var(--deep); box-shadow: 0 6px 18px rgba(6,50,80,.35); opacity: 0; transform: scale(.7); transition: opacity .25s, transform .35s var(--ease); }
    .node.sel { color: #fff; } .node.sel::before { opacity: 1; transform: none; }
    .node.ghost::before { opacity: .16; transform: none; }
    .node span { position: relative; animation: bob 5s ease-in-out infinite; } .node.sel span { animation: none; }
    @keyframes bob { 50% { transform: translateY(-3px); } }
    .finger { position: absolute; left: -23px; top: -23px; width: 46px; height: 46px; border-radius: 50%; background: rgba(11,100,120,.3); pointer-events: none; z-index: 2; }
    .shuf { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 48px; height: 48px; border-radius: 50%; background: none; color: var(--ink); opacity: .75; display: grid; place-items: center; }

    .hints { position: relative; flex: none; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 22px; }
    .hint { height: 52px; border-radius: 26px; background: var(--btn); display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 17px; font-weight: 700; transition: transform .3s var(--ease), opacity .4s, background .3s; }
    .hint:active { transform: scale(.96); } .hint:disabled { opacity: .5; cursor: default; } .hint.active { background: rgba(255,255,255,.38); }
    .scrim { position: fixed; inset: 0; background: rgba(2,16,34,.62); z-index: 20; animation: fade .4s ease both; }
    @keyframes fade { from { opacity: 0; } }
    .hints.touring { z-index: 21; } .touring .hint { pointer-events: none; opacity: .3; } .touring .hint.lit { opacity: 1; background: rgba(120,235,235,.36); }
    .bubble { position: absolute; left: 0; right: 0; bottom: calc(100% + 18px); padding: 20px; border-radius: 26px; background: linear-gradient(140deg, #0D6C68, #0B4A78); text-align: center; box-shadow: 0 18px 50px rgba(0,12,30,.4); animation: rise .45s var(--ease) both; }
    .bubble::after { content: ''; position: absolute; bottom: -6px; left: calc(var(--at) * 100% - 9px); width: 18px; height: 18px; border-radius: 4px; background: #0C5474; transform: rotate(45deg); }
    .bubble b { font: 400 21px/1.2 var(--round); } .bubble p { margin: 8px 0 14px; line-height: 1.45; } .bubble .btn { position: relative; z-index: 1; height: 50px; }

    .fly { position: fixed; left: 0; top: 0; z-index: 5; pointer-events: none; animation: flyx .9s cubic-bezier(.45,.05,.35,1) var(--lag) both; }
    .fly i { position: absolute; left: -22px; top: -22px; width: 44px; height: 44px; border-radius: 50%; background: #fff; color: var(--ink); display: grid; place-items: center; font: 700 28px/1 'Nunito', system-ui, sans-serif; animation: flyy .9s cubic-bezier(.2,.7,.5,1) var(--lag) both; }
    @keyframes flyx { from { transform: translateX(var(--x0)); } to { transform: translateX(var(--x1)); } }
    @keyframes flyy { 0% { transform: translateY(var(--y0)); opacity: 0; } 8%, 88% { opacity: 1; } 100% { transform: translateY(var(--y1)) scale(.8); opacity: 0; } }

    .win { position: absolute; inset: 0; z-index: 10; max-width: 440px; margin: 0 auto; text-align: center; }
    .win p { margin: 0; font-size: 17px; }
    .cheer { position: absolute; left: 20px; right: 20px; top: 39%; animation-delay: .5s; } .cheer h2 { margin: 0 0 8px; font: 400 42px/1.2 var(--round); letter-spacing: -1px; }
    .cheer .gain { display: flex; align-items: center; justify-content: center; gap: 8px; margin-top: 12px; font-size: 20px; font-weight: 700; }
    .low { position: absolute; left: 52px; right: 52px; bottom: calc(4vh + var(--ion-safe-area-bottom)); display: flex; flex-direction: column; gap: 12px; animation-delay: .9s; }
    .quiet { height: 48px; background: none; font-weight: 700; }
    @media (max-height: 719px) { .slot { height: 44px; margin-bottom: 8px; } .word { height: 44px; font-size: 27px; } .tip { padding: 5px 16px; font-size: 14px; } .hints { margin-top: 12px; } .hint { height: 48px; } .board { margin: 4px -8px; } }
  `],
})
export class PlayPage implements OnInit, OnDestroy {
  g = inject(GameService);
  ads = inject(AdsService);
  private review = inject(ReviewService);
  private reviewTimer?: ReturnType<typeof setTimeout>;
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private nav = inject(NavController);
  private scene = inject(SceneService);
  wheel = viewChild<ElementRef<HTMLDivElement>>('wheel');
  private board = viewChild<ElementRef<HTMLDivElement>>('board');
  private gridEl = viewChild<ElementRef<HTMLDivElement>>('gridEl');
  private moon = viewChild<ElementRef<HTMLElement>>('moon');
  private boardBox = signal({ w: 350, h: 250 });   // реалното място за кръстословицата
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private later(ms: number, f: () => void) { const t = setTimeout(() => { this.timers.delete(t); f(); }, ms); this.timers.add(t); }

  size = SIZE; node = NODE; hints = HINTS;
  level = signal<Level | undefined>(undefined);
  num = signal(1);
  grid = signal<Grid>({ rows: 1, cols: 1, words: [] });
  order = signal<number[]>([]);                 // пермутация на буквите в кръга
  found = signal<string[]>([]);
  revealed = signal<string[]>([]);              // разкрити клетки "ред,колона"
  path = signal<number[]>([]);
  pointer = signal<{ x: number; y: number } | null>(null);
  shake = signal(false);
  flash = signal<'' | 'ok' | 'bonus'>('');
  pickMode = signal(false);
  done = signal(false);
  private solved = false;                       // последната дума е намерена, краят още се показва
  private lastWord = signal('');
  private shakeTimer?: ReturnType<typeof setTimeout>;
  private flashTimer?: ReturnType<typeof setTimeout>;
  lag = signal<Record<string, number>>({});     // колко да изчака клетката, докато долети буквата
  flies = signal<{ id: number; ch: string; x0: number; y0: number; x1: number; y1: number; lag: number }[]>([]);
  private flyId = 0;
  praise = computed(() => PRAISE[(this.num() - 1) % PRAISE.length]);
  newPlace = computed(() => placeOf(this.num() + 1) !== placeOf(this.num()) ? placeName(placeOf(this.num() + 1)) : '');
  private bonusFound: string[] = [];

  // ---- „Как се играе“: 1 = пръст показва дума, 2 = още думи
  private tutorFound = 0;
  tip = signal<0 | 1 | 2>(0);
  private demoT = signal(0);
  private demoTimer?: ReturnType<typeof setInterval>;
  /** Най-късата ненамерена дума: нея показва пръстът. */
  private demoWord = computed(() => {
    const left = (this.level()?.words ?? []).filter(w => !this.found().includes(w));
    return [...left].sort((a, b) => a.length - b.length)[0] ?? '';
  });
  tipText = computed(() => this.tip() === 1 ? `Плъзни пръст по буквите: ${this.demoWord()}`
    : 'Думата влезе в кръстословицата. Намери и другите!');
  demo = computed(() => {
    if (this.tip() !== 1 || this.path().length || this.done()) return null;
    const used: number[] = [];
    for (const ch of this.demoWord()) {
      const n = this.nodes().find(n => n.ch === ch && !used.includes(n.i)); if (!n) return null;
      used.push(n.i);
    }
    const pts = used.map(i => this.nodes()[i]), t = Math.min(this.demoT(), pts.length - 1), k = Math.floor(t);
    const a = pts[k], b = pts[Math.min(k + 1, pts.length - 1)], f = t - k, e = f * f * (3 - 2 * f);
    const x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e;
    return { x, y, lit: used.slice(0, k + 1), line: [...pts.slice(0, k + 1).map(p => `${p.x},${p.y}`), `${x},${y}`].join(' ') };
  });
  private startTutorial() {
    clearInterval(this.demoTimer);
    this.tip.set(1);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { this.demoT.set(99); return; }
    let t = 0;
    this.demoTimer = setInterval(() => {
      if (this.path().length) t = 0;                       // след докосване започва отначало
      t = (t + 0.033 / 0.65) % (this.demoWord().length + 1.2); this.demoT.set(t);
    }, 33);
  }
  private advanceTutorial() {
    if (!this.tip()) return;
    clearInterval(this.demoTimer);
    if (this.tip() === 2 || this.found().length >= this.level()!.words.length) { this.tip.set(0); this.g.setTutorDone(true); }
    else this.tip.set(2);
  }
  // ---- обяснение на бутоните за подсказки (от ниво 2): 1 = буква, 2 = избери, 3 = дума
  tour = signal(0);
  readonly tourSteps = [
    { title: 'Покажи буква', text: `Отваря една случайна буква в кръстословицата. Струва ${this.hints.letter} монети.` },
    { title: 'Избери буква', text: `Ти избираш коя: натисни бутона и после докосни празна клетка. Струва ${this.hints.pick} монети.` },
    { title: 'Покажи дума', text: `Попълва цяла дума вместо теб. Струва ${this.hints.word} монети.` },
  ];
  tourNext() {
    if (this.tour() < 3) this.tour.update(t => t + 1);
    else { this.tour.set(0); this.g.setHintsDone(); }
  }
  ngOnDestroy() { clearInterval(this.demoTimer); clearTimeout(this.reviewTimer); clearTimeout(this.shakeTimer); clearTimeout(this.flashTimer); this.timers.forEach(clearTimeout); }

  async watchAd() { if (await this.ads.showRewarded()) this.g.addCoins(100); }
  can(cost: number) { return this.g.coins() >= cost; }
  foundCount = computed(() => this.found().length);
  cell = computed(() => Math.max(18, Math.min(60, Math.floor(this.boardBox().w / this.grid().cols), Math.floor(this.boardBox().h / this.grid().rows))));
  cells = computed(() => {
    const out = new Map<string, { k: string; r: number; c: number; ch: string; on: boolean }>();
    for (const p of this.grid().words) for (let i = 0; i < p.word.length; i++) {
      const r = p.r + (p.dir === 'v' ? i : 0), c = p.c + (p.dir === 'h' ? i : 0), k = `${r},${c}`;
      out.set(k, { k, r, c, ch: p.word[i], on: this.revealed().includes(k) });
    }
    return [...out.values()];
  });
  nodes = computed(() => {
    const l = this.level(); if (!l) return [];
    const n = l.letters.length, R = SIZE * .345, c = SIZE / 2;
    return this.order().map((src, i) => {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
      return { i, src, ch: l.letters[src], x: c + R * Math.cos(a), y: c + R * Math.sin(a) };
    });
  });
  preview = computed(() => this.path().map(i => this.nodes()[i]?.ch).join(''));
  /** Думата над кръга: под пръста; след пускане остава за малко, освен ако буквите ѝ отлитат към клетките. */
  bubble = computed(() => this.preview() || (this.flash() === 'bonus' || this.shake() ? this.lastWord() : ''));
  /** Нишката между буквите, леко извита към центъра. */
  thread = computed(() => {
    const pts = this.path().map(i => this.nodes()[i]), c = SIZE / 2, k = .22;
    let d = `M${pts[0].x},${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      const mx = (pts[i - 1].x + pts[i].x) / 2, my = (pts[i - 1].y + pts[i].y) / 2;
      d += `Q${mx + (c - mx) * k},${my + (c - my) * k} ${pts[i].x},${pts[i].y}`;
    }
    const p = this.pointer(); return p ? d + `L${p.x},${p.y}` : d;
  });

  constructor() {
    effect(onCleanup => {
      const el = this.board()?.nativeElement; if (!el) return;
      const ro = new ResizeObserver(() => { if (el.clientHeight) { this.boardBox.set({ w: el.clientWidth, h: el.clientHeight }); this.aim(); } });
      ro.observe(el); onCleanup(() => ro.disconnect());
    });
    // и при първо влизане, и след „Как се играе“ в Настройки (Ionic пази отворената страница)
    effect(() => { if (this.level() && !this.g.tutorDone() && !this.tip() && !this.done()) this.startTutorial(); });
    effect(() => {
      const current = this.num() >= 2 && this.num() === Math.min(this.g.level(), this.g.total);
      if (this.level() && current && this.g.tutorDone() && !this.g.hintsDone() && !this.tour() && !this.done()) this.tour.set(1);
    });
  }

  // ---- пейзажът зад играта
  ionViewWillEnter() { if (this.level() && !this.done()) { this.active = true; this.scene.setPlace(placeOf(this.num())); this.scene.setPhase(this.moonPart()); } }
  ionViewDidEnter() { this.aim(); }
  ionViewWillLeave() { this.active = false; }
  private active = false;
  private moonPart() { return .08 + .92 * this.found().length / this.level()!.words.length; }
  private aim() {
    const m = this.moon()?.nativeElement.getBoundingClientRect(), w = this.wheel()?.nativeElement.getBoundingClientRect();
    if (!this.active || this.done() || !m?.height || !w) return;
    this.scene.setMode('play', { moonY: m.top + m.height / 2, horizon: w.top - 60 });
  }
  /** Клетката на екрана: център. */
  private cellAt(k: string) {
    const b = this.gridEl()!.nativeElement.getBoundingClientRect(), [r, c] = k.split(',').map(Number), p = this.cell();
    return { x: b.left + (c + .5) * p, y: b.top + (r + .5) * p };
  }
  /** Буквите излитат от кръга към клетките си. */
  private fly(word: string) {
    const w = this.wheel()!.nativeElement.getBoundingClientRect(), keys = this.cellsOf(this.placed(word)), path = this.path();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || path.length !== keys.length) return;
    const out = keys.map((k, i) => {
      const n = this.nodes()[path[i]], to = this.cellAt(k);
      return { id: ++this.flyId, ch: n.ch, x0: w.left + n.x, y0: w.top + n.y, x1: to.x, y1: to.y, lag: i * STEP };
    });
    this.lag.update(l => ({ ...l, ...Object.fromEntries(keys.filter(k => !this.revealed().includes(k)).map(k => [k, keys.indexOf(k) * STEP + FLY - 80])) }));
    this.flies.update(f => [...f, ...out]);
    this.later(FLY + keys.length * STEP + 100, () => this.flies.update(f => f.filter(x => !out.includes(x))));
  }

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id')) || 1;
    const lv = this.g.levelData(id);
    if (!lv) { this.router.navigateByUrl('/'); return; }
    this.level.set(lv);
    this.num.set(id);
    this.grid.set(GRIDS[lv.id] ?? INTRO_GRIDS[lv.id]);
    this.order.set(lv.letters.split('').map((_, i) => i));
    this.adCells.set(this.chooseAdCells());
    this.shuffle();
  }


  // ---- жест върху кръга
  private pos(e: PointerEvent) {
    const r = this.wheel()!.nativeElement.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * SIZE, y: ((e.clientY - r.top) / r.height) * SIZE };
  }
  private hit(p: { x: number; y: number }) {
    return this.nodes().find(n => Math.hypot(n.x - p.x, n.y - p.y) < NODE * 0.55)?.i ?? -1;
  }
  down(e: PointerEvent) {
    if (this.done() || this.solved || this.pickMode()) return;
    this.wheel()!.nativeElement.setPointerCapture(e.pointerId);
    const p = this.pos(e), i = this.hit(p);
    if (i < 0) return;
    this.path.set([i]); this.pointer.set(p); this.flash.set(''); this.shake.set(false);
    this.touch(i);
  }
  move(e: PointerEvent) {
    if (!this.path().length) return;
    const p = this.pos(e); this.pointer.set(p);
    const i = this.hit(p); if (i < 0) return;
    const path = this.path();
    if (path.includes(i)) {
      if (path.length > 1 && path[path.length - 2] === i) this.path.set(path.slice(0, -1));
    } else { this.path.set([...path, i]); this.touch(i); }
  }
  private touch(i: number) {
    const w = this.wheel()!.nativeElement.getBoundingClientRect(), n = this.nodes()[i];
    this.scene.ripple(w.left + n.x, w.top + n.y, SIZE * .4, SIZE * .75, .9, .5);
  }
  up(_e: PointerEvent) {
    const word = this.preview();
    const had = this.path().length;
    this.pointer.set(null);
    if (!had) return;
    if (word.length > 1) this.submit(word);
    this.path.set([]);
  }

  private submit(word: string) {
    this.lastWord.set(word);
    const lv = this.level()!;
    if (lv.words.includes(word) && !this.found().includes(word)) {
      this.fly(word); this.scene.wave(5);
      this.revealWord(word);
      this.ok('ok');
    } else if (lv.bonus.includes(word) && !this.bonusFound.includes(word)) {
      this.bonusFound.push(word);
      this.ok('bonus');
    } else {
      this.flash.set(''); this.shake.set(true);
      clearTimeout(this.shakeTimer); this.shakeTimer = setTimeout(() => this.shake.set(false), 650);
    }
  }
  private ok(kind: 'ok' | 'bonus') {
    this.flash.set(kind);
    clearTimeout(this.flashTimer); this.flashTimer = setTimeout(() => this.flash.set(''), 650);
  }
  private checkDone() {
    if (this.found().length > this.tutorFound) { this.tutorFound = this.found().length; this.advanceTutorial(); }
    const lv = this.level()!;
    if (!this.solved && lv.words.every(w => this.found().includes(w))) {
      this.solved = true;
      const n = this.num(), first = n === this.g.level();
      this.g.addCoins(10); this.g.completeLevel(n);
      // малко след екрана за победа; ако играчът продължи нататък, не го прекъсваме
      if (first && this.review.due(n)) this.reviewTimer = setTimeout(() => this.review.ask(), 4500);
      this.later(2000, () => { this.done.set(true); this.scene.setMode('win'); this.scene.setPhase(1); this.scene.celebrate(); });
    }
  }

  shuffle() {
    const a = [...this.order()];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    this.order.set(a); this.path.set([]);
  }

  // ---- подсказки: Покажи буква 50 / Избери буква 100 / Покажи дума 200
  private placed(w: string): Placed { return this.grid().words.find(p => p.word === w)!; }
  private cellsOf(p: Placed) {
    return p.word.split('').map((_, i) => `${p.r + (p.dir === 'v' ? i : 0)},${p.c + (p.dir === 'h' ? i : 0)}`);
  }
  private reveal(keys: string[]) {
    for (const k of keys) if (!this.revealed().includes(k)) {
      const wait = this.lag()[k] ?? 0;
      this.later(wait, () => { if (!this.active) return; const p = this.cellAt(k); this.scene.ripple(p.x, p.y); this.scene.motes(p.x, p.y, 3); });
    }
    this.later(1000, () => { if (this.active && !this.done()) this.scene.setPhase(this.moonPart()); });
    this.revealed.update(r => [...new Set([...r, ...keys])]);
    // дума, чиито клетки са всички разкрити, се брои за намерена
    for (const p of this.grid().words) {
      if (!this.found().includes(p.word) && this.cellsOf(p).every(k => this.revealed().includes(k))) {
        this.found.update(f => [...f, p.word]);
      }
    }
    this.checkDone();
  }
  private revealWord(w: string) { this.reveal(this.cellsOf(this.placed(w))); }
  private hidden() { return this.cells().filter(c => !c.on); }
  /** 1–2 клетки, които се отключват с реклама (от ниво 2). Избират се клетки само от една дума, всяка от различна. */
  adCells = signal<string[]>([]);
  private chooseAdCells(): string[] {
    if (this.num() < 2) return [];
    const words = this.grid().words, all = words.flatMap(p => this.cellsOf(p));
    const solo = words.map(p => this.cellsOf(p).filter(k => all.indexOf(k) === all.lastIndexOf(k))).filter(s => s.length);
    const want = new Set(all).size >= 14 ? 2 : 1, out: string[] = [];
    while (out.length < want && solo.length) {
      const s = solo.splice(Math.floor(Math.random() * solo.length), 1)[0];
      out.push(s[Math.floor(Math.random() * s.length)]);
    }
    return out;
  }
  async watchCell(k: string) {
    if (this.done() || this.revealed().includes(k) || !(await this.ads.showRewarded())) return;
    if (!this.done() && !this.revealed().includes(k)) this.reveal([k]);
  }
  hintLetter() {
    const h = this.hidden();
    if (!h.length || !this.g.pay(HINTS.letter)) return;
    this.reveal([h[Math.floor(Math.random() * h.length)].k]);
  }
  togglePick() { if (this.solved) return; this.pickMode.update(v => !v); }
  pick(k: string) {
    if (!this.pickMode() || this.revealed().includes(k)) return;
    if (!this.g.pay(HINTS.pick)) return;
    this.reveal([k]); this.pickMode.set(false);
  }
  hintWord() {
    const cands = this.level()!.words.filter(w => !this.found().includes(w));
    if (!cands.length || !this.g.pay(HINTS.word)) return;
    this.revealWord(cands.sort((a, b) => b.length - a.length)[0]);
  }

  async next() {
    clearTimeout(this.reviewTimer);
    const id = this.num() + 1;
    if ((id - 1) % 3 === 0 && !this.g.noAds()) await this.ads.showInterstitial();
    // през началото, иначе Ionic преизползва същата страница и нивото не се сменя
    this.nav.navigateRoot('/', { skipLocationChange: true }).then(() => this.nav.navigateRoot('/play/' + id));
  }
  shop() { if (!this.solved) this.router.navigateByUrl('/settings'); }   // нивото остава отворено отдолу
  exit() { clearTimeout(this.reviewTimer); this.router.navigateByUrl('/'); }

}

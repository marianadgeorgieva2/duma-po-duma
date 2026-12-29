import { Injectable } from '@angular/core';

/**
 * „Пълнолуние“: нощното езеро зад всички екрани. Рисува се на canvas под страниците (виж app.ts).
 * Екраните само казват какво да се вижда: setMode(), setPhase(), setPlace(), ripple(), motes().
 */
export const PLACES = ['Рила', 'Родопи', 'Белоградчик', 'Мелник', 'Крушуна', 'Камчия', 'Калиакра', 'Черно море'];
export const LEVELS_PER_PLACE = 40;
/** Поредният номер на мястото за дадено ниво (без ограничение; името е по модул 8). */
export const placeOf = (level: number) => Math.floor((level - 1) / LEVELS_PER_PLACE);
export const placeName = (i: number) => PLACES[((i % 8) + 8) % 8];

export type SceneMode = 'home' | 'play' | 'win' | 'settings';
type RGB = number[];

const TAU = Math.PI * 2;
const hex = (h: string): RGB => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
// небе горе, среда, хоризонт за всяко място
const SKY: RGB[][] = [
  ['#04203F', '#0B4A6B', '#3E9FA6'], ['#042C30', '#0A5550', '#4FA893'], ['#08214C', '#124C74', '#549FB2'], ['#062A3C', '#0D535F', '#6DB5A2'],
  ['#04303A', '#0A6066', '#52B8AC'], ['#042829', '#0A4C47', '#479C86'], ['#07204A', '#104378', '#5595C2'], ['#05183A', '#0D386A', '#4888B6'],
].map(a => a.map(hex));
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => v + (b[i] - v) * t);
const rgba = (c: RGB, a: number) => `rgba(${c.map(Math.round)},${a})`;
const skyAt = (t: number, i: number) => { const n = SKY.length, k = ((t % n) + n) % n, f = Math.floor(k); return mix(SKY[f][i], SKY[(f + 1) % n][i], k - f); };
const LIGHT = '205,255,246';
const rnd = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
const fr = (v: number) => v - Math.floor(v);
const tri = (v: number) => 1 - Math.abs(2 * fr(v) - 1);
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smo = (v: number) => { v = clamp(v); return v * v * (3 - 2 * v); };

// силует на всяко място: височина 0..1 за точка x в слой k (0 = най-далечният)
const SHAPE: ((x: number, k: number) => number)[] = [
  (x, k) => .66 * tri(x / (250 - k * 30) + k * .37 + .1) + .24 * tri(x / 101 + k * .6) + .1 * tri(x / 43 + k * .2),
  (x, k) => .52 + .3 * Math.sin(x / (105 - k * 8) + k * 1.9) + .16 * Math.sin(x / 47 + k * 2.7),
  (x, k) => { const w = 27 + k * 6, i = Math.floor(x / w + k * .4), u = Math.abs(2 * fr(x / w + k * .4) - 1); return .24 + .12 * Math.sin(x / 90 + k) + .72 * rnd(i, k + 3) ** 1.4 * (1 - u ** 3); },
  (x, k) => .18 + .8 * tri(x / (76 - k * 6) + k * .43) ** 1.5 * (.55 + .45 * Math.sin(x / 120 + k * 2)),
  (x, k) => { const v = (.5 + .46 * Math.sin(x / (118 - k * 10) + k * 2.1 + .6)) * 5, f = Math.floor(v); return ((f + smo((v - f) * 1.8 - .4)) / 5 * .8 + .12) * (1 + .04 * Math.sin(x / 26 + k)); },
  (x, k) => { const w = 30 + k * 5, a = x / w + k * .3, i = Math.floor(a), u = Math.abs(2 * fr(a) - 1); return .3 + .12 * Math.sin(x / 80 + k) + (.18 + .4 * rnd(i, k + 9)) * Math.sqrt(Math.max(0, 1 - u * u)); },
  (x, k) => .05 + .8 * (1 - smo((x + 130 - k * 70) / 70)) * (1 + .05 * Math.sin(x / 30)),
  (x, k) => .035 + .05 * Math.sin(x / 140 + k * 2) ** 2,
];
const AMP = [.2, .155, .11, .065];

/** Пружина: плавно догонва целта t. */
class Spring {
  x: number; v = 0;
  constructor(public t: number, private k: number, private c: number) { this.x = t; }
  snap() { this.x = this.t; this.v = 0; }
  step(d: number) { for (let i = 0; i < 2; i++) { const h = d / 2; this.v += ((this.t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } }
}

@Injectable({ providedIn: 'root' })
export class SceneService {
  private s!: CanvasRenderingContext2D;             // небето: рисува се в 1/6 размер
  private g!: CanvasRenderingContext2D;
  private W = 0; private H = 0; private T = 0; private last = 0;
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private mode: SceneMode = 'home';
  /** Само за екрана на играта: къде е малката луна и къде минава брегът. */
  private playAim = { moonY: 40, horizon: 460 };
  private moon = { x: new Spring(0, 10, 6), y: new Spring(0, 10, 6), r: new Spring(60, 10, 6) };
  private hz = new Spring(500, 9, 6);
  private phase = new Spring(1, 5, 4);
  private sky = new Spring(0, 1.6, 2.4);
  private swell = new Spring(1, 5, 2.2);
  private rip: { x: number; y: number; r0: number; r1: number; d: number; a: number; t: number }[] = [];
  private mote: { x: number; y: number; a: number; l: number; t: number; d: number; z: number }[] = [];
  private star = 9;
  private prof: number[][] = []; private profKey = '';

  attach(sky: HTMLCanvasElement, art: HTMLCanvasElement) {
    this.s = sky.getContext('2d')!; this.g = art.getContext('2d')!;
    const layout = () => {
      this.W = innerWidth; this.H = innerHeight;
      const d = Math.min(devicePixelRatio || 1, 2);
      art.width = this.W * d; art.height = this.H * d; this.g.setTransform(d, 0, 0, d, 0, 0);
      sky.width = Math.ceil(this.W / 6); sky.height = Math.ceil(this.H / 6);
      this.aim(); for (const q of [this.moon.x, this.moon.y, this.moon.r, this.hz]) q.snap();
    };
    layout(); addEventListener('resize', layout);
    this.last = performance.now();
    const loop = (t: number) => { this.frame(Math.min(.034, Math.max(0, (t - this.last) / 1000))); this.last = t; requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  setMode(m: SceneMode, playAim?: { moonY: number; horizon: number }) { if (playAim) this.playAim = playAim; this.mode = m; if (this.W) this.aim(); }
  /** Каква част от луната свети: 0..1. */
  setPhase(p: number) { this.phase.t = p; }
  /** Мести пейзажа до мястото по най-краткия път. */
  setPlace(i: number) { const n = PLACES.length, d = (((i - this.sky.t) % n) + n) % n; this.sky.t += d > n / 2 ? d - n : d; }
  wave(v = 4) { this.swell.v += v; }
  ripple(x: number, y: number, r0 = 14, r1 = 58, d = 1.3, a = .7) { if (!this.still) this.rip.push({ x, y, r0, r1, d, a, t: 0 }); }
  /** Светлинки, които се издигат от точката към луната. */
  motes(x: number, y: number, n: number) {
    if (this.still) return;
    for (let i = 0; i < n; i++) this.mote.push({ x, y, a: Math.random() * TAU, l: 30 + Math.random() * 50, t: -i * .12 - Math.random() * .3, d: 1.7 + Math.random() * .7, z: 1.3 + Math.random() * 1.6 });
  }
  /** Много светлинки от езерото при завършено ниво. */
  celebrate() { this.wave(6); for (let i = 0; i < 26; i++) setTimeout(() => this.motes(Math.random() * this.W, this.H * (.66 + Math.random() * .3), 1), i * 90); }

  private aim() {
    const { W, H, moon } = this, SW = Math.min(W, 440), play = this.mode === 'play';
    moon.x.t = W / 2;
    moon.y.t = play ? this.playAim.moonY : this.mode === 'settings' ? -H * .1 : H * .255;
    moon.r.t = play ? 15 : Math.min(SW * .2, H * .105);
    this.hz.t = play ? this.playAim.horizon : this.mode === 'settings' ? H * .8 : H * .61;
  }

  private disc(x: number, y: number, r: number, f: string | CanvasGradient) { const g = this.g; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fillStyle = f; g.fill(); }
  private glow(x: number, y: number, z: number, a: number) {
    const g = this.g, q = g.createRadialGradient(x, y, 0, x, y, z * 8);
    q.addColorStop(0, `rgba(190,255,225,${.42 * a})`); q.addColorStop(1, 'rgba(150,255,220,0)');
    g.fillStyle = q; g.fillRect(x - z * 8, y - z * 8, z * 16, z * 16); this.disc(x, y, z, `rgba(240,255,248,${a})`);
  }

  private profiles() {
    const { W, H } = this, X = this.sky.x, key = X.toFixed(3) + '|' + W + '|' + H;
    if (key === this.profKey) return this.prof;
    this.profKey = key;
    const n = 8, f = Math.floor(X), t = smo(X - f), A = SHAPE[((f % n) + n) % n], B = SHAPE[(((f + 1) % n) + n) % n];
    return this.prof = AMP.map((m, k) => {
      const o: number[] = [];
      for (let x = 0; x <= W + 3; x += 3) { const u = x - W / 2; o.push(H * m * (t < .001 ? A(u, k) : t > .999 ? B(u, k) : A(u, k) * (1 - t) + B(u, k) * t)); }
      return o;
    });
  }

  private hills(y: number, al: number, flip: number) {
    const { g, W, H, T } = this, P = this.profiles(), X = this.sky.x, top = skyAt(X, 0), mid = skyAt(X, 1), hor = skyAt(X, 2);
    P.forEach((o, k) => {
      const c = mix(mix(hor, mid, .42 + k * .13), top, k * .24), fog = mix(c, hor, .4 - k * .08), a = al * (.72 + k * .09);
      const q = g.createLinearGradient(0, y - H * AMP[k] * flip, 0, y);
      q.addColorStop(0, rgba(c, a)); q.addColorStop(1, rgba(fog, a));
      g.beginPath(); g.moveTo(0, y); o.forEach((v, i) => g.lineTo(i * 3, y - v * flip)); g.lineTo(W, y); g.fillStyle = q; g.fill();
      if (flip > 0 && k < 3) for (let j = 0; j < 2; j++) {           // мъгла между слоевете
        const mx = W * (.5 + .55 * Math.sin(T * .035 * (j + 1) + k * 2.2 + j * 3)), m = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        m.addColorStop(0, `rgba(${LIGHT},${.13 * al})`); m.addColorStop(1, `rgba(${LIGHT},0)`);
        g.save(); g.translate(mx, y - H * AMP[k] * .12); g.scale(Math.max(260, W * .5), H * .055); g.fillStyle = m; g.fillRect(-1, -1, 2, 2); g.restore();
      }
    });
  }

  private frame(d: number) {
    const { s, g, W, H, moon } = this; if (!W) return;
    for (const q of [moon.x, moon.y, moon.r, this.hz, this.phase, this.sky, this.swell]) if (this.still) q.snap(); else q.step(d);
    if (!this.still) this.T += d;
    const T = this.T, X = this.sky.x, y = this.hz.x, p = clamp(this.phase.x), top = skyAt(X, 0), mid = skyAt(X, 1), hor = skyAt(X, 2);

    const w = s.canvas.width, h = s.canvas.height, l = s.createLinearGradient(0, 0, 0, y / 6);
    l.addColorStop(0, rgba(top, 1)); l.addColorStop(.55, rgba(mid, 1)); l.addColorStop(1, rgba(mix(hor, mid, this.mode === 'play' ? .34 : .12), 1));
    s.fillStyle = l; s.fillRect(0, 0, w, h);
    g.clearRect(0, 0, W, H);

    // звезди и падаща звезда
    for (let i = 0; i < 64; i++) {
      const a = (.18 + .5 * Math.sin(T * (.25 + rnd(i, 1) * .5) + i * 3) ** 2) * (.55 + .45 * p), yy = rnd(i, 3) * y * .72;
      this.disc(rnd(i, 2) * W, yy, .5 + rnd(i, 4) * 1.1, `rgba(235,255,252,${a * (1 - yy / y)})`);
    }
    this.star -= d;
    if (this.star < 0 && !this.still) {
      const t = -this.star / 1.5, sx = W * (.15 + .5 * rnd(Math.floor(T), 1)) + t * 170, sy = H * .1 + t * 70, q = g.createLinearGradient(sx - 80, sy - 33, sx, sy);
      q.addColorStop(0, 'rgba(235,255,252,0)'); q.addColorStop(1, `rgba(235,255,252,${.7 * Math.sin(Math.min(1, t) * Math.PI)})`);
      g.strokeStyle = q; g.lineWidth = 1.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(sx - 80, sy - 33); g.lineTo(sx, sy); g.stroke();
      if (t > 1) this.star = 13 + rnd(Math.floor(T), 2) * 9;
    }

    // луна
    const M = { x: moon.x.x, y: moon.y.x, r: Math.max(1, moon.r.x) }, G = M.r * 4.6 + 40, br = 1 + .05 * Math.sin(T * .7);
    const gl = g.createRadialGradient(M.x, M.y, M.r * .8, M.x, M.y, G);
    gl.addColorStop(0, `rgba(${LIGHT},${.34 * p * br})`); gl.addColorStop(.35, `rgba(${LIGHT},${.11 * p * br})`); gl.addColorStop(1, `rgba(${LIGHT},0)`);
    g.fillStyle = gl; g.fillRect(M.x - G, M.y - G, G * 2, G * 2);
    this.disc(M.x, M.y, M.r, `rgba(${LIGHT},.16)`);
    const mg = g.createLinearGradient(M.x - M.r * .5, M.y - M.r, M.x + M.r * .4, M.y + M.r);
    mg.addColorStop(0, '#FFFFFF'); mg.addColorStop(.6, '#E2FAF4'); mg.addColorStop(1, '#A9DDD8');
    g.fillStyle = mg; g.beginPath(); g.arc(M.x, M.y, M.r, -Math.PI / 2, Math.PI / 2);
    g.ellipse(M.x, M.y, M.r * Math.abs(1 - 2 * p), M.r, 0, Math.PI / 2, p < .5 ? -Math.PI / 2 : Math.PI * 1.5, p < .5); g.fill();

    this.hills(y, 1, 1);
    this.waterfalls(y);

    // езеро с отражение и лунна пътека
    const q = g.createLinearGradient(0, y, 0, H);
    q.addColorStop(0, rgba(mix(mid, hor, .32), 1)); q.addColorStop(.3, rgba(mid, 1)); q.addColorStop(1, rgba(top, 1));
    g.fillStyle = q; g.fillRect(0, y, W, H - y);
    g.save(); g.beginPath(); g.rect(0, y, W, H - y); g.clip(); this.hills(y, .34, -.8);
    for (let i = 0; i < 13; i++) {
      const t = i / 13, yy = y + 6 + (H - y) * t ** 1.2 * .4, a = (.46 * (1 - t) ** 1.2) * p;
      const ww = Math.max(0, (8 + t * 34) * (.55 + .45 * Math.sin(T * (.5 + rnd(i, 1) * .5) + i * 2.3)) * (.8 + .2 * this.swell.x)), x = M.x + Math.sin(T * .4 + i * 1.7) * (4 + t * 16);
      g.strokeStyle = `rgba(${LIGHT},${Math.max(0, a)})`; g.lineWidth = 1.4 + t * 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - ww, yy); g.lineTo(x + ww, yy); g.stroke();
    }
    g.restore();

    // светулки
    for (let i = 0; i < 14; i++) {
      const a = Math.sin(T * (.35 + rnd(i, 1) * .4) + i * 2.1) ** 2 * .85, x = fr(rnd(i, 2) + .05 * Math.sin(T * .13 + i) + T * .002) * W;
      this.glow(x, y - H * .05 + rnd(i, 3) * H * .42 + Math.sin(T * .3 + i * 1.3) * 16, 1 + rnd(i, 4) * 1.3, a);
    }
    // вълнички и светлинки към луната
    this.rip = this.rip.filter(r => (r.t += d / r.d) < 1);
    for (const r of this.rip) this.disc(r.x, r.y, r.r0 + (r.r1 - r.r0) * (1 - (1 - r.t) ** 3), `rgba(190,255,245,${r.a * (1 - r.t) ** 1.5 * .16})`);
    this.mote = this.mote.filter(m => (m.t += d) < m.d);
    for (const m of this.mote) {
      if (m.t < 0) continue;
      const t = m.t / m.d, e = t * t * (3 - 2 * t), u = 1 - e, cx = m.x + Math.cos(m.a) * m.l * 1.6, cy = m.y + Math.sin(m.a) * m.l - 40;
      this.glow(u * u * m.x + 2 * u * e * cx + e * e * M.x, u * u * m.y + 2 * u * e * cy + e * e * M.y, m.z, Math.max(0, Math.sin(Math.min(1, t * 1.02) * Math.PI)) ** .5);
    }
  }

  /** Крушуна: водопади по склона. */
  private waterfalls(y: number) {
    const { g, W, T } = this, k8 = (((this.sky.x - 4) % 8) + 8) % 8, wf = smo(1 - Math.min(k8, 8 - k8));
    if (wf <= .02) return;
    for (let i = 0; i < 9; i++) {
      const x = W / 2 + (i - 4) * 46 + rnd(i, 1) * 22, v = (this.prof[1 + i % 2][Math.round(x / 3)] || 0) * .86; if (v < 20) continue;
      const q = g.createLinearGradient(0, y - v, 0, y);
      q.addColorStop(0, `rgba(${LIGHT},0)`); q.addColorStop(.2, `rgba(${LIGHT},${.3 * wf})`); q.addColorStop(1, `rgba(${LIGHT},${.12 * wf})`);
      g.strokeStyle = q; g.lineCap = 'round'; g.lineWidth = 2 + rnd(i, 3) * 4; g.beginPath(); g.moveTo(x, y - v); g.lineTo(x, y); g.stroke();
      g.strokeStyle = `rgba(255,255,255,${.3 * wf})`; g.lineWidth = 1.4; g.setLineDash([12, 34]); g.lineDashOffset = -T * 32 - i * 9;
      g.beginPath(); g.moveTo(x, y - v * .9); g.lineTo(x, y); g.stroke(); g.setLineDash([]);
    }
  }
}

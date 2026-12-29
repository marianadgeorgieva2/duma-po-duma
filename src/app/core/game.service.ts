import { Injectable, computed, signal } from '@angular/core';
import { INTRO } from './intro';
import { LEVELS, Level } from './levels';

interface Save {
  level: number;            // най-високото достигнато ниво (1-based)
  coins: number;
  order: number[];          // ред на нивата за този играч (индекси в LEVELS)
  noAds: boolean;
  intro: boolean;           // записът вече брои трите начални нива
  hintsDone: boolean;       // видял е обяснението на трите бутона
  tutorDone: boolean;       // видял е подсказката „Как се играе“
}

const KEY = 'dumapodduma.save.v1';
const DEFAULT: Save = { level: 1, coins: 300, order: [], noAds: false, intro: true, hintsDone: false, tutorDone: false };

@Injectable({ providedIn: 'root' })
export class GameService {
  private state = signal<Save>(this.load());

  constructor() { this.patch({}); }   // записва подредбата още при първото пускане

  readonly level = computed(() => this.state().level);
  readonly coins = computed(() => this.state().coins);
  readonly noAds = computed(() => this.state().noAds);
  readonly hintsDone = computed(() => this.state().hintsDone);
  readonly tutorDone = computed(() => this.state().tutorDone);
  readonly total = INTRO.length + LEVELS.length;
  readonly finishedAll = computed(() => this.state().level > this.total);

  /** Нивото на позиция n (1-based): първо трите начални, после подредбата на играча. */
  levelData(n: number): Level | undefined {
    return n <= INTRO.length ? INTRO[n - 1] : LEVELS[this.state().order[n - 1 - INTRO.length]];
  }

  /** Разбърква редa вътре в блокове по 10 нива, за да остане нарастваща трудност. */
  private makeOrder(from = 0): number[] {
    const idx = LEVELS.map((_, i) => i).slice(from), out: number[] = [];
    for (let s = 0; s < idx.length; s += 10) {
      const b = idx.slice(s, s + 10);
      for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
      out.push(...b);
    }
    // и първото след началните нива е с малко думи
    const e = out.findIndex(i => LEVELS[i].words.length <= 5);
    if (!from && e > 0 && e < 10) [out[0], out[e]] = [out[e], out[0]];
    return out;
  }
  reshuffle() { this.patch({ order: this.makeOrder() }); }

  private load(): Save {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = { ...DEFAULT, ...JSON.parse(raw) } as Save;
        if (JSON.parse(raw).hintsDone === undefined) s.hintsDone = s.level > 1;
        if (JSON.parse(raw).tutorDone === undefined) s.tutorDone = s.level > 1;   // стари записи
        if (!JSON.parse(raw).intro) { s.intro = true; if (s.level > 1) s.level += INTRO.length; }   // пази прогреса на стари записи
        if (s.order.length < LEVELS.length) s.order = [...s.order, ...this.makeOrder(s.order.length)];   // новите нива идват след старите
        else if (s.order.length > LEVELS.length) s.order = this.makeOrder();
        return s;
      }
    } catch { /* няма достъп до хранилището */ }
    return { ...DEFAULT, order: this.makeOrder() };
  }
  private patch(p: Partial<Save>) {
    this.state.update(s => ({ ...s, ...p }));
    try { localStorage.setItem(KEY, JSON.stringify(this.state())); } catch { /* ignore */ }
  }

  addCoins(n: number) { this.patch({ coins: this.state().coins + n }); }
  spend(n: number): boolean {
    if (this.state().coins < n) return false;
    this.patch({ coins: this.state().coins - n });
    return true;
  }
  /** Отбелязва нивото като завършено (само първото завършване движи прогреса). */
  completeLevel(n: number): void {
    if (n < this.state().level) return;
    this.patch({ level: n + 1 });
  }
  /** Плаща подсказка с монети. */
  pay(cost: number): boolean { return this.spend(cost); }
  setHintsDone() { this.patch({ hintsDone: true }); }
  /** „Как се играе“ от Настройки: показва всичко отначало. */
  replayTutorial() { this.patch({ tutorDone: false, hintsDone: false }); }
  setTutorDone(v: boolean) { if (this.state().tutorDone !== v) this.patch({ tutorDone: v }); }
  setNoAds(v: boolean) { this.patch({ noAds: v }); }
  reset() { this.patch({ ...DEFAULT, order: this.makeOrder() }); }
}

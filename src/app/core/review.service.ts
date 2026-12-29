import { Injectable, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { InAppReview } from '@capacitor-community/in-app-review';

/** Числовото Apple ID от App Store Connect. Докато е празно, „Оцени играта“ е скрито на телефона. */
export const APP_STORE_ID = '';

const KEY = 'dumapodduma.review.v1';
/** След кое завършено ниво най-рано се иска оценка: първи, втори и трети път. */
const AFTER_LEVEL = [8, 29, 71];
const MIN_DAYS = 60;
const DAY = 86_400_000;

interface Asked { count: number; last: number; }

/** Решава дали да поискаме оценка след завършено ниво. */
export function shouldAsk(level: number, asked: Asked, now: number): boolean {
  if (asked.count >= AFTER_LEVEL.length || level < AFTER_LEVEL[asked.count]) return false;
  if (level % 3 === 0) return false;                       // след тези нива идва реклама
  return asked.count === 0 || now - asked.last >= MIN_DAYS * DAY;
}

/**
 * Подсещане за оценка. На iOS показва системния прозорец на Apple; той решава дали наистина да се появи.
 * Собствен прозорец със звезди не е позволен от App Review. В браузъра се вижда само демо.
 */
@Injectable({ providedIn: 'root' })
export class ReviewService {
  readonly demo = signal(false);
  private readonly native = Capacitor.isNativePlatform();
  readonly canOpenStore = !this.native || !!APP_STORE_ID;

  private asked(): Asked {
    try { return { count: 0, last: 0, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; }
    catch { return { count: 0, last: 0 }; }
  }

  due(level: number): boolean { return shouldAsk(level, this.asked(), Date.now()); }

  async ask(): Promise<void> {
    const a = this.asked();
    try { localStorage.setItem(KEY, JSON.stringify({ count: a.count + 1, last: Date.now() })); }
    catch { return; }                                      // без запис бихме питали всеки път
    if (!this.native) { this.demo.set(true); return; }
    try { await InAppReview.requestReview(); } catch { /* играта продължава */ }
  }

  /** Бутонът в Настройки отваря страницата за отзив в App Store. */
  openStore(): void {
    if (!this.native) { this.demo.set(true); return; }
    window.open(`https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`, '_system');
  }
}

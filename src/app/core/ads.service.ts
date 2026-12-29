import { Injectable, signal } from '@angular/core';

/**
 * Реклама с награда. Засега е заместител (3 секунди демо екран).
 * При свързване на AdMob (@capacitor-community/admob) се сменя само тялото на showRewarded().
 */
@Injectable({ providedIn: 'root' })
export class AdsService {
  readonly showing = signal(false);
  readonly left = signal(0);

  /** Реклама между нивата (на всеки 3 нива). Не се показва при купено „Без реклами“. */
  showInterstitial(): Promise<boolean> { return this.showRewarded(); }

  showRewarded(): Promise<boolean> {
    if (this.showing()) return Promise.resolve(false);
    this.showing.set(true); this.left.set(3);
    return new Promise(resolve => {
      const t = setInterval(() => {
        this.left.update(n => n - 1);
        if (this.left() <= 0) { clearInterval(t); this.showing.set(false); resolve(true); }
      }, 1000);
    });
  }
}

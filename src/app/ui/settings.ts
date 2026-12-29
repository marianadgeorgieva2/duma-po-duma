import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent, IonRouterOutlet, NavController } from '@ionic/angular';
import { GameService } from '../core/game.service';
import { AdsService } from '../core/ads.service';
import { ReviewService } from '../core/review.service';
import { SceneService } from '../core/scene';

@Component({
  selector: 'app-settings',
  imports: [IonContent],
  template: `
  <ion-content>
    <div class="screen">
      <div class="bar">
        <button class="round" (click)="back()" aria-label="Назад"><svg class="line-icon" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
        <h1 class="title">Настройки</h1>
        <span class="money" aria-label="Монети"><i class="coin"></i>{{ g.coins() }}</span>
      </div>

      <div class="rise">
        <div class="sec">Магазин<small class="muted">демо, без реални плащания</small></div>
        <button class="line" [disabled]="ads.showing()" (click)="watchAd()"><i class="coin"></i><span>100 монети<small class="muted">Реклама</small></span><b><svg width="10" height="12" viewBox="0 0 11 12" aria-hidden="true"><path d="M1.5 1.5v9l8-4.500z" fill="currentColor" stroke="currentColor" stroke-width="1.500" stroke-linejoin="round"/></svg>Гледай</b></button>
        @for (p of packs; track p.coins) {
          <button class="line" (click)="g.addCoins(p.coins)"><i class="coin"></i><span>{{ p.coins }} монети</span><b>{{ p.price }}</b></button>
        }
        <button class="line" [disabled]="g.noAds()" (click)="g.setNoAds(true)"><i class="calm"></i><span>Без реклами</span><b>{{ g.noAds() ? 'Включено' : '4,99 €' }}</b></button>

        <div class="more">
          <button class="btn" (click)="howTo()">Как се играе</button>
          @if (review.canOpenStore) { <button class="btn" (click)="review.openStore()">Оцени играта</button> }
          <button class="quiet" (click)="reset()">{{ sure() ? 'Сигурно ли е? Натисни пак' : 'Нулирай прогреса' }}</button>
        </div>
      </div>
    </div>
  </ion-content>`,
  styles: [`
    .sec { margin: 20px 4px 12px; font-weight: 700; font-size: 18px; } .sec small { display: block; font-size: 14px; font-weight: 600; }
    .line { display: flex; align-items: center; gap: 14px; width: 100%; height: 64px; margin-bottom: 8px; padding: 0 10px 0 20px; border-radius: 32px; background: var(--glass); color: #fff; font-size: 17px; font-weight: 700; text-align: left; transition: transform .3s var(--ease), opacity .3s; }
    .line:active { transform: scale(.98); } .line:disabled { opacity: .55; cursor: default; }
    .line small { display: block; font-size: 14px; font-weight: 600; }
    .line .coin, .calm { width: 22px; height: 22px; flex: none; border-radius: 50%; } .calm { background: var(--moon); }
    .line b { margin-left: auto; min-width: 84px; height: 44px; padding: 0 16px; border-radius: 22px; background: #fff; color: var(--ink); display: flex; align-items: center; justify-content: center; gap: 7px; font-size: 16px; }
    .more { display: flex; flex-direction: column; gap: 10px; margin-top: 20px; } .more .btn { height: 54px; font-size: 17px; }
    .quiet { height: 48px; background: none; color: var(--err); font-weight: 700; }
  `],
})
export class SettingsPage {
  g = inject(GameService);
  ads = inject(AdsService);
  review = inject(ReviewService);
  packs = [{ coins: 500, price: '0,99 €' }, { coins: 1500, price: '2,49 €' }, { coins: 4000, price: '4,99 €' }];
  private scene = inject(SceneService);
  private router = inject(Router);
  private nav = inject(NavController);
  private outlet = inject(IonRouterOutlet, { optional: true });
  ionViewWillEnter() { this.scene.setMode('settings'); this.scene.setPhase(1); }
  async watchAd() { if (await this.ads.showRewarded()) this.g.addCoins(100); }
  howTo() { this.g.replayTutorial(); this.nav.navigateRoot('/', { skipLocationChange: true }).then(() => this.nav.navigateRoot('/play/' + Math.min(this.g.level(), this.g.total))); }
  /** Връща там, откъдето е отворен екранът: начало или започнато ниво. */
  back() { if (this.outlet?.canGoBack()) this.nav.back(); else this.router.navigateByUrl('/'); }
  /** Пита в самия бутон: второ натискане до 4 секунди изтрива прогреса. */
  sure = signal(false);
  reset() {
    if (!this.sure()) { this.sure.set(true); setTimeout(() => this.sure.set(false), 4000); return; }
    this.g.reset(); this.nav.navigateRoot('/');
  }
}

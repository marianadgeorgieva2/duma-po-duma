import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { GameService } from '../core/game.service';
import { LEVELS_PER_PLACE, SceneService, placeName, placeOf } from '../core/scene';

@Component({
  selector: 'app-home',
  imports: [IonContent],
  template: `
  <ion-content [scrollY]="false">
    <div class="screen home">
      <div class="bar">
        <button class="round" aria-label="Настройки" (click)="go('/settings')">
          <svg class="line-icon" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.600"/><circle cx="8" cy="17" r="2.600"/></svg>
        </button>
        <button class="money" aria-label="Монети, отвори магазина" (click)="go('/settings')"><i class="coin"></i>{{ g.coins() }}</button>
      </div>

      <h1 class="name rise">Дума<b>по дума</b></h1>

      <div class="low rise">
        <div class="place">
          <button class="round" [disabled]="view() <= 0" (click)="step(-1)" aria-label="Предишно място"><svg class="line-icon" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
          <span aria-live="polite">{{ name() }}<small class="muted">{{ range() }}</small></span>
          <button class="round" [disabled]="view() >= last" (click)="step(1)" aria-label="Следващо място"><svg class="line-icon" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
        </div>
        <button class="btn main" (click)="play()">{{ g.finishedAll() ? 'Играй отново · Ниво 1' : 'Играй · Ниво ' + g.level() }}</button>
      </div>
    </div>
  </ion-content>`,
  styles: [`
    .home { height: 100%; }
    .name { position: absolute; left: 0; right: 0; top: 38.5%; margin: 0; text-align: center; font: 300 44px/1.14 var(--round); letter-spacing: -1px; }
    .name b { display: block; font-weight: 600; }
    .low { margin-top: auto; padding: 0 32px 5vh; display: flex; flex-direction: column; gap: 20px; }
    .place { display: flex; align-items: center; justify-content: space-between; text-align: center; font: 400 22px/1.25 var(--round); }
    .place small { display: block; margin-top: 4px; font: 600 14px/1.2 'Nunito', system-ui, sans-serif; }
    .place button { transition: opacity .3s; } .place button:disabled { opacity: .25; cursor: default; }
  `],
})
export class HomePage {
  g = inject(GameService);
  private scene = inject(SceneService);
  private router = inject(Router);
  /** Мястото, което се разглежда; стрелките не сменят нивото. */
  view = signal(0);
  readonly last = placeOf(this.g.total);
  name = computed(() => placeName(this.view()));
  range = computed(() => `Нива ${this.view() * LEVELS_PER_PLACE + 1}–${Math.min(this.g.total, (this.view() + 1) * LEVELS_PER_PLACE)}`);

  ionViewWillEnter() {
    this.scene.setMode('home'); this.scene.setPhase(1);
    this.show(placeOf(Math.min(this.g.level(), this.g.total)));
  }
  private show(i: number) { this.view.set(i); this.scene.setPlace(i); }
  step(d: number) { this.show(Math.max(0, Math.min(this.last, this.view() + d))); this.scene.wave(3); }
  go(path: string) { this.router.navigateByUrl(path); }
  play() {
    if (this.g.finishedAll()) this.g.reshuffle();
    this.router.navigateByUrl('/play/' + (this.g.finishedAll() ? 1 : this.g.level()));
  }
}

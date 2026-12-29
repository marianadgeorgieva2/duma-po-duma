import { AfterViewInit, Component, ElementRef, inject, viewChild } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular';
import { AdsService } from './core/ads.service';
import { ReviewService } from './core/review.service';
import { SceneService } from './core/scene';

@Component({
  selector: 'app-root',
  imports: [IonApp, IonRouterOutlet],
  template: `<canvas #sky aria-hidden="true"></canvas><canvas #art aria-hidden="true"></canvas>
  <ion-app><ion-router-outlet [swipeGesture]="false" />
    @if (ads.showing()) {
      <div class="veil" role="dialog" aria-modal="true" aria-label="Реклама"><b class="count">{{ ads.left() }}</b><span>Тук ще е рекламата</span></div>
    }
    @if (review.demo()) {
      <div class="veil" role="dialog" aria-modal="true"><div class="big">Оценка</div><p class="muted">Демо. На iPhone тук се показва прозорецът на App Store със звездите.</p><button class="btn" (click)="review.demo.set(false)">Затвори</button></div>
    }
  </ion-app>`,
  styles: [`
    canvas { position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; }
    ion-app { background: transparent; }
    .veil { position: fixed; inset: 0; z-index: 9999; background: rgba(3,22,42,.94); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; padding: 24px; text-align: center; font-size: 17px; animation: rise .4s ease both; }
    .count { width: 96px; height: 96px; border-radius: 50%; background: var(--moon); color: var(--ink); display: grid; place-items: center; font-size: 42px; font-weight: 700; }
    .big { font: 400 28px/1.2 var(--round); } p { margin: 0; max-width: 300px; } .btn { max-width: 280px; }
  `],
})
export class App implements AfterViewInit {
  ads = inject(AdsService); review = inject(ReviewService);
  private scene = inject(SceneService);
  private sky = viewChild.required<ElementRef<HTMLCanvasElement>>('sky');
  private art = viewChild.required<ElementRef<HTMLCanvasElement>>('art');
  ngAfterViewInit() { this.scene.attach(this.sky().nativeElement, this.art().nativeElement); }
}

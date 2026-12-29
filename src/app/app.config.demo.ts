import { LocationStrategy } from '@angular/common';
import { ApplicationConfig, Injectable } from '@angular/core';
import { appConfig as base } from './app.config';

/** Само за версията с линк (npm run build:demo): екраните се помнят в паметта, адресът на страницата не се пипа. */
@Injectable()
class MemoryLocation extends LocationStrategy {
  private stack: { url: string; state: unknown }[] = [{ url: '/', state: null }];
  private i = 0;
  private listeners: ((e: any) => void)[] = [];
  path() { return this.stack[this.i].url; }
  prepareExternalUrl(internal: string) { return internal; }
  getState() { return this.stack[this.i].state; }
  pushState(state: unknown, _t: string, url: string, q: string) { this.stack.splice(++this.i, Infinity, { url: url + (q ? '?' + q : ''), state }); }
  replaceState(state: unknown, _t: string, url: string, q: string) { this.stack[this.i] = { url: url + (q ? '?' + q : ''), state }; }
  private go(d: number) {
    const n = this.i + d; if (n < 0 || n >= this.stack.length) return;
    this.i = n; setTimeout(() => this.listeners.forEach(f => f({ type: 'popstate', state: this.getState() })));
  }
  forward() { this.go(1); }
  back() { this.go(-1); }
  override historyGo(d = 0) { this.go(d); }
  onPopState(fn: (e: any) => void) { this.listeners.push(fn); }
  getBaseHref() { return ''; }
}

export const appConfig: ApplicationConfig = { providers: [...base.providers, { provide: LocationStrategy, useClass: MemoryLocation }] };

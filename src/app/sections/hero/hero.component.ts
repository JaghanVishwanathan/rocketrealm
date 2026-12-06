import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, ViewChild, computed, effect, inject, signal } from '@angular/core';
import { PhotoStore } from '../../core/photo-store.service';
import { FlapService } from '../../core/flap.service';
import { Photo, full, scrambleText, sub } from '../../core/photo';

const SL = 6500;   // ms per slide

@Component({
  selector: 'app-hero',
  templateUrl: './hero.component.html',
  styleUrls: ['./hero.component.css']
})
export class HeroComponent implements AfterViewInit, OnDestroy {
  readonly full = full; readonly sub = sub;
  private store = inject(PhotoStore);
  private flap = inject(FlapService);
  private zone = inject(NgZone);
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  @ViewChild('w1', { static: true }) w1!: ElementRef<HTMLElement>;
  @ViewChild('w2', { static: true }) w2!: ElementRef<HTMLElement>;
  @ViewChild('nowId', { static: true }) nowId!: ElementRef<HTMLElement>;
  @ViewChild('bars', { static: true }) bars!: ElementRef<HTMLElement>;

  /** Featured photos; falls back to the latest landscape photos. Max 6. */
  readonly slides = computed(() => {
    const all = this.store.all(), f = all.filter(p => p.featured);
    return (f.length ? f : all.filter(p => p.w > p.h)).slice(0, 6);
  });
  readonly si = signal(-1);
  readonly cur = computed<Photo | null>(() => this.slides()[this.si()] ?? null);
  readonly landed = signal(false);
  private timer?: ReturnType<typeof setInterval>;
  private started = false;

  constructor() {
    effect(() => {
      if (this.slides().length && !this.started) {
        this.started = true;
        this.zone.runOutsideAngular(() => setTimeout(() => this.start()));
      }
    });
  }

  ngAfterViewInit() {
    // both rows start together (400 ms after load, once the Archivo glyphs are ready so they
    // never swap mid-flip); the tagline fades in when both have landed
    let done = 0;
    const land = () => { if (++done === 2) this.landed.set(true); };
    const t0 = performance.now();
    const go = () => {
      const wait = Math.max(0, 400 - (performance.now() - t0));
      this.flap.flapWord(this.w1.nativeElement, 'ROCKET', wait, land, 6);
      this.flap.flapWord(this.w2.nativeElement, 'REALM', wait, land, 6);
    };
    const fonts = document.fonts?.load('700 80px Archivo').catch(() => null) ?? Promise.resolve();
    void Promise.race([fonts, new Promise(r => setTimeout(r, 1200))]).then(go);
  }
  ngOnDestroy() { clearInterval(this.timer); }

  /** Decode the first slide off the main thread before showing it, then run the slideshow. */
  private async start() {
    const first = this.host.querySelector<HTMLImageElement>('.slide');
    await first?.decode().catch(() => null);
    this.next();
    this.timer = setInterval(() => this.next(), SL);
  }

  private next() {
    const n = this.slides().length; if (!n) return;
    const si = (this.si() + 1) % n;
    this.zone.run(() => this.si.set(si));
    const p = this.slides()[si];
    // progress bars animate transform (compositor), not width (layout + paint every frame)
    this.bars.nativeElement.querySelectorAll<HTMLElement>('i').forEach((b, k) => {
      b.style.transition = 'none'; b.style.transform = k < si ? 'scaleX(1)' : 'scaleX(0)';
      if (k === si) requestAnimationFrame(() => requestAnimationFrame(() => { b.style.transition = `transform ${SL}ms linear`; b.style.transform = 'scaleX(1)'; }));
    });
    scrambleText(this.nowId.nativeElement, `${p.id}${p.spot ? ' · ' + p.spot : ''}`, 0, 22);
  }
}

import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, computed, inject } from '@angular/core';
import { PhotoStore } from '../../core/photo-store.service';
import { FlapService } from '../../core/flap.service';
import { mid, srcset } from '../../core/photo';
import { SITE } from '../../site.config';

@Component({
  selector: 'app-spots',
  templateUrl: './spots.component.html',
  styleUrls: ['./spots.component.css']
})
export class SpotsComponent implements AfterViewInit, OnDestroy {
  readonly mid = mid; readonly srcset = srcset;
  private store = inject(PhotoStore);
  private flap = inject(FlapService);
  private zone = inject(NgZone);
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private io?: IntersectionObserver;

  /** EDDF first (settings order). Background is the first landscape photo tagged with the spot. */
  readonly spots = computed(() => Object.entries(SITE.spots).map(([code, s]) => {
    const ph = this.store.all().filter(p => p.spot === code);
    return { code, ...s, n: ph.length, cover: ph.find(p => p.w > p.h) || ph[0] };
  }));

  go(code: string) {
    this.store.setCat('All'); this.store.setSpot(code);
    document.getElementById('logbook')?.scrollIntoView({ behavior: 'smooth' });
  }

  // flip the ICAO codes in when a third of the panel is in view
  ngAfterViewInit() {
    this.zone.runOutsideAngular(() => {
      this.io = new IntersectionObserver(es => es.forEach(e => {
        if (!e.isIntersecting) return;
        this.io!.unobserve(e.target);
        const el = e.target.querySelector<HTMLElement>('.icao')!;
        this.flap.flapWord(el, el.dataset['word']!, 0);
      }), { threshold: .35 });
      this.host.querySelectorAll<HTMLElement>('.icao').forEach(el => {
        this.flap.placeholder(el, el.dataset['word']!);
        this.io!.observe(el.closest('.spot')!);
      });
    });
  }
  ngOnDestroy() { this.io?.disconnect(); }
}

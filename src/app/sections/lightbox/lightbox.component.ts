import { Component, HostListener, computed, effect, inject, signal } from '@angular/core';
import { PhotoStore } from '../../core/photo-store.service';
import { fmtDate, full, srcset, where } from '../../core/photo';
import { SITE } from '../../site.config';

/** Photo viewer. Opened by the /photo/RR0012 route; back, Esc or Close returns to the page. */
@Component({
  selector: 'app-lightbox',
  templateUrl: './lightbox.component.html',
  styleUrls: ['./lightbox.component.css']
})
export class LightboxComponent {
  readonly full = full; readonly srcset = srcset;
  readonly store = inject(PhotoStore);
  readonly p = this.store.current;
  readonly loadedSrc = signal('');
  readonly copyTxt = signal('Copy link');
  tx = 0;

  readonly details = computed(() => {
    const p = this.p(); if (!p) return [];
    return ([['Aircraft', p.ac], ['Reg', p.reg], ['Operator', p.op], ['Spot', where(p)], ['Date', p.date && fmtDate(p.date)], ['Camera', p.camera], ['Exposure', p.exposure]] as [string, string][])
      .filter(([, v]) => v);
  });
  readonly count = computed(() => { const p = this.p(); return p ? this.store.navList(p).length : 0; });
  readonly pos = computed(() => {
    const p = this.p(); if (!p) return '';
    return `${this.store.navList(p).indexOf(p) + 1} of ${this.count()}`;
  });

  constructor() {
    effect(() => {
      const p = this.p();
      document.body.style.overflow = p ? 'hidden' : '';
      if (!p) return;
      // preload the neighbouring full-size images
      const L = this.store.navList(p), k = L.indexOf(p);
      [L[k + 1], L[k - 1]].forEach(n => { if (n) new Image().src = full(n); });
    });
  }

  async copy() {
    try { await navigator.clipboard.writeText(`${SITE.site}/photo/${this.p()!.id}`); this.copyTxt.set('Copied ✓'); }
    catch { this.copyTxt.set('Copy failed'); }
    setTimeout(() => this.copyTxt.set('Copy link'), 1600);
  }
  swipe(e: TouchEvent) {
    const dx = e.changedTouches[0].clientX - this.tx;
    if (Math.abs(dx) > 60 && this.count() > 1) this.store.step(dx < 0 ? 1 : -1);
  }
  @HostListener('window:keydown', ['$event'])
  key(e: KeyboardEvent) {
    if (!this.p()) return;
    if (e.key === 'Escape') this.store.close();
    if (this.count() < 2) return;
    if (e.key === 'ArrowRight') this.store.step(1);
    if (e.key === 'ArrowLeft') this.store.step(-1);
  }
}

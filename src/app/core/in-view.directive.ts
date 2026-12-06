import { Directive, ElementRef, EventEmitter, Input, NgZone, OnChanges, OnDestroy, OnInit, Output, inject } from '@angular/core';

type Cb = (e: IntersectionObserverEntry) => void;
const observers = new Map<string, { io: IntersectionObserver; cbs: Map<Element, Cb> }>();

function shared(margin: string, threshold: number) {
  const key = margin + '|' + threshold;
  let o = observers.get(key);
  if (!o) {
    const cbs = new Map<Element, Cb>();
    const io = new IntersectionObserver(es => es.forEach(e => cbs.get(e.target)?.(e)), { rootMargin: margin, threshold });
    o = { io, cbs }; observers.set(key, o);
  }
  return o;
}

/**
 * Watches an element with a shared IntersectionObserver (one per option set, so hundreds of tiles cost one observer).
 * On entering the viewport it adds `inViewClass` and emits `inView`, then stops watching (unless `inViewOnce` is false).
 * Changing `inViewKey` starts watching again.
 */
@Directive({ selector: '[inView]' })
export class InViewDirective implements OnInit, OnChanges, OnDestroy {
  @Input() inViewMargin = '0px';
  @Input() inViewThreshold = 0;
  @Input() inViewClass = '';
  @Input() inViewOnce = true;
  @Input() inViewKey: unknown;
  @Output() inView = new EventEmitter<HTMLElement>();

  private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private zone = inject(NgZone);
  private obs?: ReturnType<typeof shared>;

  ngOnInit() { this.watch(); }
  ngOnChanges() { if (this.obs) { this.unwatch(); this.watch(); } }
  ngOnDestroy() { this.unwatch(); }

  private watch() {
    this.zone.runOutsideAngular(() => {
      this.obs = shared(this.inViewMargin, this.inViewThreshold);
      this.obs.cbs.set(this.el, e => {
        if (!e.isIntersecting) return;
        if (this.inViewClass) this.el.classList.add(this.inViewClass);
        if (this.inViewOnce) this.unwatch();
        if (this.inView.observed) this.zone.run(() => this.inView.emit(this.el));
      });
      this.obs.io.observe(this.el);
    });
  }
  private unwatch() {
    if (!this.obs) return;
    this.obs.io.unobserve(this.el); this.obs.cbs.delete(this.el);
  }
}

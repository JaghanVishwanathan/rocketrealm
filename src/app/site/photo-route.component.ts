import { Component, DestroyRef, effect, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PhotoStore } from '../core/photo-store.service';

/** /photo/:id: renders nothing itself; it tells the store which photo the lightbox shows. */
@Component({ selector: 'app-photo-route', template: '' })
export class PhotoRouteComponent {
  constructor() {
    const store = inject(PhotoStore), router = inject(Router);
    inject(ActivatedRoute).paramMap.pipe(takeUntilDestroyed()).subscribe(p => store.openId.set(p.get('id')));
    inject(DestroyRef).onDestroy(() => store.openId.set(null));
    // unknown photo id → home page
    effect(() => { if (store.loaded() && store.openId() && !store.current()) void router.navigate(['/'], { replaceUrl: true }); });
  }
}

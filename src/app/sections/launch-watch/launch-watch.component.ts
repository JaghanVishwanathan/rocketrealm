import { Component, computed, inject } from '@angular/core';
import { PhotoStore } from '../../core/photo-store.service';
import { full } from '../../core/photo';
import { SITE } from '../../site.config';

@Component({
  selector: 'app-launch-watch',
  template: `
<section class="sec">
  <a class="lw" [href]="site.launchWatch">
    @if (bg(); as p) { <img [src]="full(p)" alt=""> }
    <svg class="orbit" width="300" height="300" viewBox="0 0 300 300" fill="none" aria-hidden="true"><circle cx="150" cy="150" r="140" stroke="#ECECE6" stroke-opacity=".16"/><circle cx="150" cy="150" r="90" stroke="#ECECE6" stroke-opacity=".16"/><g style="animation:orbit 12s linear infinite"><circle cx="150" cy="10" r="6" fill="#ECECE6"/></g><g style="animation:orbit 7s linear infinite reverse"><circle cx="150" cy="60" r="3.5" fill="#ECECE6"/></g></svg>
    <div>
      <div class="eyebrow" style="color:var(--amber)">Launch Watch</div>
      <h2>Next launch,<br>and where to shoot it.</h2>
      <p>Upcoming rocket launches, tracked live, on Mission Watch.</p>
    </div>
    <span class="btn" style="display:inline-flex;align-items:center;background:var(--ink);color:var(--bg);border-color:var(--ink)">Open Mission Watch ↗</span>
  </a>
</section>`,
  styles: [`
:host{display:block}
.lw{position:relative;display:flex;align-items:flex-end;justify-content:space-between;flex-wrap:wrap;gap:24px;min-height:420px;padding:40px;border-radius:8px;overflow:hidden;background:#000}
.lw>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.5;transition:transform 1.4s var(--ease)}
.lw:hover>img{transform:scale(1.04)}
.lw>*{position:relative}
.lw>img,.lw>.orbit{position:absolute}
.lw h2{margin:10px 0 0;font-size:clamp(48px,6vw,88px);font-weight:800;font-stretch:125%;letter-spacing:-.03em;line-height:.88}
.lw p{margin:16px 0 0;max-width:460px;color:#C9C9C2;font-size:17px}
.orbit{position:absolute;right:40px;top:40px}
.orbit g{transform-origin:150px 150px}`]
})
export class LaunchWatchComponent {
  readonly site = SITE; readonly full = full;
  private store = inject(PhotoStore);
  readonly bg = computed(() => this.store.byId().get(SITE.launchBackground) ?? null);
}

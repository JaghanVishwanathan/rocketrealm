import { Component, computed, inject } from '@angular/core';
import { PhotoStore } from '../../core/photo-store.service';
import { SITE } from '../../site.config';

@Component({
  selector: 'app-intro',
  template: `
<section class="intro">
  <p>Rocket launches, airshows, military and civil aviation<em>, shot mostly from the fences at </em>Frankfurt <b>EDDF</b><em> and </em>Chennai <b>VOMM</b>.</p>
  <div class="stats">
    @for (s of stats(); track s[1]) { <div><strong>{{ s[0] }}</strong><span class="eyebrow">{{ s[1] }}</span></div> }
  </div>
</section>`,
  styles: [`
.intro{padding:clamp(72px,8.5vw,120px) 0 clamp(48px,6vw,84px)}
.intro p{margin:0;max-width:1180px;font-size:clamp(30px,4.2vw,64px);line-height:1.06;font-weight:500;letter-spacing:-.025em}
.intro p em{font-style:normal;color:var(--mute)}
.intro p b{font-weight:500;color:var(--or);font-family:'IBM Plex Mono',monospace;font-size:.8em;letter-spacing:0}
.stats{margin-top:48px;display:flex;flex-wrap:wrap;gap:12px 48px}
.stats div{display:flex;flex-direction:column;gap:6px}
.stats strong{font-size:40px;font-weight:700;font-stretch:125%;letter-spacing:-.02em}
@media (max-width:600px){.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.stats strong{font-size:32px}}`]
})
export class IntroComponent {
  private store = inject(PhotoStore);
  readonly stats = computed(() => {
    const all = this.store.all();
    return [
      [all.length, 'Frames'],
      [SITE.categories.length, 'Disciplines'],
      [Object.keys(SITE.spots).length, 'Home spots']
    ] as [number | string, string][];
  });
}

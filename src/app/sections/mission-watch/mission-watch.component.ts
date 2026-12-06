import { Component } from '@angular/core';
import { SITE } from '../../site.config';

@Component({
  selector: 'app-mission-watch',
  template: `
<section class="sec">
  <a class="mw" [href]="site.missionWatch" target="_blank" rel="noopener">
    <img [src]="img + '.jpg'" [srcset]="img + '-mid.jpg 1200w, ' + img + '.jpg 2400w'" sizes="(max-width: 760px) 100vw, 65vw" alt="Rocket launch" loading="lazy" decoding="async">
    <svg class="orbit" width="300" height="300" viewBox="0 0 300 300" fill="none" aria-hidden="true"><circle cx="150" cy="150" r="140" stroke="#ECECE6" stroke-opacity=".16"/><circle cx="150" cy="150" r="90" stroke="#ECECE6" stroke-opacity=".16"/><g style="animation:orbit 12s linear infinite"><circle cx="150" cy="10" r="6" fill="#ECECE6"/></g><g style="animation:orbit 7s linear infinite reverse"><circle cx="150" cy="60" r="3.5" fill="#ECECE6"/></g></svg>
    <div class="txt">
      <div class="eyebrow" style="color:var(--amber)">MissionWatch</div>
      <h2>Upcoming launches,<br>live and more.</h2>
      <p>Upcoming rocket launches, tracked live, on MissionWatch.</p>
    </div>
    <span class="btn go">Open MissionWatch ↗</span>
  </a>
</section>`,
  styles: [`
:host{display:block}
.mw{position:relative;display:flex;align-items:flex-end;justify-content:space-between;flex-wrap:wrap;gap:24px;min-height:460px;padding:40px;border-radius:8px;overflow:hidden;background:#000}
.mw>img{position:absolute;top:0;right:0;width:68%;height:100%;object-fit:cover;object-position:50% 42%;opacity:.9;
  -webkit-mask-image:linear-gradient(90deg,transparent 0,#000 45%);mask-image:linear-gradient(90deg,transparent 0,#000 45%);
  transition:transform 1.4s var(--ease)}
.mw:hover>img{transform:scale(1.04)}
.mw::after{content:"";position:absolute;inset:0;background:linear-gradient(0deg,rgba(0,0,0,.75) 0,rgba(0,0,0,0) 55%);pointer-events:none}
.mw>*{position:relative;z-index:1}
.mw>img,.mw>.orbit{position:absolute;z-index:0}
.txt{max-width:860px}
.mw h2{margin:10px 0 0;font-size:clamp(40px,4.8vw,76px);font-weight:800;font-stretch:125%;letter-spacing:-.03em;line-height:.9}
.mw p{margin:16px 0 0;max-width:460px;color:#C9C9C2;font-size:17px}
.go{display:inline-flex;align-items:center;background:var(--ink);color:var(--bg);border-color:var(--ink)}
.orbit{position:absolute;right:40px;top:40px;opacity:.7}
.orbit g{transform-origin:150px 150px}
@media (max-width:760px){
  .mw{min-height:520px;padding:28px}
  .mw>img{width:100%;opacity:.55;-webkit-mask-image:none;mask-image:none}
  .orbit{right:-60px;top:-40px;opacity:.3}
}`]
})
export class MissionWatchComponent {
  readonly site = SITE;
  readonly img = SITE.missionWatchImage;
}

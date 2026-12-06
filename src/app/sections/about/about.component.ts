import { Component } from '@angular/core';
import { SITE } from '../../site.config';

@Component({
  selector: 'app-about',
  template: `
<section class="sec" id="about" style="scroll-margin-top:68px">
  <div class="about">
    <div>
      <div class="eyebrow">About</div>
      <p>I’m Jaghan Vishwanathan, a full-stack developer who spends his spare time at the airport fence. I photograph rocket launches, airshows, military and civil aviation, mostly at Frankfurt and Chennai.</p>
      <div class="kit"><span class="eyebrow">Kit</span><span>Canon EOS 200D II</span><span>Sigma 150-600mm</span></div>
    </div>
    <nav class="contact" aria-label="Contact">
      <a [href]="site.instagram" target="_blank" rel="noopener">Instagram <span>FOLLOW ↗</span></a>
      <a [href]="site.email" target="_blank" rel="noopener">Prints &amp; licensing <span>EMAIL ↗</span></a>
      <a [href]="site.missionWatch" target="_blank" rel="noopener">MissionWatch <span>LAUNCHES ↗</span></a>
      <a [href]="site.about" target="_blank" rel="noopener">More about me <span>JAGHAN.COM ↗</span></a>
    </nav>
  </div>
</section>`,
  styles: [`
:host{display:block}
.about{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:48px;align-items:start}
.about p{margin:18px 0 0;font-size:clamp(22px,2.2vw,30px);line-height:1.3;letter-spacing:-.01em;color:#D7D7D0;max-width:720px}
.kit{margin-top:28px;display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.kit span:not(.eyebrow){padding:8px 14px;border:1px solid var(--line2);border-radius:999px;font:500 13px 'IBM Plex Mono',monospace;color:var(--amber)}
.contact{display:flex;flex-direction:column;border-top:1px solid var(--line)}
.contact a{display:flex;justify-content:space-between;align-items:center;padding:22px 0;border-bottom:1px solid var(--line);font-size:20px;font-weight:500;transition:padding .35s var(--ease),color .2s}
.contact a:hover{padding-left:10px;color:var(--amber)}
.contact a span{font:400 12px 'IBM Plex Mono',monospace;color:var(--mute)}
@media (max-width:900px){.about{grid-template-columns:1fr}}`]
})
export class AboutComponent { readonly site = SITE; }

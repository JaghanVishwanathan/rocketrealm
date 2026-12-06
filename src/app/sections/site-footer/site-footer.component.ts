import { Component } from '@angular/core';

@Component({
  selector: 'app-site-footer',
  template: `
<footer class="wrap">
  <div class="sign"><img src="assets/brand/logo.jpg" alt="RocketRealm logo: a photographer at the fence with a long lens, above the horizon arc" loading="lazy"><p>Capturing the beauty of flight, <span>one shot at a time.</span></p></div>
  <div class="legal eyebrow"><span>©Jaghan Vishwanathan</span><span>All frames reserved. Not for reuse without permission.</span></div>
</footer>`,
  styles: [`
:host{display:block}
.sign{margin-top:clamp(64px,7vw,110px);display:flex;flex-direction:column;align-items:center;text-align:center;gap:22px}
.sign img{width:min(260px,50vw);height:auto;mix-blend-mode:screen}
.sign p{margin:0;font-size:clamp(20px,2vw,28px);font-weight:500;letter-spacing:-.01em}
.sign p span{color:var(--mute)}
.legal{display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-top:clamp(56px,7vw,96px);padding:28px 0 40px;color:var(--mute)}`]
})
export class SiteFooterComponent {}

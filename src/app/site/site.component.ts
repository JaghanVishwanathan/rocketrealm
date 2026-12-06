import { Component } from '@angular/core';

/** The public site. Stays mounted while photos open and close (/photo/:id is a child route). */
@Component({
  selector: 'app-site',
  template: `
<app-header />
<app-hero />
<main class="wrap">
  <app-intro />
  <app-logbook />
  <app-spots />
  <app-mission-watch />
  <app-about />
</main>
<app-site-footer />
<app-lightbox />
<router-outlet />`
})
export class SiteComponent { }

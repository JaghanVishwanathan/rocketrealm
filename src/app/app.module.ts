import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { HttpClientModule } from '@angular/common/http';
import { RouterModule } from '@angular/router';
import { routes } from './app.routes';
import { SiteComponent } from './site/site.component';
import { PhotoRouteComponent } from './site/photo-route.component';

import { AppComponent } from './app.component';
import { InViewDirective } from './core/in-view.directive';
import { HeaderComponent } from './sections/header/header.component';
import { HeroComponent } from './sections/hero/hero.component';
import { IntroComponent } from './sections/intro/intro.component';
import { LogbookComponent } from './sections/logbook/logbook.component';
import { GalleryComponent } from './sections/gallery/gallery.component';
import { DepartureBoardComponent } from './sections/departure-board/departure-board.component';
import { SpotsComponent } from './sections/spots/spots.component';
import { MissionWatchComponent } from './sections/mission-watch/mission-watch.component';
import { AboutComponent } from './sections/about/about.component';
import { SiteFooterComponent } from './sections/site-footer/site-footer.component';
import { LightboxComponent } from './sections/lightbox/lightbox.component';

@NgModule({
  declarations: [
    AppComponent, SiteComponent, PhotoRouteComponent, InViewDirective,
    HeaderComponent, HeroComponent, IntroComponent, LogbookComponent, GalleryComponent, DepartureBoardComponent,
    SpotsComponent, MissionWatchComponent, AboutComponent, SiteFooterComponent, LightboxComponent
  ],
  imports: [BrowserModule, HttpClientModule, RouterModule.forRoot(routes, { scrollPositionRestoration: 'disabled' })],
  bootstrap: [AppComponent]
})
export class AppModule { }

import { Component, ElementRef, HostListener, NgZone, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { SITE } from '../../site.config';
import { scrambleText } from '../../core/photo';

@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.css']
})
export class HeaderComponent implements OnInit, OnDestroy {
  readonly site = SITE;
  @ViewChild('hdr', { static: true }) hdr!: ElementRef<HTMLElement>;
  @ViewChild('logoTxt', { static: true }) logoTxt!: ElementRef<HTMLElement>;
  private zone = inject(NgZone);
  private router = inject(Router);
  private busy = false;
  /** Phone menu sheet. */
  readonly menu = signal(false);

  // header goes solid after the hero
  private onScroll = () => this.hdr.nativeElement.classList.toggle('solid', scrollY > innerHeight * .6);

  ngOnInit() {
    this.zone.runOutsideAngular(() => addEventListener('scroll', this.onScroll, { passive: true }));
    this.onScroll();
  }
  ngOnDestroy() { removeEventListener('scroll', this.onScroll); document.body.style.overflow = ''; }

  toggleMenu(open: boolean) {
    this.menu.set(open);
    document.body.style.overflow = open ? 'hidden' : '';
  }
  @HostListener('window:keydown.escape')
  esc() { if (this.menu()) this.toggleMenu(false); }

  /** Section links scroll smoothly and keep the address bar clean (no #fragment). */
  go(e: MouseEvent, id: string) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;   // let new-tab clicks through
    e.preventDefault();
    if (this.menu()) this.toggleMenu(false);
    if (location.pathname !== '/') void this.router.navigate(['/']);
    if (id === 'top') scrollTo({ top: 0, behavior: 'smooth' });
    else document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  }

  scramble() {
    if (this.busy) return; this.busy = true;
    this.zone.runOutsideAngular(() => scrambleText(this.logoTxt.nativeElement, 'ROCKETREALM', 0, 30, .5, () => this.busy = false));
  }
}

import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, ViewChild, computed, inject } from '@angular/core';
import { PhotoStore } from '../../core/photo-store.service';
import { Photo, RM, fmtDate, thumb } from '../../core/photo';
import { SITE } from '../../site.config';

@Component({
  selector: 'app-departure-board',
  templateUrl: './departure-board.component.html',
  styleUrls: ['./departure-board.component.css']
})
export class DepartureBoardComponent implements AfterViewInit, OnDestroy {
  readonly thumb = thumb; readonly fmtDate = fmtDate; readonly rm = RM;
  readonly store = inject(PhotoStore);
  private zone = inject(NgZone);
  @ViewChild('board', { static: true }) board!: ElementRef<HTMLElement>;
  @ViewChild('clock', { static: true }) clock!: ElementRef<HTMLElement>;

  readonly pages = computed(() => Math.max(1, Math.ceil(this.store.list().length / SITE.boardPerPage)));
  readonly page = computed(() => Math.min(this.store.page(), this.pages() - 1));
  readonly rows = computed(() => this.store.list().slice(this.page() * SITE.boardPerPage, (this.page() + 1) * SITE.boardPerPage));
  private iv?: ReturnType<typeof setInterval>;

  from = (p: Photo) => p.spot || (p.place ? p.place.slice(0, 4).toUpperCase() : '----');
  pad = (n: number) => String(n).padStart(2, '0');

  go(d: number) {
    this.store.page.set(this.page() + d);
    this.board.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  ngAfterViewInit() {
    const tick = () => this.clock.nativeElement.textContent = 'LOCAL ' + new Date().toLocaleTimeString('en-GB', { hour12: false });
    tick();
    this.zone.runOutsideAngular(() => this.iv = setInterval(tick, 1000));
  }
  ngOnDestroy() { clearInterval(this.iv); }
}

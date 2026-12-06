import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild, computed, effect, inject, signal } from '@angular/core';
import { PhotoStore } from '../../core/photo-store.service';

@Component({
  selector: 'app-logbook',
  templateUrl: './logbook.component.html',
  styleUrls: ['./logbook.component.css']
})
export class LogbookComponent implements AfterViewInit, OnDestroy {
  @ViewChild('chips', { static: true }) chips!: ElementRef<HTMLElement>;
  private ro?: ResizeObserver;
  readonly store = inject(PhotoStore);
  private qt?: ReturnType<typeof setTimeout>;
  /** Phones: spot, search and view live behind the Filters button. */
  readonly filtersOpen = signal(false);
  readonly activeFilters = computed(() => this.store.spot() !== 'All' || !!this.store.q().trim() || this.store.view() !== 'grid');
  /** The chip row fades at the right edge until it is scrolled to the end. */
  readonly chipsEnd = signal(false);
  onChipsScroll() {
    const el = this.chips.nativeElement;
    this.chipsEnd.set(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
  }
  constructor() {
    // re-check after the tabs change (data loaded, counts changed)
    effect(() => { this.store.tabs(); setTimeout(() => this.onChipsScroll()); });
  }
  ngAfterViewInit() {
    this.ro = new ResizeObserver(() => this.onChipsScroll());
    this.ro.observe(this.chips.nativeElement);
  }
  ngOnDestroy() { this.ro?.disconnect(); }
  readonly resultTxt = computed(() => {
    const n = this.store.list().length;
    return n ? `${n} frame${n > 1 ? 's' : ''}` : 'No frames';
  });
  search(v: string) {
    clearTimeout(this.qt);
    this.qt = setTimeout(() => this.store.setQ(v), 160);
  }
}

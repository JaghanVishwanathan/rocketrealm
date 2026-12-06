import { Component, computed, inject } from '@angular/core';
import { PhotoStore } from '../../core/photo-store.service';

@Component({
  selector: 'app-logbook',
  templateUrl: './logbook.component.html',
  styleUrls: ['./logbook.component.css']
})
export class LogbookComponent {
  readonly store = inject(PhotoStore);
  private qt?: ReturnType<typeof setTimeout>;
  readonly resultTxt = computed(() => {
    const n = this.store.list().length;
    return n ? `${n} frame${n > 1 ? 's' : ''}` : 'No frames';
  });
  search(v: string) {
    clearTimeout(this.qt);
    this.qt = setTimeout(() => this.store.setQ(v), 160);
  }
}

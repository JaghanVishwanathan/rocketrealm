import { Component, OnInit, inject } from '@angular/core';
import { PhotoStore } from './core/photo-store.service';

@Component({
  selector: 'app-root',
  template: '<router-outlet />'
})
export class AppComponent implements OnInit {
  private store = inject(PhotoStore);
  ngOnInit() { this.store.load(); }
}

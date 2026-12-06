import { Routes, UrlMatchResult, UrlSegment } from '@angular/router';
import { SiteComponent } from './site/site.component';
import { PhotoRouteComponent } from './site/photo-route.component';
import { adminHash } from './admin/admin-hash';
import { SITE } from './site.config';

/** Matches only the secret admin path (compared by hash, so the path is not in the bundle). */
export function adminMatcher(url: UrlSegment[]): UrlMatchResult | null {
  return url.length === 1 && adminHash(url[0].path) === SITE.admin.pathHash ? { consumed: url } : null;
}

export const routes: Routes = [
  { matcher: adminMatcher, loadComponent: () => import('./admin/admin.component').then(m => m.AdminComponent) },
  { path: '', component: SiteComponent, children: [{ path: 'photo/:id', component: PhotoRouteComponent }] },
  { path: '**', redirectTo: '' }
];

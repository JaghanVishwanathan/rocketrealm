/* ===================== SETTINGS (edit these) ===================== */
export interface SpotInfo { city: string; name: string; rwy: string; }

export const SITE = {
  instagram: 'https://www.instagram.com/rocketrealm',
  email: 'mailto:jaghan2001@gmail.com',             // prints & licensing
  missionWatch: 'https://missionwatch.jaghan.com/',
  about: 'https://jaghan.com',
  categories: ['Launches', 'Airshows', 'Military', 'Civil'],   // order of the tabs
  spots: {
    EDDF: { city: 'Frankfurt', name: 'Frankfurt am Main', rwy: 'RWY 07C/25C · 07L/25R · 07R/25L · 18' },
    VOMM: { city: 'Chennai', name: 'Chennai International', rwy: 'RWY 07/25 · 12/30' }
  } as Record<string, SpotInfo>,
  missionWatchImage: 'assets/brand/missionwatch',   // background of the MissionWatch panel (.jpg 2400px, -mid.jpg 1200px)
  perPage: 40,                  // photos loaded at a time in the gallery
  boardPerPage: 18,             // rows per page on the departure board
  data: 'assets/data/photos.json',
  site: 'https://rocketrealm.jaghan.com',
  // Admin dashboard. It opens only at a secret path known to the owner; just its hash is stored here.
  // Change the path with:  node tools/admin-path.mjs <new-path>  and paste the printed hash below.
  admin: { pathHash: '8120b2f9bdba9', owner: 'JaghanVishwanathan', repo: 'rocketrealm', branch: 'main' }
};
/* ================================================================ */

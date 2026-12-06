#!/usr/bin/env node
// Prints the hash to put in SITE.admin.pathHash (src/app/site.config.ts) for a secret admin path.
// The path itself is never stored in the repo: only this hash is.
//   node tools/admin-path.mjs my-secret-path
import { adminHash } from '../src/app/admin/admin-hash.ts';   // Node 22.18+ runs TypeScript directly
const p = (process.argv[2] || '').replace(/^\/+|\/+$/g, '');
if (!p) { console.error('usage: node tools/admin-path.mjs <secret-path>'); process.exit(1); }
console.log(adminHash(p));

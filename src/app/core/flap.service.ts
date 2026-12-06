import { Injectable, NgZone, inject } from '@angular/core';
import { RM } from './photo';

/* ---------- split-flap (Solari style) ----------
   One animation loop drives every tile. Each flip: the top half of the old
   character falls (ease-in), then the bottom half of the new one lands with a
   small bounce.
   The motion itself is CSS keyframe animations on transform and opacity (styles.css,
   classes x0/x1), so the compositor plays it at the display's refresh rate and a busy
   main thread can't stall a flip mid-air. The loop only touches the DOM at flip
   boundaries: swap the letters, then alternate x0/x1 to restart the animation without
   a reflow. It runs outside Angular's zone, so it never triggers change detection. */

interface FlapState {
  top: HTMLElement; bot: HTMLElement; ft: HTMLElement; fb: HTMLElement;
  cur: string; next: string | null; queue: string[]; t0?: number; odd?: boolean; onland?: (() => void) | null;
}
type Tile = HTMLElement & { _: FlapState };

const DRUM = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const FLIP = 82;   // ms per flap
const live = new Set<Tile>(); let looping = false;

export function makeTile(ch = ' '): Tile {
  const t = document.createElement('span') as unknown as Tile;
  t.className = 'tile';
  t.innerHTML = '<span class="t"><i></i></span><span class="b"><i></i></span><span class="ft"><i></i><u></u></span><span class="fb"><i></i><u></u></span>';
  const q = t.querySelectorAll('i');
  t._ = { top: q[0], bot: q[1], ft: q[2], fb: q[3], cur: ch, next: null, queue: [] };
  q.forEach(i => i.textContent = ch);
  return t;
}
function frame(now: number) {
  for (const t of live) {
    const f = t._;
    if (f.next) {
      if (now - f.t0! < FLIP) continue;            // mid-flip: the compositor is animating, nothing to do
      f.cur = f.next; f.next = null;               // flip finished
    }
    if (!f.queue.length) {                         // landed: back to the static resting state
      f.bot.textContent = f.cur; f.ft.textContent = f.cur;
      t.classList.remove('x0', 'x1');
      live.delete(t); f.onland?.(); f.onland = null; continue;
    }
    f.next = f.queue.shift()!; f.t0 = now;         // next flip: swap letters, restart the animation
    f.top.textContent = f.next; f.bot.textContent = f.cur; f.ft.textContent = f.cur; f.fb.textContent = f.next;
    f.odd = !f.odd;
    t.classList.remove(f.odd ? 'x0' : 'x1'); t.classList.add(f.odd ? 'x1' : 'x0');
  }
  if (live.size) requestAnimationFrame(frame); else looping = false;
}
function spin(t: Tile, target: string, onland: () => void) {
  const f = t._, ti = DRUM.indexOf(target), n = DRUM.length;
  const steps = 6 + Math.floor(Math.random() * 5);           // every tile travels 6 to 10 flaps (lands in under 0.9 s)
  const from = ((ti - steps) % n + n) % n;
  f.queue = []; for (let k = 1; k <= steps; k++) f.queue.push(DRUM[(from + k) % n]);
  f.onland = onland; live.add(t);
  if (!looping) { looping = true; requestAnimationFrame(frame); }
}
function flapWord(el: HTMLElement, word: string, start: number, onDone?: () => void, cols?: number) {
  const tiles = [...word].map(() => makeTile(' '));
  tiles.forEach((t, i) => { t.style.setProperty('--k', String(i)); t.style.setProperty('--n', String(cols || word.length)); });
  el.replaceChildren(...tiles);
  if (RM || !window.requestAnimationFrame) { tiles.forEach((t, i) => t.querySelectorAll('i').forEach(x => x.textContent = word[i])); return onDone && onDone(); }
  let left = tiles.length;
  setTimeout(() => tiles.forEach((t, i) => spin(t, word[i], () => { if (!--left && onDone) onDone(); })), start);
}

@Injectable({ providedIn: 'root' })
export class FlapService {
  private readonly zone = inject(NgZone);
  /** Puts blank tiles in `el` at once, then flips them all to `word` after `start` ms. */
  flapWord(el: HTMLElement, word: string, start: number, onDone?: () => void, cols?: number): void {
    this.zone.runOutsideAngular(() => flapWord(el, word, start, onDone && (() => this.zone.run(onDone)), cols));
  }
  /** Fills `el` with static tiles (blank, or the final letters when motion is reduced). */
  placeholder(el: HTMLElement, word: string): void {
    el.replaceChildren(...[...word].map(c => makeTile(RM ? c : ' ')));
  }
}

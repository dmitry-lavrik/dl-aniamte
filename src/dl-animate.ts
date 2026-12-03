import type { ClassNames, Options, Track } from './types';

export class DLAnimate{
  /** `false` in environments without DOM: elements are just shown and hidden. */
  readonly canAnimate: boolean =
    typeof window !== 'undefined' &&
    typeof document !== 'undefined' &&
    'classList' in document.createElement('div');

  /** Show a hidden element with an enter animation. Resolves `true` when finished, `false` if interrupted or nothing to do. */
  show(el: HTMLElement, options: Options = {}): Promise<boolean>{
    return this.run(el, 'enter', options);
  }

  /** Hide a visible element with a leave animation. Resolves `true` when finished, `false` if interrupted or nothing to do. */
  hide(el: HTMLElement, options: Options = {}): Promise<boolean>{
    return this.run(el, 'leave', options);
  }

  /** Insert `el` into `target` (before `before`, or at the end) and animate it. */
  insert(
    target: Node,
    el: HTMLElement,
    options: Options = {},
    before: Node | null = null,
  ): Promise<boolean>{
    runs.get(el)?.cancel();
    this.setDisplay(el, false);
    target.insertBefore(el, before);

    return this.show(el, options);
  }

  /** Hide with animation, then remove from the DOM. If the animation is interrupted, the element stays. */
  async remove(el: HTMLElement, options: Options = {}): Promise<boolean>{
    if(!runs.has(el) && this.isHidden(el)){
      el.remove();

      return true;
    }

    const done = await this.hide(el, options);

    if(done){
      el.remove();
    }

    return done;
  }

  private run(el: HTMLElement, dir: Direction, options: Options): Promise<boolean>{
    const current = runs.get(el);

    if(current){
      if(current.dir === dir){
        return current.promise;
      }

      current.cancel();
    }
    else if(this.isHidden(el) === (dir === 'leave')){
      return Promise.resolve(false); // already in the requested state
    }

    const cls = resolveClasses(options);
    const [start, active, to] =
      dir === 'enter' ? [cls.enter, cls.enterActive, cls.enterTo] : [cls.leave, cls.leaveActive, cls.leaveTo];
    const before = dir === 'enter' ? options.beforeEnter : options.beforeLeave;
    const after = dir === 'enter' ? options.afterEnter : options.afterLeave;

    let resolve!: (done: boolean) => void;
    const promise = new Promise<boolean>((r) => (resolve = r));

    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopListening: (() => void) | undefined;
    let finished = false;

    const clean = () => {
      cancelFrame(frame);
      clearTimeout(timer);
      stopListening?.();
      removeClasses(el, start, active, to);

      if(runs.get(el) === run){
        runs.delete(el);
      }
    };

    const run: Run = {
      dir,
      promise,
      cancel(){
        if(finished){
          return;
        }

        finished = true;
        clean();
        resolve(false);
      },
    };

    const finish = () => {
      if(finished){
        return;
      }

      finished = true;
      clean();

      if(dir === 'leave'){
        this.setDisplay(el, false);
      }

      after?.(el);
      resolve(true);
    };

    if(dir === 'enter'){
      this.setDisplay(el, true);
    }

    // No animation possible/wanted: switch state at once.
    if(!this.canAnimate || (options.respectReducedMotion !== false && prefersReducedMotion())){
      before?.(el);
      finished = true;

      if(dir === 'leave'){
        this.setDisplay(el, false);
      }

      after?.(el);

      return Promise.resolve(true);
    }

    runs.set(el, run);
    addClasses(el, start, active);
    before?.(el);
    void el.offsetWidth; // flush styles so the start state is really applied

    frame = nextFrame(() => {
      removeClasses(el, start);
      addClasses(el, to);

      const track: Track = options.track ?? 'transition';
      const timing = track === 'none' ? fixedTiming(options.duration) : measure(el, track);

      if(timing.total <= 0){
        finish();

        return;
      }

      // fixed duration: the timer is the finish; css tracking: the timer is only a safety net for a lost event
      timer = setTimeout(finish, track === 'none' ? timing.total : timing.total + FALLBACK_GAP);

      if(track !== 'none'){
        const type = track === 'transition' ? 'transitionend' : 'animationend';
        const onEnd = (e: Event) => {
          // events bubble from children, and several properties may transition
          if(e.target !== el){
            return;
          }

          if(((e as TransitionEvent).elapsedTime ?? Infinity) * 1000 >= timing.active - 1){
            finish();
          }
        };

        el.addEventListener(type, onEnd);
        stopListening = () => el.removeEventListener(type, onEnd);
      }
    });

    return promise;
  }

  private isHidden(el: HTMLElement): boolean{
    return getComputedStyle(el).display === 'none';
  }

  private setDisplay(el: HTMLElement, visible: boolean): void{
    if(!visible){
      el.style.display = 'none';

      return;
    }

    el.style.removeProperty('display');

    // hidden by a stylesheet rule: force it
    if(this.isHidden(el)){
      el.style.display = 'block';
    }
  }
}

/** Ready-to-use shared instance. */
export const dlAnimate = new DLAnimate();

/* ---------- internal ---------- */

type Direction = 'enter' | 'leave';

interface Run{
  dir: Direction;
  promise: Promise<boolean>;
  /** Stop the run without calling `after*` hooks. Resolves its promise with `false`. */
  cancel(): void;
}

interface Timing{
  /** Longest duration + delay, ms. */
  total: number;
  /** Time the longest item is "active" (what `elapsedTime` reports), ms. */
  active: number;
}

/** Runs are shared between instances, so two instances never fight over one element. */
const runs = new WeakMap<HTMLElement, Run>();

const FALLBACK_GAP = 100;

function resolveClasses(options: Options): ClassNames{
  const name = options.name || 'dl';
  const user = options.classNames ?? {};

  return {
    enter: user.enter ?? `${name}-enter`,
    enterActive: user.enterActive ?? `${name}-enter-active`,
    enterTo: user.enterTo ?? `${name}-enter-to`,
    leave: user.leave ?? `${name}-leave`,
    leaveActive: user.leaveActive ?? `${name}-leave-active`,
    leaveTo: user.leaveTo ?? `${name}-leave-to`,
  };
}

function addClasses(el: HTMLElement, ...names: string[]): void{
  for(const n of names){
    el.classList.add(...split(n));
  }
}

function removeClasses(el: HTMLElement, ...names: string[]): void{
  for(const n of names){
    el.classList.remove(...split(n));
  }
}

function prefersReducedMotion(): boolean{
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function nextFrame(fn: () => void): number{
  return typeof requestAnimationFrame === 'function'
    ? requestAnimationFrame(fn)
    : (setTimeout(fn, 16) as unknown as number);
}

function cancelFrame(id: number): void{
  if(!id){
    return;
  }

  if(typeof cancelAnimationFrame === 'function'){
    cancelAnimationFrame(id);
  }
  else{
    clearTimeout(id);
  }
}

function fixedTiming(duration: number | null | undefined): Timing{
  const ms = Math.max(0, duration ?? 0);

  return { total: ms, active: ms };
}

/** Read real durations from computed style, so a missing/zero transition can't hang the element. */
function measure(el: HTMLElement, track: 'transition' | 'animation'): Timing{
  const cs = getComputedStyle(el);
  const durations = list(track === 'transition' ? cs.transitionDuration : cs.animationDuration);
  const delays = list(track === 'transition' ? cs.transitionDelay : cs.animationDelay);
  const counts = track === 'animation' ? list(cs.animationIterationCount) : [];
  const best: Timing = { total: 0, active: 0 };

  durations.forEach((d, i) => {
    const dur = toMs(d);

    if(dur <= 0){
      return;
    }

    const delay = toMs(delays[i % delays.length] ?? '0s');
    const countStr = counts.length ? counts[i % counts.length] : '1';
    const count = countStr === 'infinite' ? 1 : parseFloat(countStr ?? '1') || 1;
    const active = dur * count;

    if(delay + active > best.total){
      best.total = delay + active;
      best.active = active;
    }
  });

  return best;
}

function toMs(s: string): number{
  const v = parseFloat(s);

  if(Number.isNaN(v)){
    return 0;
  }

  return /ms\s*$/.test(s) ? v : v * 1000;
}

function list(s: string | undefined): string[]{
  return s ? s.split(',').map((x) => x.trim()) : [];
}

function split(s: string): string[]{
  return s.split(/\s+/).filter(Boolean);
}

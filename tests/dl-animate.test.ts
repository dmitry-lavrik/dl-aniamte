import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DLAnimate } from '../src';

const anim = new DLAnimate();
let el: HTMLElement;

const flush = () => vi.advanceTimersByTimeAsync(20);

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = '<div id="box"></div>';
  el = document.getElementById('box')!;
});
afterEach(() => vi.useRealTimers());

const opts = { name: 'x', track: 'none' as const, duration: 100, respectReducedMotion: false };

describe('show / hide', () => {
  it('applies the class sequence and finishes', async () => {
    el.style.display = 'none';
    const p = anim.show(el, opts);
    expect(el.style.display).not.toBe('none');
    expect(el.classList.contains('x-enter')).toBe(true);
    expect(el.classList.contains('x-enter-active')).toBe(true);

    await flush();
    expect(el.classList.contains('x-enter')).toBe(false);
    expect(el.classList.contains('x-enter-to')).toBe(true);

    await vi.advanceTimersByTimeAsync(100);
    expect(await p).toBe(true);
    expect(el.className).toBe('');
  });

  it('hides with display none at the end', async () => {
    const p = anim.hide(el, opts);
    await vi.advanceTimersByTimeAsync(200);
    expect(await p).toBe(true);
    expect(el.style.display).toBe('none');
    expect(el.className).toBe('');
  });

  it('does nothing when already in the target state', async () => {
    expect(await anim.show(el, opts)).toBe(false);
  });

  it('without any transition CSS finishes immediately (no hang)', async () => {
    const p = anim.hide(el, { name: 'x', respectReducedMotion: false });
    await flush();
    expect(await p).toBe(true);
    expect(el.style.display).toBe('none');
  });

  it('calls hooks', async () => {
    const calls: string[] = [];
    const p = anim.hide(el, {
      ...opts,
      beforeLeave: () => calls.push('before'),
      afterLeave: () => calls.push('after'),
    });
    await vi.advanceTimersByTimeAsync(200);
    await p;
    expect(calls).toEqual(['before', 'after']);
  });

  it('accepts custom and multiple class names without mutating options', async () => {
    const o = { ...opts, classNames: { enterActive: 'a b' } };
    el.style.display = 'none';
    anim.show(el, o);
    expect(el.classList.contains('a') && el.classList.contains('b')).toBe(true);
    expect(o.classNames).toEqual({ enterActive: 'a b' });
  });
});

describe('interruption (issue #3)', () => {
  it('hide during show reverses cleanly and leaves no stale classes', async () => {
    el.style.display = 'none';
    const showP = anim.show(el, opts);
    await flush();
    const hideP = anim.hide(el, opts);
    expect(await showP).toBe(false);
    expect(el.classList.contains('x-enter-to')).toBe(false);
    expect(el.classList.contains('x-leave-active')).toBe(true);

    await vi.advanceTimersByTimeAsync(300);
    expect(await hideP).toBe(true);
    expect(el.style.display).toBe('none');
    expect(el.className).toBe('');
  });

  it('rapid toggling ends in the last requested state', async () => {
    for(let i = 0; i < 9; i++){
      if(i % 2){
        anim.hide(el, opts);
      }
      else{
        anim.show(el, opts);
      }

      await vi.advanceTimersByTimeAsync(7);
    }

    anim.show(el, opts);
    await vi.advanceTimersByTimeAsync(500);
    expect(el.style.display).not.toBe('none');
    expect(el.className).toBe('');
  });

  it('repeated same call returns the same promise', () => {
    const a = anim.hide(el, opts);
    expect(anim.hide(el, opts)).toBe(a);
  });
});

describe('insert / remove', () => {
  it('remove deletes the element after the animation', async () => {
    const p = anim.remove(el, opts);
    expect(document.body.contains(el)).toBe(true);
    await vi.advanceTimersByTimeAsync(300);
    expect(await p).toBe(true);
    expect(document.body.contains(el)).toBe(false);
  });

  it('remove interrupted by show keeps the element', async () => {
    const p = anim.remove(el, opts);
    await flush();
    anim.show(el, opts);
    await vi.advanceTimersByTimeAsync(300);
    expect(await p).toBe(false);
    expect(document.body.contains(el)).toBe(true);
  });

  it('insert places the element before a sibling and animates it', async () => {
    const li = document.createElement('div');
    anim.insert(document.body, li, opts, el);
    expect(li.nextSibling).toBe(el);
    expect(li.classList.contains('x-enter-active')).toBe(true);
    await vi.advanceTimersByTimeAsync(300);
    expect(li.className).toBe('');
  });

  it('remove on a detached-from-animation hidden element removes at once', async () => {
    el.style.display = 'none';
    expect(await anim.remove(el)).toBe(true);
    expect(document.body.contains(el)).toBe(false);
  });
});

describe('css tracking', () => {
  it('ends on transitionend of the element itself, ignoring children', async () => {
    const child = document.createElement('span');
    el.appendChild(child);
    el.style.transitionDuration = '1s';
    const p = anim.hide(el, { name: 'x', respectReducedMotion: false });
    await flush();

    const ev = (target: Element, t: number) => {
      const e = new Event('transitionend', { bubbles: true }) as any;
      e.elapsedTime = t;
      target.dispatchEvent(e);
    };
    ev(child, 1);
    await flush();
    expect(el.style.display).not.toBe('none');
    ev(el, 1);
    expect(await p).toBe(true);
    expect(el.style.display).toBe('none');
  });
});

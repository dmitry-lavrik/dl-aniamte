# dl-animate

> Tiny TypeScript library that drives CSS transitions and animations with classes — like Vue's `<Transition>`, but in plain JS.

JavaScript only toggles classes and `display`; the animation itself lives in your CSS.

## Install

```
npm i dl-animate
```

```ts
import { DLAnimate } from 'dl-animate';

const animate = new DLAnimate();            // or: import { dlAnimate } from 'dl-animate' (shared instance)

animate.show(el, { name: 'fade' });
```

ESM, CommonJS and TypeScript types are included. There is no global variable; for a plain page use `<script type="module">` and import from a CDN/bundle.

## Classes

For `name: 'fade'`:

| Show | Hide | Meaning |
|---|---|---|
| `fade-enter` | `fade-leave` | start state, removed on the next frame |
| `fade-enter-active` | `fade-leave-active` | whole animation: put `transition` / `animation` here |
| `fade-enter-to` | `fade-leave-to` | end state, added on the next frame |

```css
.fade-enter, .fade-leave-to { opacity: 0; }
.fade-enter-active, .fade-leave-active { transition: opacity .3s; }
```

Classes are removed when the animation ends. After hide the element gets `display: none`.

## Methods

All methods return `Promise<boolean>`: `true` — animation finished, `false` — interrupted by an opposite call, or there was nothing to do.

- `show(el, options)` — show a hidden element.
- `hide(el, options)` — hide a visible element.
- `insert(parent, el, options, before = null)` — insert `el` (before `before`, or at the end) and animate it.
- `remove(el, options)` — hide with animation, then remove from DOM (not removed if interrupted by `show`).

Calls can safely interrupt each other (hover menus, fast clicks): the running animation is cancelled, its classes are cleaned up, and the opposite one starts. Repeating the same call returns the running promise.

## Options

| Name | Type | Default | Description |
|---|---|---|---|
| `name` | `string` | `'dl'` | prefix for generated class names |
| `track` | `'transition' \| 'animation' \| 'none'` | `'transition'` | what ends the animation. Real durations are read from computed style, so no transition means instant finish, never a hang |
| `duration` | `number` | `null` | ms, used when `track` is `'none'` |
| `classNames` | `Partial<ClassNames>` | `{}` | override any of `enter`, `enterActive`, `enterTo`, `leave`, `leaveActive`, `leaveTo` (several classes separated by space) |
| `respectReducedMotion` | `boolean` | `true` | skip animation when the user prefers reduced motion |
| `beforeEnter`, `afterEnter`, `beforeLeave`, `afterLeave` | `(el) => void` | | hooks |

## Demos

`demos/` — run `npm run demo` and open http://localhost:3000/demos/1-show-hide.html (modules do not load from `file://`)

## Development

```
npm i
npm test         # vitest + jsdom
npm run build    # tsup -> dist (esm, cjs, d.ts)
```

## Migrating from 0.0.x

- No `window.DLAnimate` anymore: `import { dlAnimate } from 'dl-animate'`.
- `remove()` now really removes the element.
- Default class prefix is `dl` instead of `dl-nothing-doing-class`.
- Old `dist/dl-animate.js` script-tag build is gone.

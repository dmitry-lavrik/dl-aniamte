export type Track = 'transition' | 'animation' | 'none';

export interface ClassNames {
  enter: string;
  enterActive: string;
  enterTo: string;
  leave: string;
  leaveActive: string;
  leaveTo: string;
}

export interface Options {
  /** Prefix for generated class names: `<name>-enter`, `<name>-leave-active`, ... */
  name?: string;
  /** What ends the animation: CSS `transition`, CSS `animation`, or a fixed `duration` (`none`). */
  track?: Track;
  /** Milliseconds, used when `track` is `none`. */
  duration?: number | null;
  /** Override any of the generated class names. Several classes can be separated by space. */
  classNames?: Partial<ClassNames>;
  /** Skip animation when the user prefers reduced motion. Default: true. */
  respectReducedMotion?: boolean;
  beforeEnter?: (el: HTMLElement) => void;
  afterEnter?: (el: HTMLElement) => void;
  beforeLeave?: (el: HTMLElement) => void;
  afterLeave?: (el: HTMLElement) => void;
}

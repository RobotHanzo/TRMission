import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

// canvas-confetti uses HTMLCanvasElement which jsdom does not implement; stub it globally.
vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

// Vitest isn't run with `globals: true`, so React Testing Library can't auto-register its
// afterEach cleanup. Without this, rendered trees (and their polling effects) leak across
// tests in a multi-test file. Unmount after every test for proper isolation.
afterEach(() => cleanup());

// react-zoom-pan-pinch (the board's pan/zoom) observes element size; jsdom has no
// ResizeObserver, so provide a no-op shim for component tests.
if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  } as unknown as typeof ResizeObserver;
}

// jsdom has no matchMedia; the theme resolver (App + index.html bootstrap) reads it.
const win = window as { matchMedia?: typeof window.matchMedia };
if (!win.matchMedia) {
  win.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: (): void => {},
    removeEventListener: (): void => {},
    addListener: (): void => {},
    removeListener: (): void => {},
    dispatchEvent: (): boolean => false,
  })) as unknown as typeof window.matchMedia;
}

// Older jsdom had no Pointer Events capture API; jsdom 31 has one, but it follows the spec and
// throws NotFoundError ("No active pointer with the given id") for the synthetic pointer ids these
// tests fire. CropDrawStage's rectangle-drag calls setPointerCapture on pointerdown, so replace it
// unconditionally with a no-op to keep pointer-event-driven canvas tests deterministic.
Element.prototype.setPointerCapture = (): void => {};
Element.prototype.releasePointerCapture = (): void => {};
Element.prototype.hasPointerCapture = (): boolean => false;

// jsdom also has no PointerEvent constructor at all (not just missing capture methods) — without
// it, fireEvent.pointerDown/pointerMove/pointerUp silently fail to carry clientX/clientY/button
// through to React's handlers. Polyfill it as a thin MouseEvent subclass (jsdom does implement
// MouseEvent) so pointer-drag interactions (e.g. CropDrawStage's crop rectangle) are testable.
if (typeof globalThis.PointerEvent === 'undefined') {
  class PointerEventPolyfill extends MouseEvent {
    pointerId: number;
    constructor(type: string, params: PointerEventInit = {}) {
      super(type, params);
      this.pointerId = params.pointerId ?? 0;
    }
  }
  globalThis.PointerEvent = PointerEventPolyfill as unknown as typeof PointerEvent;
}

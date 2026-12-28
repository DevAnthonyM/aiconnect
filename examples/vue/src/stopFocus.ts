// Hands the focus to the question box when Stop leaves the page while it holds the focus: after a visitor stops the
// answer from the keyboard, and when the answer ends on its own while Stop is focused. Without it the focus falls to
// the page's body and the next keystrokes go nowhere. The React modules and the Web Components do the same
// (useFocusHandoff.ts in packages/react).

import { nextTick, watch } from 'vue';
import type { Ref } from 'vue';

// A touch screen, where focusing the question box would open the keyboard after a tap on Stop.
const COARSE_POINTER = '(pointer: coarse)';

// Whether the control holds the focus, read before Vue takes it out of the page.
export function holdsFocus(control: HTMLElement | null): control is HTMLElement {
  return control !== null && control.ownerDocument.activeElement === control;
}

// Focuses the field once the control left, only when nothing else took the focus meanwhile and the visitor does not
// point by touch.
export function handFocusTo(field: HTMLElement | null, document: Document): void {
  const active = document.activeElement;
  const lost = active === null || active === document.body;
  if (lost && !document.defaultView?.matchMedia(COARSE_POINTER).matches) {
    field?.focus();
  }
}

/**
 * Watches the busy flag that shows Stop. The watcher runs before Vue updates the page, while Stop is still there to
 * say whether it holds the focus, and the field gets it once the update replaced Stop with Ask.
 */
export function useStopFocus(busy: Ref<boolean>, stop: Ref<HTMLElement | null>, field: Ref<HTMLElement | null>) {
  watch(busy, (running) => {
    const control = stop.value;
    if (running || !holdsFocus(control)) {
      return;
    }
    const document = control.ownerDocument;
    void nextTick(() => handFocusTo(field.value, document));
  }, { flush: 'pre' });
}

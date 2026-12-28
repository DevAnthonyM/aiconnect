// The focus that Stop held, with a scripted page: it goes to the question box when Stop leaves, and stays where it is
// when the visitor moved it elsewhere, when Stop never held it, and on a touch screen.

import assert from 'node:assert/strict';
import test from 'node:test';
import { effectScope, nextTick, ref } from 'vue';
import { useStopFocus } from './stopFocus.ts';

interface FakeElement {
  ownerDocument: FakeDocument;
  focused: number;
  focus: () => void;
}

interface FakeDocument {
  body: object;
  activeElement: object | null;
  defaultView: { matchMedia: (query: string) => { matches: boolean } };
}

// A page with a question box and Stop, on a pointer that is a touch screen or not.
function page(touch = false) {
  const document: FakeDocument = {
    body: {},
    activeElement: null,
    defaultView: { matchMedia: (query) => ({ matches: touch && query === '(pointer: coarse)' }) },
  };
  const element = (): FakeElement => {
    const node: FakeElement = {
      ownerDocument: document,
      focused: 0,
      focus: () => {
        node.focused += 1;
        document.activeElement = node;
      },
    };
    return node;
  };
  const field = element();
  const stop = element();
  document.activeElement = document.body;
  return { document, field, stop };
}

// Runs the composable over the page, then ends the answer the way Vue does: the busy flag turns false, and the
// update that follows takes Stop out, which leaves the focus to the body unless it moved first.
async function endAnswer(options: { stopFocused: boolean; touch?: boolean; movedTo?: object }) {
  const { document, field, stop } = page(options.touch);
  if (options.stopFocused) {
    document.activeElement = stop;
  }
  const busy = ref(true);
  const stopRef = ref(stop as unknown as HTMLElement | null);
  const fieldRef = ref(field as unknown as HTMLElement | null);
  const scope = effectScope();
  scope.run(() => useStopFocus(busy, stopRef, fieldRef));
  busy.value = false;
  // The watcher runs before this tick's update; the update then removes Stop.
  await Promise.resolve();
  stopRef.value = null;
  if (document.activeElement === stop) {
    document.activeElement = options.movedTo ?? document.body;
  }
  await nextTick();
  await nextTick();
  scope.stop();
  return { document, field };
}

test('the question box gets the focus Stop held when Ask replaces it', async () => {
  const { document, field } = await endAnswer({ stopFocused: true });
  assert.equal(field.focused, 1);
  assert.equal(document.activeElement, field);
});

test('the focus stays where it was when Stop did not hold it', async () => {
  const { document, field } = await endAnswer({ stopFocused: false });
  assert.equal(field.focused, 0);
  assert.equal(document.activeElement, document.body);
});

test('the focus stays where the visitor moved it', async () => {
  const link = {};
  const { document, field } = await endAnswer({ stopFocused: true, movedTo: link });
  assert.equal(field.focused, 0);
  assert.equal(document.activeElement, link);
});

test('on a touch screen the question box stays unfocused, so no keyboard opens', async () => {
  const { field } = await endAnswer({ stopFocused: true, touch: true });
  assert.equal(field.focused, 0);
});

export function createReelInput(press, release) {
  let pointer = null;
  let space = false;

  return {
    pointerDown(event, element) {
      if (pointer !== null) return;
      pointer = event.pointerId;
      element.setPointerCapture(pointer);
      press();
    },
    pointerEnd(event) {
      if (pointer !== event.pointerId) return;
      pointer = null;
      release(space, event.type !== 'pointerup');
    },
    keyDown(event) {
      if (event.repeat || space) return;
      space = true;
      press();
    },
    keyUp() {
      if (!space) return;
      space = false;
      release(pointer !== null, false);
    },
    reset() {
      pointer = null;
      space = false;
      release(false, true);
    },
  };
}

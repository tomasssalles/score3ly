import type { FocusEvent, MouseEvent } from "react";

// Number fields select their whole value when entered, so typing replaces it (docs/style.md, "Fields"). A click that
// enters the field would undo the selection when the button comes up, placing the cursor instead: that mouseup's
// default is skipped. Later clicks, with the field already entered, place the cursor as usual.
let entering: HTMLInputElement | null = null;

export const selectOnFocus = {
  onMouseDown: (e: MouseEvent<HTMLInputElement>) => {
    entering = document.activeElement === e.currentTarget ? null : e.currentTarget;
  },
  onFocus: (e: FocusEvent<HTMLInputElement>) => e.currentTarget.select(),
  onMouseUp: (e: MouseEvent<HTMLInputElement>) => {
    if (entering === e.currentTarget) e.preventDefault();
    entering = null;
  },
};

/**
 * src/utils/keyboard.ts
 *
 * Keyboard helpers shared by the search boxes.
 */
import type { KeyboardEvent } from "react";

/**
 * True for a key press that belongs to an input method (IME) composition —
 * the Enter that confirms a Japanese conversion, the Esc that cancels it,
 * the arrows that pick a candidate. Search shortcuts must ignore these, or
 * typing 進撃 submits the search halfway through. Safari ends the
 * composition before its keydown, so it's only recognisable by keyCode 229.
 */
export const isComposingKey = (event: KeyboardEvent) =>
  event.nativeEvent.isComposing || event.keyCode === 229;

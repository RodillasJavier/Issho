import { describe, expect, it } from "vitest";
import type { KeyboardEvent } from "react";
import { isComposingKey } from "./keyboard";

const keyEvent = (init: KeyboardEventInit, keyCode = 13) =>
  ({
    nativeEvent: new KeyboardEvent("keydown", init),
    keyCode,
  }) as unknown as KeyboardEvent;

describe("isComposingKey", () => {
  it("flags the Enter that confirms an IME conversion", () => {
    expect(isComposingKey(keyEvent({ key: "Enter", isComposing: true }))).toBe(
      true
    );
  });

  it("flags Safari's post-composition Enter by its keyCode", () => {
    expect(isComposingKey(keyEvent({ key: "Enter" }, 229))).toBe(true);
  });

  it("lets an ordinary Enter through", () => {
    expect(isComposingKey(keyEvent({ key: "Enter" }))).toBe(false);
  });
});
